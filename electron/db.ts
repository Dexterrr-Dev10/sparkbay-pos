import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { calculateOrderTotals, round2 } from '../src/shared/gst';
import type {
  AddPaymentInput,
  BaySaveInput,
  CreateOrderInput,
  CustomerRecord,
  CustomerSaveInput,
  DailyReportSummary,
  DiscountType,
  EmployeeRecord,
  EmployeeSaveInput,
  ExpenseCategory,
  ExpenseCreateInput,
  ExpenseRecord,
  InventoryAdjustmentInput,
  InventoryCategory,
  InventoryItem,
  InventorySaveInput,
  InventoryTransactionRecord,
  JobStatus,
  OrderFilter,
  OrderItemRecord,
  OrderRecord,
  PaymentMethod,
  PaymentRecord,
  PaymentStatus,
  PosBootstrapData,
  ServiceCategory,
  ServiceItem,
  ServiceSaveInput,
  StartNewDayInput,
  StartNewDayResult,
  StudioSettings,
  TaxMode,
  UpdateOrderJobInput,
  VehicleType,
  WashBay,
} from '../src/shared/types';

export function getLocalDateString(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

const DEFAULT_SETTINGS: StudioSettings = {
  businessName: 'SparkBay Auto Spa & Detailing',
  tagline: 'Precision Wash, Ceramic & Interior Studio',
  address: 'Plot 14, Link Road, Baner, Pune 411045',
  phone: '+91 98200 45120',
  gstin: '27AABCS1429B1Z5',
  upiId: 'sparkbay@upi',
  invoicePrefix: 'SB/26-27',
  gstEnabled: true,
  taxMode: 'exclusive',
  autoRoundOff: false,
  receiptFooter: 'Thank you for choosing SparkBay! Drive clean, drive safe.',
  nextInvoiceSeq: 1,
  nextTicketSeq: 1001,
  currentShiftId: 1,
  currentShiftStartedAt: new Date().toISOString(),
};

interface RawOrderRow {
  id: number;
  ticket_number: string;
  invoice_number: string | null;
  customer_id: number | null;
  customer_name: string;
  customer_phone: string;
  vehicle_type: VehicleType;
  vehicle_plate: string;
  vehicle_model: string;
  bay_id: number | null;
  bay_name: string | null;
  employee_id: number | null;
  technician_name: string;
  status: JobStatus;
  payment_status: PaymentStatus;
  tax_mode: TaxMode;
  discount_type: DiscountType;
  discount_value: number;
  discount_amount: number;
  subtotal_taxable: number;
  cgst_amount: number;
  sgst_amount: number;
  total_gst: number;
  round_off_amount: number;
  grand_total: number;
  paid_amount: number;
  key_tag: string;
  inspection_tags: string;
  notes: string;
  order_date: string;
  created_at: string;
  started_at: string | null;
  completed_at: string | null;
  updated_at: string;
}

export class PosDatabase {
  private db: DatabaseSync;

  constructor(dbPath: string) {
    if (dbPath !== ':memory:') {
      fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    }
    this.db = new DatabaseSync(dbPath);
    this.db.exec('PRAGMA journal_mode = WAL;');
    this.db.exec('PRAGMA foreign_keys = ON;');
    this.initSchema();
    this.seedDefaults();
  }

  close(): void {
    this.db.close();
  }

  private withTransaction<T>(fn: () => T): T {
    this.db.exec('BEGIN IMMEDIATE;');
    try {
      const result = fn();
      this.db.exec('COMMIT;');
      return result;
    } catch (error) {
      try {
        this.db.exec('ROLLBACK;');
      } catch {
        // Ignore rollback errors if transaction already closed
      }
      throw error;
    }
  }

  private initSchema(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS bays (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        bay_type TEXT NOT NULL DEFAULT 'wash',
        sort_order INTEGER NOT NULL DEFAULT 0,
        is_active INTEGER NOT NULL DEFAULT 1
      );

      CREATE TABLE IF NOT EXISTS services (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        category TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        duration_mins INTEGER NOT NULL DEFAULT 30,
        gst_rate REAL NOT NULL DEFAULT 18,
        price_hatchback REAL NOT NULL,
        price_sedan REAL NOT NULL,
        price_suv REAL NOT NULL,
        price_truck REAL NOT NULL,
        is_active INTEGER NOT NULL DEFAULT 1,
        sort_order INTEGER NOT NULL DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS customers (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        phone TEXT NOT NULL DEFAULT '',
        vehicle_plate TEXT NOT NULL DEFAULT '',
        vehicle_type TEXT NOT NULL DEFAULT 'sedan',
        vehicle_model TEXT NOT NULL DEFAULT '',
        notes TEXT NOT NULL DEFAULT '',
        visit_count INTEGER NOT NULL DEFAULT 0,
        total_spent REAL NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_customers_plate ON customers(vehicle_plate);
      CREATE INDEX IF NOT EXISTS idx_customers_phone ON customers(phone);

      CREATE TABLE IF NOT EXISTS orders (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        ticket_number TEXT NOT NULL UNIQUE,
        invoice_number TEXT UNIQUE,
        customer_id INTEGER REFERENCES customers(id) ON DELETE SET NULL,
        customer_name TEXT NOT NULL,
        customer_phone TEXT NOT NULL DEFAULT '',
        vehicle_type TEXT NOT NULL,
        vehicle_plate TEXT NOT NULL,
        vehicle_model TEXT NOT NULL DEFAULT '',
        bay_id INTEGER REFERENCES bays(id) ON DELETE SET NULL,
        technician_name TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL DEFAULT 'waiting',
        payment_status TEXT NOT NULL DEFAULT 'unpaid',
        tax_mode TEXT NOT NULL DEFAULT 'exclusive',
        discount_type TEXT NOT NULL DEFAULT 'flat',
        discount_value REAL NOT NULL DEFAULT 0,
        discount_amount REAL NOT NULL DEFAULT 0,
        subtotal_taxable REAL NOT NULL DEFAULT 0,
        cgst_amount REAL NOT NULL DEFAULT 0,
        sgst_amount REAL NOT NULL DEFAULT 0,
        total_gst REAL NOT NULL DEFAULT 0,
        round_off_amount REAL NOT NULL DEFAULT 0,
        grand_total REAL NOT NULL DEFAULT 0,
        paid_amount REAL NOT NULL DEFAULT 0,
        notes TEXT NOT NULL DEFAULT '',
        shift_id INTEGER NOT NULL DEFAULT 1,
        order_date TEXT NOT NULL,
        created_at TEXT NOT NULL,
        started_at TEXT,
        completed_at TEXT,
        updated_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_orders_date ON orders(order_date);
      CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
      CREATE INDEX IF NOT EXISTS idx_orders_plate ON orders(vehicle_plate);

      CREATE TABLE IF NOT EXISTS order_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
        service_id INTEGER REFERENCES services(id) ON DELETE SET NULL,
        service_name TEXT NOT NULL,
        category TEXT NOT NULL,
        quantity INTEGER NOT NULL DEFAULT 1,
        unit_price REAL NOT NULL,
        gst_rate REAL NOT NULL,
        taxable_amount REAL NOT NULL,
        cgst_amount REAL NOT NULL,
        sgst_amount REAL NOT NULL,
        line_total REAL NOT NULL,
        note TEXT NOT NULL DEFAULT ''
      );

      CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);

      CREATE TABLE IF NOT EXISTS payments (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
        method TEXT NOT NULL,
        amount REAL NOT NULL,
        reference TEXT NOT NULL DEFAULT '',
        tender_amount REAL,
        change_amount REAL,
        shift_id INTEGER NOT NULL DEFAULT 1,
        paid_date TEXT NOT NULL,
        paid_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_payments_order ON payments(order_id);
      CREATE INDEX IF NOT EXISTS idx_payments_date ON payments(paid_date);

      CREATE TABLE IF NOT EXISTS employees (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'Wash & Detailer',
        phone TEXT NOT NULL DEFAULT '',
        specialty TEXT NOT NULL DEFAULT '',
        is_active INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS inventory_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        sku TEXT NOT NULL DEFAULT '',
        category TEXT NOT NULL DEFAULT 'Wash Chemicals',
        unit TEXT NOT NULL DEFAULT 'Bottles',
        stock_qty REAL NOT NULL DEFAULT 0,
        reorder_level REAL NOT NULL DEFAULT 2,
        cost_per_unit REAL NOT NULL DEFAULT 0,
        selling_price REAL NOT NULL DEFAULT 0,
        supplier TEXT NOT NULL DEFAULT '',
        notes TEXT NOT NULL DEFAULT '',
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS inventory_transactions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        item_id INTEGER NOT NULL REFERENCES inventory_items(id) ON DELETE CASCADE,
        change_qty REAL NOT NULL,
        reason TEXT NOT NULL,
        employee_name TEXT NOT NULL DEFAULT '',
        note TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_inv_tx_item ON inventory_transactions(item_id);

      CREATE TABLE IF NOT EXISTS expenses (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        category TEXT NOT NULL DEFAULT 'Other',
        amount REAL NOT NULL,
        payment_method TEXT NOT NULL DEFAULT 'cash',
        paid_by TEXT NOT NULL DEFAULT '',
        note TEXT NOT NULL DEFAULT '',
        shift_id INTEGER NOT NULL DEFAULT 1,
        expense_date TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_expenses_shift ON expenses(shift_id);
      CREATE INDEX IF NOT EXISTS idx_expenses_date ON expenses(expense_date);
    `);

    // Migrate existing databases lacking shift_id, employee_id, key_tag, or inspection_tags columns
    const orderCols = this.db.prepare('PRAGMA table_info(orders)').all() as Array<{ name: string }>;
    if (!orderCols.some((c) => c.name === 'shift_id')) {
      this.db.exec('ALTER TABLE orders ADD COLUMN shift_id INTEGER NOT NULL DEFAULT 1;');
    }
    if (!orderCols.some((c) => c.name === 'employee_id')) {
      this.db.exec('ALTER TABLE orders ADD COLUMN employee_id INTEGER;');
    }
    if (!orderCols.some((c) => c.name === 'key_tag')) {
      this.db.exec("ALTER TABLE orders ADD COLUMN key_tag TEXT NOT NULL DEFAULT '';");
    }
    if (!orderCols.some((c) => c.name === 'inspection_tags')) {
      this.db.exec("ALTER TABLE orders ADD COLUMN inspection_tags TEXT NOT NULL DEFAULT '[]';");
    }
    this.db.exec('CREATE INDEX IF NOT EXISTS idx_orders_shift ON orders(shift_id);');

    const payCols = this.db.prepare('PRAGMA table_info(payments)').all() as Array<{ name: string }>;
    if (!payCols.some((c) => c.name === 'shift_id')) {
      this.db.exec('ALTER TABLE payments ADD COLUMN shift_id INTEGER NOT NULL DEFAULT 1;');
    }
    this.db.exec('CREATE INDEX IF NOT EXISTS idx_payments_shift ON payments(shift_id);');
  }

  private seedDefaults(): void {
    const upsertSetting = this.db.prepare(
      'INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)'
    );
    (Object.keys(DEFAULT_SETTINGS) as Array<keyof StudioSettings>).forEach((key) => {
      upsertSetting.run(key, String(DEFAULT_SETTINGS[key]));
    });

    const bayCountRow = this.db.prepare('SELECT COUNT(*) AS cnt FROM bays').get() as {
      cnt: number;
    };
    if (bayCountRow.cnt === 0) {
      const insertBay = this.db.prepare(
        'INSERT INTO bays (name, bay_type, sort_order, is_active) VALUES (?, ?, ?, 1)'
      );
      insertBay.run('Bay 1 — Express Wash', 'express', 1);
      insertBay.run('Bay 2 — Foam & Rinse', 'wash', 2);
      insertBay.run('Studio A — Detailing', 'detailing', 3);
      insertBay.run('Studio B — Ceramic & PPF', 'detailing', 4);
    }

    const serviceCountRow = this.db
      .prepare('SELECT COUNT(*) AS cnt FROM services')
      .get() as { cnt: number };
    if (serviceCountRow.cnt === 0) {
      const insertService = this.db.prepare(`
        INSERT INTO services (
          name, category, description, duration_mins, gst_rate,
          price_hatchback, price_sedan, price_suv, price_truck, is_active, sort_order
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
      `);

      const catalog: Array<[string, ServiceCategory, string, number, number, number, number, number, number]> = [
        ['Water Only Quick Rinse', 'Exterior Wash', 'High-pressure water jet rinse to blast dust & mud without shampoo', 15, 18, 149, 199, 249, 299],
        ['Express Pressure Wash', 'Exterior Wash', 'High-pressure rinse, wheel arch blast, and microfiber dry', 20, 18, 249, 299, 399, 499],
        ['Water + Foam Wash', 'Exterior Wash', 'High-pressure water pre-rinse + thick snow foam bath, alloy wash & dry', 30, 18, 349, 449, 549, 699],
        ['Snow Foam Exterior Wash', 'Exterior Wash', 'pH-neutral snow foam, two-bucket mitt wash, tire dressing', 35, 18, 399, 499, 649, 799],
        ['Diesel / Engine & Underbody Degreasing', 'Exterior Wash', 'Heavy-duty oil, tar & mud degreasing for underbody, wheel arches & engine bay', 35, 18, 449, 549, 699, 849],
        ['Underbody & Engine Bay Clean', 'Exterior Wash', 'Underbody jet degrease and safe engine bay dressing', 25, 18, 349, 449, 549, 649],
        ['Alloy Wheel, Tire & Tar Cleaning', 'Exterior Wash', 'Iron fallout cleaner, brake-dust scrub, tar removal & tire polish', 25, 18, 299, 349, 399, 499],
        ['Interior Vacuum & Dash Shine', 'Interior & Deep Clean', 'Deep cabin vacuum, mat wash, UV dashboard conditioning', 25, 18, 299, 349, 449, 549],
        ['AC Duct & Cabin Sanitization', 'Interior & Deep Clean', 'Anti-bacterial AC vent foam treatment & steam odor removal', 30, 18, 399, 449, 549, 649],
        ['Interior Dry Cleaning (Seats & Roof)', 'Interior & Deep Clean', 'Stain removal & foam dry clean for seats, door pads, carpets & roof', 80, 18, 999, 1249, 1599, 1999],
        ['Deep Interior Spa & Steam', 'Interior & Deep Clean', 'Upholstery shampoo, steam sanitize, roof & AC vent clean', 90, 18, 1199, 1499, 1899, 2299],
        ['Leather Seat Conditioning', 'Interior & Deep Clean', 'Gentle pH leather clean and matte nourishing balm', 45, 18, 699, 899, 1199, 1399],
        ['3-Step Paint Correction', 'Detailing & Coating', 'Clay bar decon, heavy cut, polish & swirl removal', 180, 18, 2999, 3499, 4499, 5499],
        ['9H Ceramic Coating (2-Yr)', 'Detailing & Coating', 'Single-stage polish + 9H hydrophobic ceramic layer', 360, 18, 11999, 13999, 16999, 19999],
        ['Graphene Coating (3-Yr)', 'Detailing & Coating', '2-step correction + graphene shield for deep gloss', 420, 18, 15999, 18999, 21999, 24999],
        ['Headlight Restoration', 'Detailing & Coating', 'Wet sand, optical polish, and UV clear coat seal', 40, 18, 599, 599, 699, 799],
        ['Hard Water Spot & Glass Polish', 'Detailing & Coating', 'Mineral scale removal from windshield, windows & chrome trims', 45, 18, 599, 699, 799, 949],
        ['Complete Wash + Interior', 'Combo Packages', 'Snow foam exterior wash + full interior vacuum & shine', 50, 18, 599, 749, 949, 1149],
        ['Full Wash + Underbody + Wax Polish', 'Combo Packages', 'Water + foam wash, underbody rinse, interior vacuum & glossy hand wax', 65, 18, 799, 999, 1199, 1499],
        ['Full Car Wash + Degreasing & Interior', 'Combo Packages', 'Full foam wash, chassis & engine degreasing, tar removal & complete interior clean', 75, 18, 899, 1099, 1349, 1649],
        ['Studio Signature Detail', 'Combo Packages', 'Deep interior spa + 1-step gloss polish + carnauba wax', 240, 18, 3999, 4799, 5999, 7299],
        ['Waterless Wax & Glass Coat', 'Add-Ons', 'Hydrophobic spray sealant + windshield rain repellent', 15, 18, 249, 299, 349, 449],
        ['Cabin Perfume & Microfiber', 'Add-Ons', 'Premium cabin fragrance mist & 400GSM plush towel', 5, 12, 199, 199, 199, 199],
      ];

      catalog.forEach((svc, idx) => {
        insertService.run(...svc, idx + 1);
      });

      this.db
        .prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('catalogSeedV2', '1')")
        .run();

      this.seedSampleOrders();
    } else {
      this.upgradeCatalogV2IfNeeded();
    }

    this.seedEmployeesIfNeeded();
    this.seedInventoryIfNeeded();
  }

  private seedEmployeesIfNeeded(): void {
    const flag = this.db
      .prepare("SELECT value FROM settings WHERE key = 'employeesSeedV1'")
      .get() as { value: string } | undefined;
    if (flag?.value === '1') return;

    const countRow = this.db.prepare('SELECT COUNT(*) AS cnt FROM employees').get() as {
      cnt: number;
    };
    const nowIso = new Date().toISOString();
    if (countRow.cnt === 0) {
      const insert = this.db.prepare(`
        INSERT INTO employees (name, role, phone, specialty, is_active, created_at)
        VALUES (?, ?, ?, ?, 1, ?)
      `);
      const staff: Array<[string, string, string, string]> = [
        ['Arjun', 'Senior Detailer', '9820112201', 'Ceramic & Paint Correction'],
        ['Vikram', 'Wash Supervisor', '9820112202', 'Combo & Quality Check'],
        ['Raju', 'Foam & Exterior Tech', '9820112203', 'Snow Foam & Underbody'],
        ['Sameer', 'Interior Specialist', '9820112204', 'Steam Spa & Upholstery'],
        ['Karan', 'Coating & PPF Tech', '9820112205', '9H Ceramic & Graphene'],
      ];
      for (const s of staff) {
        insert.run(...s, nowIso);
      }
    }
    this.db
      .prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('employeesSeedV1', '1')")
      .run();
  }

  private seedInventoryIfNeeded(): void {
    const flag = this.db
      .prepare("SELECT value FROM settings WHERE key = 'inventorySeedV1'")
      .get() as { value: string } | undefined;
    if (flag?.value === '1') return;

    const countRow = this.db.prepare('SELECT COUNT(*) AS cnt FROM inventory_items').get() as {
      cnt: number;
    };
    const nowIso = new Date().toISOString();
    if (countRow.cnt === 0) {
      const insertItem = this.db.prepare(`
        INSERT INTO inventory_items (
          name, sku, category, unit, stock_qty, reorder_level, cost_per_unit, selling_price, supplier, notes, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      const insertTx = this.db.prepare(`
        INSERT INTO inventory_transactions (item_id, change_qty, reason, employee_name, note, created_at)
        VALUES (?, ?, 'Restock', 'System', 'Initial opening stock', ?)
      `);

      const items: Array<[string, string, InventoryCategory, string, number, number, number, number, string, string]> = [
        ['pH-Neutral Snow Foam Shampoo (5L)', 'CHEM-SF5', 'Wash Chemicals', 'Cans', 8, 3, 1450, 0, 'AutoGlow India', '1:10 foam cannon dilution'],
        ['Heavy-Duty Degreaser & Tar Remover (5L)', 'CHEM-DG5', 'Wash Chemicals', 'Cans', 5, 2, 1650, 0, 'AutoGlow India', 'For diesel/underbody & engine bays'],
        ['Interior All-Purpose Cleaner (1L)', 'CHEM-APC1', 'Wash Chemicals', 'Bottles', 10, 4, 480, 0, 'CarPro Distributors', 'Safe on fabric & dash'],
        ['9H Ceramic Coating Kit (50ml)', 'COAT-9H50', 'Detailing & Coatings', 'Kits', 2, 3, 3200, 0, 'CrystalShield', 'Low stock — reorder soon'],
        ['Graphene Coating Pro Kit (50ml)', 'COAT-GR50', 'Detailing & Coatings', 'Kits', 4, 2, 4600, 0, 'CrystalShield', '3-year protection kit'],
        ['Rubbing Compound & Polish Set (1L)', 'DET-POL1', 'Detailing & Coatings', 'Bottles', 6, 2, 1350, 0, 'Menzerna India', '3-step paint correction'],
        ['400GSM Microfiber Towels', 'PAD-MF400', 'Microfiber & Pads', 'Pcs', 45, 15, 95, 199, 'MicroWeave Pune', 'Used in bays & retail sale'],
        ['Foam Polishing & Cutting Pads (5")', 'PAD-5IN', 'Microfiber & Pads', 'Pcs', 14, 6, 320, 0, 'Menzerna India', 'DA polisher pads'],
        ['Hydrophobic Glass & Wax Spray (500ml)', 'ADD-WAX500', 'Retail & Add-Ons', 'Bottles', 11, 4, 240, 499, 'AutoGlow India', 'Retail or express add-on'],
        ['Premium Cabin Perfume Mist', 'ADD-PERF', 'Retail & Add-Ons', 'Pcs', 18, 6, 90, 199, 'FreshDrive', 'Sold at checkout counter'],
      ];

      for (const item of items) {
        const res = insertItem.run(...item, nowIso);
        insertTx.run(Number(res.lastInsertRowid), item[4], nowIso);
      }
    }
    this.db
      .prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('inventorySeedV1', '1')")
      .run();
  }

  private upgradeCatalogV2IfNeeded(): void {
    const flag = this.db
      .prepare("SELECT value FROM settings WHERE key = 'catalogSeedV2'")
      .get() as { value: string } | undefined;
    if (flag?.value === '1') return;

    const additions: Array<[string, ServiceCategory, string, number, number, number, number, number, number]> = [
      ['Water Only Quick Rinse', 'Exterior Wash', 'High-pressure water jet rinse to blast dust & mud without shampoo', 15, 18, 149, 199, 249, 299],
      ['Water + Foam Wash', 'Exterior Wash', 'High-pressure water pre-rinse + thick snow foam bath, alloy wash & dry', 30, 18, 349, 449, 549, 699],
      ['Diesel / Engine & Underbody Degreasing', 'Exterior Wash', 'Heavy-duty oil, tar & mud degreasing for underbody, wheel arches & engine bay', 35, 18, 449, 549, 699, 849],
      ['Alloy Wheel, Tire & Tar Cleaning', 'Exterior Wash', 'Iron fallout cleaner, brake-dust scrub, tar removal & tire polish', 25, 18, 299, 349, 399, 499],
      ['AC Duct & Cabin Sanitization', 'Interior & Deep Clean', 'Anti-bacterial AC vent foam treatment & steam odor removal', 30, 18, 399, 449, 549, 649],
      ['Interior Dry Cleaning (Seats & Roof)', 'Interior & Deep Clean', 'Stain removal & foam dry clean for seats, door pads, carpets & roof', 80, 18, 999, 1249, 1599, 1999],
      ['Hard Water Spot & Glass Polish', 'Detailing & Coating', 'Mineral scale removal from windshield, windows & chrome trims', 45, 18, 599, 699, 799, 949],
      ['Full Wash + Underbody + Wax Polish', 'Combo Packages', 'Water + foam wash, underbody rinse, interior vacuum & glossy hand wax', 65, 18, 799, 999, 1199, 1499],
      ['Full Car Wash + Degreasing & Interior', 'Combo Packages', 'Full foam wash, chassis & engine degreasing, tar removal & complete interior clean', 75, 18, 899, 1099, 1349, 1649],
    ];

    const existsStmt = this.db.prepare(
      'SELECT 1 FROM services WHERE LOWER(name) = LOWER(?) LIMIT 1'
    );
    const maxOrderRow = this.db
      .prepare('SELECT COALESCE(MAX(sort_order), 0) AS m FROM services')
      .get() as { m: number };
    let nextOrder = maxOrderRow.m + 1;

    const insertService = this.db.prepare(`
      INSERT INTO services (
        name, category, description, duration_mins, gst_rate,
        price_hatchback, price_sedan, price_suv, price_truck, is_active, sort_order
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
    `);

    this.withTransaction(() => {
      for (const svc of additions) {
        if (!existsStmt.get(svc[0])) {
          insertService.run(...svc, nextOrder++);
        }
      }
      this.db
        .prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('catalogSeedV2', '1')")
        .run();
    });
  }

  private seedSampleOrders(): void {
    const orderCount = this.db.prepare('SELECT COUNT(*) AS cnt FROM orders').get() as {
      cnt: number;
    };
    if (orderCount.cnt > 0) return;

    const services = this.listServices();
    const bays = this.listBays();
    const findSvc = (namePart: string) =>
      services.find((s) => s.name.toLowerCase().includes(namePart.toLowerCase()));

    const comboSvc = findSvc('Complete Wash');
    const foamSvc = findSvc('Snow Foam');
    const waxSvc = findSvc('Waterless Wax');
    const steamSvc = findSvc('Deep Interior Spa');
    const expressSvc = findSvc('Express Pressure');

    if (expressSvc) {
      this.createOrder({
        customerName: 'Rohan Deshmukh',
        customerPhone: '9823011223',
        vehicleType: 'hatchback',
        vehiclePlate: 'MH-12-PQ-3341',
        vehicleModel: 'Maruti Swift',
        bayId: bays[0]?.id ?? null,
        technicianName: 'Arjun',
        status: 'completed',
        notes: 'Morning rush quick wash',
        items: [
          {
            serviceId: expressSvc.id,
            serviceName: expressSvc.name,
            category: expressSvc.category,
            quantity: 1,
            unitPrice: expressSvc.priceHatchback,
            gstRate: expressSvc.gstRate,
          },
        ],
        payments: [{ method: 'upi', amount: 293.82, reference: 'UPI-409182' }],
      });
    }

    if (comboSvc) {
      this.createOrder({
        customerName: 'Ananya Kulkarni',
        customerPhone: '9765409876',
        vehicleType: 'suv',
        vehiclePlate: 'MH-12-TR-4821',
        vehicleModel: 'Hyundai Creta',
        bayId: null,
        technicianName: 'Vikram',
        status: 'ready',
        notes: 'Customer picking up at 6 PM',
        items: [
          {
            serviceId: comboSvc.id,
            serviceName: comboSvc.name,
            category: comboSvc.category,
            quantity: 1,
            unitPrice: comboSvc.priceSuv,
            gstRate: comboSvc.gstRate,
          },
        ],
      });
    }

    if (foamSvc && waxSvc) {
      this.createOrder({
        customerName: 'Siddharth Joshi',
        customerPhone: '9922088776',
        vehicleType: 'sedan',
        vehiclePlate: 'MH-14-CD-9012',
        vehicleModel: 'Honda City',
        bayId: bays[1]?.id ?? null,
        technicianName: 'Raju',
        status: 'washing',
        notes: 'Extra mud on wheel arches',
        items: [
          {
            serviceId: foamSvc.id,
            serviceName: foamSvc.name,
            category: foamSvc.category,
            quantity: 1,
            unitPrice: foamSvc.priceSedan,
            gstRate: foamSvc.gstRate,
          },
          {
            serviceId: waxSvc.id,
            serviceName: waxSvc.name,
            category: waxSvc.category,
            quantity: 1,
            unitPrice: waxSvc.priceSedan,
            gstRate: waxSvc.gstRate,
          },
        ],
        payments: [{ method: 'cash', amount: 941.64, tenderAmount: 1000, changeAmount: 58.36 }],
      });
    }

    if (steamSvc) {
      this.createOrder({
        customerName: 'Meera Nair',
        customerPhone: '9819934512',
        vehicleType: 'suv',
        vehiclePlate: 'MH-01-XY-7710',
        vehicleModel: 'Tata Nexon',
        bayId: bays[2]?.id ?? null,
        technicianName: 'Sameer',
        status: 'waiting',
        notes: 'Coffee spill on rear seat',
        items: [
          {
            serviceId: steamSvc.id,
            serviceName: steamSvc.name,
            category: steamSvc.category,
            quantity: 1,
            unitPrice: steamSvc.priceSuv,
            gstRate: steamSvc.gstRate,
          },
        ],
      });
    }
  }

  getSettings(): StudioSettings {
    const rows = this.db.prepare('SELECT key, value FROM settings').all() as Array<{
      key: string;
      value: string;
    }>;
    const map = new Map(rows.map((r) => [r.key, r.value]));
    return {
      businessName: map.get('businessName') ?? DEFAULT_SETTINGS.businessName,
      tagline: map.get('tagline') ?? DEFAULT_SETTINGS.tagline,
      address: map.get('address') ?? DEFAULT_SETTINGS.address,
      phone: map.get('phone') ?? DEFAULT_SETTINGS.phone,
      gstin: map.get('gstin') ?? DEFAULT_SETTINGS.gstin,
      upiId: map.get('upiId') ?? DEFAULT_SETTINGS.upiId,
      invoicePrefix: map.get('invoicePrefix') ?? DEFAULT_SETTINGS.invoicePrefix,
      gstEnabled: map.get('gstEnabled') !== 'false',
      taxMode: (map.get('taxMode') as TaxMode) || DEFAULT_SETTINGS.taxMode,
      autoRoundOff: map.get('autoRoundOff') === 'true',
      receiptFooter: map.get('receiptFooter') ?? DEFAULT_SETTINGS.receiptFooter,
      nextInvoiceSeq: Number(map.get('nextInvoiceSeq') ?? DEFAULT_SETTINGS.nextInvoiceSeq),
      nextTicketSeq: Number(map.get('nextTicketSeq') ?? DEFAULT_SETTINGS.nextTicketSeq),
      currentShiftId: Number(map.get('currentShiftId') ?? DEFAULT_SETTINGS.currentShiftId),
      currentShiftStartedAt:
        map.get('currentShiftStartedAt') ?? DEFAULT_SETTINGS.currentShiftStartedAt,
    };
  }

  updateSettings(partial: Partial<StudioSettings>): StudioSettings {
    const upsert = this.db.prepare(
      'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
    );
    this.withTransaction(() => {
      (Object.keys(partial) as Array<keyof StudioSettings>).forEach((key) => {
        const val = partial[key];
        if (val !== undefined) {
          upsert.run(key, String(val));
        }
      });
    });
    return this.getSettings();
  }

  listBays(): WashBay[] {
    const rows = this.db
      .prepare('SELECT id, name, bay_type, sort_order, is_active FROM bays ORDER BY sort_order ASC, id ASC')
      .all() as Array<{
      id: number;
      name: string;
      bay_type: 'wash' | 'detailing' | 'express';
      sort_order: number;
      is_active: number;
    }>;
    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      bayType: r.bay_type,
      sortOrder: r.sort_order,
      isActive: r.is_active === 1,
    }));
  }

  saveBay(input: BaySaveInput): WashBay {
    if (input.id) {
      this.db
        .prepare('UPDATE bays SET name = ?, bay_type = ?, sort_order = ?, is_active = ? WHERE id = ?')
        .run(input.name.trim(), input.bayType, input.sortOrder, input.isActive ? 1 : 0, input.id);
      return this.listBays().find((b) => b.id === input.id)!;
    }
    const res = this.db
      .prepare('INSERT INTO bays (name, bay_type, sort_order, is_active) VALUES (?, ?, ?, ?)')
      .run(input.name.trim(), input.bayType, input.sortOrder, input.isActive ? 1 : 0);
    const id = Number(res.lastInsertRowid);
    return this.listBays().find((b) => b.id === id)!;
  }

  listServices(includeInactive = false): ServiceItem[] {
    const sql = includeInactive
      ? 'SELECT * FROM services ORDER BY sort_order ASC, id ASC'
      : 'SELECT * FROM services WHERE is_active = 1 ORDER BY sort_order ASC, id ASC';
    const rows = this.db.prepare(sql).all() as Array<{
      id: number;
      name: string;
      category: ServiceCategory;
      description: string;
      duration_mins: number;
      gst_rate: number;
      price_hatchback: number;
      price_sedan: number;
      price_suv: number;
      price_truck: number;
      is_active: number;
      sort_order: number;
    }>;
    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      category: r.category,
      description: r.description,
      durationMins: r.duration_mins,
      gstRate: r.gst_rate,
      priceHatchback: r.price_hatchback,
      priceSedan: r.price_sedan,
      priceSuv: r.price_suv,
      priceTruck: r.price_truck,
      isActive: r.is_active === 1,
      sortOrder: r.sort_order,
    }));
  }

  saveService(input: ServiceSaveInput): ServiceItem {
    if (input.id) {
      this.db
        .prepare(`
          UPDATE services SET
            name = ?, category = ?, description = ?, duration_mins = ?, gst_rate = ?,
            price_hatchback = ?, price_sedan = ?, price_suv = ?, price_truck = ?,
            is_active = ?, sort_order = ?
          WHERE id = ?
        `)
        .run(
          input.name.trim(),
          input.category,
          input.description.trim(),
          Math.max(1, Math.round(input.durationMins)),
          Math.max(0, Number(input.gstRate)),
          Math.max(0, Number(input.priceHatchback)),
          Math.max(0, Number(input.priceSedan)),
          Math.max(0, Number(input.priceSuv)),
          Math.max(0, Number(input.priceTruck)),
          input.isActive ? 1 : 0,
          input.sortOrder ?? 0,
          input.id
        );
      return this.listServices(true).find((s) => s.id === input.id)!;
    }

    const maxRow = this.db
      .prepare('SELECT COALESCE(MAX(sort_order), 0) AS max_order FROM services')
      .get() as { max_order: number };
    const sortOrder = input.sortOrder ?? maxRow.max_order + 1;

    const res = this.db
      .prepare(`
        INSERT INTO services (
          name, category, description, duration_mins, gst_rate,
          price_hatchback, price_sedan, price_suv, price_truck, is_active, sort_order
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        input.name.trim(),
        input.category,
        input.description.trim(),
        Math.max(1, Math.round(input.durationMins)),
        Math.max(0, Number(input.gstRate)),
        Math.max(0, Number(input.priceHatchback)),
        Math.max(0, Number(input.priceSedan)),
        Math.max(0, Number(input.priceSuv)),
        Math.max(0, Number(input.priceTruck)),
        input.isActive ? 1 : 0,
        sortOrder
      );
    const id = Number(res.lastInsertRowid);
    return this.listServices(true).find((s) => s.id === id)!;
  }

  deleteService(id: number): void {
    const usedRow = this.db
      .prepare('SELECT COUNT(*) AS cnt FROM order_items WHERE service_id = ?')
      .get(id) as { cnt: number };
    if (usedRow.cnt > 0) {
      this.db.prepare('UPDATE services SET is_active = 0 WHERE id = ?').run(id);
    } else {
      this.db.prepare('DELETE FROM services WHERE id = ?').run(id);
    }
  }

  listEmployees(includeInactive = false): EmployeeRecord[] {
    const today = getLocalDateString();
    const sql = includeInactive
      ? 'SELECT * FROM employees ORDER BY is_active DESC, name ASC'
      : 'SELECT * FROM employees WHERE is_active = 1 ORDER BY name ASC';
    const rows = this.db.prepare(sql).all() as Array<{
      id: number;
      name: string;
      role: string;
      phone: string;
      specialty: string;
      is_active: number;
      created_at: string;
    }>;

    const activeRows = this.db
      .prepare(`
        SELECT employee_id, LOWER(technician_name) AS tech_key, COUNT(*) AS cnt
        FROM orders
        WHERE status IN ('waiting', 'washing', 'detailing', 'ready')
        GROUP BY employee_id, LOWER(technician_name)
      `)
      .all() as Array<{ employee_id: number | null; tech_key: string; cnt: number }>;

    const doneTodayRows = this.db
      .prepare(`
        SELECT employee_id, LOWER(technician_name) AS tech_key, COUNT(*) AS cnt
        FROM orders
        WHERE order_date = ? AND status = 'completed'
        GROUP BY employee_id, LOWER(technician_name)
      `)
      .all(today) as Array<{ employee_id: number | null; tech_key: string; cnt: number }>;

    return rows.map((r) => {
      const nameKey = r.name.trim().toLowerCase();
      const activeJobsCount = activeRows
        .filter((a) => (a.employee_id !== null ? a.employee_id === r.id : a.tech_key === nameKey))
        .reduce((sum, a) => sum + a.cnt, 0);
      const completedTodayCount = doneTodayRows
        .filter((a) => (a.employee_id !== null ? a.employee_id === r.id : a.tech_key === nameKey))
        .reduce((sum, a) => sum + a.cnt, 0);

      return {
        id: r.id,
        name: r.name,
        role: r.role,
        phone: r.phone,
        specialty: r.specialty,
        isActive: r.is_active === 1,
        activeJobsCount,
        completedTodayCount,
        createdAt: r.created_at,
      };
    });
  }

  saveEmployee(input: EmployeeSaveInput): EmployeeRecord {
    const name = input.name.trim();
    if (!name) throw new Error('Employee name is required.');

    if (input.id) {
      this.db
        .prepare(`
          UPDATE employees
          SET name = ?, role = ?, phone = ?, specialty = ?, is_active = ?
          WHERE id = ?
        `)
        .run(
          name,
          input.role.trim() || 'Wash & Detailer',
          input.phone.trim(),
          input.specialty.trim(),
          input.isActive ? 1 : 0,
          input.id
        );
      return this.listEmployees(true).find((e) => e.id === input.id)!;
    }

    const res = this.db
      .prepare(`
        INSERT INTO employees (name, role, phone, specialty, is_active, created_at)
        VALUES (?, ?, ?, ?, ?, ?)
      `)
      .run(
        name,
        input.role.trim() || 'Wash & Detailer',
        input.phone.trim(),
        input.specialty.trim(),
        input.isActive ? 1 : 0,
        new Date().toISOString()
      );
    const id = Number(res.lastInsertRowid);
    return this.listEmployees(true).find((e) => e.id === id)!;
  }

  deleteEmployee(id: number): void {
    const usedRow = this.db
      .prepare('SELECT COUNT(*) AS cnt FROM orders WHERE employee_id = ?')
      .get(id) as { cnt: number };
    if (usedRow.cnt > 0) {
      this.db.prepare('UPDATE employees SET is_active = 0 WHERE id = ?').run(id);
    } else {
      this.db.prepare('DELETE FROM employees WHERE id = ?').run(id);
    }
  }

  listInventory(): InventoryItem[] {
    const rows = this.db
      .prepare('SELECT * FROM inventory_items ORDER BY category ASC, name ASC')
      .all() as Array<{
      id: number;
      name: string;
      sku: string;
      category: InventoryCategory;
      unit: string;
      stock_qty: number;
      reorder_level: number;
      cost_per_unit: number;
      selling_price: number;
      supplier: string;
      notes: string;
      updated_at: string;
    }>;

    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      sku: r.sku,
      category: r.category,
      unit: r.unit,
      stockQty: r.stock_qty,
      reorderLevel: r.reorder_level,
      costPerUnit: r.cost_per_unit,
      sellingPrice: r.selling_price,
      supplier: r.supplier,
      notes: r.notes,
      updatedAt: r.updated_at,
    }));
  }

  saveInventoryItem(input: InventorySaveInput): InventoryItem {
    const name = input.name.trim();
    if (!name) throw new Error('Inventory item name is required.');
    const nowIso = new Date().toISOString();

    if (input.id) {
      this.db
        .prepare(`
          UPDATE inventory_items
          SET name = ?, sku = ?, category = ?, unit = ?, stock_qty = ?, reorder_level = ?,
              cost_per_unit = ?, selling_price = ?, supplier = ?, notes = ?, updated_at = ?
          WHERE id = ?
        `)
        .run(
          name,
          input.sku.trim().toUpperCase(),
          input.category,
          input.unit.trim() || 'Pcs',
          Math.max(0, Number(input.stockQty) || 0),
          Math.max(0, Number(input.reorderLevel) || 0),
          Math.max(0, Number(input.costPerUnit) || 0),
          Math.max(0, Number(input.sellingPrice) || 0),
          input.supplier.trim(),
          input.notes.trim(),
          nowIso,
          input.id
        );
      return this.listInventory().find((i) => i.id === input.id)!;
    }

    return this.withTransaction(() => {
      const openingQty = Math.max(0, Number(input.stockQty) || 0);
      const res = this.db
        .prepare(`
          INSERT INTO inventory_items (
            name, sku, category, unit, stock_qty, reorder_level, cost_per_unit, selling_price, supplier, notes, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `)
        .run(
          name,
          input.sku.trim().toUpperCase(),
          input.category,
          input.unit.trim() || 'Pcs',
          openingQty,
          Math.max(0, Number(input.reorderLevel) || 0),
          Math.max(0, Number(input.costPerUnit) || 0),
          Math.max(0, Number(input.sellingPrice) || 0),
          input.supplier.trim(),
          input.notes.trim(),
          nowIso
        );
      const id = Number(res.lastInsertRowid);
      if (openingQty > 0) {
        this.db
          .prepare(`
            INSERT INTO inventory_transactions (item_id, change_qty, reason, employee_name, note, created_at)
            VALUES (?, ?, 'Restock', 'Opening Stock', 'Added to inventory', ?)
          `)
          .run(id, openingQty, nowIso);
      }
      return this.listInventory().find((i) => i.id === id)!;
    });
  }

  adjustInventoryStock(input: InventoryAdjustmentInput): InventoryItem {
    if (!input.changeQty || Number.isNaN(input.changeQty)) {
      throw new Error('Stock adjustment quantity must be non-zero.');
    }
    return this.withTransaction(() => {
      const current = this.db
        .prepare('SELECT stock_qty FROM inventory_items WHERE id = ?')
        .get(input.itemId) as { stock_qty: number } | undefined;
      if (!current) {
        throw new Error(`Inventory item #${input.itemId} not found.`);
      }

      const nextQty = Math.max(0, round2(current.stock_qty + input.changeQty));
      const actualChange = round2(nextQty - current.stock_qty);
      const nowIso = new Date().toISOString();

      this.db
        .prepare('UPDATE inventory_items SET stock_qty = ?, updated_at = ? WHERE id = ?')
        .run(nextQty, nowIso, input.itemId);

      this.db
        .prepare(`
          INSERT INTO inventory_transactions (item_id, change_qty, reason, employee_name, note, created_at)
          VALUES (?, ?, ?, ?, ?, ?)
        `)
        .run(
          input.itemId,
          actualChange,
          input.reason,
          (input.employeeName ?? '').trim(),
          (input.note ?? '').trim(),
          nowIso
        );

      return this.listInventory().find((i) => i.id === input.itemId)!;
    });
  }

  deleteInventoryItem(id: number): void {
    this.db.prepare('DELETE FROM inventory_items WHERE id = ?').run(id);
  }

  listInventoryTransactions(limit = 50): InventoryTransactionRecord[] {
    const rows = this.db
      .prepare(`
        SELECT t.*, i.name AS item_name, i.unit AS unit
        FROM inventory_transactions t
        JOIN inventory_items i ON i.id = t.item_id
        ORDER BY t.id DESC
        LIMIT ?
      `)
      .all(Math.max(1, Math.min(200, limit))) as Array<{
      id: number;
      item_id: number;
      item_name: string;
      unit: string;
      change_qty: number;
      reason: string;
      employee_name: string;
      note: string;
      created_at: string;
    }>;

    return rows.map((r) => ({
      id: r.id,
      itemId: r.item_id,
      itemName: r.item_name,
      unit: r.unit,
      changeQty: r.change_qty,
      reason: r.reason,
      employeeName: r.employee_name,
      note: r.note,
      createdAt: r.created_at,
    }));
  }

  searchCustomers(query: string): CustomerRecord[] {
    const trimmed = query.trim();
    const sql = trimmed
      ? `SELECT * FROM customers
         WHERE UPPER(vehicle_plate) LIKE UPPER(?) OR phone LIKE ? OR LOWER(name) LIKE LOWER(?) OR LOWER(vehicle_model) LIKE LOWER(?)
         ORDER BY visit_count DESC, updated_at DESC LIMIT 40`
      : 'SELECT * FROM customers ORDER BY visit_count DESC, updated_at DESC LIMIT 200';

    const pattern = `%${trimmed}%`;
    const rows = (
      trimmed
        ? this.db.prepare(sql).all(pattern, pattern, pattern, pattern)
        : this.db.prepare(sql).all()
    ) as Array<{
      id: number;
      name: string;
      phone: string;
      vehicle_plate: string;
      vehicle_type: VehicleType;
      vehicle_model: string;
      notes: string;
      visit_count: number;
      total_spent: number;
      created_at: string;
      updated_at: string;
    }>;

    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      phone: r.phone,
      vehiclePlate: r.vehicle_plate,
      vehicleType: r.vehicle_type,
      vehicleModel: r.vehicle_model,
      notes: r.notes,
      visitCount: r.visit_count,
      totalSpent: r.total_spent,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    }));
  }

  saveCustomer(input: CustomerSaveInput): CustomerRecord {
    const name = input.name.trim();
    if (!name) throw new Error('Customer name is required.');
    const nowIso = new Date().toISOString();
    const plate = input.vehiclePlate.trim().toUpperCase();
    const phone = input.phone.trim();
    const model = input.vehicleModel.trim();
    const notes = input.notes.trim();

    if (input.id) {
      this.db
        .prepare(`
          UPDATE customers
          SET name = ?, phone = ?, vehicle_plate = ?, vehicle_type = ?, vehicle_model = ?, notes = ?, updated_at = ?
          WHERE id = ?
        `)
        .run(name, phone, plate, input.vehicleType, model, notes, nowIso, input.id);
      return this.searchCustomers('').find((c) => c.id === input.id)!;
    }

    const res = this.db
      .prepare(`
        INSERT INTO customers (
          name, phone, vehicle_plate, vehicle_type, vehicle_model, notes, visit_count, total_spent, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, 0, 0, ?, ?)
      `)
      .run(name, phone, plate, input.vehicleType, model, notes, nowIso, nowIso);
    const id = Number(res.lastInsertRowid);
    return this.searchCustomers('').find((c) => c.id === id)!;
  }

  listExpenses(filter: { shiftId?: number; date?: string } = {}): ExpenseRecord[] {
    const clauses: string[] = [];
    const params: Array<string | number> = [];
    if (filter.shiftId !== undefined) {
      clauses.push('shift_id = ?');
      params.push(filter.shiftId);
    }
    if (filter.date) {
      clauses.push('expense_date = ?');
      params.push(filter.date);
    }
    const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
    const rows = this.db
      .prepare(`SELECT * FROM expenses ${whereSql} ORDER BY id DESC LIMIT 200`)
      .all(...params) as Array<{
      id: number;
      title: string;
      category: ExpenseCategory;
      amount: number;
      payment_method: PaymentMethod;
      paid_by: string;
      note: string;
      shift_id: number;
      expense_date: string;
      created_at: string;
    }>;

    return rows.map((r) => ({
      id: r.id,
      title: r.title,
      category: r.category,
      amount: r.amount,
      paymentMethod: r.payment_method,
      paidBy: r.paid_by,
      note: r.note,
      shiftId: r.shift_id,
      expenseDate: r.expense_date,
      createdAt: r.created_at,
    }));
  }

  addExpense(input: ExpenseCreateInput): ExpenseRecord {
    const title = input.title.trim();
    if (!title) throw new Error('Expense title is required.');
    const amount = round2(Math.max(0, Number(input.amount) || 0));
    if (amount <= 0) throw new Error('Expense amount must be greater than 0.');

    const settings = this.getSettings();
    const now = new Date();
    const res = this.db
      .prepare(`
        INSERT INTO expenses (
          title, category, amount, payment_method, paid_by, note, shift_id, expense_date, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        title,
        input.category,
        amount,
        input.paymentMethod,
        (input.paidBy ?? '').trim(),
        (input.note ?? '').trim(),
        settings.currentShiftId,
        getLocalDateString(now),
        now.toISOString()
      );
    const id = Number(res.lastInsertRowid);
    return this.listExpenses({ shiftId: settings.currentShiftId }).find((e) => e.id === id)!;
  }

  deleteExpense(id: number): void {
    this.db.prepare('DELETE FROM expenses WHERE id = ?').run(id);
  }

  private upsertCustomerForOrder(input: CreateOrderInput, nowIso: string): number | null {
    const plate = input.vehiclePlate.trim().toUpperCase();
    const phone = (input.customerPhone ?? '').trim();
    const name = input.customerName.trim() || 'Walk-in Customer';
    const model = (input.vehicleModel ?? '').trim();

    if (!plate && !phone && name === 'Walk-in Customer') {
      return null;
    }

    let existing: { id: number } | undefined;
    if (plate && plate !== 'WALK-IN') {
      existing = this.db
        .prepare('SELECT id FROM customers WHERE UPPER(vehicle_plate) = UPPER(?) LIMIT 1')
        .get(plate) as { id: number } | undefined;
    }
    if (!existing && phone) {
      existing = this.db
        .prepare('SELECT id FROM customers WHERE phone = ? LIMIT 1')
        .get(phone) as { id: number } | undefined;
    }

    if (existing) {
      this.db
        .prepare(`
          UPDATE customers
          SET name = ?, phone = COALESCE(NULLIF(?, ''), phone),
              vehicle_plate = COALESCE(NULLIF(?, ''), vehicle_plate),
              vehicle_type = ?, vehicle_model = COALESCE(NULLIF(?, ''), vehicle_model),
              visit_count = visit_count + 1, updated_at = ?
          WHERE id = ?
        `)
        .run(name, phone, plate, input.vehicleType, model, nowIso, existing.id);
      return existing.id;
    }

    const res = this.db
      .prepare(`
        INSERT INTO customers (
          name, phone, vehicle_plate, vehicle_type, vehicle_model, notes, visit_count, total_spent, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, '', 1, 0, ?, ?)
      `)
      .run(name, phone, plate, input.vehicleType, model, nowIso, nowIso);
    return Number(res.lastInsertRowid);
  }

  private nextSequence(key: 'nextTicketSeq' | 'nextInvoiceSeq'): number {
    const row = this.db.prepare('SELECT value FROM settings WHERE key = ?').get(key) as
      | { value: string }
      | undefined;
    const current = Number(row?.value ?? (key === 'nextTicketSeq' ? 1001 : 1));
    this.db
      .prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
      .run(key, String(current + 1));
    return current;
  }

  private parseInspectionTags(raw: string | null | undefined): string[] {
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.map(String) : [];
    } catch {
      return [];
    }
  }

  createOrder(input: CreateOrderInput): OrderRecord {
    if (!input.items || input.items.length === 0) {
      throw new Error('Cannot create an order without at least one service or item.');
    }

    return this.withTransaction(() => {
      const settings = this.getSettings();
      const now = new Date();
      const nowIso = now.toISOString();
      const orderDate = getLocalDateString(now);

      const gstEnabled = input.gstEnabled ?? settings.gstEnabled;
      const taxMode = input.taxMode ?? settings.taxMode;
      const discountType = input.discountType ?? 'flat';
      const discountValue = Math.max(0, Number(input.discountValue ?? 0));
      const calc = calculateOrderTotals({
        items: input.items,
        taxMode,
        gstEnabled,
        discountType,
        discountValue,
        autoRoundOff: settings.autoRoundOff,
      });

      const ticketSeq = this.nextSequence('nextTicketSeq');
      const ticketNumber = `JOB-${ticketSeq}`;
      const status: JobStatus = input.status ?? 'waiting';

      const paymentsInput = (input.payments ?? []).filter((p) => p.amount > 0);
      const paidAmount = round2(paymentsInput.reduce((sum, p) => sum + p.amount, 0));

      let paymentStatus: PaymentStatus = 'unpaid';
      let invoiceNumber: string | null = null;
      if (paidAmount > 0) {
        paymentStatus = paidAmount >= calc.grandTotal - 0.01 ? 'paid' : 'partial';
        const invSeq = this.nextSequence('nextInvoiceSeq');
        invoiceNumber = `${settings.invoicePrefix}/${String(invSeq).padStart(4, '0')}`;
      }

      const customerId = this.upsertCustomerForOrder(input, nowIso);
      const startedAt = status === 'washing' || status === 'detailing' ? nowIso : null;
      const completedAt = status === 'completed' ? nowIso : null;

      const plate = input.vehiclePlate.trim().toUpperCase() || 'WALK-IN';
      const customerName = input.customerName.trim() || 'Walk-in Customer';
      let employeeId: number | null = input.employeeId ?? null;
      let technicianName = (input.technicianName ?? '').trim();
      if (employeeId !== null) {
        const emp = this.db
          .prepare('SELECT name FROM employees WHERE id = ?')
          .get(employeeId) as { name: string } | undefined;
        if (emp) {
          technicianName = emp.name;
        }
      } else if (technicianName) {
        const emp = this.db
          .prepare('SELECT id FROM employees WHERE LOWER(name) = LOWER(?) LIMIT 1')
          .get(technicianName) as { id: number } | undefined;
        if (emp) employeeId = emp.id;
      }

      const orderRes = this.db
        .prepare(`
          INSERT INTO orders (
            ticket_number, invoice_number, customer_id, customer_name, customer_phone,
            vehicle_type, vehicle_plate, vehicle_model, bay_id, employee_id, technician_name,
            status, payment_status, tax_mode, discount_type, discount_value, discount_amount,
            subtotal_taxable, cgst_amount, sgst_amount, total_gst, round_off_amount,
            grand_total, paid_amount, key_tag, inspection_tags, notes, shift_id, order_date,
            created_at, started_at, completed_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `)
        .run(
          ticketNumber,
          invoiceNumber,
          customerId,
          customerName,
          (input.customerPhone ?? '').trim(),
          input.vehicleType,
          plate,
          (input.vehicleModel ?? '').trim(),
          input.bayId ?? null,
          employeeId,
          technicianName,
          status,
          paymentStatus,
          taxMode,
          discountType,
          discountValue,
          calc.discountAmount,
          calc.subtotalTaxable,
          calc.cgstAmount,
          calc.sgstAmount,
          calc.totalGst,
          calc.roundOffAmount,
          calc.grandTotal,
          paidAmount,
          (input.keyTag ?? '').trim().toUpperCase(),
          JSON.stringify(input.inspectionTags ?? []),
          (input.notes ?? '').trim(),
          settings.currentShiftId,
          orderDate,
          nowIso,
          startedAt,
          completedAt,
          nowIso
        );

      const orderId = Number(orderRes.lastInsertRowid);

      const insertItem = this.db.prepare(`
        INSERT INTO order_items (
          order_id, service_id, service_name, category, quantity, unit_price, gst_rate,
          taxable_amount, cgst_amount, sgst_amount, line_total, note
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (const item of calc.items) {
        insertItem.run(
          orderId,
          item.serviceId ?? null,
          item.serviceName,
          item.category,
          item.quantity,
          item.unitPrice,
          item.gstRate,
          item.taxableAmount,
          item.cgstAmount,
          item.sgstAmount,
          item.lineTotal,
          (item.note ?? '').trim()
        );
      }

      if (paymentsInput.length > 0) {
        const insertPay = this.db.prepare(`
          INSERT INTO payments (
            order_id, method, amount, reference, tender_amount, change_amount, shift_id, paid_date, paid_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);
        for (const p of paymentsInput) {
          insertPay.run(
            orderId,
            p.method,
            round2(p.amount),
            (p.reference ?? '').trim(),
            p.tenderAmount ?? null,
            p.changeAmount ?? null,
            settings.currentShiftId,
            orderDate,
            nowIso
          );
        }
        if (customerId) {
          this.db
            .prepare('UPDATE customers SET total_spent = total_spent + ?, updated_at = ? WHERE id = ?')
            .run(paidAmount, nowIso, customerId);
        }
      }

      return this.getOrderById(orderId)!;
    });
  }

  updateOrderJob(input: UpdateOrderJobInput): OrderRecord {
    return this.withTransaction(() => {
      const existing = this.getOrderById(input.orderId);
      if (!existing) {
        throw new Error(`Order #${input.orderId} not found.`);
      }

      const nowIso = new Date().toISOString();
      const nextStatus = input.status ?? existing.status;
      const nextBayId = input.bayId !== undefined ? input.bayId : existing.bayId;
      let nextEmployeeId =
        input.employeeId !== undefined ? input.employeeId : existing.employeeId;
      let nextTech =
        input.technicianName !== undefined ? input.technicianName.trim() : existing.technicianName;

      if (input.employeeId !== undefined) {
        if (input.employeeId === null) {
          nextEmployeeId = null;
          if (input.technicianName === undefined) nextTech = '';
        } else {
          const emp = this.db
            .prepare('SELECT name FROM employees WHERE id = ?')
            .get(input.employeeId) as { name: string } | undefined;
          if (emp && input.technicianName === undefined) {
            nextTech = emp.name;
          }
        }
      } else if (input.technicianName !== undefined && nextTech) {
        const emp = this.db
          .prepare('SELECT id FROM employees WHERE LOWER(name) = LOWER(?) LIMIT 1')
          .get(nextTech) as { id: number } | undefined;
        nextEmployeeId = emp?.id ?? null;
      }

      const nextNotes = input.notes !== undefined ? input.notes.trim() : existing.notes;

      let startedAt = existing.startedAt;
      if (!startedAt && (nextStatus === 'washing' || nextStatus === 'detailing')) {
        startedAt = nowIso;
      }
      let completedAt = existing.completedAt;
      if (!completedAt && nextStatus === 'completed') {
        completedAt = nowIso;
      }

      this.db
        .prepare(`
          UPDATE orders
          SET status = ?, bay_id = ?, employee_id = ?, technician_name = ?, notes = ?,
              started_at = ?, completed_at = ?, updated_at = ?
          WHERE id = ?
        `)
        .run(
          nextStatus,
          nextBayId,
          nextEmployeeId,
          nextTech,
          nextNotes,
          startedAt,
          completedAt,
          nowIso,
          input.orderId
        );

      return this.getOrderById(input.orderId)!;
    });
  }

  addPayments(input: AddPaymentInput): OrderRecord {
    const validPayments = (input.payments ?? []).filter((p) => p.amount > 0);
    if (validPayments.length === 0) {
      throw new Error('At least one positive payment amount is required.');
    }

    return this.withTransaction(() => {
      const existing = this.getOrderById(input.orderId);
      if (!existing) {
        throw new Error(`Order #${input.orderId} not found.`);
      }
      if (existing.paymentStatus === 'refunded') {
        throw new Error('Cannot add payment to a refunded order.');
      }

      const settings = this.getSettings();
      const now = new Date();
      const nowIso = now.toISOString();
      const paidDate = getLocalDateString(now);

      const insertPay = this.db.prepare(`
        INSERT INTO payments (
          order_id, method, amount, reference, tender_amount, change_amount, shift_id, paid_date, paid_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      let addedAmount = 0;
      for (const p of validPayments) {
        const amt = round2(p.amount);
        addedAmount = round2(addedAmount + amt);
        insertPay.run(
          existing.id,
          p.method,
          amt,
          (p.reference ?? '').trim(),
          p.tenderAmount ?? null,
          p.changeAmount ?? null,
          settings.currentShiftId,
          paidDate,
          nowIso
        );
      }

      const newPaidAmount = round2(existing.paidAmount + addedAmount);
      const nextPaymentStatus: PaymentStatus =
        newPaidAmount >= existing.grandTotal - 0.01 ? 'paid' : 'partial';

      let invoiceNumber = existing.invoiceNumber;
      if (!invoiceNumber) {
        const invSeq = this.nextSequence('nextInvoiceSeq');
        invoiceNumber = `${settings.invoicePrefix}/${String(invSeq).padStart(4, '0')}`;
      }

      const nextStatus = input.markCompleted ? 'completed' : existing.status;
      const completedAt =
        nextStatus === 'completed' && !existing.completedAt ? nowIso : existing.completedAt;

      this.db
        .prepare(`
          UPDATE orders
          SET paid_amount = ?, payment_status = ?, invoice_number = ?,
              status = ?, completed_at = ?, updated_at = ?
          WHERE id = ?
        `)
        .run(
          newPaidAmount,
          nextPaymentStatus,
          invoiceNumber,
          nextStatus,
          completedAt,
          nowIso,
          existing.id
        );

      if (existing.customerId) {
        this.db
          .prepare('UPDATE customers SET total_spent = total_spent + ?, updated_at = ? WHERE id = ?')
          .run(addedAmount, nowIso, existing.customerId);
      }

      return this.getOrderById(existing.id)!;
    });
  }

  refundOrder(orderId: number, reason = ''): OrderRecord {
    return this.withTransaction(() => {
      const existing = this.getOrderById(orderId);
      if (!existing) {
        throw new Error(`Order #${orderId} not found.`);
      }
      const nowIso = new Date().toISOString();
      const nextNote = reason.trim()
        ? [existing.notes, `Refunded: ${reason.trim()}`].filter(Boolean).join(' | ')
        : existing.notes;
      const nextStatus: JobStatus =
        existing.status === 'completed' ? 'completed' : 'cancelled';

      this.db
        .prepare(`
          UPDATE orders
          SET payment_status = 'refunded', status = ?, notes = ?, updated_at = ?
          WHERE id = ?
        `)
        .run(nextStatus, nextNote, nowIso, orderId);

      return this.getOrderById(orderId)!;
    });
  }

  getOrderById(orderId: number): OrderRecord | null {
    const row = this.db
      .prepare(`
        SELECT o.*, b.name AS bay_name
        FROM orders o
        LEFT JOIN bays b ON b.id = o.bay_id
        WHERE o.id = ?
      `)
      .get(orderId) as RawOrderRow | undefined;

    if (!row) return null;
    return this.hydrateOrders([row])[0];
  }

  listOrders(filter: OrderFilter = {}): OrderRecord[] {
    const clauses: string[] = [];
    const params: Array<string | number> = [];

    if (filter.status && filter.status !== 'all') {
      if (filter.status === 'active_queue') {
        clauses.push("o.status IN ('waiting', 'washing', 'detailing', 'ready')");
      } else {
        clauses.push('o.status = ?');
        params.push(filter.status);
      }
    }

    if (filter.paymentStatus && filter.paymentStatus !== 'all') {
      clauses.push('o.payment_status = ?');
      params.push(filter.paymentStatus);
    }

    if (filter.customerId !== undefined) {
      clauses.push('o.customer_id = ?');
      params.push(filter.customerId);
    }

    if (filter.date) {
      clauses.push('o.order_date = ?');
      params.push(filter.date);
    }

    if (filter.shiftId !== undefined) {
      clauses.push('o.shift_id = ?');
      params.push(filter.shiftId);
    }

    if (filter.search && filter.search.trim()) {
      const q = `%${filter.search.trim()}%`;
      clauses.push(`(
        UPPER(o.ticket_number) LIKE UPPER(?) OR
        UPPER(COALESCE(o.invoice_number, '')) LIKE UPPER(?) OR
        UPPER(o.vehicle_plate) LIKE UPPER(?) OR
        LOWER(o.customer_name) LIKE LOWER(?) OR
        o.customer_phone LIKE ? OR
        LOWER(o.vehicle_model) LIKE LOWER(?)
      )`);
      params.push(q, q, q, q, q, q);
    }

    const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
    const limitSql = filter.limit ? `LIMIT ${Math.max(1, Math.min(500, filter.limit))}` : 'LIMIT 200';

    const rows = this.db
      .prepare(`
        SELECT o.*, b.name AS bay_name
        FROM orders o
        LEFT JOIN bays b ON b.id = o.bay_id
        ${whereSql}
        ORDER BY o.id DESC
        ${limitSql}
      `)
      .all(...params) as unknown as RawOrderRow[];

    return this.hydrateOrders(rows);
  }

  private hydrateOrders(rows: RawOrderRow[]): OrderRecord[] {
    if (rows.length === 0) return [];

    const orderIds = rows.map((r) => r.id);
    const placeholders = orderIds.map(() => '?').join(',');

    const itemRows = this.db
      .prepare(`SELECT * FROM order_items WHERE order_id IN (${placeholders}) ORDER BY id ASC`)
      .all(...orderIds) as Array<{
      id: number;
      order_id: number;
      service_id: number | null;
      service_name: string;
      category: string;
      quantity: number;
      unit_price: number;
      gst_rate: number;
      taxable_amount: number;
      cgst_amount: number;
      sgst_amount: number;
      line_total: number;
      note: string;
    }>;

    const paymentRows = this.db
      .prepare(`SELECT * FROM payments WHERE order_id IN (${placeholders}) ORDER BY id ASC`)
      .all(...orderIds) as Array<{
      id: number;
      order_id: number;
      method: PaymentMethod;
      amount: number;
      reference: string;
      tender_amount: number | null;
      change_amount: number | null;
      paid_at: string;
    }>;

    const itemsByOrder = new Map<number, OrderItemRecord[]>();
    for (const item of itemRows) {
      const list = itemsByOrder.get(item.order_id) ?? [];
      list.push({
        id: item.id,
        orderId: item.order_id,
        serviceId: item.service_id,
        serviceName: item.service_name,
        category: item.category,
        quantity: item.quantity,
        unitPrice: item.unit_price,
        gstRate: item.gst_rate,
        taxableAmount: item.taxable_amount,
        cgstAmount: item.cgst_amount,
        sgstAmount: item.sgst_amount,
        lineTotal: item.line_total,
        note: item.note,
      });
      itemsByOrder.set(item.order_id, list);
    }

    const paymentsByOrder = new Map<number, PaymentRecord[]>();
    for (const pay of paymentRows) {
      const list = paymentsByOrder.get(pay.order_id) ?? [];
      list.push({
        id: pay.id,
        orderId: pay.order_id,
        method: pay.method,
        amount: pay.amount,
        reference: pay.reference,
        tenderAmount: pay.tender_amount ?? undefined,
        changeAmount: pay.change_amount ?? undefined,
        paidAt: pay.paid_at,
      });
      paymentsByOrder.set(pay.order_id, list);
    }

    return rows.map((r) => ({
      id: r.id,
      ticketNumber: r.ticket_number,
      invoiceNumber: r.invoice_number,
      customerId: r.customer_id,
      customerName: r.customer_name,
      customerPhone: r.customer_phone,
      vehicleType: r.vehicle_type,
      vehiclePlate: r.vehicle_plate,
      vehicleModel: r.vehicle_model,
      bayId: r.bay_id,
      bayName: r.bay_name,
      employeeId: r.employee_id ?? null,
      technicianName: r.technician_name,
      status: r.status,
      paymentStatus: r.payment_status,
      taxMode: r.tax_mode,
      discountType: r.discount_type,
      discountValue: r.discount_value,
      discountAmount: r.discount_amount,
      subtotalTaxable: r.subtotal_taxable,
      cgstAmount: r.cgst_amount,
      sgstAmount: r.sgst_amount,
      totalGst: r.total_gst,
      roundOffAmount: r.round_off_amount,
      grandTotal: r.grand_total,
      paidAmount: r.paid_amount,
      keyTag: r.key_tag ?? '',
      inspectionTags: this.parseInspectionTags(r.inspection_tags),
      notes: r.notes,
      createdAt: r.created_at,
      startedAt: r.started_at,
      completedAt: r.completed_at,
      updatedAt: r.updated_at,
      items: itemsByOrder.get(r.id) ?? [],
      payments: paymentsByOrder.get(r.id) ?? [],
    }));
  }

  private buildReportSummary(
    orderWhere: string,
    orderParams: Array<string | number>,
    payWhere: string,
    payParams: Array<string | number>,
    expWhere: string,
    expParams: Array<string | number>,
    reportDate: string
  ): DailyReportSummary {
    const orders = this.db
      .prepare(`
        SELECT * FROM orders o
        WHERE ${orderWhere} AND o.status != 'cancelled' AND o.payment_status != 'refunded'
      `)
      .all(...orderParams) as unknown as RawOrderRow[];

    const paymentRows = this.db
      .prepare(`
        SELECT p.method, SUM(p.amount) AS total
        FROM payments p
        JOIN orders o ON o.id = p.order_id
        WHERE ${payWhere} AND o.payment_status != 'refunded'
        GROUP BY p.method
      `)
      .all(...payParams) as Array<{ method: PaymentMethod; total: number }>;

    const expRows = this.db
      .prepare(`
        SELECT payment_method, SUM(amount) AS total
        FROM expenses
        WHERE ${expWhere}
        GROUP BY payment_method
      `)
      .all(...expParams) as Array<{ payment_method: PaymentMethod; total: number }>;

    const categoryRows = this.db
      .prepare(`
        SELECT oi.category, SUM(oi.quantity) AS item_count, SUM(oi.line_total) AS revenue
        FROM order_items oi
        JOIN orders o ON o.id = oi.order_id
        WHERE ${orderWhere} AND o.status != 'cancelled' AND o.payment_status != 'refunded'
        GROUP BY oi.category
        ORDER BY revenue DESC
      `)
      .all(...orderParams) as Array<{ category: string; item_count: number; revenue: number }>;

    let paidOrders = 0;
    let unpaidOrders = 0;
    let grossSales = 0;
    let taxableSales = 0;
    let cgstCollected = 0;
    let sgstCollected = 0;
    let totalGstCollected = 0;
    let discountsGiven = 0;

    const vehicleMap = new Map<VehicleType, { count: number; total: number }>();

    for (const o of orders) {
      if (o.payment_status === 'paid') {
        paidOrders += 1;
      } else {
        unpaidOrders += 1;
      }
      grossSales = round2(grossSales + o.grand_total);
      taxableSales = round2(taxableSales + o.subtotal_taxable);
      cgstCollected = round2(cgstCollected + o.cgst_amount);
      sgstCollected = round2(sgstCollected + o.sgst_amount);
      totalGstCollected = round2(totalGstCollected + o.total_gst);
      discountsGiven = round2(discountsGiven + o.discount_amount);

      const entry = vehicleMap.get(o.vehicle_type) ?? { count: 0, total: 0 };
      entry.count += 1;
      entry.total = round2(entry.total + o.grand_total);
      vehicleMap.set(o.vehicle_type, entry);
    }

    const payMap = new Map(paymentRows.map((p) => [p.method, round2(p.total)]));
    const cashTotal = payMap.get('cash') ?? 0;
    const totalExpenses = round2(expRows.reduce((sum, r) => sum + r.total, 0));
    const cashExpenses = round2(
      expRows.find((r) => r.payment_method === 'cash')?.total ?? 0
    );

    return {
      date: reportDate,
      totalOrders: orders.length,
      paidOrders,
      unpaidOrders,
      grossSales,
      taxableSales,
      cgstCollected,
      sgstCollected,
      totalGstCollected,
      discountsGiven,
      cashTotal,
      upiTotal: payMap.get('upi') ?? 0,
      cardTotal: payMap.get('card') ?? 0,
      totalExpenses,
      cashExpenses,
      netCashInDrawer: round2(cashTotal - cashExpenses),
      averageTicket: orders.length > 0 ? round2(grossSales / orders.length) : 0,
      byVehicleType: Array.from(vehicleMap.entries()).map(([vehicleType, stats]) => ({
        vehicleType,
        count: stats.count,
        total: stats.total,
      })),
      byCategory: categoryRows.map((c) => ({
        category: c.category,
        itemCount: c.item_count,
        revenue: round2(c.revenue),
      })),
    };
  }

  getDailyReport(date = getLocalDateString()): DailyReportSummary {
    return this.buildReportSummary(
      'o.order_date = ?',
      [date],
      'p.paid_date = ?',
      [date],
      'expense_date = ?',
      [date],
      date
    );
  }

  getShiftReport(shiftId?: number): DailyReportSummary {
    const settings = this.getSettings();
    const targetShift = shiftId ?? settings.currentShiftId;
    return this.buildReportSummary(
      'o.shift_id = ?',
      [targetShift],
      'p.shift_id = ?',
      [targetShift],
      'shift_id = ?',
      [targetShift],
      getLocalDateString()
    );
  }

  startNewDay(input: StartNewDayInput): StartNewDayResult {
    return this.withTransaction(() => {
      const settings = this.getSettings();
      const closedShiftId = settings.currentShiftId;
      const newShiftId = closedShiftId + 1;
      const nowIso = new Date().toISOString();

      const completedRes = this.db
        .prepare(`
          UPDATE orders
          SET status = 'completed', completed_at = COALESCE(completed_at, ?), updated_at = ?
          WHERE status = 'ready' AND payment_status = 'paid'
        `)
        .run(nowIso, nowIso);
      const completedReadyCount = Number(completedRes.changes);

      let cancelledCount = 0;
      let carriedOverCount = 0;

      if (input.carryOverActiveJobs) {
        const row = this.db
          .prepare(
            "SELECT COUNT(*) AS cnt FROM orders WHERE status IN ('waiting', 'washing', 'detailing', 'ready')"
          )
          .get() as { cnt: number };
        carriedOverCount = row.cnt;
      } else {
        const cancelRes = this.db
          .prepare(`
            UPDATE orders
            SET status = 'cancelled', updated_at = ?
            WHERE status IN ('waiting', 'washing', 'detailing', 'ready')
          `)
          .run(nowIso);
        cancelledCount = Number(cancelRes.changes);
      }

      const upsert = this.db.prepare(
        'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
      );
      upsert.run('currentShiftId', String(newShiftId));
      upsert.run('currentShiftStartedAt', nowIso);

      return {
        closedShiftId,
        newShiftId,
        completedReadyCount,
        cancelledCount,
        carriedOverCount,
        settings: this.getSettings(),
      };
    });
  }

  getBootstrapData(): PosBootstrapData {
    const settings = this.getSettings();
    return {
      settings,
      bays: this.listBays(),
      services: this.listServices(true),
      employees: this.listEmployees(true),
      customers: this.searchCustomers(''),
      expenses: this.listExpenses({ shiftId: settings.currentShiftId }),
      inventory: this.listInventory(),
      inventoryTransactions: this.listInventoryTransactions(40),
      activeQueue: this.listOrders({ status: 'active_queue', limit: 100 }),
      recentOrders: this.listOrders({ limit: 80 }),
      dailyReport: this.getDailyReport(),
      shiftReport: this.getShiftReport(),
    };
  }

  clearAllOrdersAndResetCounters(): void {
    this.withTransaction(() => {
      const nowIso = new Date().toISOString();
      this.db.exec('DELETE FROM payments;');
      this.db.exec('DELETE FROM order_items;');
      this.db.exec('DELETE FROM orders;');
      this.db.exec('DELETE FROM expenses;');
      this.db.exec('DELETE FROM customers;');
      this.db
        .prepare("UPDATE settings SET value = '1' WHERE key = 'nextInvoiceSeq'")
        .run();
      this.db
        .prepare("UPDATE settings SET value = '1001' WHERE key = 'nextTicketSeq'")
        .run();
      this.db
        .prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('currentShiftId', '1')")
        .run();
      this.db
        .prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('currentShiftStartedAt', ?)")
        .run(nowIso);
    });
  }
}
