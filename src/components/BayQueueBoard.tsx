import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  Droplets,
  Key,
  MessageCircle,
  Printer,
  Search,
  Sparkles,
  User,
  Wrench,
  XCircle,
} from 'lucide-react';
import { formatINR, VEHICLE_TYPES } from '../shared/gst';
import type {
  EmployeeRecord,
  JobStatus,
  OrderRecord,
  PaymentInput,
  StudioSettings,
  WashBay,
} from '../shared/types';
import { getPosApi } from '../lib/api';
import { CheckoutModal } from './CheckoutModal';

interface BayQueueBoardProps {
  orders: OrderRecord[];
  bays: WashBay[];
  employees: EmployeeRecord[];
  settings: StudioSettings;
  onUpdated: () => Promise<void>;
  onOpenReceipt: (order: OrderRecord) => void;
}

const COLUMNS: Array<{
  status: JobStatus;
  title: string;
  topAccent: string;
  badge: string;
  emptyText: string;
}> = [
  {
    status: 'waiting',
    title: 'Waiting Queue',
    topAccent: 'border-t-4 border-t-amber-500',
    badge: 'bg-amber-500/15 text-amber-600',
    emptyText: 'No vehicles waiting',
  },
  {
    status: 'washing',
    title: 'In Wash Bay',
    topAccent: 'border-t-4 border-t-sky-500',
    badge: 'bg-sky-500/15 text-sky-600',
    emptyText: 'Wash bays clear',
  },
  {
    status: 'detailing',
    title: 'Detailing / Coating',
    topAccent: 'border-t-4 border-t-violet-500',
    badge: 'bg-violet-500/15 text-violet-600',
    emptyText: 'No active detailing jobs',
  },
  {
    status: 'ready',
    title: 'Ready for Pickup',
    topAccent: 'border-t-4 border-t-emerald-500',
    badge: 'bg-emerald-500/15 text-emerald-600',
    emptyText: 'No cars awaiting pickup',
  },
];

function formatElapsed(iso: string | null, nowMs: number): string {
  if (!iso) return '0m';
  const diffMins = Math.max(0, Math.floor((nowMs - new Date(iso).getTime()) / 60000));
  if (diffMins < 60) return `${diffMins}m`;
  const hrs = Math.floor(diffMins / 60);
  const mins = diffMins % 60;
  return `${hrs}h ${mins}m`;
}

export const BayQueueBoard: React.FC<BayQueueBoardProps> = ({
  orders,
  bays,
  employees,
  settings,
  onUpdated,
  onOpenReceipt,
}) => {
  const [search, setSearch] = useState('');
  const [unpaidOnly, setUnpaidOnly] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [busyOrderId, setBusyOrderId] = useState<number | null>(null);
  const [collectOrder, setCollectOrder] = useState<OrderRecord | null>(null);
  const [notifyBanner, setNotifyBanner] = useState<string | null>(null);

  useEffect(() => {
    const interval = setInterval(() => setNowMs(Date.now()), 30000);
    return () => clearInterval(interval);
  }, []);

  const activeBays = useMemo(() => bays.filter((b) => b.isActive), [bays]);
  const activeEmployees = useMemo(() => employees.filter((e) => e.isActive), [employees]);

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      if (unpaidOnly && o.paymentStatus === 'paid') return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          o.vehiclePlate.toLowerCase().includes(q) ||
          o.ticketNumber.toLowerCase().includes(q) ||
          o.customerName.toLowerCase().includes(q) ||
          o.vehicleModel.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [orders, unpaidOnly, search]);

  const bayOccupancy = useMemo(() => {
    const map = new Map<number, OrderRecord>();
    for (const o of orders) {
      if (o.bayId && (o.status === 'washing' || o.status === 'detailing')) {
        map.set(o.bayId, o);
      }
    }
    return map;
  }, [orders]);

  const updateJob = async (
    orderId: number,
    patch: {
      status?: JobStatus;
      bayId?: number | null;
      employeeId?: number | null;
      technicianName?: string;
    }
  ) => {
    try {
      setBusyOrderId(orderId);
      await getPosApi().updateOrderJob({ orderId, ...patch });
      await onUpdated();
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleCollectPayment = async (
    payments: PaymentInput[],
    markCompleted: boolean
  ) => {
    if (!collectOrder) return;
    const updated = await getPosApi().addPayments({
      orderId: collectOrder.id,
      payments,
      markCompleted,
    });
    setCollectOrder(null);
    await onUpdated();
    onOpenReceipt(updated);
  };

  const buildPickupMessage = (job: OrderRecord): string => {
    const vehicleLabel =
      VEHICLE_TYPES.find((v) => v.id === job.vehicleType)?.shortLabel ??
      job.vehicleType;
    const balanceDue = Math.max(0, job.grandTotal - job.paidAmount);
    const payStatus =
      balanceDue > 0.01
        ? `Balance Due: ${formatINR(balanceDue)}`
        : 'Payment: Paid';
    return `Hi ${job.customerName}! Your ${
      job.vehicleModel || vehicleLabel
    } (${job.vehiclePlate}) is ready for pickup at ${
      settings.businessName
    }. Ticket ${job.ticketNumber} · Total ${formatINR(
      job.grandTotal
    )} (${payStatus}).`;
  };

  const handleNotifyCustomer = async (job: OrderRecord, viaWhatsApp: boolean) => {
    const message = buildPickupMessage(job);
    try {
      await navigator.clipboard.writeText(message);
    } catch {
      // clipboard fallback ignored in headless mode
    }
    if (viaWhatsApp && job.customerPhone.trim()) {
      const res = await getPosApi().openWhatsApp(job.customerPhone, message);
      setNotifyBanner(
        res.ok
          ? `Opened WhatsApp alert for ${job.customerName} (${job.vehiclePlate})`
          : res.error || 'Pickup message copied to clipboard!'
      );
    } else {
      setNotifyBanner(`Pickup message copied for ${job.vehiclePlate}!`);
    }
    setTimeout(() => setNotifyBanner(null), 3500);
  };

  const totalUnpaidReady = orders.filter(
    (o) => o.status === 'ready' && o.paymentStatus !== 'paid'
  ).length;

  return (
    <div className="flex h-full min-h-0 flex-col gap-4">
      {/* Bay Occupancy Floor Strip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {activeBays.map((bay, idx) => {
          const job = bayOccupancy.get(bay.id);
          const isDetailing = job?.status === 'detailing';
          return (
            <div
              key={bay.id}
              style={{ '--stagger': `${idx * 45}ms` } as React.CSSProperties}
              className={`pos-surface pos-glass-hover anim-card-stagger relative overflow-hidden rounded-2xl border-t-4 p-3.5 ${
                job
                  ? isDetailing
                    ? 'border-t-violet-500'
                    : 'border-t-sky-500'
                  : 'border-t-emerald-500'
              }`}
            >
              {job && (
                <div className="pointer-events-none absolute inset-x-0 top-0 h-0.5 overflow-hidden">
                  <div
                    className={`anim-bay-shimmer h-full w-1/2 ${
                      isDetailing
                        ? 'bg-gradient-to-r from-transparent via-violet-300 to-transparent'
                        : 'bg-gradient-to-r from-transparent via-sky-300 to-transparent'
                    }`}
                  />
                </div>
              )}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span
                    className={`h-2.5 w-2.5 rounded-full ${
                      job
                        ? isDetailing
                          ? 'anim-live-pulse bg-violet-500'
                          : 'anim-live-pulse bg-sky-500'
                        : 'bg-emerald-500'
                    }`}
                  />
                  <span className="pos-text-main text-xs font-bold">{bay.name}</span>
                </div>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                    job
                      ? isDetailing
                        ? 'bg-violet-500/15 text-violet-600'
                        : 'bg-sky-500/15 text-sky-600'
                      : 'bg-emerald-500/15 text-emerald-600'
                  }`}
                >
                  {job ? (isDetailing ? 'Detailing' : 'Washing') : 'Open Bay'}
                </span>
              </div>

              {job ? (
                <div className="mt-3 flex items-end justify-between gap-2">
                  <div className="min-w-0">
                    <div className="inline-flex overflow-hidden rounded-md border border-slate-300 bg-white text-slate-950">
                      <span className="bg-blue-700 px-1 py-0.5 text-[8px] font-extrabold text-white">
                        IND
                      </span>
                      <span className="studio-plate px-1.5 py-0.5 text-xs font-extrabold">
                        {job.vehiclePlate}
                      </span>
                    </div>
                    <div className="pos-text-muted mt-1 truncate text-xs font-medium">
                      {job.vehicleModel || job.customerName}
                      {job.technicianName ? ` · ${job.technicianName}` : ''}
                    </div>
                  </div>
                  <div className="pos-subtle flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-xs font-bold tabular-nums text-sky-600">
                    <Clock className="h-3 w-3" />
                    {formatElapsed(job.startedAt ?? job.createdAt, nowMs)}
                  </div>
                </div>
              ) : (
                <div className="pos-text-muted mt-3 text-xs">
                  Bay idle · ready for next {bay.bayType === 'detailing' ? 'detailing' : 'wash'} job
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Filter Bar */}
      <div className="pos-surface flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span className="pos-text-main font-bold">
            Active Queue: {orders.length} vehicles
          </span>
          {totalUnpaidReady > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 font-semibold text-amber-600">
              <AlertCircle className="h-3.5 w-3.5" />
              {totalUnpaidReady} ready vehicle(s) awaiting payment
            </span>
          )}
          {notifyBanner && (
            <span className="anim-toast-in inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-0.5 font-semibold text-emerald-600">
              <Check className="h-3.5 w-3.5" /> {notifyBanner}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setUnpaidOnly((v) => !v)}
            className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
              unpaidOnly
                ? 'border-amber-500 bg-amber-500/15 text-amber-600'
                : 'pos-subtle pos-text-sub hover:border-sky-500/40'
            }`}
          >
            Unpaid Only
          </button>
          <div className="relative">
            <Search className="pos-text-muted pointer-events-none absolute left-3 top-2 h-3.5 w-3.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter plate, ticket, owner..."
              className="pos-input w-56 rounded-xl py-1.5 pl-8 pr-3 text-xs"
            />
          </div>
        </div>
      </div>

      {/* 4-Column Stage Kanban */}
      <div className="grid min-h-0 flex-1 grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-4">
        {COLUMNS.map((col) => {
          const colOrders = filteredOrders.filter((o) => o.status === col.status);
          return (
            <div
              key={col.status}
              className={`pos-surface flex min-h-0 flex-col overflow-hidden rounded-2xl ${col.topAccent}`}
            >
              <div className="flex items-center justify-between border-b border-[var(--border-card)] px-4 py-3">
                <h3 className="pos-text-main text-sm font-bold">{col.title}</h3>
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${col.badge}`}>
                  {colOrders.length}
                </span>
              </div>

              <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3">
                {colOrders.length === 0 ? (
                  <div className="pos-subtle pos-text-muted flex h-36 flex-col items-center justify-center gap-2 rounded-xl border-dashed text-xs">
                    <Sparkles className="h-5 w-5 opacity-45" />
                    <span>{col.emptyText}</span>
                  </div>
                ) : (
                  colOrders.map((job, idx) => {
                    const vehicleLabel =
                      VEHICLE_TYPES.find((v) => v.id === job.vehicleType)?.shortLabel ??
                      job.vehicleType;
                    const balanceDue = Math.max(0, job.grandTotal - job.paidAmount);
                    const isBusy = busyOrderId === job.id;

                    return (
                      <div
                        key={job.id}
                        style={{ '--stagger': `${Math.min(idx, 8) * 35}ms` } as React.CSSProperties}
                        className="pos-subtle pos-glass-hover anim-card-stagger rounded-xl p-3.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="inline-flex shrink-0 overflow-hidden rounded-md border border-slate-300 bg-white text-slate-950">
                                <span className="bg-blue-700 px-1 py-0.5 text-[8px] font-extrabold text-white">
                                  IND
                                </span>
                                <span className="studio-plate px-1.5 py-0.5 text-[11px] font-extrabold">
                                  {job.vehiclePlate}
                                </span>
                              </span>
                              <span className="pos-text-muted text-[11px] font-semibold">
                                {job.ticketNumber}
                              </span>
                            </div>
                            <div className="pos-text-sub mt-1.5 text-xs font-semibold">
                              {vehicleLabel}
                              {job.vehicleModel ? ` · ${job.vehicleModel}` : ''}
                            </div>
                          </div>

                          <div className="flex flex-col items-end gap-1">
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                                job.paymentStatus === 'paid'
                                  ? 'bg-emerald-500/15 text-emerald-600'
                                  : job.paymentStatus === 'partial'
                                  ? 'bg-sky-500/15 text-sky-600'
                                  : 'bg-amber-500/15 text-amber-600'
                              }`}
                            >
                              {job.paymentStatus}
                            </span>
                            <span className="pos-text-muted inline-flex items-center gap-1 text-[11px]">
                              <Clock className="h-3 w-3" />
                              {formatElapsed(job.createdAt, nowMs)}
                            </span>
                          </div>
                        </div>

                        <div className="pos-text-muted mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                          <span className="inline-flex items-center gap-1">
                            <User className="h-3 w-3" /> {job.customerName}
                            {job.customerPhone ? ` (${job.customerPhone})` : ''}
                          </span>
                          {job.technicianName && (
                            <span className="inline-flex items-center gap-1 font-semibold text-sky-600">
                              <Wrench className="h-3 w-3" /> {job.technicianName}
                            </span>
                          )}
                          {job.keyTag && (
                            <span className="inline-flex items-center gap-1 rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-700">
                              <Key className="h-2.5 w-2.5" /> #{job.keyTag}
                            </span>
                          )}
                        </div>

                        {job.inspectionTags.length > 0 && (
                          <div className="mt-1.5 flex flex-wrap gap-1">
                            {job.inspectionTags.map((tag) => (
                              <span
                                key={tag}
                                className="rounded bg-amber-500/12 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700"
                              >
                                {tag}
                              </span>
                            ))}
                          </div>
                        )}

                        <div className="pos-surface mt-2.5 space-y-1 rounded-lg p-2.5 text-xs">
                          {job.items.map((item) => (
                            <div
                              key={item.id}
                              className="flex items-center justify-between gap-2"
                            >
                              <span className="pos-text-main truncate font-medium">
                                {item.serviceName}
                                {item.quantity > 1 ? ` ×${item.quantity}` : ''}
                              </span>
                              <span className="pos-text-muted shrink-0 tabular-nums">
                                {formatINR(item.lineTotal)}
                              </span>
                            </div>
                          ))}
                          {job.notes && (
                            <div className="border-t border-[var(--border-card)] pt-1 text-[11px] italic text-amber-600">
                              Note: {job.notes}
                            </div>
                          )}
                        </div>

                        <div className="mt-2.5 grid grid-cols-2 gap-1.5">
                          <select
                            value={job.bayId ?? ''}
                            disabled={isBusy}
                            onChange={(e) =>
                              updateJob(job.id, {
                                bayId: e.target.value ? Number(e.target.value) : null,
                              })
                            }
                            aria-label="Assign bay"
                            className="pos-input w-full rounded-lg px-2 py-1 text-[11px] font-medium"
                          >
                            <option value="">No Bay</option>
                            {activeBays.map((b) => (
                              <option key={b.id} value={b.id}>
                                {b.name}
                              </option>
                            ))}
                          </select>
                          <select
                            value={job.employeeId ?? ''}
                            disabled={isBusy}
                            onChange={(e) => {
                              const empId = e.target.value
                                ? Number(e.target.value)
                                : null;
                              const emp = employees.find((m) => m.id === empId);
                              updateJob(job.id, {
                                employeeId: empId,
                                technicianName: emp ? emp.name : '',
                              });
                            }}
                            aria-label="Assign employee"
                            className="pos-input w-full rounded-lg px-2 py-1 text-[11px] font-medium"
                          >
                            <option value="">Unassigned</option>
                            {activeEmployees.map((emp) => (
                              <option key={emp.id} value={emp.id}>
                                {emp.name}
                              </option>
                            ))}
                            {job.employeeId &&
                              !activeEmployees.some((e) => e.id === job.employeeId) && (
                                <option value={job.employeeId}>
                                  {job.technicianName || `Staff #${job.employeeId}`}
                                </option>
                              )}
                          </select>
                        </div>

                        <div className="mt-2 flex items-center justify-between">
                          <span className="pos-text-muted text-[10px] font-semibold uppercase tracking-wider">
                            Job Total
                          </span>
                          <div className="pos-text-main text-right text-sm font-extrabold tabular-nums">
                            {formatINR(job.grandTotal)}
                          </div>
                        </div>

                        <div className="mt-3 flex flex-wrap items-center gap-1 border-t border-[var(--border-card)] pt-2.5">
                          {job.status === 'waiting' && (
                            <>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => updateJob(job.id, { status: 'washing' })}
                                className="inline-flex flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-lg bg-sky-600 px-2 py-1.5 text-[11px] font-bold text-white hover:bg-sky-500"
                              >
                                <Droplets className="h-3.5 w-3.5 shrink-0" /> Wash
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => updateJob(job.id, { status: 'detailing' })}
                                className="inline-flex items-center justify-center gap-1 whitespace-nowrap rounded-lg border border-violet-500/35 bg-violet-500/12 px-2 py-1.5 text-[11px] font-bold text-violet-600 hover:bg-violet-500/20"
                              >
                                <Sparkles className="h-3.5 w-3.5 shrink-0" /> Detail
                              </button>
                            </>
                          )}

                          {job.status === 'washing' && (
                            <>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => updateJob(job.id, { status: 'detailing' })}
                                className="inline-flex items-center justify-center gap-1 whitespace-nowrap rounded-lg border border-violet-500/35 bg-violet-500/12 px-2.5 py-1.5 text-[11px] font-bold text-violet-600 hover:bg-violet-500/20"
                              >
                                <Sparkles className="h-3.5 w-3.5 shrink-0" /> Detail
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => updateJob(job.id, { status: 'ready' })}
                                className="inline-flex flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-500"
                              >
                                Mark Ready <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                              </button>
                            </>
                          )}

                          {job.status === 'detailing' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => updateJob(job.id, { status: 'ready' })}
                              className="inline-flex flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-500"
                            >
                              Mark Ready <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                            </button>
                          )}

                          {job.status === 'ready' && (
                            <>
                              {job.paymentStatus !== 'paid' ? (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => setCollectOrder(job)}
                                  className="inline-flex flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-extrabold text-white hover:bg-emerald-500"
                                >
                                  <CreditCard className="h-3.5 w-3.5 shrink-0" />
                                  Collect {formatINR(balanceDue)}
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => updateJob(job.id, { status: 'completed' })}
                                  className="inline-flex flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-extrabold text-white hover:bg-emerald-500"
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                                  Handover
                                </button>
                              )}
                            </>
                          )}

                          {job.status !== 'ready' && job.paymentStatus !== 'paid' && (
                            <button
                              type="button"
                              title="Collect Payment Early"
                              onClick={() => setCollectOrder(job)}
                              className="pos-surface rounded-lg p-1.5 text-emerald-600 hover:border-emerald-500"
                            >
                              <CreditCard className="h-3.5 w-3.5" />
                            </button>
                          )}

                          <button
                            type="button"
                            title="Copy pickup alert message (WhatsApp ready)"
                            onClick={() => handleNotifyCustomer(job, false)}
                            className={`pos-surface rounded-lg p-1.5 transition ${
                              job.status === 'ready'
                                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-600 hover:bg-emerald-500/20'
                                : 'pos-text-sub hover:border-sky-500 hover:text-sky-600'
                            }`}
                          >
                            <MessageCircle className="h-3.5 w-3.5" />
                          </button>

                          {job.customerPhone.trim().length >= 8 && (
                            <button
                              type="button"
                              title="Send pickup alert via WhatsApp"
                              onClick={() => handleNotifyCustomer(job, true)}
                              className="inline-flex items-center rounded-lg border border-emerald-500/35 bg-emerald-500/12 px-1.5 py-1 text-[10px] font-extrabold text-emerald-600 hover:bg-emerald-500/22"
                            >
                              WA
                            </button>
                          )}

                          <button
                            type="button"
                            title="View / Print Ticket or Invoice"
                            onClick={() => onOpenReceipt(job)}
                            className="pos-surface pos-text-sub rounded-lg p-1.5 hover:border-sky-500 hover:text-sky-600"
                          >
                            <Printer className="h-3.5 w-3.5" />
                          </button>

                          <button
                            type="button"
                            title="Cancel Job"
                            onClick={() => {
                              if (
                                window.confirm(
                                  `Cancel job ${job.ticketNumber} (${job.vehiclePlate})?`
                                )
                              ) {
                                updateJob(job.id, { status: 'cancelled' });
                              }
                            }}
                            className="pos-surface pos-text-muted rounded-lg p-1.5 hover:border-rose-500 hover:text-rose-500"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>

      {collectOrder && (
        <CheckoutModal
          title={`Settle ${collectOrder.ticketNumber}`}
          subtitle={`${collectOrder.vehiclePlate} · ${collectOrder.customerName}`}
          totalDue={collectOrder.grandTotal}
          alreadyPaid={collectOrder.paidAmount}
          allowMarkCompleted={true}
          defaultMarkCompleted={collectOrder.status === 'ready'}
          upiId={settings.upiId}
          businessName={settings.businessName}
          onCancel={() => setCollectOrder(null)}
          onConfirm={handleCollectPayment}
        />
      )}
    </div>
  );
};
