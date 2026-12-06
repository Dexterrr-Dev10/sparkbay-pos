import { afterEach, describe, expect, it } from 'vitest';
import { PosDatabase, getLocalDateString } from '../electron/db';

describe('PosDatabase SQLite Integration', () => {
  let db: PosDatabase | null = null;

  afterEach(() => {
    if (db) {
      db.close();
      db = null;
    }
  });

  it('seeds services, bays, and sample queue records on first initialization', () => {
    db = new PosDatabase(':memory:');
    const boot = db.getBootstrapData();

    expect(boot.services.length).toBeGreaterThanOrEqual(23);
    const names = new Set(boot.services.map((s) => s.name));
    expect(names.has('Water + Foam Wash')).toBe(true);
    expect(names.has('Full Car Wash + Degreasing & Interior')).toBe(true);
    expect(names.has('Diesel / Engine & Underbody Degreasing')).toBe(true);
    expect(names.has('Interior Dry Cleaning (Seats & Roof)')).toBe(true);
    expect(boot.bays.length).toBe(4);
    expect(boot.activeQueue.length).toBeGreaterThanOrEqual(3);
    expect(boot.settings.taxMode).toBe('exclusive');
  });

  it('runs full wash lifecycle from waiting queue to split payment GST invoice', () => {
    db = new PosDatabase(':memory:');
    db.clearAllOrdersAndResetCounters();

    const services = db.listServices();
    const bays = db.listBays();
    const foamWash = services.find((s) => s.name.includes('Snow Foam'))!;

    // 1. Send vehicle to bay queue without paying yet
    const queued = db.createOrder({
      customerName: 'Karan Mehta',
      customerPhone: '9822098220',
      vehicleType: 'suv',
      vehiclePlate: 'mh-12-zz-4545',
      vehicleModel: 'Mahindra XUV700',
      bayId: bays[1].id,
      technicianName: 'Arjun',
      status: 'waiting',
      items: [
        {
          serviceId: foamWash.id,
          serviceName: foamWash.name,
          category: foamWash.category,
          quantity: 1,
          unitPrice: foamWash.priceSuv,
          gstRate: foamWash.gstRate,
        },
      ],
    });

    expect(queued.ticketNumber).toBe('JOB-1001');
    expect(queued.invoiceNumber).toBeNull();
    expect(queued.vehiclePlate).toBe('MH-12-ZZ-4545');
    expect(queued.paymentStatus).toBe('unpaid');
    expect(queued.grandTotal).toBe(765.82); // 649 + 18% GST

    // 2. Advance stages: waiting -> washing -> ready
    const washing = db.updateOrderJob({ orderId: queued.id, status: 'washing' });
    expect(washing.status).toBe('washing');
    expect(washing.startedAt).not.toBeNull();

    const ready = db.updateOrderJob({ orderId: queued.id, status: 'ready' });
    expect(ready.status).toBe('ready');

    // 3. Collect split payment (Cash + UPI) and mark completed
    const settled = db.addPayments({
      orderId: queued.id,
      markCompleted: true,
      payments: [
        { method: 'cash', amount: 300 },
        { method: 'upi', amount: 465.82, reference: 'UPI-9981' },
      ],
    });

    expect(settled.status).toBe('completed');
    expect(settled.completedAt).not.toBeNull();
    expect(settled.paymentStatus).toBe('paid');
    expect(settled.invoiceNumber).toBe('SB/26-27/0001');
    expect(settled.payments).toHaveLength(2);

    // 4. Verify daily report & customer history
    const report = db.getDailyReport(getLocalDateString());
    expect(report.totalOrders).toBe(1);
    expect(report.paidOrders).toBe(1);
    expect(report.grossSales).toBe(765.82);
    expect(report.cashTotal).toBe(300);
    expect(report.upiTotal).toBe(465.82);

    const customers = db.searchCustomers('MH-12-ZZ');
    expect(customers).toHaveLength(1);
    expect(customers[0].totalSpent).toBe(765.82);
  });

  it('supports refunding an invoice and preserves catalog when clearing orders', () => {
    db = new PosDatabase(':memory:');
    const services = db.listServices();
    const svc = services[0];

    const paid = db.createOrder({
      customerName: 'Priya Sharma',
      vehicleType: 'hatchback',
      vehiclePlate: 'DL-01-AA-1111',
      status: 'completed',
      items: [
        {
          serviceId: svc.id,
          serviceName: svc.name,
          category: svc.category,
          quantity: 1,
          unitPrice: svc.priceHatchback,
          gstRate: svc.gstRate,
        },
      ],
      payments: [{ method: 'card', amount: 293.82 }],
    });

    const refunded = db.refundOrder(paid.id, 'Customer duplicate charge');
    expect(refunded.paymentStatus).toBe('refunded');

    db.clearAllOrdersAndResetCounters();
    expect(db.listOrders()).toHaveLength(0);
    expect(db.listServices().length).toBeGreaterThanOrEqual(23);
    expect(db.listBays().length).toBe(4);
  });

  it('closes current shift and starts a new day while preserving invoice history', () => {
    db = new PosDatabase(':memory:');
    db.clearAllOrdersAndResetCounters();

    const svc = db.listServices()[0];

    // Ready + paid order in Day #1
    db.createOrder({
      customerName: 'Amit Verma',
      vehicleType: 'sedan',
      vehiclePlate: 'MH-12-AA-1001',
      status: 'ready',
      items: [
        {
          serviceId: svc.id,
          serviceName: svc.name,
          category: svc.category,
          quantity: 1,
          unitPrice: svc.priceSedan,
          gstRate: svc.gstRate,
        },
      ],
      payments: [{ method: 'upi', amount: 234.82 }],
    });

    // Waiting unpaid order in Day #1
    db.createOrder({
      customerName: 'Neha Singh',
      vehicleType: 'suv',
      vehiclePlate: 'MH-12-BB-2002',
      status: 'waiting',
      items: [
        {
          serviceId: svc.id,
          serviceName: svc.name,
          category: svc.category,
          quantity: 1,
          unitPrice: svc.priceSuv,
          gstRate: svc.gstRate,
        },
      ],
    });

    expect(db.getShiftReport().totalOrders).toBe(2);

    // Start Day #2 carrying over unfinished jobs
    const day2 = db.startNewDay({ carryOverActiveJobs: true });
    expect(day2.closedShiftId).toBe(1);
    expect(day2.newShiftId).toBe(2);
    expect(day2.completedReadyCount).toBe(1);
    expect(day2.carriedOverCount).toBe(1);

    // Day #2 sales counter starts at 0 while historical Day #1 orders remain archived
    expect(db.getShiftReport().totalOrders).toBe(0);
    expect(db.getShiftReport().grossSales).toBe(0);
    expect(db.listOrders()).toHaveLength(2);
    expect(db.listOrders({ status: 'active_queue' })).toHaveLength(1);

    // Start Day #3 clearing leftover queue jobs
    const day3 = db.startNewDay({ carryOverActiveJobs: false });
    expect(day3.newShiftId).toBe(3);
    expect(day3.cancelledCount).toBe(1);
    expect(db.listOrders({ status: 'active_queue' })).toHaveLength(0);
  });

  it('manages employees, assigns orders to staff, and tracks inventory stock', () => {
    db = new PosDatabase(':memory:');
    const svc = db.listServices()[0];
    const initialEmployees = db.listEmployees();
    expect(initialEmployees.length).toBeGreaterThanOrEqual(5);

    const addedEmp = db.saveEmployee({
      name: 'Rohan Sharma',
      role: 'Ceramic Tech',
      phone: '9876543210',
      specialty: 'Graphene & 9H Ceramic',
      isActive: true,
    });
    expect(addedEmp.name).toBe('Rohan Sharma');

    const otherEmp = initialEmployees[0];
    const order = db.createOrder({
      customerName: 'Kavita Rao',
      vehicleType: 'suv',
      vehiclePlate: 'KA-01-MG-9999',
      employeeId: addedEmp.id,
      status: 'washing',
      items: [
        {
          serviceId: svc.id,
          serviceName: svc.name,
          category: svc.category,
          quantity: 1,
          unitPrice: svc.priceSuv,
          gstRate: svc.gstRate,
        },
      ],
    });
    expect(order.employeeId).toBe(addedEmp.id);
    expect(order.technicianName).toBe('Rohan Sharma');

    const withActiveJob = db.listEmployees().find((e) => e.id === addedEmp.id);
    expect(withActiveJob?.activeJobsCount).toBe(1);

    // Reassign job to another employee and verify counts follow
    const reassigned = db.updateOrderJob({
      orderId: order.id,
      employeeId: otherEmp.id,
    });
    expect(reassigned.employeeId).toBe(otherEmp.id);
    expect(reassigned.technicianName).toBe(otherEmp.name);

    // Inventory CRUD & stock adjustment log
    const initialInv = db.listInventory();
    expect(initialInv.length).toBeGreaterThanOrEqual(8);

    const item = db.saveInventoryItem({
      name: 'Snow Foam Concentrate 5L',
      sku: 'TEST-FOAM-5L',
      category: 'Wash Chemicals',
      unit: 'Cans',
      stockQty: 4,
      reorderLevel: 2,
      costPerUnit: 1200,
      sellingPrice: 0,
      supplier: 'Koch Chemie',
      notes: '1:10 foam cannon dilution',
    });
    expect(item.stockQty).toBe(4);

    const restocked = db.adjustInventoryStock({
      itemId: item.id,
      changeQty: 3,
      reason: 'Restock',
      employeeName: 'Rohan Sharma',
      note: 'Weekly chemical delivery',
    });
    expect(restocked.stockQty).toBe(7);

    const used = db.adjustInventoryStock({
      itemId: item.id,
      changeQty: -2,
      reason: 'Used in Bay',
      employeeName: 'Rohan Sharma',
    });
    expect(used.stockQty).toBe(5);

    const txns = db.listInventoryTransactions(10);
    expect(txns[0].itemName).toBe('Snow Foam Concentrate 5L');
    expect(txns[0].changeQty).toBe(-2);
    expect(txns[1].changeQty).toBe(3);

    db.deleteInventoryItem(item.id);
    expect(db.listInventory().some((i) => i.id === item.id)).toBe(false);
  });

  it('supports enabling and removing GST at both shop settings and order level', () => {
    db = new PosDatabase(':memory:');
    const svc = db.listServices().find((s) => s.gstRate === 18)!;

    // Shop-level setting off -> new order defaults to no GST
    const updatedSettings = db.updateSettings({ gstEnabled: false });
    expect(updatedSettings.gstEnabled).toBe(false);

    const noGstOrder = db.createOrder({
      customerName: 'Rakesh Tiwari',
      vehicleType: 'suv',
      vehiclePlate: 'MH-14-NO-0001',
      status: 'completed',
      items: [
        {
          serviceId: svc.id,
          serviceName: svc.name,
          category: svc.category,
          quantity: 1,
          unitPrice: svc.priceSuv,
          gstRate: svc.gstRate,
        },
      ],
    });
    expect(noGstOrder.totalGst).toBe(0);
    expect(noGstOrder.grandTotal).toBe(svc.priceSuv);
    expect(noGstOrder.items[0].gstRate).toBe(0);

    // Order-level override gstEnabled: true adds GST back on
    const withGstOrder = db.createOrder({
      customerName: 'Meera Nair',
      vehicleType: 'suv',
      vehiclePlate: 'MH-14-GT-0002',
      status: 'completed',
      gstEnabled: true,
      items: [
        {
          serviceId: svc.id,
          serviceName: svc.name,
          category: svc.category,
          quantity: 1,
          unitPrice: svc.priceSuv,
          gstRate: svc.gstRate,
        },
      ],
    });
    expect(withGstOrder.totalGst).toBeGreaterThan(0);
    expect(withGstOrder.grandTotal).toBeGreaterThan(svc.priceSuv);
    expect(withGstOrder.items[0].gstRate).toBe(18);
  });

  it('tracks expenses, net cash in drawer, key tags, inspection notes, and customer CRM', () => {
    db = new PosDatabase(':memory:');
    db.clearAllOrdersAndResetCounters();
    const svc = db.listServices()[0];

    const cust = db.saveCustomer({
      name: 'Siddharth Rao',
      phone: '9876501234',
      vehiclePlate: 'KA-05-MN-4455',
      vehicleType: 'sedan',
      vehicleModel: 'Honda City',
      notes: 'Ceramic plan VIP',
    });
    expect(cust.notes).toBe('Ceramic plan VIP');

    const order = db.createOrder({
      customerName: cust.name,
      customerPhone: cust.phone,
      vehicleType: 'sedan',
      vehiclePlate: cust.vehiclePlate,
      vehicleModel: cust.vehicleModel,
      keyTag: 'K-14',
      inspectionTags: ['Scratches Noted', 'Valuables Cleared'],
      status: 'completed',
      gstEnabled: false,
      items: [
        {
          serviceId: svc.id,
          serviceName: svc.name,
          category: svc.category,
          quantity: 1,
          unitPrice: 500,
          gstRate: 18,
        },
      ],
      payments: [{ method: 'cash', amount: 500 }],
    });
    expect(order.keyTag).toBe('K-14');
    expect(order.inspectionTags).toEqual(['Scratches Noted', 'Valuables Cleared']);

    const linkedOrders = db.listOrders({ customerId: cust.id });
    expect(linkedOrders).toHaveLength(1);

    const exp = db.addExpense({
      title: 'Staff Tea & Snacks',
      category: 'Staff Snacks / Tea',
      amount: 120,
      paymentMethod: 'cash',
      paidBy: 'Arjun',
    });
    expect(exp.amount).toBe(120);

    const report = db.getShiftReport();
    expect(report.cashTotal).toBe(500);
    expect(report.cashExpenses).toBe(120);
    expect(report.netCashInDrawer).toBe(380);

    db.deleteExpense(exp.id);
    expect(db.listExpenses()).toHaveLength(0);
  });
});
