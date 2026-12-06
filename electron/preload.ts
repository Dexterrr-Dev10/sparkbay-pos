import { contextBridge, ipcRenderer } from 'electron';
import type {
  AddPaymentInput,
  BaySaveInput,
  CreateOrderInput,
  CustomerRecord,
  CustomerSaveInput,
  DailyReportSummary,
  EmployeeRecord,
  EmployeeSaveInput,
  ExpenseCreateInput,
  ExpenseRecord,
  InventoryAdjustmentInput,
  InventoryItem,
  InventorySaveInput,
  InventoryTransactionRecord,
  OrderFilter,
  OrderRecord,
  PosBootstrapData,
  ServiceItem,
  ServiceSaveInput,
  StartNewDayInput,
  StartNewDayResult,
  StudioSettings,
  UpdateOrderJobInput,
  WashBay,
} from '../src/shared/types';

export interface PosApi {
  getBootstrap: () => Promise<PosBootstrapData>;
  getSettings: () => Promise<StudioSettings>;
  updateSettings: (partial: Partial<StudioSettings>) => Promise<StudioSettings>;
  listBays: () => Promise<WashBay[]>;
  saveBay: (input: BaySaveInput) => Promise<WashBay>;
  listServices: (includeInactive?: boolean) => Promise<ServiceItem[]>;
  saveService: (input: ServiceSaveInput) => Promise<ServiceItem>;
  deleteService: (id: number) => Promise<void>;
  listEmployees: (includeInactive?: boolean) => Promise<EmployeeRecord[]>;
  saveEmployee: (input: EmployeeSaveInput) => Promise<EmployeeRecord>;
  deleteEmployee: (id: number) => Promise<void>;
  listInventory: () => Promise<InventoryItem[]>;
  saveInventoryItem: (input: InventorySaveInput) => Promise<InventoryItem>;
  adjustInventoryStock: (input: InventoryAdjustmentInput) => Promise<InventoryItem>;
  deleteInventoryItem: (id: number) => Promise<void>;
  listInventoryTransactions: (limit?: number) => Promise<InventoryTransactionRecord[]>;
  searchCustomers: (query: string) => Promise<CustomerRecord[]>;
  saveCustomer: (input: CustomerSaveInput) => Promise<CustomerRecord>;
  listExpenses: (filter?: { shiftId?: number; date?: string }) => Promise<ExpenseRecord[]>;
  addExpense: (input: ExpenseCreateInput) => Promise<ExpenseRecord>;
  deleteExpense: (id: number) => Promise<void>;
  createOrder: (input: CreateOrderInput) => Promise<OrderRecord>;
  listOrders: (filter?: OrderFilter) => Promise<OrderRecord[]>;
  getOrder: (orderId: number) => Promise<OrderRecord | null>;
  updateOrderJob: (input: UpdateOrderJobInput) => Promise<OrderRecord>;
  addPayments: (input: AddPaymentInput) => Promise<OrderRecord>;
  refundOrder: (orderId: number, reason?: string) => Promise<OrderRecord>;
  getDailyReport: (date?: string) => Promise<DailyReportSummary>;
  getShiftReport: (shiftId?: number) => Promise<DailyReportSummary>;
  startNewDay: (input: StartNewDayInput) => Promise<StartNewDayResult>;
  clearOrders: () => Promise<void>;
  printReceipt: () => Promise<{ ok: boolean; error?: string }>;
  openWhatsApp: (phone: string, message: string) => Promise<{ ok: boolean; error?: string }>;
}

const posApi: PosApi = {
  getBootstrap: () => ipcRenderer.invoke('pos:getBootstrap'),
  getSettings: () => ipcRenderer.invoke('pos:getSettings'),
  updateSettings: (partial) => ipcRenderer.invoke('pos:updateSettings', partial),
  listBays: () => ipcRenderer.invoke('pos:listBays'),
  saveBay: (input) => ipcRenderer.invoke('pos:saveBay', input),
  listServices: (includeInactive) => ipcRenderer.invoke('pos:listServices', includeInactive),
  saveService: (input) => ipcRenderer.invoke('pos:saveService', input),
  deleteService: (id) => ipcRenderer.invoke('pos:deleteService', id),
  listEmployees: (includeInactive) => ipcRenderer.invoke('pos:listEmployees', includeInactive),
  saveEmployee: (input) => ipcRenderer.invoke('pos:saveEmployee', input),
  deleteEmployee: (id) => ipcRenderer.invoke('pos:deleteEmployee', id),
  listInventory: () => ipcRenderer.invoke('pos:listInventory'),
  saveInventoryItem: (input) => ipcRenderer.invoke('pos:saveInventoryItem', input),
  adjustInventoryStock: (input) => ipcRenderer.invoke('pos:adjustInventoryStock', input),
  deleteInventoryItem: (id) => ipcRenderer.invoke('pos:deleteInventoryItem', id),
  listInventoryTransactions: (limit) => ipcRenderer.invoke('pos:listInventoryTransactions', limit),
  searchCustomers: (query) => ipcRenderer.invoke('pos:searchCustomers', query),
  saveCustomer: (input) => ipcRenderer.invoke('pos:saveCustomer', input),
  listExpenses: (filter) => ipcRenderer.invoke('pos:listExpenses', filter),
  addExpense: (input) => ipcRenderer.invoke('pos:addExpense', input),
  deleteExpense: (id) => ipcRenderer.invoke('pos:deleteExpense', id),
  createOrder: (input) => ipcRenderer.invoke('pos:createOrder', input),
  listOrders: (filter) => ipcRenderer.invoke('pos:listOrders', filter),
  getOrder: (orderId) => ipcRenderer.invoke('pos:getOrder', orderId),
  updateOrderJob: (input) => ipcRenderer.invoke('pos:updateOrderJob', input),
  addPayments: (input) => ipcRenderer.invoke('pos:addPayments', input),
  refundOrder: (orderId, reason) => ipcRenderer.invoke('pos:refundOrder', orderId, reason),
  getDailyReport: (date) => ipcRenderer.invoke('pos:getDailyReport', date),
  getShiftReport: (shiftId) => ipcRenderer.invoke('pos:getShiftReport', shiftId),
  startNewDay: (input) => ipcRenderer.invoke('pos:startNewDay', input),
  clearOrders: () => ipcRenderer.invoke('pos:clearOrders'),
  printReceipt: () => ipcRenderer.invoke('pos:printReceipt'),
  openWhatsApp: (phone, message) => ipcRenderer.invoke('pos:openWhatsApp', phone, message),
};

contextBridge.exposeInMainWorld('posApi', posApi);
