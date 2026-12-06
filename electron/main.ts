import { app, BrowserWindow, ipcMain, shell } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { PosDatabase } from './db';
import type {
  AddPaymentInput,
  BaySaveInput,
  CreateOrderInput,
  CustomerSaveInput,
  EmployeeSaveInput,
  ExpenseCreateInput,
  InventoryAdjustmentInput,
  InventorySaveInput,
  OrderFilter,
  ServiceSaveInput,
  StartNewDayInput,
  StudioSettings,
  UpdateOrderJobInput,
} from '../src/shared/types';

let mainWindow: BrowserWindow | null = null;
let posDb: PosDatabase | null = null;

app.setName('SparkBay POS');
if (process.platform === 'win32') {
  app.setAppUserModelId('com.sparkbay.pos');
}

function resolveAppIcon(): string | undefined {
  const candidates = [
    path.join(app.getAppPath(), 'build', 'icon.ico'),
    path.join(__dirname, '..', 'build', 'icon.ico'),
    path.join(app.getAppPath(), 'build', 'icon.png'),
    path.join(__dirname, '..', 'build', 'icon.png'),
  ];
  return candidates.find((p) => fs.existsSync(p));
}

function closeDbSafely(): void {
  if (posDb) {
    posDb.close();
    posDb = null;
  }
}

function getDb(): PosDatabase {
  if (!posDb) {
    const dbPath = path.join(app.getPath('userData'), 'sparkbay-pos.db');
    posDb = new PosDatabase(dbPath);
  }
  return posDb;
}

function registerIpcHandlers(): void {
  ipcMain.handle('pos:getBootstrap', () => getDb().getBootstrapData());
  ipcMain.handle('pos:getSettings', () => getDb().getSettings());
  ipcMain.handle('pos:updateSettings', (_e, partial: Partial<StudioSettings>) =>
    getDb().updateSettings(partial)
  );
  ipcMain.handle('pos:listBays', () => getDb().listBays());
  ipcMain.handle('pos:saveBay', (_e, input: BaySaveInput) => getDb().saveBay(input));
  ipcMain.handle('pos:listServices', (_e, includeInactive?: boolean) =>
    getDb().listServices(includeInactive)
  );
  ipcMain.handle('pos:saveService', (_e, input: ServiceSaveInput) =>
    getDb().saveService(input)
  );
  ipcMain.handle('pos:deleteService', (_e, id: number) => getDb().deleteService(id));
  ipcMain.handle('pos:searchCustomers', (_e, query: string) =>
    getDb().searchCustomers(query)
  );
  ipcMain.handle('pos:createOrder', (_e, input: CreateOrderInput) =>
    getDb().createOrder(input)
  );
  ipcMain.handle('pos:listOrders', (_e, filter?: OrderFilter) => getDb().listOrders(filter));
  ipcMain.handle('pos:getOrder', (_e, orderId: number) => getDb().getOrderById(orderId));
  ipcMain.handle('pos:updateOrderJob', (_e, input: UpdateOrderJobInput) =>
    getDb().updateOrderJob(input)
  );
  ipcMain.handle('pos:addPayments', (_e, input: AddPaymentInput) =>
    getDb().addPayments(input)
  );
  ipcMain.handle('pos:refundOrder', (_e, orderId: number, reason?: string) =>
    getDb().refundOrder(orderId, reason)
  );
  ipcMain.handle('pos:getDailyReport', (_e, date?: string) => getDb().getDailyReport(date));
  ipcMain.handle('pos:getShiftReport', (_e, shiftId?: number) => getDb().getShiftReport(shiftId));
  ipcMain.handle('pos:startNewDay', (_e, input: StartNewDayInput) =>
    getDb().startNewDay(input)
  );
  ipcMain.handle('pos:listEmployees', (_e, includeInactive?: boolean) =>
    getDb().listEmployees(includeInactive)
  );
  ipcMain.handle('pos:saveEmployee', (_e, input: EmployeeSaveInput) =>
    getDb().saveEmployee(input)
  );
  ipcMain.handle('pos:deleteEmployee', (_e, id: number) => getDb().deleteEmployee(id));
  ipcMain.handle('pos:listInventory', () => getDb().listInventory());
  ipcMain.handle('pos:saveInventoryItem', (_e, input: InventorySaveInput) =>
    getDb().saveInventoryItem(input)
  );
  ipcMain.handle('pos:adjustInventoryStock', (_e, input: InventoryAdjustmentInput) =>
    getDb().adjustInventoryStock(input)
  );
  ipcMain.handle('pos:deleteInventoryItem', (_e, id: number) =>
    getDb().deleteInventoryItem(id)
  );
  ipcMain.handle('pos:listInventoryTransactions', (_e, limit?: number) =>
    getDb().listInventoryTransactions(limit)
  );
  ipcMain.handle('pos:saveCustomer', (_e, input: CustomerSaveInput) =>
    getDb().saveCustomer(input)
  );
  ipcMain.handle('pos:listExpenses', (_e, filter?: { shiftId?: number; date?: string }) =>
    getDb().listExpenses(filter)
  );
  ipcMain.handle('pos:addExpense', (_e, input: ExpenseCreateInput) =>
    getDb().addExpense(input)
  );
  ipcMain.handle('pos:deleteExpense', (_e, id: number) => getDb().deleteExpense(id));
  ipcMain.handle('pos:openWhatsApp', async (_e, phone: string, message: string) => {
    try {
      const digits = phone.replace(/[^\d]/g, '');
      const formatted = digits.length === 10 ? `91${digits}` : digits;
      if (!formatted) {
        return { ok: false, error: 'Customer phone number not available' };
      }
      const targetUrl = `https://wa.me/${formatted}?text=${encodeURIComponent(message)}`;
      await shell.openExternal(targetUrl);
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Unable to open WhatsApp',
      };
    }
  });
  ipcMain.handle('pos:clearOrders', () => getDb().clearAllOrdersAndResetCounters());
  ipcMain.handle('pos:printReceipt', () => {
    return new Promise<{ ok: boolean; error?: string }>((resolve) => {
      if (!mainWindow || mainWindow.isDestroyed()) {
        resolve({ ok: false, error: 'Window not available' });
        return;
      }
      mainWindow.webContents.print(
        { silent: false, printBackground: true },
        (success, failureReason) => {
          resolve(success ? { ok: true } : { ok: false, error: failureReason });
        }
      );
    });
  });
}

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 880,
    minWidth: 1120,
    minHeight: 720,
    icon: resolveAppIcon(),
    title: 'SparkBay POS — Car Wash & Detailing Studio',
    backgroundColor: '#020617',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
    mainWindow?.focus();
  });

  const devUrl = process.env.VITE_DEV_SERVER_URL || 'http://localhost:5173';
  const prodHtml = path.join(__dirname, '..', 'dist', 'index.html');
  const wantsDev =
    !app.isPackaged &&
    (process.argv.includes('--dev') ||
      !!process.env.VITE_DEV_SERVER_URL ||
      process.env.POS_FORCE_DEV === '1');

  if (wantsDev || !fs.existsSync(prodHtml)) {
    mainWindow.loadURL(devUrl);
  } else {
    mainWindow.loadFile(prodHtml);
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

const gotSingleInstanceLock =
  process.env.SPARKBAY_MULTI_INSTANCE === '1'
    ? true
    : app.requestSingleInstanceLock();

if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      if (!mainWindow.isVisible()) mainWindow.show();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    getDb();
    registerIpcHandlers();
    createWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createWindow();
      }
    });
  });
}

app.on('before-quit', () => {
  closeDbSafely();
});

app.on('window-all-closed', () => {
  closeDbSafely();
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
