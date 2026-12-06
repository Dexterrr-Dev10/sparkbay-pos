import React, { useEffect, useState } from 'react';
import {
  Banknote,
  Calendar,
  CreditCard,
  Download,
  FileText,
  IndianRupee,
  Plus,
  Printer,
  RotateCcw,
  Search,
  Smartphone,
  Sunrise,
  Trash2,
  Wallet,
} from 'lucide-react';
import { formatINR, VEHICLE_TYPES } from '../shared/gst';
import type {
  DailyReportSummary,
  EmployeeRecord,
  ExpenseCategory,
  ExpenseCreateInput,
  ExpenseRecord,
  OrderRecord,
  PaymentInput,
  PaymentStatus,
  StudioSettings,
} from '../shared/types';
import { getPosApi } from '../lib/api';
import { CheckoutModal } from './CheckoutModal';

interface InvoicesReportsViewProps {
  initialOrders: OrderRecord[];
  initialReport: DailyReportSummary;
  shiftReport: DailyReportSummary;
  expenses: ExpenseRecord[];
  employees: EmployeeRecord[];
  settings: StudioSettings;
  currentShiftId: number;
  onStartNewDay: () => void;
  onRefreshAll: () => Promise<void>;
  onOpenReceipt: (order: OrderRecord) => void;
}

const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Wash Chemicals',
  'Staff Snacks / Tea',
  'Water / Electricity',
  'Equipment & Repair',
  'Other',
];

function todayLocalStr(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

export const InvoicesReportsView: React.FC<InvoicesReportsViewProps> = ({
  initialOrders,
  shiftReport,
  expenses,
  employees,
  settings,
  currentShiftId,
  onStartNewDay,
  onRefreshAll,
  onOpenReceipt,
}) => {
  const [section, setSection] = useState<'invoices' | 'expenses'>('invoices');
  const [reportScope, setReportScope] = useState<'shift' | 'date'>('shift');
  const [dateFilter, setDateFilter] = useState(todayLocalStr());
  const [showAllDates, setShowAllDates] = useState(true);
  const [search, setSearch] = useState('');
  const [paymentFilter, setPaymentFilter] = useState<PaymentStatus | 'all'>('all');
  const [orders, setOrders] = useState<OrderRecord[]>(initialOrders);
  const [report, setReport] = useState<DailyReportSummary>(shiftReport);
  const [collectOrder, setCollectOrder] = useState<OrderRecord | null>(null);
  const [loading, setLoading] = useState(false);

  const [expenseForm, setExpenseForm] = useState<{
    title: string;
    category: ExpenseCategory;
    amount: string;
    paymentMethod: 'cash' | 'upi' | 'card';
    paidBy: string;
    note: string;
  }>({
    title: '',
    category: 'Wash Chemicals',
    amount: '',
    paymentMethod: 'cash',
    paidBy: employees.find((e) => e.isActive)?.name ?? '',
    note: '',
  });
  const [savingExpense, setSavingExpense] = useState(false);

  const loadFiltered = async () => {
    setLoading(true);
    try {
      const api = getPosApi();
      const [fetchedOrders, fetchedReport] = await Promise.all([
        api.listOrders({
          search: search.trim() || undefined,
          paymentStatus: paymentFilter,
          date: showAllDates ? undefined : dateFilter,
          shiftId: reportScope === 'shift' && showAllDates ? currentShiftId : undefined,
          limit: 200,
        }),
        reportScope === 'shift'
          ? api.getShiftReport(currentShiftId)
          : api.getDailyReport(dateFilter),
      ]);
      setOrders(fetchedOrders);
      setReport(fetchedReport);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadFiltered();
  }, [reportScope, dateFilter, showAllDates, paymentFilter, currentShiftId]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    loadFiltered();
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
    await onRefreshAll();
    await loadFiltered();
    onOpenReceipt(updated);
  };

  const handleRefund = async (order: OrderRecord) => {
    if (
      !window.confirm(
        `Mark ${order.invoiceNumber ?? order.ticketNumber} (${formatINR(
          order.grandTotal
        )}) as Refunded?`
      )
    ) {
      return;
    }
    await getPosApi().refundOrder(order.id, 'Issued via Invoices screen');
    await onRefreshAll();
    await loadFiltered();
  };

  const exportCsv = () => {
    const headers = [
      'Ticket',
      'Invoice',
      'Date',
      'Plate',
      'VehicleType',
      'Customer',
      'Phone',
      'Status',
      'PaymentStatus',
      'Taxable',
      'CGST',
      'SGST',
      'GrandTotal',
      'PaidAmount',
    ];
    const escape = (v: string | number | null) =>
      `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = orders.map((o) =>
      [
        o.ticketNumber,
        o.invoiceNumber ?? '',
        o.createdAt,
        o.vehiclePlate,
        o.vehicleType,
        o.customerName,
        o.customerPhone,
        o.status,
        o.paymentStatus,
        o.subtotalTaxable,
        o.cgstAmount,
        o.sgstAmount,
        o.grandTotal,
        o.paidAmount,
      ]
        .map(escape)
        .join(',')
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sparkbay-invoices-${dateFilter}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Number(expenseForm.amount);
    if (!expenseForm.title.trim() || !Number.isFinite(amount) || amount <= 0) return;
    setSavingExpense(true);
    try {
      const payload: ExpenseCreateInput = {
        title: expenseForm.title.trim(),
        category: expenseForm.category,
        amount,
        paymentMethod: expenseForm.paymentMethod,
        paidBy: expenseForm.paidBy.trim() || undefined,
        note: expenseForm.note.trim() || undefined,
      };
      await getPosApi().addExpense(payload);
      setExpenseForm({
        ...expenseForm,
        title: '',
        amount: '',
        note: '',
      });
      await onRefreshAll();
      await loadFiltered();
    } finally {
      setSavingExpense(false);
    }
  };

  const handleDeleteExpense = async (exp: ExpenseRecord) => {
    if (!window.confirm(`Delete expense "${exp.title}" (${formatINR(exp.amount)})?`)) return;
    await getPosApi().deleteExpense(exp.id);
    await onRefreshAll();
    await loadFiltered();
  };

  return (
    <div className="flex h-full min-h-0 flex-col gap-4 overflow-y-auto pr-1">
      {/* Daily Shift & GST Summary */}
      <div className="pos-surface rounded-2xl p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="pos-text-main text-sm font-bold">
              {reportScope === 'shift'
                ? `Business Day #${currentShiftId} & GST Summary`
                : `Daily Shift & GST Summary (${report.date})`}
            </h2>
            <p className="pos-text-muted text-xs">
              Revenue, CGST/SGST tax collected, and payment drawer totals
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="pos-subtle flex rounded-xl p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setSection('invoices')}
                className={`rounded-lg px-3 py-1 font-bold transition ${
                  section === 'invoices'
                    ? 'bg-sky-600 text-white shadow'
                    : 'pos-text-sub hover:text-sky-600'
                }`}
              >
                Invoices &amp; Orders
              </button>
              <button
                type="button"
                onClick={() => setSection('expenses')}
                className={`inline-flex items-center gap-1 rounded-lg px-3 py-1 font-bold transition ${
                  section === 'expenses'
                    ? 'bg-sky-600 text-white shadow'
                    : 'pos-text-sub hover:text-sky-600'
                }`}
              >
                <Wallet className="h-3.5 w-3.5" /> Expenses ({expenses.length})
              </button>
            </div>

            <div className="pos-subtle flex rounded-xl p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setReportScope('shift')}
                className={`rounded-lg px-2.5 py-1 font-semibold transition ${
                  reportScope === 'shift'
                    ? 'bg-sky-600 text-white'
                    : 'pos-text-sub hover:text-sky-600'
                }`}
              >
                Day #{currentShiftId}
              </button>
              <button
                type="button"
                onClick={() => setReportScope('date')}
                className={`rounded-lg px-2.5 py-1 font-semibold transition ${
                  reportScope === 'date'
                    ? 'bg-sky-600 text-white'
                    : 'pos-text-sub hover:text-sky-600'
                }`}
              >
                All / By Date
              </button>
            </div>
            {reportScope === 'date' && (
              <div className="flex items-center gap-1.5">
                <Calendar className="pos-text-muted h-4 w-4" />
                <input
                  type="date"
                  value={dateFilter}
                  onChange={(e) => setDateFilter(e.target.value)}
                  className="pos-input rounded-xl px-3 py-1.5 text-xs font-medium"
                />
              </div>
            )}
            <button
              type="button"
              onClick={onStartNewDay}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/35 bg-amber-500/12 px-3 py-1.5 text-xs font-bold text-amber-600 hover:bg-amber-500/20"
            >
              <Sunrise className="h-3.5 w-3.5" /> Start New Day
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          <div style={{ '--stagger': '0ms' } as React.CSSProperties} className="pos-subtle pos-glass-hover anim-card-stagger rounded-xl border-t-4 border-t-emerald-500 p-3.5">
            <div className="pos-text-sub flex items-center justify-between text-xs font-semibold">
              <span>Gross Sales</span>
              <span className="rounded-lg bg-emerald-500/15 p-1.5 text-emerald-600">
                <IndianRupee className="h-3.5 w-3.5" />
              </span>
            </div>
            <div className="pos-text-main mt-1.5 text-xl font-extrabold tabular-nums">
              {formatINR(report.grossSales)}
            </div>
            <div className="pos-text-muted mt-1 text-[11px]">
              {report.totalOrders} tickets · Avg {formatINR(report.averageTicket)}
            </div>
          </div>

          <div style={{ '--stagger': '40ms' } as React.CSSProperties} className="pos-subtle pos-glass-hover anim-card-stagger rounded-xl border-t-4 border-t-sky-500 p-3.5">
            <div className="pos-text-sub flex items-center justify-between text-xs font-semibold">
              <span>Taxable + GST</span>
              <span className="rounded-lg bg-sky-500/15 p-1.5 text-sky-600">
                <FileText className="h-3.5 w-3.5" />
              </span>
            </div>
            <div className="mt-1.5 text-xl font-extrabold tabular-nums text-sky-600">
              {formatINR(report.totalGstCollected)}
            </div>
            <div className="pos-text-muted mt-1 text-[11px]">
              CGST {formatINR(report.cgstCollected)} · SGST {formatINR(report.sgstCollected)}
            </div>
          </div>

          <div style={{ '--stagger': '80ms' } as React.CSSProperties} className="pos-subtle pos-glass-hover anim-card-stagger rounded-xl border-t-4 border-t-violet-500 p-3.5">
            <div className="pos-text-sub flex items-center justify-between text-xs font-semibold">
              <span>UPI Collections</span>
              <span className="rounded-lg bg-violet-500/15 p-1.5 text-violet-600">
                <Smartphone className="h-3.5 w-3.5" />
              </span>
            </div>
            <div className="pos-text-main mt-1.5 text-xl font-extrabold tabular-nums">
              {formatINR(report.upiTotal)}
            </div>
            <div className="pos-text-muted mt-1 text-[11px]">QR / GPay / PhonePe</div>
          </div>

          <div style={{ '--stagger': '120ms' } as React.CSSProperties} className="pos-subtle pos-glass-hover anim-card-stagger rounded-xl border-t-4 border-t-teal-500 p-3.5">
            <div className="pos-text-sub flex items-center justify-between text-xs font-semibold">
              <span>Net Cash Drawer</span>
              <span className="rounded-lg bg-teal-500/15 p-1.5 text-teal-600">
                <Banknote className="h-3.5 w-3.5" />
              </span>
            </div>
            <div className="pos-text-main mt-1.5 text-xl font-extrabold tabular-nums">
              {formatINR(report.netCashInDrawer)}
            </div>
            <div className="pos-text-muted mt-1 text-[11px]">
              {report.cashExpenses > 0
                ? `In ${formatINR(report.cashTotal)} − Exp ${formatINR(report.cashExpenses)}`
                : 'Cash collected today'}
            </div>
          </div>

          <div style={{ '--stagger': '160ms' } as React.CSSProperties} className="pos-subtle pos-glass-hover anim-card-stagger rounded-xl border-t-4 border-t-amber-500 p-3.5">
            <div className="pos-text-sub flex items-center justify-between text-xs font-semibold">
              <span>Card / Unpaid</span>
              <span className="rounded-lg bg-amber-500/15 p-1.5 text-amber-600">
                <CreditCard className="h-3.5 w-3.5" />
              </span>
            </div>
            <div className="pos-text-main mt-1.5 text-xl font-extrabold tabular-nums">
              {formatINR(report.cardTotal)}
            </div>
            <div className="mt-1 text-[11px] font-semibold text-amber-600">
              {report.unpaidOrders} unpaid/pending job(s)
            </div>
          </div>
        </div>

        {report.byCategory.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {report.byCategory.map((cat) => (
              <span
                key={cat.category}
                className="pos-subtle pos-text-sub rounded-lg px-3 py-1 text-xs"
              >
                <strong className="pos-text-main">{cat.category}:</strong> {cat.itemCount} svc ·{' '}
                <span className="font-semibold tabular-nums text-sky-600">
                  {formatINR(cat.revenue)}
                </span>
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Orders & Invoices Table OR Expenses Ledger */}
      {section === 'invoices' ? (
        <div className="pos-surface flex min-h-[340px] flex-1 flex-col overflow-hidden rounded-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-card)] px-4 py-3">
          <form onSubmit={handleSearchSubmit} className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pos-text-muted pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search invoice, ticket, plate, owner..."
                className="pos-input w-64 rounded-xl py-2 pl-8 pr-3 text-xs"
              />
            </div>
            <button
              type="submit"
              className="rounded-xl bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-500"
            >
              Search
            </button>
            <select
              value={paymentFilter}
              onChange={(e) => setPaymentFilter(e.target.value as PaymentStatus | 'all')}
              className="pos-input rounded-xl px-3 py-2 text-xs font-medium"
            >
              <option value="all">All Payments</option>
              <option value="paid">Paid</option>
              <option value="unpaid">Unpaid</option>
              <option value="partial">Partial</option>
              <option value="refunded">Refunded</option>
            </select>
            <label className="pos-input flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-xl px-3 py-2 text-xs font-medium">
              <input
                type="checkbox"
                checked={!showAllDates}
                onChange={(e) => setShowAllDates(!e.target.checked)}
                className="h-3.5 w-3.5 accent-sky-600"
              />
              <span>Only {dateFilter}</span>
            </label>
          </form>

          <button
            type="button"
            onClick={exportCsv}
            className="pos-subtle pos-text-main inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition hover:border-sky-500 hover:text-sky-600"
          >
            <Download className="h-3.5 w-3.5" /> Export CSV
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-auto">
          <table className="w-full text-left text-xs">
            <thead className="pos-subtle pos-text-muted sticky top-0 border-x-0 border-t-0 text-[11px] font-bold uppercase tracking-wider">
              <tr>
                <th className="px-4 py-3">Ticket / Invoice</th>
                <th className="px-4 py-3">Vehicle &amp; Customer</th>
                <th className="px-4 py-3">Services</th>
                <th className="px-4 py-3">Stage</th>
                <th className="px-4 py-3">Payment</th>
                <th className="px-4 py-3 text-right">Taxable</th>
                <th className="px-4 py-3 text-right">GST</th>
                <th className="px-4 py-3 text-right">Total</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-card)]">
              {loading ? (
                <tr>
                  <td colSpan={9} className="pos-text-muted px-4 py-10 text-center">
                    Loading records...
                  </td>
                </tr>
              ) : orders.length === 0 ? (
                <tr>
                  <td colSpan={9} className="pos-text-muted px-4 py-10 text-center">
                    No matching orders or invoices found.
                  </td>
                </tr>
              ) : (
                orders.map((order) => {
                  const vehicleLabel =
                    VEHICLE_TYPES.find((v) => v.id === order.vehicleType)?.shortLabel ??
                    order.vehicleType;
                  return (
                    <tr key={order.id} className="transition hover:bg-sky-500/[0.04]">
                      <td className="px-4 py-3">
                        <div className="pos-text-main font-bold">
                          {order.invoiceNumber ?? order.ticketNumber}
                        </div>
                        <div className="pos-text-muted text-[11px]">
                          {order.ticketNumber} ·{' '}
                          {new Date(order.createdAt).toLocaleString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-bold text-sky-600">
                          {order.vehiclePlate} · {vehicleLabel}
                        </div>
                        <div className="pos-text-sub text-[11px]">
                          {order.customerName}
                          {order.vehicleModel ? ` (${order.vehicleModel})` : ''}
                        </div>
                      </td>
                      <td className="max-w-[220px] px-4 py-3">
                        <div className="pos-text-main truncate font-medium">
                          {order.items.map((i) => i.serviceName).join(', ')}
                        </div>
                        <div className="pos-text-muted text-[11px]">
                          {order.items.length} item(s)
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="pos-subtle pos-text-sub rounded-md px-2 py-0.5 text-[11px] font-semibold capitalize">
                          {order.status}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                            order.paymentStatus === 'paid'
                              ? 'bg-emerald-500/15 text-emerald-600'
                              : order.paymentStatus === 'refunded'
                              ? 'bg-rose-500/15 text-rose-500'
                              : 'bg-amber-500/15 text-amber-600'
                          }`}
                        >
                          {order.paymentStatus}
                        </span>
                        {order.payments.length > 0 && (
                          <div className="pos-text-muted mt-0.5 text-[10px] font-semibold uppercase">
                            {order.payments.map((p) => p.method).join(' + ')}
                          </div>
                        )}
                      </td>
                      <td className="pos-text-sub px-4 py-3 text-right tabular-nums">
                        {formatINR(order.subtotalTaxable)}
                      </td>
                      <td className="pos-text-sub px-4 py-3 text-right tabular-nums">
                        {formatINR(order.totalGst)}
                      </td>
                      <td className="pos-text-main px-4 py-3 text-right font-extrabold tabular-nums">
                        {formatINR(order.grandTotal)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {(order.paymentStatus === 'unpaid' ||
                            order.paymentStatus === 'partial') &&
                            order.status !== 'cancelled' && (
                              <button
                                type="button"
                                onClick={() => setCollectOrder(order)}
                                className="rounded-lg bg-emerald-500/15 px-2.5 py-1 text-[11px] font-bold text-emerald-600 hover:bg-emerald-500/25"
                              >
                                Collect
                              </button>
                            )}
                          <button
                            type="button"
                            title="Print / Preview Receipt"
                            onClick={() => onOpenReceipt(order)}
                            className="pos-subtle pos-text-sub rounded-lg p-1.5 hover:border-sky-500 hover:text-sky-600"
                          >
                            <Printer className="h-3.5 w-3.5" />
                          </button>
                          {order.paymentStatus === 'paid' && (
                            <button
                              type="button"
                              title="Refund Invoice"
                              onClick={() => handleRefund(order)}
                              className="pos-subtle pos-text-muted rounded-lg p-1.5 hover:border-rose-500 hover:text-rose-500"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
      ) : (
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="pos-surface flex min-h-[280px] flex-col overflow-hidden rounded-2xl p-5 lg:col-span-2">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h3 className="pos-text-main text-sm font-bold">
                  Shift #{currentShiftId} Petty Cash &amp; Expenses ({expenses.length})
                </h3>
                <p className="pos-text-muted text-xs">
                  Cash expenses automatically deduct from Net Cash Drawer balance.
                </p>
              </div>
              <div className="text-right">
                <div className="pos-text-muted text-[10px] font-bold uppercase">
                  Total Shift Expenses
                </div>
                <div className="text-base font-extrabold tabular-nums text-rose-500">
                  {formatINR(expenses.reduce((s, e) => s + e.amount, 0))}
                </div>
              </div>
            </div>

            {expenses.length === 0 ? (
              <div className="pos-subtle flex flex-1 flex-col items-center justify-center rounded-2xl border-dashed py-12 text-center">
                <Wallet className="pos-text-muted mb-2 h-8 w-8 opacity-60" />
                <p className="pos-text-sub text-xs font-semibold">
                  No expenses logged in Day #{currentShiftId}. Record consumables, snacks, or utility bills on the right.
                </p>
              </div>
            ) : (
              <div className="min-h-0 flex-1 overflow-auto">
                <table className="w-full text-left text-xs">
                  <thead className="pos-subtle pos-text-muted border-x-0 border-t-0 text-[11px] font-bold uppercase tracking-wider">
                    <tr>
                      <th className="px-3 py-2.5">Description</th>
                      <th className="px-3 py-2.5">Category</th>
                      <th className="px-3 py-2.5">Method</th>
                      <th className="px-3 py-2.5">Recorded By</th>
                      <th className="px-3 py-2.5 text-right">Amount</th>
                      <th className="px-3 py-2.5 text-right">Delete</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-card)]">
                    {expenses.map((exp) => (
                      <tr key={exp.id} className="transition hover:bg-sky-500/[0.04]">
                        <td className="px-3 py-3">
                          <div className="pos-text-main font-bold">{exp.title}</div>
                          {exp.note && (
                            <div className="pos-text-muted text-[11px]">{exp.note}</div>
                          )}
                        </td>
                        <td className="pos-text-sub px-3 py-3 font-medium">
                          {exp.category}
                        </td>
                        <td className="px-3 py-3">
                          <span className="pos-subtle pos-text-sub rounded-md px-2 py-0.5 text-[10px] font-bold uppercase">
                            {exp.paymentMethod}
                          </span>
                        </td>
                        <td className="pos-text-muted px-3 py-3">
                          {exp.paidBy || 'Counter'}
                        </td>
                        <td className="px-3 py-3 text-right font-extrabold tabular-nums text-rose-500">
                          -{formatINR(exp.amount)}
                        </td>
                        <td className="px-3 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => handleDeleteExpense(exp)}
                            className="pos-subtle pos-text-muted rounded-lg p-1.5 hover:border-rose-500 hover:text-rose-500"
                            title="Remove expense"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <form
            onSubmit={handleAddExpense}
            className="pos-surface h-fit space-y-3.5 rounded-2xl p-5"
          >
            <h3 className="pos-text-main text-sm font-bold">Record Daily Expense</h3>
            <div>
              <label className="pos-text-sub mb-1 block text-xs font-semibold">
                Expense Title *
              </label>
              <input
                type="text"
                required
                value={expenseForm.title}
                onChange={(e) =>
                  setExpenseForm({ ...expenseForm, title: e.target.value })
                }
                placeholder="e.g. Microfiber cloths / Staff tea / Water tanker"
                className="pos-input w-full rounded-xl px-3 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="pos-text-sub mb-1 block text-xs font-semibold">
                  Amount (₹) *
                </label>
                <input
                  type="number"
                  required
                  min="1"
                  step="0.01"
                  value={expenseForm.amount}
                  onChange={(e) =>
                    setExpenseForm({ ...expenseForm, amount: e.target.value })
                  }
                  placeholder="150"
                  className="pos-input w-full rounded-xl px-3 py-2 text-sm font-bold tabular-nums"
                />
              </div>
              <div>
                <label className="pos-text-sub mb-1 block text-xs font-semibold">
                  Paid Via
                </label>
                <select
                  value={expenseForm.paymentMethod}
                  onChange={(e) =>
                    setExpenseForm({
                      ...expenseForm,
                      paymentMethod: e.target.value as 'cash' | 'upi' | 'card',
                    })
                  }
                  className="pos-input w-full rounded-xl px-3 py-2 text-sm"
                >
                  <option value="cash">Cash Drawer</option>
                  <option value="upi">UPI</option>
                  <option value="card">Card</option>
                </select>
              </div>
            </div>

            <div>
              <label className="pos-text-sub mb-1 block text-xs font-semibold">
                Category
              </label>
              <select
                value={expenseForm.category}
                onChange={(e) =>
                  setExpenseForm({
                    ...expenseForm,
                    category: e.target.value as ExpenseCategory,
                  })
                }
                className="pos-input w-full rounded-xl px-3 py-2 text-sm"
              >
                {EXPENSE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="pos-text-sub mb-1 block text-xs font-semibold">
                Handled By
              </label>
              <select
                value={expenseForm.paidBy}
                onChange={(e) =>
                  setExpenseForm({ ...expenseForm, paidBy: e.target.value })
                }
                className="pos-input w-full rounded-xl px-3 py-2 text-sm"
              >
                <option value="">Counter / Owner</option>
                {employees
                  .filter((e) => e.isActive)
                  .map((e) => (
                    <option key={e.id} value={e.name}>
                      {e.name}
                    </option>
                  ))}
              </select>
            </div>

            <div>
              <label className="pos-text-sub mb-1 block text-xs font-semibold">
                Note (Optional)
              </label>
              <input
                type="text"
                value={expenseForm.note}
                onChange={(e) =>
                  setExpenseForm({ ...expenseForm, note: e.target.value })
                }
                placeholder="Bill # or vendor detail..."
                className="pos-input w-full rounded-xl px-3 py-2 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={savingExpense}
              className="pos-btn-shine pos-pressable inline-flex w-full items-center justify-center gap-2 rounded-xl bg-sky-600 px-4 py-2.5 text-xs font-bold text-white shadow hover:bg-sky-500 disabled:opacity-50"
            >
              <Plus className="h-4 w-4" />
              {savingExpense ? 'Recording...' : 'Record Expense'}
            </button>
          </form>
        </div>
      )}

      {collectOrder && (
        <CheckoutModal
          title={`Collect Payment — ${collectOrder.ticketNumber}`}
          subtitle={`${collectOrder.vehiclePlate} · ${collectOrder.customerName}`}
          totalDue={collectOrder.grandTotal}
          alreadyPaid={collectOrder.paidAmount}
          allowMarkCompleted={collectOrder.status !== 'completed'}
          defaultMarkCompleted={true}
          upiId={settings.upiId}
          businessName={settings.businessName}
          onCancel={() => setCollectOrder(null)}
          onConfirm={handleCollectPayment}
        />
      )}
    </div>
  );
};
