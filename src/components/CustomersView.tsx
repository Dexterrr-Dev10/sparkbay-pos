import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  Car,
  Check,
  Edit3,
  History,
  Phone,
  Plus,
  Printer,
  RefreshCw,
  Search,
  Sparkles,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { formatINR, VEHICLE_TYPES } from '../shared/gst';
import type {
  CustomerRecord,
  CustomerSaveInput,
  OrderItemRecord,
  OrderRecord,
  VehicleType,
} from '../shared/types';
import { getPosApi } from '../lib/api';

interface CustomersViewProps {
  customers: CustomerRecord[];
  onRefreshAll: () => Promise<void>;
  onStartTicketForCustomer: (
    customer: CustomerRecord,
    repeatItems?: OrderItemRecord[]
  ) => void;
  onOpenReceipt: (order: OrderRecord) => void;
}

const EMPTY_CUSTOMER: CustomerSaveInput = {
  name: '',
  phone: '',
  vehiclePlate: '',
  vehicleType: 'sedan',
  vehicleModel: '',
  notes: '',
};

export const CustomersView: React.FC<CustomersViewProps> = ({
  customers,
  onRefreshAll,
  onStartTicketForCustomer,
  onOpenReceipt,
}) => {
  const [search, setSearch] = useState('');
  const [vipOnly, setVipOnly] = useState(false);
  const [selectedId, setSelectedId] = useState<number | null>(
    customers[0]?.id ?? null
  );
  const [historyOrders, setHistoryOrders] = useState<OrderRecord[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<CustomerSaveInput | null>(null);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const stats = useMemo(() => {
    const vipCount = customers.filter((c) => c.visitCount >= 2).length;
    const totalLifetime = customers.reduce((sum, c) => sum + c.totalSpent, 0);
    return { total: customers.length, vipCount, totalLifetime };
  }, [customers]);

  const filteredCustomers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers.filter((c) => {
      if (vipOnly && c.visitCount < 2) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.vehiclePlate.toLowerCase().includes(q) ||
        c.vehicleModel.toLowerCase().includes(q) ||
        c.notes.toLowerCase().includes(q)
      );
    });
  }, [customers, vipOnly, search]);

  const selectedCustomer = useMemo(
    () =>
      customers.find((c) => c.id === selectedId) ??
      filteredCustomers[0] ??
      null,
    [customers, filteredCustomers, selectedId]
  );

  useEffect(() => {
    if (!selectedCustomer) {
      setHistoryOrders([]);
      return;
    }
    let cancelled = false;
    setLoadingHistory(true);
    getPosApi()
      .listOrders({ customerId: selectedCustomer.id, limit: 30 })
      .then((orders) => {
        if (!cancelled) setHistoryOrders(orders);
      })
      .finally(() => {
        if (!cancelled) setLoadingHistory(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedCustomer?.id]);

  const handleSaveCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCustomer || !editingCustomer.name.trim()) return;
    setSaving(true);
    try {
      const saved = await getPosApi().saveCustomer({
        ...editingCustomer,
        name: editingCustomer.name.trim(),
        phone: editingCustomer.phone.trim(),
        vehiclePlate: editingCustomer.vehiclePlate.trim().toUpperCase(),
        vehicleModel: editingCustomer.vehicleModel.trim(),
        notes: editingCustomer.notes.trim(),
      });
      setEditingCustomer(null);
      setSelectedId(saved.id);
      await onRefreshAll();
      setFeedback(`Saved profile for ${saved.name}`);
      setTimeout(() => setFeedback(null), 3200);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex h-full min-h-0 flex-col gap-4 overflow-y-auto pr-1">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div
          style={{ '--stagger': '0ms' } as React.CSSProperties}
          className="pos-surface pos-glass-hover anim-card-stagger rounded-2xl p-4"
        >
          <div className="flex items-center justify-between">
            <span className="pos-text-muted text-[11px] font-bold uppercase tracking-wider">
              Saved Customers
            </span>
            <Users className="h-4 w-4 text-sky-600" />
          </div>
          <div className="pos-text-main mt-1.5 text-2xl font-extrabold tabular-nums">
            {stats.total}
          </div>
          <div className="pos-text-muted mt-0.5 text-[11px]">
            Auto-tracked vehicle &amp; contact profiles
          </div>
        </div>

        <button
          type="button"
          style={{ '--stagger': '45ms' } as React.CSSProperties}
          onClick={() => setVipOnly((prev) => !prev)}
          className={`pos-surface pos-glass-hover pos-pressable anim-card-stagger rounded-2xl p-4 text-left ${
            vipOnly ? 'ring-2 ring-amber-500/60' : ''
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="pos-text-muted text-[11px] font-bold uppercase tracking-wider">
              Repeat / VIP Vehicles
            </span>
            <Award className="h-4 w-4 text-amber-500" />
          </div>
          <div className="mt-1.5 text-2xl font-extrabold tabular-nums text-amber-600">
            {stats.vipCount}
          </div>
          <div className="pos-text-muted mt-0.5 text-[11px]">
            {vipOnly ? 'Showing repeat guests (click to reset)' : '2+ visits · Click to filter VIP'}
          </div>
        </button>

        <div
          style={{ '--stagger': '90ms' } as React.CSSProperties}
          className="pos-surface pos-glass-hover anim-card-stagger rounded-2xl p-4"
        >
          <div className="flex items-center justify-between">
            <span className="pos-text-muted text-[11px] font-bold uppercase tracking-wider">
              Lifetime Customer Spend
            </span>
            <Sparkles className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="pos-text-main mt-1.5 text-2xl font-extrabold tabular-nums">
            {formatINR(stats.totalLifetime)}
          </div>
          <div className="pos-text-muted mt-0.5 text-[11px]">
            Cumulative billed revenue across clients
          </div>
        </div>
      </div>

      {/* Filter & Actions */}
      <div className="pos-surface flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pos-text-muted pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, plate, phone, car model..."
              className="pos-input w-64 rounded-xl py-2 pl-8 pr-3 text-xs sm:w-72"
            />
          </div>
          <button
            type="button"
            onClick={() => setVipOnly((v) => !v)}
            className={`rounded-xl border px-3 py-2 text-xs font-bold transition ${
              vipOnly
                ? 'border-amber-500 bg-amber-500/15 text-amber-600'
                : 'pos-subtle pos-text-sub hover:border-sky-500/40'
            }`}
          >
            Repeat / VIP Only
          </button>
        </div>

        <div className="flex items-center gap-2">
          {feedback && (
            <span className="anim-toast-in inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-600">
              <Check className="h-3.5 w-3.5" /> {feedback}
            </span>
          )}
          <button
            type="button"
            onClick={() => setEditingCustomer({ ...EMPTY_CUSTOMER })}
            className="pos-btn-shine pos-pressable inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-3.5 py-2 text-xs font-bold text-white shadow hover:bg-sky-500"
          >
            <UserPlus className="h-4 w-4" /> Add Customer
          </button>
        </div>
      </div>

      {/* Directory + Service History Split View */}
      <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 xl:grid-cols-3">
        <div className="pos-surface flex min-h-[320px] flex-col overflow-hidden rounded-2xl p-4 xl:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="pos-text-main text-sm font-bold">
              Customers &amp; Registered Vehicles ({filteredCustomers.length})
            </h2>
          </div>

          {filteredCustomers.length === 0 ? (
            <div className="pos-subtle flex flex-1 flex-col items-center justify-center rounded-2xl border-dashed py-12 text-center">
              <Car className="pos-text-muted mb-2 h-8 w-8 opacity-60" />
              <p className="pos-text-sub text-xs font-semibold">
                No customer profiles match your filter yet.
              </p>
            </div>
          ) : (
            <div className="min-h-0 flex-1 space-y-2 overflow-y-auto pr-1">
              {filteredCustomers.map((cust) => {
                const isSelected = selectedCustomer?.id === cust.id;
                const tierLabel =
                  VEHICLE_TYPES.find((v) => v.id === cust.vehicleType)?.shortLabel ??
                  cust.vehicleType;

                return (
                  <div
                    key={cust.id}
                    onClick={() => setSelectedId(cust.id)}
                    className={`pos-subtle pos-glass-hover flex cursor-pointer flex-wrap items-center justify-between gap-3 rounded-xl p-3.5 ${
                      isSelected ? 'ring-2 ring-sky-500/60' : ''
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="pos-text-main text-sm font-bold">
                          {cust.name}
                        </span>
                        {cust.visitCount >= 3 && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-600">
                            <Award className="h-3 w-3" /> VIP
                          </span>
                        )}
                        <span className="rounded-full bg-sky-500/12 px-2 py-0.5 text-[10px] font-bold text-sky-600">
                          {cust.visitCount} visit{cust.visitCount === 1 ? '' : 's'}
                        </span>
                      </div>

                      <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs">
                        {cust.vehiclePlate && (
                          <span className="inline-flex shrink-0 overflow-hidden rounded-md border border-slate-300 bg-white text-slate-950">
                            <span className="bg-blue-700 px-1 py-0.5 text-[8px] font-extrabold text-white">
                              IND
                            </span>
                            <span className="studio-plate px-1.5 py-0.5 text-[11px] font-extrabold">
                              {cust.vehiclePlate}
                            </span>
                          </span>
                        )}
                        <span className="pos-text-sub font-semibold">
                          {cust.vehicleModel || tierLabel}
                        </span>
                        {cust.phone && (
                          <span className="pos-text-muted inline-flex items-center gap-1">
                            <Phone className="h-3 w-3" /> {cust.phone}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <div className="mr-1 text-right">
                        <div className="pos-text-main text-sm font-extrabold tabular-nums">
                          {formatINR(cust.totalSpent)}
                        </div>
                        <div className="pos-text-muted text-[10px]">Total spend</div>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onStartTicketForCustomer(cust);
                        }}
                        className="pos-pressable inline-flex items-center gap-1 rounded-xl bg-sky-600 px-3 py-1.5 text-xs font-bold text-white shadow hover:bg-sky-500"
                      >
                        <Plus className="h-3.5 w-3.5" /> New Ticket
                      </button>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditingCustomer({
                            id: cust.id,
                            name: cust.name,
                            phone: cust.phone,
                            vehiclePlate: cust.vehiclePlate,
                            vehicleType: cust.vehicleType,
                            vehicleModel: cust.vehicleModel,
                            notes: cust.notes,
                          });
                        }}
                        className="pos-surface pos-text-sub rounded-lg p-1.5 hover:border-sky-500 hover:text-sky-600"
                        title="Edit customer profile & VIP notes"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Service History Inspector */}
        <div className="pos-surface flex min-h-[280px] flex-col rounded-2xl p-4">
          <div className="mb-3 flex items-center justify-between border-b border-[var(--border-card)] pb-2.5">
            <h3 className="pos-text-main flex items-center gap-2 text-sm font-bold">
              <History className="h-4 w-4 text-sky-600" />
              Service History
            </h3>
            {selectedCustomer && (
              <span className="pos-text-muted text-xs font-semibold">
                {selectedCustomer.name}
              </span>
            )}
          </div>

          {!selectedCustomer ? (
            <div className="pos-text-muted flex flex-1 items-center justify-center text-xs">
              Select a customer to view their past visits &amp; invoices.
            </div>
          ) : (
            <div className="flex min-h-0 flex-1 flex-col gap-3">
              {selectedCustomer.notes && (
                <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-700">
                  <strong>Notes:</strong> {selectedCustomer.notes}
                </div>
              )}

              {loadingHistory ? (
                <div className="pos-text-muted py-10 text-center text-xs">
                  Loading visit history...
                </div>
              ) : historyOrders.length === 0 ? (
                <div className="pos-subtle flex flex-1 flex-col items-center justify-center rounded-xl border-dashed p-6 text-center text-xs pos-text-muted">
                  No completed or queued tickets linked yet.
                </div>
              ) : (
                <div className="min-h-0 flex-1 space-y-2 overflow-y-auto pr-1">
                  {historyOrders.map((ord) => (
                    <div
                      key={ord.id}
                      className="pos-subtle space-y-1.5 rounded-xl p-3 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="pos-text-main font-bold">
                          {ord.invoiceNumber ?? ord.ticketNumber}
                        </span>
                        <span className="pos-text-main font-extrabold tabular-nums">
                          {formatINR(ord.grandTotal)}
                        </span>
                      </div>
                      <div className="pos-text-muted text-[11px]">
                        {new Date(ord.createdAt).toLocaleString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                        {ord.technicianName ? ` · ${ord.technicianName}` : ''}
                      </div>
                      <div className="pos-text-sub truncate text-[11px] font-medium">
                        {ord.items.map((i) => i.serviceName).join(', ')}
                      </div>
                      <div className="flex items-center justify-between pt-1">
                        <button
                          type="button"
                          onClick={() =>
                            onStartTicketForCustomer(selectedCustomer, ord.items)
                          }
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/12 px-2.5 py-1 text-[11px] font-bold text-emerald-600 hover:bg-emerald-500/20"
                        >
                          <RefreshCw className="h-3 w-3" /> Repeat Wash
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenReceipt(ord)}
                          className="pos-surface pos-text-sub inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold hover:border-sky-500 hover:text-sky-600"
                        >
                          <Printer className="h-3 w-3" /> Receipt
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Add / Edit Customer Modal */}
      {editingCustomer && (
        <div className="anim-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-md">
          <form
            onSubmit={handleSaveCustomer}
            className="pos-surface anim-modal-in w-full max-w-lg space-y-4 rounded-2xl p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="pos-text-main text-base font-bold">
                {editingCustomer.id ? 'Edit Customer Profile' : 'Add Customer Profile'}
              </h3>
              <button
                type="button"
                onClick={() => setEditingCustomer(null)}
                className="pos-text-muted rounded-lg p-1 hover:bg-slate-500/15"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="pos-text-sub mb-1 block text-xs font-semibold">
                  Customer Name *
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={editingCustomer.name}
                  onChange={(e) =>
                    setEditingCustomer({ ...editingCustomer, name: e.target.value })
                  }
                  placeholder="e.g. Rohan Deshmukh"
                  className="pos-input w-full rounded-xl px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="pos-text-sub mb-1 block text-xs font-semibold">
                  Mobile Number
                </label>
                <input
                  type="tel"
                  value={editingCustomer.phone}
                  onChange={(e) =>
                    setEditingCustomer({ ...editingCustomer, phone: e.target.value })
                  }
                  placeholder="98..."
                  className="pos-input w-full rounded-xl px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="pos-text-sub mb-1 block text-xs font-semibold">
                  Vehicle Plate
                </label>
                <input
                  type="text"
                  value={editingCustomer.vehiclePlate}
                  onChange={(e) =>
                    setEditingCustomer({
                      ...editingCustomer,
                      vehiclePlate: e.target.value.toUpperCase(),
                    })
                  }
                  placeholder="MH-12-AB-1234"
                  className="studio-plate pos-input w-full rounded-xl px-3 py-2 text-sm uppercase"
                />
              </div>
              <div>
                <label className="pos-text-sub mb-1 block text-xs font-semibold">
                  Vehicle Size
                </label>
                <select
                  value={editingCustomer.vehicleType}
                  onChange={(e) =>
                    setEditingCustomer({
                      ...editingCustomer,
                      vehicleType: e.target.value as VehicleType,
                    })
                  }
                  className="pos-input w-full rounded-xl px-3 py-2 text-sm"
                >
                  {VEHICLE_TYPES.map((vt) => (
                    <option key={vt.id} value={vt.id}>
                      {vt.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="pos-text-sub mb-1 block text-xs font-semibold">
                  Car Model
                </label>
                <input
                  type="text"
                  value={editingCustomer.vehicleModel}
                  onChange={(e) =>
                    setEditingCustomer({
                      ...editingCustomer,
                      vehicleModel: e.target.value,
                    })
                  }
                  placeholder="e.g. Hyundai Creta"
                  className="pos-input w-full rounded-xl px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="pos-text-sub mb-1 block text-xs font-semibold">
                Preferences / VIP Notes
              </label>
              <textarea
                rows={2}
                value={editingCustomer.notes}
                onChange={(e) =>
                  setEditingCustomer({ ...editingCustomer, notes: e.target.value })
                }
                placeholder="e.g. Prefers matte dashboard finish, Ceramic Annual Plan member"
                className="pos-input w-full rounded-xl px-3 py-2 text-sm"
              />
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setEditingCustomer(null)}
                className="pos-subtle pos-text-sub rounded-xl px-4 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="pos-btn-shine pos-pressable rounded-xl bg-sky-600 px-5 py-2 text-xs font-bold text-white shadow hover:bg-sky-500 disabled:opacity-50"
              >
                {saving ? 'Saving...' : 'Save Customer'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
