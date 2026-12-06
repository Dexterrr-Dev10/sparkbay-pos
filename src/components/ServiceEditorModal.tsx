import React, { useEffect, useState } from 'react';
import { Sparkles, X } from 'lucide-react';
import { GST_RATES, SERVICE_CATEGORIES } from '../shared/gst';
import type {
  ServiceCategory,
  ServiceItem,
  ServiceSaveInput,
} from '../shared/types';
import { getPosApi } from '../lib/api';

export const EMPTY_SERVICE_INPUT: ServiceSaveInput = {
  name: '',
  category: 'Exterior Wash',
  description: '',
  durationMins: 30,
  gstRate: 18,
  priceHatchback: 299,
  priceSedan: 399,
  priceSuv: 499,
  priceTruck: 599,
  isActive: true,
};

interface ServiceEditorModalProps {
  initialService: ServiceSaveInput | null;
  allowAddToTicket?: boolean;
  onClose: () => void;
  onSaved: (saved: ServiceItem, addToTicket: boolean) => void | Promise<void>;
}

export const ServiceEditorModal: React.FC<ServiceEditorModalProps> = ({
  initialService,
  allowAddToTicket = false,
  onClose,
  onSaved,
}) => {
  const [form, setForm] = useState<ServiceSaveInput | null>(initialService);
  const [addToTicket, setAddToTicket] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setForm(initialService);
    setAddToTicket(true);
    setErrorMsg(null);
  }, [initialService]);

  if (!form) return null;

  const autoScaleTiers = () => {
    const base = Math.max(0, Number(form.priceHatchback) || 0);
    const round10 = (v: number) => Math.max(0, Math.round(v / 10) * 10);
    setForm({
      ...form,
      priceSedan: round10(base * 1.25),
      priceSuv: round10(base * 1.55),
      priceTruck: round10(base * 1.85),
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      setErrorMsg('Please enter a service name.');
      return;
    }
    setSaving(true);
    setErrorMsg(null);
    try {
      const saved = await getPosApi().saveService({
        ...form,
        name: form.name.trim(),
        description: form.description.trim(),
      });
      await onSaved(saved, allowAddToTicket && addToTicket);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save service');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="anim-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-md">
      <form
        onSubmit={handleSubmit}
        className="pos-surface anim-modal-in w-full max-w-xl space-y-4 rounded-2xl p-6 shadow-2xl"
      >
        <div className="flex items-center justify-between">
          <div>
            <h3 className="pos-text-main flex items-center gap-2 text-base font-bold">
              <Sparkles className="h-4 w-4 text-sky-600" />
              {form.id ? 'Edit Catalog Service' : 'Add New Catalog Service'}
            </h3>
            <p className="pos-text-muted mt-0.5 text-[11px]">
              Saved permanently to your service catalog with vehicle-size pricing &amp; GST.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="pos-text-muted rounded-lg p-1 hover:bg-slate-500/15"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="pos-text-sub mb-1 block text-xs font-semibold">
              Service Name *
            </label>
            <input
              type="text"
              required
              autoFocus
              placeholder="e.g. Diesel Degrease + Snow Foam"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="pos-input w-full rounded-xl px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="pos-text-sub mb-1 block text-xs font-semibold">
              Category
            </label>
            <select
              value={form.category}
              onChange={(e) =>
                setForm({
                  ...form,
                  category: e.target.value as ServiceCategory,
                })
              }
              className="pos-input w-full rounded-xl px-3 py-2 text-sm"
            >
              {SERVICE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="pos-text-sub mb-1 block text-xs font-semibold">
            Description
          </label>
          <input
            type="text"
            placeholder="Brief scope of wash, degreasing, interior, or coating work..."
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            className="pos-input w-full rounded-xl px-3 py-2 text-sm"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="pos-text-sub mb-1 block text-xs font-semibold">
              Duration (mins)
            </label>
            <input
              type="number"
              min="5"
              value={form.durationMins}
              onChange={(e) =>
                setForm({
                  ...form,
                  durationMins: Math.max(5, Number(e.target.value) || 5),
                })
              }
              className="pos-input w-full rounded-xl px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="pos-text-sub mb-1 block text-xs font-semibold">
              GST Slab (%)
            </label>
            <select
              value={form.gstRate}
              onChange={(e) =>
                setForm({
                  ...form,
                  gstRate: Number(e.target.value),
                })
              }
              className="pos-input w-full rounded-xl px-3 py-2 text-sm"
            >
              {GST_RATES.map((rate) => (
                <option key={rate} value={rate}>
                  {rate}% GST
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <span className="pos-text-sub text-xs font-semibold">
              Vehicle-Size Pricing (INR)
            </span>
            <button
              type="button"
              onClick={autoScaleTiers}
              className="text-[11px] font-bold text-sky-600 hover:text-sky-500"
            >
              Auto-scale Sedan/SUV from Hatchback
            </button>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <label className="pos-text-muted mb-1 block text-[11px] font-semibold">
                Hatchback ₹
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={form.priceHatchback}
                onChange={(e) =>
                  setForm({
                    ...form,
                    priceHatchback: Number(e.target.value),
                  })
                }
                className="pos-input w-full rounded-xl px-3 py-2 text-sm font-semibold tabular-nums"
              />
            </div>
            <div>
              <label className="pos-text-muted mb-1 block text-[11px] font-semibold">
                Sedan ₹
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={form.priceSedan}
                onChange={(e) =>
                  setForm({
                    ...form,
                    priceSedan: Number(e.target.value),
                  })
                }
                className="pos-input w-full rounded-xl px-3 py-2 text-sm font-semibold tabular-nums"
              />
            </div>
            <div>
              <label className="pos-text-muted mb-1 block text-[11px] font-semibold">
                SUV / MUV ₹
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={form.priceSuv}
                onChange={(e) =>
                  setForm({
                    ...form,
                    priceSuv: Number(e.target.value),
                  })
                }
                className="pos-input w-full rounded-xl px-3 py-2 text-sm font-semibold tabular-nums"
              />
            </div>
            <div>
              <label className="pos-text-muted mb-1 block text-[11px] font-semibold">
                Truck / Lux ₹
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={form.priceTruck}
                onChange={(e) =>
                  setForm({
                    ...form,
                    priceTruck: Number(e.target.value),
                  })
                }
                className="pos-input w-full rounded-xl px-3 py-2 text-sm font-semibold tabular-nums"
              />
            </div>
          </div>
        </div>

        {allowAddToTicket && (
          <label className="pos-subtle flex cursor-pointer items-center gap-2.5 rounded-xl px-3.5 py-2.5">
            <input
              type="checkbox"
              checked={addToTicket}
              onChange={(e) => setAddToTicket(e.target.checked)}
              className="h-4 w-4 rounded accent-sky-600"
            />
            <span className="pos-text-main text-xs font-semibold">
              Add this service to the active vehicle ticket right after saving
            </span>
          </label>
        )}

        {errorMsg && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-500">
            {errorMsg}
          </div>
        )}

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="pos-subtle pos-text-sub rounded-xl px-4 py-2 text-xs font-semibold"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="pos-btn-shine pos-pressable rounded-xl bg-sky-600 px-5 py-2 text-xs font-bold text-white shadow-md shadow-sky-600/25 hover:bg-sky-500 disabled:opacity-50"
          >
            {saving ? 'Saving...' : form.id ? 'Save Changes' : 'Create Service'}
          </button>
        </div>
      </form>
    </div>
  );
};
