import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownCircle,
  ArrowUpCircle,
  Check,
  Edit3,
  History,
  Package,
  PackageX,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { formatINR } from '../shared/gst';
import type {
  EmployeeRecord,
  InventoryAdjustmentInput,
  InventoryCategory,
  InventoryItem,
  InventorySaveInput,
  InventoryTransactionRecord,
} from '../shared/types';
import { getPosApi } from '../lib/api';

interface InventoryViewProps {
  items: InventoryItem[];
  transactions: InventoryTransactionRecord[];
  employees: EmployeeRecord[];
  onRefreshAll: () => Promise<void>;
}

const INVENTORY_CATEGORIES: InventoryCategory[] = [
  'Wash Chemicals',
  'Detailing & Coatings',
  'Microfiber & Pads',
  'Retail & Add-Ons',
];

const EMPTY_INVENTORY_ITEM: InventorySaveInput = {
  name: '',
  sku: '',
  category: 'Wash Chemicals',
  unit: 'Liters',
  stockQty: 10,
  reorderLevel: 3,
  costPerUnit: 0,
  sellingPrice: 0,
  supplier: '',
  notes: '',
};

export const InventoryView: React.FC<InventoryViewProps> = ({
  items,
  transactions,
  employees,
  onRefreshAll,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<'All' | InventoryCategory>('All');
  const [search, setSearch] = useState('');
  const [lowStockOnly, setLowStockOnly] = useState(false);

  const [editingItem, setEditingItem] = useState<InventorySaveInput | null>(null);
  const [adjustingItem, setAdjustingItem] = useState<{
    item: InventoryItem;
    mode: 'add' | 'sub';
    reason: InventoryAdjustmentInput['reason'];
    qty: string;
    employeeName: string;
    note: string;
  } | null>(null);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const flashSaved = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 3200);
  };

  const stats = useMemo(() => {
    const lowStock = items.filter((i) => i.stockQty <= i.reorderLevel).length;
    const outOfStock = items.filter((i) => i.stockQty <= 0).length;
    const valuation = items.reduce(
      (sum, i) => sum + Math.max(0, i.stockQty) * Math.max(0, i.costPerUnit),
      0
    );
    return { total: items.length, lowStock, outOfStock, valuation };
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (selectedCategory !== 'All' && item.category !== selectedCategory) return false;
      if (lowStockOnly && item.stockQty > item.reorderLevel) return false;
      if (q) {
        return (
          item.name.toLowerCase().includes(q) ||
          item.sku.toLowerCase().includes(q) ||
          item.supplier.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [items, selectedCategory, lowStockOnly, search]);

  const activeEmployees = useMemo(() => employees.filter((e) => e.isActive), [employees]);

  const openAdjustModal = (
    item: InventoryItem,
    mode: 'add' | 'sub',
    reason: InventoryAdjustmentInput['reason']
  ) => {
    setErrorMsg(null);
    setAdjustingItem({
      item,
      mode,
      reason,
      qty: '1',
      employeeName: activeEmployees[0]?.name ?? '',
      note: '',
    });
  };

  const handleSaveItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem || !editingItem.name.trim()) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      await getPosApi().saveInventoryItem({
        ...editingItem,
        name: editingItem.name.trim(),
        sku: editingItem.sku.trim().toUpperCase(),
        unit: editingItem.unit.trim() || 'Units',
        supplier: editingItem.supplier.trim(),
        notes: editingItem.notes.trim(),
      });
      const wasEdit = Boolean(editingItem.id);
      setEditingItem(null);
      await onRefreshAll();
      flashSaved(wasEdit ? 'Inventory item updated' : 'Inventory item added');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save inventory item');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustingItem) return;
    const rawQty = Number(adjustingItem.qty);
    if (!Number.isFinite(rawQty) || rawQty <= 0) {
      setErrorMsg('Enter a quantity greater than 0.');
      return;
    }
    const delta = adjustingItem.mode === 'add' ? rawQty : -rawQty;
    setSaving(true);
    setErrorMsg(null);
    try {
      await getPosApi().adjustInventoryStock({
        itemId: adjustingItem.item.id,
        changeQty: delta,
        reason: adjustingItem.reason,
        employeeName: adjustingItem.employeeName.trim() || undefined,
        note: adjustingItem.note.trim() || undefined,
      });
      setAdjustingItem(null);
      await onRefreshAll();
      flashSaved('Stock level updated & logged');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to adjust stock');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteItem = async (item: InventoryItem) => {
    if (!window.confirm(`Delete "${item.name}" from inventory?`)) return;
    await getPosApi().deleteInventoryItem(item.id);
    await onRefreshAll();
    flashSaved('Inventory item deleted');
  };

  return (
    <div className="flex h-full min-h-0 flex-col gap-4 overflow-y-auto pr-1">
      {/* KPI Summary Row */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div
          style={{ '--stagger': '0ms' } as React.CSSProperties}
          className="pos-surface pos-glass-hover anim-card-stagger rounded-2xl p-4"
        >
          <div className="flex items-center justify-between">
            <span className="pos-text-muted text-[11px] font-bold uppercase tracking-wider">
              Inventory SKUs
            </span>
            <Package className="h-4 w-4 text-sky-600" />
          </div>
          <div className="pos-text-main mt-1.5 text-2xl font-extrabold tabular-nums">
            {stats.total}
          </div>
          <div className="pos-text-muted mt-0.5 text-[11px]">
            Chemicals, coatings &amp; retail stock
          </div>
        </div>

        <div
          style={{ '--stagger': '45ms' } as React.CSSProperties}
          className="pos-surface pos-glass-hover anim-card-stagger rounded-2xl p-4"
        >
          <div className="flex items-center justify-between">
            <span className="pos-text-muted text-[11px] font-bold uppercase tracking-wider">
              Stock Cost Value
            </span>
            <ArrowUpCircle className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="pos-text-main mt-1.5 text-2xl font-extrabold tabular-nums">
            {formatINR(stats.valuation)}
          </div>
          <div className="pos-text-muted mt-0.5 text-[11px]">
            On-hand inventory valuation
          </div>
        </div>

        <button
          type="button"
          style={{ '--stagger': '90ms' } as React.CSSProperties}
          onClick={() => setLowStockOnly((prev) => !prev)}
          className={`pos-surface pos-glass-hover pos-pressable anim-card-stagger rounded-2xl p-4 text-left ${
            lowStockOnly ? 'ring-2 ring-amber-500/60' : ''
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="pos-text-muted text-[11px] font-bold uppercase tracking-wider">
              Low Stock Alerts
            </span>
            <AlertTriangle
              className={`h-4 w-4 ${
                stats.lowStock > 0 ? 'text-amber-500' : 'text-emerald-600'
              }`}
            />
          </div>
          <div
            className={`mt-1.5 text-2xl font-extrabold tabular-nums ${
              stats.lowStock > 0 ? 'text-amber-600' : 'pos-text-main'
            }`}
          >
            {stats.lowStock}
          </div>
          <div className="pos-text-muted mt-0.5 text-[11px]">
            {lowStockOnly ? 'Showing low stock items (click to reset)' : 'Click to filter low stock'}
          </div>
        </button>

        <div
          style={{ '--stagger': '135ms' } as React.CSSProperties}
          className="pos-surface pos-glass-hover anim-card-stagger rounded-2xl p-4"
        >
          <div className="flex items-center justify-between">
            <span className="pos-text-muted text-[11px] font-bold uppercase tracking-wider">
              Out of Stock
            </span>
            <PackageX
              className={`h-4 w-4 ${
                stats.outOfStock > 0 ? 'text-rose-500' : 'pos-text-muted'
              }`}
            />
          </div>
          <div
            className={`mt-1.5 text-2xl font-extrabold tabular-nums ${
              stats.outOfStock > 0 ? 'text-rose-500' : 'pos-text-main'
            }`}
          >
            {stats.outOfStock}
          </div>
          <div className="pos-text-muted mt-0.5 text-[11px]">
            Items with 0 remaining units
          </div>
        </div>
      </div>

      {/* Category Filter + Actions Bar */}
      <div className="pos-surface flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(['All', ...INVENTORY_CATEGORIES] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                selectedCategory === cat
                  ? 'bg-sky-600 text-white shadow-sm'
                  : 'pos-subtle pos-text-sub hover:border-sky-500/40'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {feedback && (
            <span className="anim-toast-in inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-600">
              <Check className="h-3.5 w-3.5" /> {feedback}
            </span>
          )}

          <div className="relative">
            <Search className="pos-text-muted pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search SKU, name, supplier..."
              className="pos-input w-48 rounded-xl py-1.5 pl-8 pr-3 text-xs sm:w-56"
            />
          </div>

          <button
            type="button"
            onClick={() => {
              setErrorMsg(null);
              setEditingItem({ ...EMPTY_INVENTORY_ITEM });
            }}
            className="pos-pressable inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-3.5 py-2 text-xs font-bold text-white shadow hover:bg-sky-500"
          >
            <Plus className="h-4 w-4" /> Add Inventory Item
          </button>
        </div>
      </div>

      {/* Main Content: Stock Table + Recent Stock Movements */}
      <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 xl:grid-cols-3">
        <div className="pos-surface flex min-h-[340px] flex-col rounded-2xl p-5 xl:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="pos-text-main text-sm font-bold">
              Stock &amp; Chemicals Ledger ({filteredItems.length})
            </h2>
            {lowStockOnly && (
              <button
                type="button"
                onClick={() => setLowStockOnly(false)}
                className="text-xs font-semibold text-sky-600 hover:underline"
              >
                Clear Low-Stock Filter
              </button>
            )}
          </div>

          {filteredItems.length === 0 ? (
            <div className="pos-subtle flex flex-1 flex-col items-center justify-center rounded-2xl border-dashed py-12 text-center">
              <Package className="pos-text-muted mb-2 h-8 w-8 opacity-60" />
              <p className="pos-text-sub text-xs font-semibold">
                No inventory items match the selected filter.
              </p>
            </div>
          ) : (
            <div className="min-h-0 flex-1 overflow-auto">
              <table className="w-full text-left text-xs">
                <thead className="pos-subtle pos-text-muted border-x-0 border-t-0 text-[11px] font-bold uppercase tracking-wider">
                  <tr>
                    <th className="px-3 py-2.5">Item &amp; SKU</th>
                    <th className="px-3 py-2.5">Category</th>
                    <th className="px-3 py-2.5">Stock Level</th>
                    <th className="px-3 py-2.5 text-right">Cost / Unit</th>
                    <th className="px-3 py-2.5 text-right">Stock Actions</th>
                    <th className="px-3 py-2.5 text-right">Edit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-card)]">
                  {filteredItems.map((item) => {
                    const isOut = item.stockQty <= 0;
                    const isLow = !isOut && item.stockQty <= item.reorderLevel;
                    return (
                      <tr key={item.id} className="transition hover:bg-sky-500/[0.04]">
                        <td className="px-3 py-3">
                          <div className="pos-text-main font-bold">{item.name}</div>
                          <div className="pos-text-muted flex flex-wrap items-center gap-2 text-[11px]">
                            {item.sku && (
                              <span className="font-mono font-semibold text-sky-600">
                                {item.sku}
                              </span>
                            )}
                            {item.supplier && <span>· {item.supplier}</span>}
                          </div>
                        </td>
                        <td className="pos-text-sub px-3 py-3 font-medium">
                          {item.category}
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <span
                              className={`whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-bold tabular-nums ${
                                isOut
                                  ? 'bg-rose-500/15 text-rose-500'
                                  : isLow
                                  ? 'bg-amber-500/15 text-amber-600'
                                  : 'bg-emerald-500/15 text-emerald-600'
                              }`}
                            >
                              {item.stockQty} {item.unit}
                            </span>
                            <span className="pos-text-muted whitespace-nowrap text-[10px]">
                              min {item.reorderLevel}
                            </span>
                          </div>
                        </td>
                        <td className="px-3 py-3 text-right tabular-nums">
                          <div className="pos-text-main font-semibold">
                            {formatINR(item.costPerUnit)}
                          </div>
                          {item.sellingPrice > 0 && (
                            <div className="pos-text-muted text-[10px]">
                              Retail {formatINR(item.sellingPrice)}
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openAdjustModal(item, 'add', 'Restock')}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/12 px-2 py-1 text-[11px] font-bold text-emerald-600 hover:bg-emerald-500/20"
                              title="Restock / add units"
                            >
                              <Plus className="h-3 w-3" /> Stock
                            </button>
                            <button
                              type="button"
                              disabled={isOut}
                              onClick={() => openAdjustModal(item, 'sub', 'Used in Bay')}
                              className="inline-flex items-center gap-1 rounded-lg bg-amber-500/12 px-2 py-1 text-[11px] font-bold text-amber-600 hover:bg-amber-500/20 disabled:opacity-40"
                              title="Issue / deduct units"
                            >
                              <ArrowDownCircle className="h-3 w-3" /> Use
                            </button>
                          </div>
                        </td>
                        <td className="px-3 py-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setErrorMsg(null);
                                setEditingItem({
                                  id: item.id,
                                  name: item.name,
                                  sku: item.sku,
                                  category: item.category,
                                  unit: item.unit,
                                  stockQty: item.stockQty,
                                  reorderLevel: item.reorderLevel,
                                  costPerUnit: item.costPerUnit,
                                  sellingPrice: item.sellingPrice,
                                  supplier: item.supplier,
                                  notes: item.notes,
                                });
                              }}
                              className="pos-subtle pos-text-sub rounded-lg p-1.5 hover:border-sky-500 hover:text-sky-600"
                              title="Edit item"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteItem(item)}
                              className="pos-subtle pos-text-muted rounded-lg p-1.5 hover:border-rose-500 hover:text-rose-500"
                              title="Delete item"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Stock Movements Feed */}
        <div className="pos-surface flex min-h-[280px] flex-col rounded-2xl p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="pos-text-main flex items-center gap-2 text-sm font-bold">
              <History className="h-4 w-4 text-sky-600" />
              Recent Stock Movements
            </h2>
            <span className="pos-text-muted text-[11px] font-semibold">
              {transactions.length} logged
            </span>
          </div>

          {transactions.length === 0 ? (
            <div className="pos-subtle flex flex-1 items-center justify-center rounded-xl border-dashed p-6 text-center text-xs pos-text-muted">
              No stock restock or bay usage movements logged yet.
            </div>
          ) : (
            <div className="min-h-0 flex-1 space-y-2 overflow-y-auto pr-1">
              {transactions.map((txn) => {
                const isPositive = txn.changeQty >= 0;
                return (
                  <div
                    key={txn.id}
                    className="pos-subtle flex items-start justify-between gap-2 rounded-xl px-3 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="pos-text-main truncate font-bold">
                        {txn.itemName}
                      </div>
                      <div className="pos-text-muted mt-0.5 text-[11px]">
                        {txn.reason}
                        {txn.employeeName ? ` · ${txn.employeeName}` : ''}
                      </div>
                      {txn.note && (
                        <div className="pos-text-muted mt-0.5 truncate text-[10px] italic">
                          "{txn.note}"
                        </div>
                      )}
                    </div>
                    <div className="shrink-0 text-right">
                      <span
                        className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-extrabold tabular-nums ${
                          isPositive
                            ? 'bg-emerald-500/15 text-emerald-600'
                            : 'bg-rose-500/15 text-rose-500'
                        }`}
                      >
                        {isPositive ? `+${txn.changeQty}` : txn.changeQty} {txn.unit}
                      </span>
                      <div className="pos-text-muted mt-1 text-[10px]">
                        {new Date(txn.createdAt).toLocaleString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Add / Edit Inventory Item Modal */}
      {editingItem && (
        <div className="anim-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-md">
          <form
            onSubmit={handleSaveItem}
            className="pos-surface anim-modal-in w-full max-w-xl space-y-4 rounded-2xl p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="pos-text-main text-base font-bold">
                {editingItem.id ? 'Edit Inventory Item' : 'Add Inventory Item'}
              </h3>
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="pos-text-muted rounded-lg p-1 hover:bg-slate-500/15"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="pos-text-sub mb-1 block text-xs font-semibold">
                  Item Name *
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={editingItem.name}
                  onChange={(e) =>
                    setEditingItem({ ...editingItem, name: e.target.value })
                  }
                  placeholder="e.g. Snow Foam pH-Neutral Shampoo (5L)"
                  className="pos-input w-full rounded-xl px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="pos-text-sub mb-1 block text-xs font-semibold">
                  SKU Code
                </label>
                <input
                  type="text"
                  value={editingItem.sku}
                  onChange={(e) =>
                    setEditingItem({ ...editingItem, sku: e.target.value })
                  }
                  placeholder="e.g. CHM-001"
                  className="pos-input w-full rounded-xl px-3 py-2 font-mono text-sm uppercase"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="pos-text-sub mb-1 block text-xs font-semibold">
                  Category
                </label>
                <select
                  value={editingItem.category}
                  onChange={(e) =>
                    setEditingItem({
                      ...editingItem,
                      category: e.target.value as InventoryCategory,
                    })
                  }
                  className="pos-input w-full rounded-xl px-3 py-2 text-sm"
                >
                  {INVENTORY_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="pos-text-sub mb-1 block text-xs font-semibold">
                  Unit Label
                </label>
                <input
                  type="text"
                  list="inventory-unit-presets"
                  value={editingItem.unit}
                  onChange={(e) =>
                    setEditingItem({ ...editingItem, unit: e.target.value })
                  }
                  placeholder="Liters, Kits, Bottles, Pcs"
                  className="pos-input w-full rounded-xl px-3 py-2 text-sm"
                />
                <datalist id="inventory-unit-presets">
                  <option value="Liters" />
                  <option value="Cans (5L)" />
                  <option value="Bottles" />
                  <option value="Kits" />
                  <option value="Pcs" />
                  <option value="Packs" />
                  <option value="Rolls" />
                </datalist>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div>
                <label className="pos-text-sub mb-1 block text-xs font-semibold">
                  Stock Qty
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={editingItem.stockQty}
                  onChange={(e) =>
                    setEditingItem({
                      ...editingItem,
                      stockQty: Number(e.target.value),
                    })
                  }
                  className="pos-input w-full rounded-xl px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="pos-text-sub mb-1 block text-xs font-semibold">
                  Reorder Alert At
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={editingItem.reorderLevel}
                  onChange={(e) =>
                    setEditingItem({
                      ...editingItem,
                      reorderLevel: Number(e.target.value),
                    })
                  }
                  className="pos-input w-full rounded-xl px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="pos-text-sub mb-1 block text-xs font-semibold">
                  Cost / Unit ₹
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={editingItem.costPerUnit}
                  onChange={(e) =>
                    setEditingItem({
                      ...editingItem,
                      costPerUnit: Number(e.target.value),
                    })
                  }
                  className="pos-input w-full rounded-xl px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="pos-text-sub mb-1 block text-xs font-semibold">
                  Retail Price ₹
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={editingItem.sellingPrice}
                  onChange={(e) =>
                    setEditingItem({
                      ...editingItem,
                      sellingPrice: Number(e.target.value),
                    })
                  }
                  className="pos-input w-full rounded-xl px-3 py-2 text-sm tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="pos-text-sub mb-1 block text-xs font-semibold">
                  Supplier / Brand
                </label>
                <input
                  type="text"
                  value={editingItem.supplier}
                  onChange={(e) =>
                    setEditingItem({ ...editingItem, supplier: e.target.value })
                  }
                  placeholder="e.g. 3M / Koch-Chemie / Meguiar's"
                  className="pos-input w-full rounded-xl px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="pos-text-sub mb-1 block text-xs font-semibold">
                  Storage Note
                </label>
                <input
                  type="text"
                  value={editingItem.notes}
                  onChange={(e) =>
                    setEditingItem({ ...editingItem, notes: e.target.value })
                  }
                  placeholder="Shelf or dilution ratio..."
                  className="pos-input w-full rounded-xl px-3 py-2 text-sm"
                />
              </div>
            </div>

            {errorMsg && (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-500">
                {errorMsg}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="pos-subtle pos-text-sub rounded-xl px-4 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="pos-pressable rounded-xl bg-sky-600 px-5 py-2 text-xs font-bold text-white shadow hover:bg-sky-500 disabled:opacity-50"
              >
                {saving ? 'Saving...' : editingItem.id ? 'Update Item' : 'Create Item'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Quick Stock Adjustment Modal */}
      {adjustingItem && (
        <div className="anim-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-md">
          <form
            onSubmit={handleConfirmAdjustment}
            className="pos-surface anim-modal-in w-full max-w-md space-y-4 rounded-2xl p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="pos-text-main text-base font-bold">
                  {adjustingItem.mode === 'add' ? 'Restock Inventory' : 'Issue / Deduct Stock'}
                </h3>
                <p className="pos-text-muted text-xs">
                  {adjustingItem.item.name} · Current:{' '}
                  <strong>
                    {adjustingItem.item.stockQty} {adjustingItem.item.unit}
                  </strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAdjustingItem(null)}
                className="pos-text-muted rounded-lg p-1 hover:bg-slate-500/15"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() =>
                  setAdjustingItem({
                    ...adjustingItem,
                    mode: 'add',
                    reason: 'Restock',
                  })
                }
                className={`rounded-xl px-3 py-2 text-xs font-bold transition ${
                  adjustingItem.mode === 'add'
                    ? 'bg-emerald-600 text-white'
                    : 'pos-subtle pos-text-sub'
                }`}
              >
                + Add Stock
              </button>
              <button
                type="button"
                onClick={() =>
                  setAdjustingItem({
                    ...adjustingItem,
                    mode: 'sub',
                    reason: 'Used in Bay',
                  })
                }
                className={`rounded-xl px-3 py-2 text-xs font-bold transition ${
                  adjustingItem.mode === 'sub'
                    ? 'bg-amber-600 text-white'
                    : 'pos-subtle pos-text-sub'
                }`}
              >
                − Issue / Use
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="pos-text-sub mb-1 block text-xs font-semibold">
                  Quantity ({adjustingItem.item.unit})
                </label>
                <input
                  type="number"
                  required
                  autoFocus
                  min="0.01"
                  step="0.01"
                  value={adjustingItem.qty}
                  onChange={(e) =>
                    setAdjustingItem({ ...adjustingItem, qty: e.target.value })
                  }
                  className="pos-input w-full rounded-xl px-3 py-2 text-sm font-bold tabular-nums"
                />
              </div>
              <div>
                <label className="pos-text-sub mb-1 block text-xs font-semibold">
                  Reason
                </label>
                <select
                  value={adjustingItem.reason}
                  onChange={(e) => {
                    const nextReason = e.target
                      .value as InventoryAdjustmentInput['reason'];
                    setAdjustingItem({
                      ...adjustingItem,
                      reason: nextReason,
                      mode:
                        nextReason === 'Restock'
                          ? 'add'
                          : nextReason === 'Used in Bay' || nextReason === 'Sold'
                          ? 'sub'
                          : adjustingItem.mode,
                    });
                  }}
                  className="pos-input w-full rounded-xl px-3 py-2 text-sm"
                >
                  <option value="Restock">Restock</option>
                  <option value="Used in Bay">Used in Bay</option>
                  <option value="Sold">Sold</option>
                  <option value="Adjustment">Adjustment</option>
                </select>
              </div>
            </div>

            <div>
              <label className="pos-text-sub mb-1 block text-xs font-semibold">
                Employee / Handled By
              </label>
              <select
                value={adjustingItem.employeeName}
                onChange={(e) =>
                  setAdjustingItem({
                    ...adjustingItem,
                    employeeName: e.target.value,
                  })
                }
                className="pos-input w-full rounded-xl px-3 py-2 text-sm"
              >
                <option value="">Store / Supervisor</option>
                {activeEmployees.map((emp) => (
                  <option key={emp.id} value={emp.name}>
                    {emp.name} ({emp.role})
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
                value={adjustingItem.note}
                onChange={(e) =>
                  setAdjustingItem({ ...adjustingItem, note: e.target.value })
                }
                placeholder="e.g. Bay 2 foam tank refill or vendor bill #402"
                className="pos-input w-full rounded-xl px-3 py-2 text-sm"
              />
            </div>

            {errorMsg && (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-500">
                {errorMsg}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setAdjustingItem(null)}
                className="pos-subtle pos-text-sub rounded-xl px-4 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className={`pos-pressable rounded-xl px-5 py-2 text-xs font-bold text-white shadow disabled:opacity-50 ${
                  adjustingItem.mode === 'add'
                    ? 'bg-emerald-600 hover:bg-emerald-500'
                    : 'bg-amber-600 hover:bg-amber-500'
                }`}
              >
                {saving
                  ? 'Saving...'
                  : adjustingItem.mode === 'add'
                  ? 'Confirm Restock'
                  : 'Confirm Deduction'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
