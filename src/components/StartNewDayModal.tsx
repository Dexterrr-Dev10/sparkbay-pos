import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Sunrise,
  X,
} from 'lucide-react';
import { formatINR } from '../shared/gst';
import type {
  DailyReportSummary,
  OrderRecord,
  StartNewDayResult,
  StudioSettings,
} from '../shared/types';
import { getPosApi } from '../lib/api';

interface StartNewDayModalProps {
  settings: StudioSettings;
  shiftReport: DailyReportSummary;
  activeQueue: OrderRecord[];
  onClose: () => void;
  onStarted: (result: StartNewDayResult) => Promise<void>;
}

export const StartNewDayModal: React.FC<StartNewDayModalProps> = ({
  settings,
  shiftReport,
  activeQueue,
  onClose,
  onStarted,
}) => {
  const [carryOverActiveJobs, setCarryOverActiveJobs] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const readyPaidCount = activeQueue.filter(
    (o) => o.status === 'ready' && o.paymentStatus === 'paid'
  ).length;
  const remainingQueueCount = activeQueue.length - readyPaidCount;

  const handleExportCloseout = async () => {
    const orders = await getPosApi().listOrders({
      shiftId: settings.currentShiftId,
      limit: 500,
    });
    const headers = [
      'DayShift',
      'Ticket',
      'Invoice',
      'Date',
      'Plate',
      'VehicleType',
      'Customer',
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
        settings.currentShiftId,
        o.ticketNumber,
        o.invoiceNumber ?? '',
        o.createdAt,
        o.vehiclePlate,
        o.vehicleType,
        o.customerName,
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
    a.download = `sparkbay-day-${settings.currentShiftId}-closeout.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleConfirm = async () => {
    try {
      setSubmitting(true);
      setError(null);
      const result = await getPosApi().startNewDay({ carryOverActiveJobs });
      await onStarted(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start new day');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="no-print anim-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-md">
      <div className="pos-surface anim-modal-in w-full max-w-lg overflow-hidden rounded-2xl shadow-2xl">
        <div className="flex items-start justify-between border-b border-[var(--border-card)] px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600">
              <Sunrise className="h-5 w-5" />
            </div>
            <div>
              <h2 className="pos-text-main text-base font-bold">
                Close Day #{settings.currentShiftId} &amp; Start a New Day
              </h2>
              <p className="pos-text-muted text-xs">
                Started{' '}
                {new Date(settings.currentShiftStartedAt).toLocaleString('en-IN', {
                  day: '2-digit',
                  month: 'short',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="pos-text-muted rounded-lg p-1.5 hover:bg-slate-500/15"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 p-6">
          {/* Closeout KPI summary */}
          <div className="pos-subtle space-y-3 rounded-xl p-4">
            <div className="flex items-center justify-between border-b border-[var(--border-card)] pb-2.5">
              <div>
                <div className="pos-text-muted text-[10px] font-bold uppercase tracking-wider">
                  Current Day Sales ({shiftReport.totalOrders} tickets)
                </div>
                <div className="pos-text-main mt-0.5 text-2xl font-extrabold tabular-nums">
                  {formatINR(shiftReport.grossSales)}
                </div>
              </div>
              <button
                type="button"
                onClick={handleExportCloseout}
                className="pos-surface pos-text-sub inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold hover:border-sky-500 hover:text-sky-600"
              >
                <Download className="h-3.5 w-3.5" /> Export Day CSV
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs sm:grid-cols-4">
              <div>
                <div className="pos-text-muted">Cash Collected</div>
                <div className="pos-text-main font-bold tabular-nums">
                  {formatINR(shiftReport.cashTotal)}
                </div>
              </div>
              <div>
                <div className="pos-text-muted">UPI</div>
                <div className="pos-text-main font-bold tabular-nums">
                  {formatINR(shiftReport.upiTotal)}
                </div>
              </div>
              <div>
                <div className="pos-text-muted">Card</div>
                <div className="pos-text-main font-bold tabular-nums">
                  {formatINR(shiftReport.cardTotal)}
                </div>
              </div>
              <div>
                <div className="pos-text-muted">Total GST</div>
                <div className="font-bold tabular-nums text-sky-600">
                  {formatINR(shiftReport.totalGstCollected)}
                </div>
              </div>
            </div>

            {shiftReport.totalExpenses > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-card)] pt-2 text-xs">
                <span className="pos-text-muted">
                  Shift Expenses:{' '}
                  <strong className="text-rose-500">
                    -{formatINR(shiftReport.totalExpenses)}
                  </strong>
                  {shiftReport.cashExpenses > 0
                    ? ` (${formatINR(shiftReport.cashExpenses)} from cash)`
                    : ''}
                </span>
                <span className="pos-text-main font-bold tabular-nums">
                  Net Cash in Drawer:{' '}
                  <span className="text-emerald-600">
                    {formatINR(shiftReport.netCashInDrawer)}
                  </span>
                </span>
              </div>
            )}
          </div>

          {/* Queue rollover info */}
          <div className="space-y-2.5">
            {readyPaidCount > 0 && (
              <div className="flex items-center gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3.5 py-2.5 text-xs font-medium text-emerald-600">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>
                  {readyPaidCount} paid &amp; ready vehicle(s) will be marked as Completed.
                </span>
              </div>
            )}

            {remainingQueueCount > 0 && (
              <div className="flex items-center gap-2 rounded-xl border border-amber-500/25 bg-amber-500/10 px-3.5 py-2.5 text-xs font-medium text-amber-600">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>
                  {remainingQueueCount} vehicle(s) are still Waiting / In-Bay / Unpaid.
                </span>
              </div>
            )}

            <div className="pos-subtle flex items-center justify-between rounded-xl px-4 py-3">
              <div>
                <div className="pos-text-main text-xs font-bold">
                  Keep unfinished cars in Bay Queue
                </div>
                <div className="pos-text-muted text-[11px]">
                  Turn off to clear leftover waiting/unpaid queue jobs when starting fresh
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={carryOverActiveJobs}
                onClick={() => setCarryOverActiveJobs((v) => !v)}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition ${
                  carryOverActiveJobs ? 'bg-sky-600' : 'bg-slate-400'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition ${
                    carryOverActiveJobs ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
          </div>

          <p className="pos-text-muted text-[11px] leading-relaxed">
            Past GST invoices and payment history stay safely saved in the{' '}
            <strong className="pos-text-sub">Invoices</strong> tab. Only the active
            business day sales counter resets to <strong className="pos-text-sub">₹0.00</strong>{' '}
            for <strong className="pos-text-sub">Day #{settings.currentShiftId + 1}</strong>.
          </p>

          {error && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2 text-xs font-medium text-rose-500">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="pos-subtle pos-text-sub rounded-xl px-4 py-2.5 text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={handleConfirm}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 px-5 py-2.5 text-xs font-extrabold text-white shadow-lg shadow-amber-500/25 hover:from-amber-400 hover:to-orange-400 disabled:opacity-50"
            >
              <Sunrise className="h-4 w-4" />
              {submitting
                ? 'Starting...'
                : `Start New Day (Day #${settings.currentShiftId + 1})`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
