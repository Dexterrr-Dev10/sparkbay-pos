export type VehicleType = 'hatchback' | 'sedan' | 'suv' | 'truck';

export type TaxMode = 'exclusive' | 'inclusive';

export type DiscountType = 'flat' | 'percent';

export type JobStatus =
  | 'waiting'
  | 'washing'
  | 'detailing'
  | 'ready'
  | 'completed'
  | 'cancelled';

export type PaymentStatus = 'unpaid' | 'partial' | 'paid' | 'refunded';

export type PaymentMethod = 'cash' | 'upi' | 'card';

export type ServiceCategory =
  | 'Exterior Wash'
  | 'Interior & Deep Clean'
  | 'Detailing & Coating'
  | 'Combo Packages'
  | 'Add-Ons';

export interface StudioSettings {
  businessName: string;
  tagline: string;
  address: string;
  phone: string;
  gstin: string;
  upiId: string;
  invoicePrefix: string;
  gstEnabled: boolean;
  taxMode: TaxMode;
  autoRoundOff: boolean;
  receiptFooter: string;
  nextInvoiceSeq: number;
  nextTicketSeq: number;
  currentShiftId: number;
  currentShiftStartedAt: string;
}

export interface WashBay {
  id: number;
  name: string;
  bayType: 'wash' | 'detailing' | 'express';
  sortOrder: number;
  isActive: boolean;
}

export interface EmployeeRecord {
  id: number;
  name: string;
  role: string;
  phone: string;
  specialty: string;
  isActive: boolean;
  activeJobsCount: number;
  completedTodayCount: number;
  createdAt: string;
}

export interface EmployeeSaveInput {
  id?: number;
  name: string;
  role: string;
  phone: string;
  specialty: string;
  isActive: boolean;
}

export type InventoryCategory =
  | 'Wash Chemicals'
  | 'Detailing & Coatings'
  | 'Microfiber & Pads'
  | 'Retail & Add-Ons';

export interface InventoryItem {
  id: number;
  name: string;
  sku: string;
  category: InventoryCategory;
  unit: string;
  stockQty: number;
  reorderLevel: number;
  costPerUnit: number;
  sellingPrice: number;
  supplier: string;
  notes: string;
  updatedAt: string;
}

export interface InventorySaveInput {
  id?: number;
  name: string;
  sku: string;
  category: InventoryCategory;
  unit: string;
  stockQty: number;
  reorderLevel: number;
  costPerUnit: number;
  sellingPrice: number;
  supplier: string;
  notes: string;
}

export interface InventoryAdjustmentInput {
  itemId: number;
  changeQty: number;
  reason: 'Restock' | 'Used in Bay' | 'Sold' | 'Adjustment';
  employeeName?: string;
  note?: string;
}

export interface InventoryTransactionRecord {
  id: number;
  itemId: number;
  itemName: string;
  unit: string;
  changeQty: number;
  reason: string;
  employeeName: string;
  note: string;
  createdAt: string;
}

export interface ServiceItem {
  id: number;
  name: string;
  category: ServiceCategory;
  description: string;
  durationMins: number;
  gstRate: number;
  priceHatchback: number;
  priceSedan: number;
  priceSuv: number;
  priceTruck: number;
  isActive: boolean;
  sortOrder: number;
}

export interface CustomerRecord {
  id: number;
  name: string;
  phone: string;
  vehiclePlate: string;
  vehicleType: VehicleType;
  vehicleModel: string;
  notes: string;
  visitCount: number;
  totalSpent: number;
  createdAt: string;
  updatedAt: string;
}

export interface CustomerSaveInput {
  id?: number;
  name: string;
  phone: string;
  vehiclePlate: string;
  vehicleType: VehicleType;
  vehicleModel: string;
  notes: string;
}

export type ExpenseCategory =
  | 'Wash Chemicals'
  | 'Staff Snacks / Tea'
  | 'Water / Electricity'
  | 'Equipment & Repair'
  | 'Other';

export interface ExpenseRecord {
  id: number;
  title: string;
  category: ExpenseCategory;
  amount: number;
  paymentMethod: PaymentMethod;
  paidBy: string;
  note: string;
  shiftId: number;
  expenseDate: string;
  createdAt: string;
}

export interface ExpenseCreateInput {
  title: string;
  category: ExpenseCategory;
  amount: number;
  paymentMethod: PaymentMethod;
  paidBy?: string;
  note?: string;
}

export interface OrderItemInput {
  serviceId: number | null;
  serviceName: string;
  category: string;
  quantity: number;
  unitPrice: number;
  gstRate: number;
  note?: string;
}

export interface OrderItemRecord extends OrderItemInput {
  id: number;
  orderId: number;
  taxableAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  lineTotal: number;
}

export interface PaymentInput {
  method: PaymentMethod;
  amount: number;
  reference?: string;
  tenderAmount?: number;
  changeAmount?: number;
}

export interface PaymentRecord extends PaymentInput {
  id: number;
  orderId: number;
  paidAt: string;
}

export interface OrderRecord {
  id: number;
  ticketNumber: string;
  invoiceNumber: string | null;
  customerId: number | null;
  customerName: string;
  customerPhone: string;
  vehicleType: VehicleType;
  vehiclePlate: string;
  vehicleModel: string;
  bayId: number | null;
  bayName: string | null;
  employeeId: number | null;
  technicianName: string;
  status: JobStatus;
  paymentStatus: PaymentStatus;
  taxMode: TaxMode;
  discountType: DiscountType;
  discountValue: number;
  discountAmount: number;
  subtotalTaxable: number;
  cgstAmount: number;
  sgstAmount: number;
  totalGst: number;
  roundOffAmount: number;
  grandTotal: number;
  paidAmount: number;
  keyTag: string;
  inspectionTags: string[];
  notes: string;
  createdAt: string;
  startedAt: string | null;
  completedAt: string | null;
  updatedAt: string;
  items: OrderItemRecord[];
  payments: PaymentRecord[];
}

export interface CreateOrderInput {
  customerName: string;
  customerPhone?: string;
  vehicleType: VehicleType;
  vehiclePlate: string;
  vehicleModel?: string;
  bayId?: number | null;
  employeeId?: number | null;
  technicianName?: string;
  status?: JobStatus;
  gstEnabled?: boolean;
  taxMode?: TaxMode;
  discountType?: DiscountType;
  discountValue?: number;
  keyTag?: string;
  inspectionTags?: string[];
  notes?: string;
  items: OrderItemInput[];
  payments?: PaymentInput[];
}

export interface UpdateOrderJobInput {
  orderId: number;
  status?: JobStatus;
  bayId?: number | null;
  employeeId?: number | null;
  technicianName?: string;
  notes?: string;
}

export interface AddPaymentInput {
  orderId: number;
  payments: PaymentInput[];
  markCompleted?: boolean;
}

export interface DailyReportSummary {
  date: string;
  totalOrders: number;
  paidOrders: number;
  unpaidOrders: number;
  grossSales: number;
  taxableSales: number;
  cgstCollected: number;
  sgstCollected: number;
  totalGstCollected: number;
  discountsGiven: number;
  cashTotal: number;
  upiTotal: number;
  cardTotal: number;
  totalExpenses: number;
  cashExpenses: number;
  netCashInDrawer: number;
  averageTicket: number;
  byVehicleType: Array<{ vehicleType: VehicleType; count: number; total: number }>;
  byCategory: Array<{ category: string; itemCount: number; revenue: number }>;
}

export interface ServiceSaveInput {
  id?: number;
  name: string;
  category: ServiceCategory;
  description: string;
  durationMins: number;
  gstRate: number;
  priceHatchback: number;
  priceSedan: number;
  priceSuv: number;
  priceTruck: number;
  isActive: boolean;
  sortOrder?: number;
}

export interface BaySaveInput {
  id?: number;
  name: string;
  bayType: 'wash' | 'detailing' | 'express';
  sortOrder: number;
  isActive: boolean;
}

export interface OrderFilter {
  search?: string;
  customerId?: number;
  status?: JobStatus | 'all' | 'active_queue';
  paymentStatus?: PaymentStatus | 'all';
  date?: string;
  shiftId?: number;
  limit?: number;
}

export interface StartNewDayInput {
  carryOverActiveJobs: boolean;
}

export interface StartNewDayResult {
  closedShiftId: number;
  newShiftId: number;
  completedReadyCount: number;
  cancelledCount: number;
  carriedOverCount: number;
  settings: StudioSettings;
}

export interface PosBootstrapData {
  settings: StudioSettings;
  bays: WashBay[];
  services: ServiceItem[];
  employees: EmployeeRecord[];
  customers: CustomerRecord[];
  expenses: ExpenseRecord[];
  inventory: InventoryItem[];
  inventoryTransactions: InventoryTransactionRecord[];
  activeQueue: OrderRecord[];
  recentOrders: OrderRecord[];
  dailyReport: DailyReportSummary;
  shiftReport: DailyReportSummary;
}
