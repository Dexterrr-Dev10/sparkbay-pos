import React, { useEffect, useMemo, useState } from 'react';
import {
  Banknote,
  CheckCircle2,
  CreditCard,
  Plus,
  QrCode,
  Smartphone,
  Trash2,
  X,
} from 'lucide-react';
import QRCode from 'qrcode';
import { formatINR, round2 } from '../shared/gst';
import type { PaymentInput, PaymentMethod } from '../shared/types';

interface CheckoutModalProps {
  title: string;
  subtitle: string;
  totalDue: number;
  alreadyPaid?: number;
  allowMarkCompleted?: boolean;
  defaultMarkCompleted?: boolean;
  upiId?: string;
  businessName?: string;
  onCancel: () => void;
  onConfirm: (payments: PaymentInput[], markCompleted: boolean) => Promise<void>;
}

const METHOD_META: Record<
  PaymentMethod,
  { label: string; icon: React.ComponentType<{ className?: string }>; refLabel: string }
> = {
  upi: { label: 'UPI / QR', icon: Smartphone, refLabel: 'UPI Ref / UTR (optional)' },
  cash: { label: 'Cash', icon: Banknote, refLabel: 'Note (optional)' },
  card: { label: 'Card', icon: CreditCard, refLabel: 'Last 4 digits / Auth code' },
};

export const CheckoutModal: React.FC<CheckoutModalProps> = ({
  title,
  subtitle,
  totalDue,
  alreadyPaid = 0,
  allowMarkCompleted = false,
  defaultMarkCompleted = true,
  upiId = 'sparkbay@upi',
  businessName = 'SparkBay POS',
  onCancel,
  onConfirm,
}) => {
  const remainingDue = Math.max(0, round2(totalDue - alreadyPaid));

  const [mode, setMode] = useState<'single' | 'split'>('single');
  const [method, setMethod] = useState<PaymentMethod>('upi');
  const [cashTendered, setCashTendered] = useState<string>(
    String(Math.ceil(remainingDue))
  );
  const [reference, setReference] = useState('');
  const [markCompleted, setMarkCompleted] = useState(defaultMarkCompleted);
  const [upiQrUrl, setUpiQrUrl] = useState<string>('');
  const [splitRows, setSplitRows] = useState<
    Array<{ id: number; method: PaymentMethod; amount: string; reference: string }>
  >([
    { id: 1, method: 'cash', amount: String(Math.floor(remainingDue / 2)), reference: '' },
    {
      id: 2,
      method: 'upi',
      amount: String(round2(remainingDue - Math.floor(remainingDue / 2))),
      reference: '',
    },
  ]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const effectiveUpiId = upiId.trim() || 'sparkbay@upi';

  useEffect(() => {
    if (mode !== 'single' || method !== 'upi' || remainingDue <= 0) {
      return;
    }
    let cancelled = false;
    const upiUri = `upi://pay?pa=${encodeURIComponent(
      effectiveUpiId
    )}&pn=${encodeURIComponent(
      businessName || 'SparkBay POS'
    )}&am=${remainingDue.toFixed(2)}&cu=INR&tn=${encodeURIComponent(title)}`;
    QRCode.toDataURL(upiUri, {
      width: 152,
      margin: 1,
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then((url) => {
        if (!cancelled) setUpiQrUrl(url);
      })
      .catch(() => {
        if (!cancelled) setUpiQrUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [mode, method, remainingDue, effectiveUpiId, businessName, title]);

  const numericCashTender = Number(cashTendered) || 0;
  const cashChange =
    method === 'cash' ? Math.max(0, round2(numericCashTender - remainingDue)) : 0;

  const splitSum = useMemo(
    () =>
      round2(
        splitRows.reduce((sum, row) => sum + Math.max(0, Number(row.amount) || 0), 0)
      ),
    [splitRows]
  );
  const splitRemaining = round2(remainingDue - splitSum);

  const quickCashNotes = useMemo(() => {
    const exact = remainingDue;
    const candidates = [
      exact,
      Math.ceil(exact / 100) * 100,
      Math.ceil(exact / 500) * 500,
      1000,
      2000,
      5000,
    ];
    return Array.from(new Set(candidates.filter((v) => v >= exact))).slice(0, 5);
  }, [remainingDue]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (remainingDue <= 0) {
      setError('Balance due is already ₹0.00.');
      return;
    }

    let payments: PaymentInput[] = [];
    if (mode === 'single') {
      if (method === 'cash' && numericCashTender < remainingDue - 0.01) {
        setError('Cash tendered cannot be less than the balance due.');
        return;
      }
      payments = [
        {
          method,
          amount: remainingDue,
          reference: reference.trim() || undefined,
          tenderAmount: method === 'cash' ? round2(numericCashTender) : undefined,
          changeAmount: method === 'cash' ? cashChange : undefined,
        },
      ];
    } else {
      const valid = splitRows
        .map((r) => ({
          method: r.method,
          amount: round2(Number(r.amount) || 0),
          reference: r.reference.trim() || undefined,
        }))
        .filter((r) => r.amount > 0);

      if (valid.length === 0) {
        setError('Enter at least one positive split payment amount.');
        return;
      }
      if (splitSum > remainingDue + 0.01) {
        setError('Split payment total exceeds remaining balance due.');
        return;
      }
      payments = valid;
    }

    try {
      setSubmitting(true);
      await onConfirm(payments, markCompleted);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to process payment');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="no-print anim-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-md">
      <div className="pos-surface anim-modal-in w-full max-w-xl overflow-hidden rounded-2xl shadow-2xl">
        <div className="flex items-start justify-between border-b border-[var(--border-card)] px-6 py-4">
          <div>
            <h2 className="pos-text-main text-lg font-bold">{title}</h2>
            <p className="pos-text-muted text-sm">{subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="pos-text-muted rounded-lg p-1.5 hover:bg-slate-500/15"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 p-6">
          <div className="pos-glass-dock flex items-center justify-between rounded-xl px-5 py-4 text-white">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-sky-300">
                Balance Payable
              </div>
              {alreadyPaid > 0 && (
                <div className="mt-0.5 text-xs text-slate-400">
                  Total {formatINR(totalDue)} · Paid {formatINR(alreadyPaid)}
                </div>
              )}
            </div>
            <div className="text-3xl font-extrabold tabular-nums text-white">
              {formatINR(remainingDue)}
            </div>
          </div>

          <div className="pos-subtle grid grid-cols-2 gap-2 rounded-xl p-1">
            <button
              type="button"
              onClick={() => setMode('single')}
              className={`rounded-lg py-2 text-sm font-semibold transition ${
                mode === 'single'
                  ? 'bg-sky-600 text-white shadow'
                  : 'pos-text-muted hover:text-sky-600'
              }`}
            >
              Single Payment
            </button>
            <button
              type="button"
              onClick={() => setMode('split')}
              className={`rounded-lg py-2 text-sm font-semibold transition ${
                mode === 'split'
                  ? 'bg-sky-600 text-white shadow'
                  : 'pos-text-muted hover:text-sky-600'
              }`}
            >
              Split Payment (Cash + UPI)
            </button>
          </div>

          {mode === 'single' ? (
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-3">
                {(['upi', 'cash', 'card'] as PaymentMethod[]).map((m) => {
                  const Icon = METHOD_META[m].icon;
                  const active = method === m;
                  return (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setMethod(m)}
                      className={`flex flex-col items-center gap-2 rounded-xl border px-3 py-3.5 text-sm font-semibold transition ${
                        active
                          ? 'border-sky-500 bg-sky-500/12 text-sky-600 ring-2 ring-sky-500/20'
                          : 'pos-subtle pos-text-sub hover:border-sky-500/40'
                      }`}
                    >
                      <Icon className="h-5 w-5" />
                      <span>{METHOD_META[m].label}</span>
                    </button>
                  );
                })}
              </div>

              {method === 'upi' && (
                <div className="pos-subtle flex flex-col items-center gap-4 rounded-xl p-4 sm:flex-row">
                  <div className="shrink-0 rounded-xl bg-white p-2 shadow-sm">
                    {upiQrUrl ? (
                      <img
                        src={upiQrUrl}
                        alt="UPI Payment QR"
                        className="h-32 w-32 object-contain"
                      />
                    ) : (
                      <div className="flex h-32 w-32 items-center justify-center text-slate-400">
                        <QrCode className="h-10 w-10" />
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1 space-y-1.5 text-center sm:text-left">
                    <div className="inline-flex items-center gap-1.5 rounded-full bg-sky-500/15 px-2.5 py-0.5 text-[11px] font-bold text-sky-600">
                      <QrCode className="h-3.5 w-3.5" /> Scan &amp; Pay Instant UPI
                    </div>
                    <div className="pos-text-main text-lg font-extrabold tabular-nums">
                      {formatINR(remainingDue)}
                    </div>
                    <div className="pos-text-sub truncate font-mono text-xs font-semibold">
                      UPI ID: {effectiveUpiId}
                    </div>
                    <p className="pos-text-muted text-[11px]">
                      Customer can scan with GPay, PhonePe, Paytm or BHIM (works offline). Set your UPI ID in Settings.
                    </p>
                  </div>
                </div>
              )}

              {method === 'cash' && (
                <div className="pos-subtle space-y-3 rounded-xl p-4">
                  <div className="flex items-center justify-between gap-4">
                    <label className="pos-text-main text-sm font-semibold">
                      Cash Received (₹)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={cashTendered}
                      onChange={(e) => setCashTendered(e.target.value)}
                      className="pos-input w-40 rounded-lg px-3 py-2 text-right text-lg font-bold tabular-nums"
                    />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {quickCashNotes.map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => setCashTendered(String(amt))}
                        className="pos-surface pos-text-sub rounded-lg px-2.5 py-1 text-xs font-semibold hover:border-sky-500 hover:text-sky-600"
                      >
                        {amt === remainingDue ? `Exact (${formatINR(amt)})` : formatINR(amt)}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center justify-between border-t border-[var(--border-card)] pt-2.5 text-sm">
                    <span className="pos-text-muted">Change to Return</span>
                    <span className="text-lg font-extrabold tabular-nums text-emerald-600">
                      {formatINR(cashChange)}
                    </span>
                  </div>
                </div>
              )}

              <div>
                <label className="pos-text-muted mb-1.5 block text-xs font-semibold">
                  {METHOD_META[method].refLabel}
                </label>
                <input
                  type="text"
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                  placeholder={
                    method === 'upi'
                      ? 'e.g. GPay / PhonePe #4129'
                      : method === 'card'
                      ? 'e.g. VISA **** 4821'
                      : 'Optional cash note'
                  }
                  className="pos-input w-full rounded-xl px-3.5 py-2.5 text-sm"
                />
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {splitRows.map((row) => (
                <div
                  key={row.id}
                  className="pos-subtle grid grid-cols-12 items-center gap-2 rounded-xl p-2.5"
                >
                  <select
                    value={row.method}
                    onChange={(e) =>
                      setSplitRows((prev) =>
                        prev.map((r) =>
                          r.id === row.id
                            ? { ...r, method: e.target.value as PaymentMethod }
                            : r
                        )
                      )
                    }
                    className="pos-input col-span-3 rounded-lg px-2.5 py-2 text-sm"
                  >
                    <option value="cash">Cash</option>
                    <option value="upi">UPI</option>
                    <option value="card">Card</option>
                  </select>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={row.amount}
                    onChange={(e) =>
                      setSplitRows((prev) =>
                        prev.map((r) =>
                          r.id === row.id ? { ...r, amount: e.target.value } : r
                        )
                      )
                    }
                    placeholder="Amount"
                    className="pos-input col-span-4 rounded-lg px-2.5 py-2 text-right text-sm font-bold tabular-nums"
                  />
                  <input
                    type="text"
                    value={row.reference}
                    onChange={(e) =>
                      setSplitRows((prev) =>
                        prev.map((r) =>
                          r.id === row.id ? { ...r, reference: e.target.value } : r
                        )
                      )
                    }
                    placeholder="Ref / UTR"
                    className="pos-input col-span-4 rounded-lg px-2.5 py-2 text-sm"
                  />
                  <button
                    type="button"
                    disabled={splitRows.length <= 1}
                    onClick={() =>
                      setSplitRows((prev) => prev.filter((r) => r.id !== row.id))
                    }
                    className="pos-text-muted col-span-1 flex justify-center hover:text-rose-500 disabled:opacity-30"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}

              <div className="flex items-center justify-between text-sm">
                <button
                  type="button"
                  onClick={() =>
                    setSplitRows((prev) => [
                      ...prev,
                      {
                        id: Date.now(),
                        method: 'upi',
                        amount: String(Math.max(0, splitRemaining)),
                        reference: '',
                      },
                    ])
                  }
                  className="inline-flex items-center gap-1 text-xs font-bold text-sky-600 hover:text-sky-500"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Payment Line
                </button>
                <div className="text-right tabular-nums">
                  <span className="pos-text-muted">Entered: </span>
                  <span className="pos-text-main font-bold">{formatINR(splitSum)}</span>
                  <span className="pos-text-muted mx-2">|</span>
                  <span className="pos-text-muted">Remaining: </span>
                  <span
                    className={`font-bold ${
                      Math.abs(splitRemaining) <= 0.01
                        ? 'text-emerald-600'
                        : 'text-amber-600'
                    }`}
                  >
                    {formatINR(splitRemaining)}
                  </span>
                </div>
              </div>
            </div>
          )}

          {allowMarkCompleted && (
            <label className="pos-subtle flex cursor-pointer items-center gap-2.5 rounded-xl px-4 py-3 text-sm">
              <input
                type="checkbox"
                checked={markCompleted}
                onChange={(e) => setMarkCompleted(e.target.checked)}
                className="h-4 w-4 accent-sky-600"
              />
              <span className="pos-text-main font-medium">
                Mark vehicle as Completed &amp; Handed Over
              </span>
            </label>
          )}

          {error && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-sm font-medium text-rose-500">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-1">
            <button
              type="button"
              onClick={onCancel}
              className="pos-subtle pos-text-sub rounded-xl px-4 py-2.5 text-sm font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-emerald-500/25 hover:from-emerald-400 hover:to-teal-400 disabled:opacity-50"
            >
              <CheckCircle2 className="h-4 w-4" />
              {submitting ? 'Processing...' : 'Complete Payment & Issue Invoice'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
