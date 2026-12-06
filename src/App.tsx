import { useCallback, useEffect, useState } from 'react';
import {
  CarFront,
  Check,
  Clock,
  Droplets,
  Moon,
  Package,
  Pencil,
  Receipt,
  RefreshCw,
  Settings,
  ShoppingBag,
  Sun,
  Sunrise,
  Users,
  Wrench,
} from 'lucide-react';
import { formatINR } from './shared/gst';
import type { OrderRecord, PosBootstrapData } from './shared/types';
import { getPosApi } from './lib/api';
import { PosRegister, type CustomerTicketPrefill } from './components/PosRegister';
import { BayQueueBoard } from './components/BayQueueBoard';
import { InvoicesReportsView } from './components/InvoicesReportsView';
import { CustomersView } from './components/CustomersView';
import { InventoryView } from './components/InventoryView';
import { CatalogSettingsView } from './components/CatalogSettingsView';
import { ReceiptModal } from './components/ReceiptModal';
import { StartNewDayModal } from './components/StartNewDayModal';

type AppTab =
  | 'pos'
  | 'queue'
  | 'invoices'
  | 'customers'
  | 'inventory'
  | 'catalog'
  | 'settings';
type ThemeMode = 'light' | 'dark';

export function App() {
  const [tab, setTab] = useState<AppTab>('pos');
  const [customerPrefill, setCustomerPrefill] = useState<CustomerTicketPrefill | null>(
    null
  );
  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem('sparkbay-theme');
      return saved === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });
  const [data, setData] = useState<PosBootstrapData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [receiptOrder, setReceiptOrder] = useState<OrderRecord | null>(null);
  const [newDayModalOpen, setNewDayModalOpen] = useState(false);
  const [dayBanner, setDayBanner] = useState<string | null>(null);
  const [clock, setClock] = useState(() =>
    new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
  );

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem('sparkbay-theme', theme);
    } catch {
      // ignore storage failure
    }
  }, [theme]);

  const loadAll = useCallback(async () => {
    try {
      const bootstrap = await getPosApi().getBootstrap();
      setData(bootstrap);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load POS database');
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    const timer = setInterval(() => {
      setClock(
        new Date().toLocaleTimeString('en-IN', {
          hour: '2-digit',
          minute: '2-digit',
        })
      );
    }, 15000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F1') {
        e.preventDefault();
        setTab('pos');
      } else if (e.key === 'F2') {
        e.preventDefault();
        setTab('queue');
      } else if (e.key === 'F3') {
        e.preventDefault();
        setTab('invoices');
      } else if (e.key === 'F4') {
        e.preventDefault();
        setTab('customers');
      } else if (e.key === 'F5') {
        e.preventDefault();
        setTab('inventory');
      } else if (e.key === 'F6') {
        e.preventDefault();
        setTab('catalog');
      } else if (e.key === 'F7') {
        e.preventDefault();
        setTab('settings');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  if (error) {
    return (
      <div className="flex h-full items-center justify-center p-6">
        <div className="pos-surface max-w-md rounded-2xl p-6 text-center">
          <h1 className="pos-text-main text-lg font-bold">POS Startup Error</h1>
          <p className="mt-2 text-sm text-rose-500">{error}</p>
          <button
            type="button"
            onClick={loadAll}
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-500"
          >
            <RefreshCw className="h-4 w-4" /> Retry
          </button>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="pos-text-muted flex h-full items-center justify-center text-sm">
        Loading SparkBay POS...
      </div>
    );
  }

  const readyCount = data.activeQueue.filter((o) => o.status === 'ready').length;
  const activeBaysTotal = data.bays.filter((b) => b.isActive).length;
  const occupiedBaysCount = new Set(
    data.activeQueue
      .filter((o) => o.bayId && (o.status === 'washing' || o.status === 'detailing'))
      .map((o) => o.bayId)
  ).size;

  const lowStockCount = data.inventory.filter(
    (item) => item.stockQty <= item.reorderLevel
  ).length;

  const navItems: Array<{
    id: AppTab;
    label: string;
    shortcut: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
    badgeTone?: 'ready' | 'warn';
  }> = [
    { id: 'pos', label: 'Register', shortcut: 'F1', icon: ShoppingBag },
    {
      id: 'queue',
      label: 'Bay Queue',
      shortcut: 'F2',
      icon: CarFront,
      badge: data.activeQueue.length,
      badgeTone: readyCount > 0 ? 'ready' : undefined,
    },
    { id: 'invoices', label: 'Invoices', shortcut: 'F3', icon: Receipt },
    { id: 'customers', label: 'Customers', shortcut: 'F4', icon: Users },
    {
      id: 'inventory',
      label: 'Inventory',
      shortcut: 'F5',
      icon: Package,
      badge: lowStockCount,
      badgeTone: lowStockCount > 0 ? 'warn' : undefined,
    },
    { id: 'catalog', label: 'Catalog', shortcut: 'F6', icon: Wrench },
    { id: 'settings', label: 'Settings', shortcut: 'F7', icon: Settings },
  ];

  return (
    <div className="relative flex h-screen overflow-hidden">
      {/* Ambient Floating Orbs Behind Frosted Glass Panes */}
      <div
        aria-hidden="true"
        className="no-print pointer-events-none fixed inset-0 z-0 overflow-hidden"
      >
        <div
          className={`anim-orb-a absolute -left-24 -top-24 h-96 w-96 rounded-full blur-3xl ${
            theme === 'dark' ? 'bg-cyan-500/20' : 'bg-sky-400/28'
          }`}
        />
        <div
          className={`anim-orb-b absolute -right-20 top-10 h-80 w-80 rounded-full blur-3xl ${
            theme === 'dark' ? 'bg-indigo-500/20' : 'bg-teal-300/26'
          }`}
        />
        <div
          className={`anim-orb-c absolute bottom-[-90px] left-1/3 h-96 w-96 rounded-full blur-3xl ${
            theme === 'dark' ? 'bg-emerald-500/14' : 'bg-indigo-300/22'
          }`}
        />
      </div>

      {/* Left Vertical Glass POS Rail */}
      <aside className="pos-glass-rail no-print relative z-10 flex w-[90px] shrink-0 flex-col items-center justify-between py-3 text-slate-300">
        <div className="flex w-full flex-col items-center gap-3 px-2">
          <button
            type="button"
            onClick={() => setTab('pos')}
            title="SparkBay POS"
            className="pos-btn-shine pos-pressable flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-400 via-cyan-400 to-blue-600 text-slate-950 shadow-lg shadow-sky-500/35 ring-1 ring-white/40 transition hover:scale-105"
          >
            <Droplets className="h-6 w-6" />
          </button>

          <nav className="flex w-full flex-col gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  title={`${item.label} (${item.shortcut})`}
                  className={`pos-pressable group relative flex w-full flex-col items-center gap-1 rounded-2xl px-1.5 py-2 text-[11px] font-semibold ${
                    active
                      ? 'pos-btn-shine bg-gradient-to-b from-sky-400/95 to-blue-600 text-white shadow-lg shadow-sky-500/35 ring-1 ring-white/30'
                      : 'text-slate-400 hover:bg-white/[0.08] hover:text-white'
                  }`}
                >
                  {active && (
                    <span className="absolute -left-1 top-1/2 h-5 w-1 -translate-y-1/2 rounded-full bg-cyan-300 shadow-[0_0_8px_rgba(103,232,249,0.9)]" />
                  )}
                  <Icon className="h-5 w-5 transition-transform duration-200 group-hover:-translate-y-0.5" />
                  <span className="leading-none">{item.label}</span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span
                      className={`anim-pop absolute right-1.5 top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 text-[9px] font-bold leading-none ${
                        active
                          ? 'bg-white text-slate-950 shadow-sm'
                          : item.badgeTone === 'ready'
                          ? 'bg-emerald-400 text-slate-950'
                          : item.badgeTone === 'warn'
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-slate-700 text-slate-100'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <button
          type="button"
          onClick={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
          title={`Switch to ${theme === 'light' ? 'Dark' : 'Light'} Mode`}
          className="pos-pressable flex w-16 flex-col items-center gap-1 rounded-xl border border-white/15 bg-white/[0.06] py-2 text-[10px] font-semibold text-slate-200 backdrop-blur-md hover:bg-white/[0.12] hover:text-white"
        >
          {theme === 'light' ? (
            <>
              <Moon className="h-4 w-4 text-sky-300" />
              <span>Dark UI</span>
            </>
          ) : (
            <>
              <Sun className="h-4 w-4 text-amber-300" />
              <span>Light UI</span>
            </>
          )}
        </button>
      </aside>

      {/* Main Content Shell */}
      <div className="relative z-10 flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Frosted Top Studio Header */}
        <header className="pos-glass-header no-print flex h-14 shrink-0 items-center justify-between gap-4 px-5">
          <button
            type="button"
            onClick={() => setTab('settings')}
            title="Click to edit Shop Name, Address & GST Settings"
            className="group flex min-w-0 items-center gap-3 rounded-xl px-2.5 py-1 text-left transition hover:bg-sky-500/10"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="pos-text-main truncate text-sm font-bold tracking-tight">
                  {data.settings.businessName}
                </span>
                <span className="inline-flex items-center gap-1 rounded-md border border-sky-500/20 bg-sky-500/12 px-1.5 py-0.5 text-[10px] font-semibold text-sky-600 opacity-85 transition group-hover:opacity-100">
                  <Pencil className="h-2.5 w-2.5" /> Edit Shop
                </span>
              </div>
              <div className="pos-text-muted truncate text-[11px]">
                {data.settings.address.replace(/\n+/g, ', ')}
                {data.settings.gstin ? ` · GSTIN ${data.settings.gstin}` : ''}
              </div>
            </div>
          </button>

          <div className="flex shrink-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setTab('settings')}
              title="Click to configure GST on/off & tax mode"
              className={`pos-glass-hover pos-pressable hidden rounded-xl px-3 py-1.5 text-[11px] font-semibold xl:inline-flex ${
                data.settings.gstEnabled
                  ? 'pos-subtle pos-text-sub'
                  : 'border border-amber-500/35 bg-amber-500/12 text-amber-600'
              }`}
            >
              {data.settings.gstEnabled
                ? data.settings.taxMode === 'inclusive'
                  ? 'GST Inclusive'
                  : 'GST Exclusive'
                : 'No GST (Off)'}
            </button>

            <button
              type="button"
              onClick={() => setTab('queue')}
              className="pos-subtle pos-glass-hover pos-pressable flex items-center gap-2 rounded-xl px-3 py-1.5 text-xs font-semibold"
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  occupiedBaysCount > 0 ? 'anim-live-pulse bg-sky-500' : 'bg-emerald-500'
                }`}
              />
              <span className="pos-text-main tabular-nums">
                {occupiedBaysCount}/{activeBaysTotal} Bays Busy
              </span>
            </button>

            <button
              type="button"
              onClick={() => setTab('invoices')}
              className="pos-glass-hover pos-pressable flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/12 px-3.5 py-1.5 text-left backdrop-blur-md"
            >
              <div>
                <div className="text-[9px] font-bold uppercase tracking-wider text-emerald-600">
                  Day #{data.settings.currentShiftId} ({data.shiftReport.totalOrders})
                </div>
                <div className="text-xs font-extrabold tabular-nums text-emerald-600">
                  {formatINR(data.shiftReport.grossSales)}
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setNewDayModalOpen(true)}
              title="Close current shift & start a new business day"
              className="pos-btn-shine pos-pressable inline-flex items-center gap-1.5 rounded-xl border border-amber-500/35 bg-amber-500/14 px-3 py-2 text-xs font-bold text-amber-600 backdrop-blur-md hover:bg-amber-500/22"
            >
              <Sunrise className="h-3.5 w-3.5" />
              <span>Start New Day</span>
            </button>

            <div className="pos-subtle pos-text-sub flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold tabular-nums">
              <Clock className="h-3.5 w-3.5 text-sky-500" />
              <span>{clock}</span>
            </div>
          </div>
        </header>

        {dayBanner && (
          <div className="no-print anim-toast-in flex items-center justify-center gap-2 border-b border-emerald-500/25 bg-emerald-500/14 px-4 py-1.5 text-xs font-semibold text-emerald-600 backdrop-blur-md">
            <Check className="h-3.5 w-3.5" />
            <span>{dayBanner}</span>
          </div>
        )}

        {/* Active Screen */}
        <main className="no-print min-h-0 flex-1 overflow-hidden p-4">
          <div key={tab} className="anim-tab-enter h-full min-h-0">
            {tab === 'pos' && (
              <PosRegister
                services={data.services}
                bays={data.bays}
                employees={data.employees}
                activeQueue={data.activeQueue}
                settings={data.settings}
                customerPrefill={customerPrefill}
                onClearPrefill={() => setCustomerPrefill(null)}
                onOrderCreated={async (order, openReceipt) => {
                  await loadAll();
                  if (openReceipt) {
                    setReceiptOrder(order);
                  }
                }}
                onServiceCatalogUpdated={loadAll}
              />
            )}

            {tab === 'queue' && (
              <BayQueueBoard
                orders={data.activeQueue}
                bays={data.bays}
                employees={data.employees}
                settings={data.settings}
                onUpdated={loadAll}
                onOpenReceipt={(order) => setReceiptOrder(order)}
              />
            )}

            {tab === 'invoices' && (
              <InvoicesReportsView
                initialOrders={data.recentOrders}
                initialReport={data.dailyReport}
                shiftReport={data.shiftReport}
                expenses={data.expenses}
                employees={data.employees}
                settings={data.settings}
                currentShiftId={data.settings.currentShiftId}
                onStartNewDay={() => setNewDayModalOpen(true)}
                onRefreshAll={loadAll}
                onOpenReceipt={(order) => setReceiptOrder(order)}
              />
            )}

            {tab === 'customers' && (
              <CustomersView
                customers={data.customers}
                onRefreshAll={loadAll}
                onStartTicketForCustomer={(customer, repeatItems) => {
                  setCustomerPrefill({ customer, repeatItems });
                  setTab('pos');
                }}
                onOpenReceipt={(order) => setReceiptOrder(order)}
              />
            )}

            {tab === 'inventory' && (
              <InventoryView
                items={data.inventory}
                transactions={data.inventoryTransactions}
                employees={data.employees}
                onRefreshAll={loadAll}
              />
            )}

            {(tab === 'catalog' || tab === 'settings') && (
              <CatalogSettingsView
                key={tab}
                mode={tab === 'settings' ? 'settings' : 'catalog'}
                services={data.services}
                bays={data.bays}
                employees={data.employees}
                settings={data.settings}
                onRefreshAll={loadAll}
              />
            )}
          </div>
        </main>
      </div>

      {receiptOrder && (
        <ReceiptModal
          order={receiptOrder}
          settings={data.settings}
          onClose={() => setReceiptOrder(null)}
        />
      )}

      {newDayModalOpen && (
        <StartNewDayModal
          settings={data.settings}
          shiftReport={data.shiftReport}
          activeQueue={data.activeQueue}
          onClose={() => setNewDayModalOpen(false)}
          onStarted={async (result) => {
            setNewDayModalOpen(false);
            await loadAll();
            setDayBanner(
              `Started Day #${result.newShiftId} — sales counter reset to ₹0.00 (${result.completedReadyCount} completed, ${result.carriedOverCount} carried over)`
            );
            setTimeout(() => setDayBanner(null), 5000);
          }}
        />
      )}
    </div>
  );
}

export default App;
