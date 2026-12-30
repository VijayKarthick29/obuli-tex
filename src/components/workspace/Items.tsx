import { useMemo, useState, type FormEvent } from 'react';
import { Boxes, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import type { ErpDb, Item, ItemCategory } from '../../lib/erp';
import {
  ITEM_CATEGORIES,
  ITEM_UNITS,
  buildStockMap,
  formatMoney,
  formatQty,
  unitShort,
} from '../../lib/erp';
import type { ErpActions, ItemInput } from '../../hooks/useErp';
import type { QuantityUnit } from '../../types';
import Modal from './Modal';
import { EmptyState, PageHeader, StatusPill } from './shared';
import { useReadOnly } from './readOnly';

interface ItemsProps {
  db: ErpDb;
  actions: Pick<ErpActions, 'addItem' | 'updateItem' | 'deleteItem'>;
  createSignal: number;
  onToast: (message: string) => void;
}

const blankItem = (): ItemInput => ({
  name: '',
  category: 'Fabric',
  hsn: '',
  unit: 'Meters',
  rate: 0,
  openingStock: 0,
  minStock: 0,
  notes: '',
});

type ItemErrors = Partial<Record<keyof ItemInput, string>>;

export default function Items({ db, actions, createSignal, onToast }: ItemsProps) {
  const readOnly = useReadOnly();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'All' | ItemCategory>('All');
  const [editorOpen, setEditorOpen] = useState(createSignal > 0 && !readOnly);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<ItemInput>(blankItem);
  const [errors, setErrors] = useState<ItemErrors>({});

  const stock = useMemo(() => buildStockMap(db), [db]);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return db.items
      .filter(item => category === 'All' || item.category === category)
      .filter(item => {
        if (!needle) return true;
        return [item.name, item.hsn, item.category].join(' ').toLowerCase().includes(needle);
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [db.items, query, category]);

  const openCreate = () => {
    if (readOnly) return;
    setEditingId(null);
    setDraft(blankItem());
    setErrors({});
    setEditorOpen(true);
  };

  const openEdit = (item: Item) => {
    if (readOnly) return;
    setEditingId(item.id);
    setDraft({
      name: item.name,
      category: item.category,
      hsn: item.hsn,
      unit: item.unit,
      rate: item.rate,
      openingStock: item.openingStock,
      minStock: item.minStock,
      notes: item.notes,
    });
    setErrors({});
    setEditorOpen(true);
  };

  const setField = <K extends keyof ItemInput>(key: K, value: ItemInput[K]) => {
    setDraft(prev => ({ ...prev, [key]: value }));
    setErrors(prev => ({ ...prev, [key]: undefined }));
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (readOnly) return;
    const cleaned: ItemInput = {
      ...draft,
      name: draft.name.trim(),
      hsn: draft.hsn.trim(),
      notes: draft.notes.trim(),
    };
    const found: ItemErrors = {};
    if (!cleaned.name) found.name = 'Item name is required.';
    if (!cleaned.hsn) found.hsn = 'HSN code is required for GST billing.';
    if (!Number.isFinite(cleaned.rate) || cleaned.rate <= 0) found.rate = 'Rate must be greater than zero.';
    if (!Number.isFinite(cleaned.openingStock) || cleaned.openingStock < 0) found.openingStock = 'Opening stock cannot be negative.';
    if (!Number.isFinite(cleaned.minStock) || cleaned.minStock < 0) found.minStock = 'Minimum stock cannot be negative.';
    if (Object.keys(found).length > 0) {
      setErrors(found);
      return;
    }
    if (editingId) {
      actions.updateItem(editingId, cleaned);
      onToast(`${cleaned.name} updated — press Save to keep books`);
    } else {
      actions.addItem(cleaned);
      onToast(`${cleaned.name} added to stock — press Save to keep books`);
    }
    setEditorOpen(false);
  };

  const handleDelete = (item: Item) => {
    if (readOnly) return;
    if (!window.confirm(`Delete ${item.name}? This cannot be undone.`)) return;
    const removed = actions.deleteItem(item.id);
    if (removed) onToast(`${item.name} removed`);
    else onToast(`${item.name} is used in transactions and cannot be deleted.`);
  };

  return (
    <div>
      <PageHeader title="Items & Stock" subtitle="Legacy F5 · Item Create">
        {!readOnly && (
          <button type="button" onClick={openCreate} className="btn-gold px-5 py-2.5 text-xs">
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            New item
          </button>
        )}
      </PageHeader>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative min-w-[180px] flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/30" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={event => setQuery(event.target.value)}
            placeholder="Search item or HSN…"
            className="field-input pl-10"
            aria-label="Search items"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(['All', ...ITEM_CATEGORIES] as const).map(entry => (
            <button
              key={entry}
              type="button"
              onClick={() => setCategory(entry)}
              className={`rounded-full border px-3.5 py-2 font-mono text-[10px] uppercase tracking-[0.16em] transition-colors ${
                category === entry
                  ? 'border-[#D4AF37]/60 bg-[#D4AF37]/15 text-[#F7E7B4]'
                  : 'border-white/10 text-white/50 hover:border-white/25 hover:text-white/80'
              }`}
            >
              {entry}
            </button>
          ))}
        </div>
      </div>

      {visible.length === 0 ? (
        <EmptyState
          title={db.items.length === 0 ? 'No items yet' : 'No matches'}
          hint={
            db.items.length === 0
              ? 'Add fabrics, yarn counts and garments with HSN codes, units and rates.'
              : 'Try another item name, HSN code or category.'
          }
        />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#0b0e18]/80">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead>
              <tr className="border-b border-white/10 font-mono text-[10px] uppercase tracking-[0.18em] text-white/40">
                <th scope="col" className="px-4 py-3 font-medium">Item</th>
                <th scope="col" className="px-4 py-3 font-medium">Category</th>
                <th scope="col" className="px-4 py-3 font-medium">HSN</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Rate</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Stock</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Value</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {visible.map(item => {
                const onHand = stock[item.id] ?? 0;
                const status = onHand <= 0 ? 'bad' : onHand <= item.minStock ? 'warn' : 'good';
                return (
                  <tr key={item.id} className="transition-colors hover:bg-white/[0.02]">
                    <td className="px-4 py-3">
                      <p className="font-medium text-white">{item.name}</p>
                      {item.notes && <p className="max-w-xs truncate text-xs text-white/35">{item.notes}</p>}
                    </td>
                    <td className="px-4 py-3">
                      <StatusPill tone="neutral">{item.category}</StatusPill>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-white/55">{item.hsn}</td>
                    <td className="px-4 py-3 text-right">
                      <p className="font-mono text-xs text-white">{formatMoney(item.rate)}</p>
                      <p className="font-mono text-[10px] text-white/35">per {unitShort(item.unit)}</p>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <p className="font-mono text-xs text-white">
                        {formatQty(onHand)} {unitShort(item.unit)}
                      </p>
                      <StatusPill tone={status}>
                        {onHand <= 0 ? 'Out' : onHand <= item.minStock ? 'Low' : 'In stock'}
                      </StatusPill>
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-white/70">
                      {formatMoney(onHand * item.rate)}
                    </td>
                    <td className="px-4 py-3">
                      {!readOnly && (
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(item)}
                            className="grid h-8 w-8 place-items-center rounded-lg border border-white/10 text-white/50 transition-colors hover:border-white/30 hover:text-white"
                            aria-label={`Edit ${item.name}`}
                            title="Edit"
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(item)}
                            className="grid h-8 w-8 place-items-center rounded-lg border border-white/10 text-white/50 transition-colors hover:border-rose-400/50 hover:text-rose-300"
                            aria-label={`Delete ${item.name}`}
                            title="Delete"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {editorOpen && !readOnly && (
        <Modal
          title={editingId ? 'Edit item' : 'Item Create'}
          subtitle={editingId ? 'Update description, HSN and pricing.' : 'Add a stock item with HSN, unit and rate (legacy F5).'}
          onClose={() => setEditorOpen(false)}
          widthClass="max-w-2xl"
        >
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="field-label" htmlFor="item-name">Item name *</label>
                <input
                  id="item-name"
                  value={draft.name}
                  onChange={event => setField('name', event.target.value)}
                  className={`field-input ${errors.name ? 'field-input-error' : ''}`}
                  placeholder="50s Jari Kattam No 226"
                  autoFocus
                />
                {errors.name && <p className="mt-1 text-xs text-rose-300">{errors.name}</p>}
              </div>
              <div>
                <label className="field-label" htmlFor="item-category">Category</label>
                <select
                  id="item-category"
                  value={draft.category}
                  onChange={event => setField('category', event.target.value as ItemCategory)}
                  className="field-input"
                >
                  {ITEM_CATEGORIES.map(entry => (
                    <option key={entry} value={entry}>{entry}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="field-label" htmlFor="item-unit">Unit</label>
                <select
                  id="item-unit"
                  value={draft.unit}
                  onChange={event => setField('unit', event.target.value as QuantityUnit)}
                  className="field-input"
                >
                  {ITEM_UNITS.map(entry => (
                    <option key={entry} value={entry}>{entry}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="field-label" htmlFor="item-hsn">HSN code *</label>
                <input
                  id="item-hsn"
                  value={draft.hsn}
                  onChange={event => setField('hsn', event.target.value)}
                  className={`field-input font-mono ${errors.hsn ? 'field-input-error' : ''}`}
                  placeholder="540710"
                />
                {errors.hsn && <p className="mt-1 text-xs text-rose-300">{errors.hsn}</p>}
              </div>
              <div>
                <label className="field-label" htmlFor="item-rate">Selling rate (₹) *</label>
                <input
                  id="item-rate"
                  type="number"
                  min="0"
                  step="0.01"
                  value={draft.rate}
                  onChange={event => setField('rate', Number(event.target.value))}
                  className={`field-input font-mono ${errors.rate ? 'field-input-error' : ''}`}
                />
                {errors.rate && <p className="mt-1 text-xs text-rose-300">{errors.rate}</p>}
              </div>
              <div>
                <label className="field-label" htmlFor="item-opening">Opening stock</label>
                <input
                  id="item-opening"
                  type="number"
                  min="0"
                  step="0.01"
                  value={draft.openingStock}
                  onChange={event => setField('openingStock', Number(event.target.value))}
                  className={`field-input font-mono ${errors.openingStock ? 'field-input-error' : ''}`}
                />
                {errors.openingStock && <p className="mt-1 text-xs text-rose-300">{errors.openingStock}</p>}
              </div>
              <div>
                <label className="field-label" htmlFor="item-min">Minimum stock alert</label>
                <input
                  id="item-min"
                  type="number"
                  min="0"
                  step="0.01"
                  value={draft.minStock}
                  onChange={event => setField('minStock', Number(event.target.value))}
                  className={`field-input font-mono ${errors.minStock ? 'field-input-error' : ''}`}
                />
                {errors.minStock && <p className="mt-1 text-xs text-rose-300">{errors.minStock}</p>}
              </div>
              <div className="sm:col-span-2">
                <label className="field-label" htmlFor="item-notes">Notes</label>
                <textarea
                  id="item-notes"
                  value={draft.notes}
                  onChange={event => setField('notes', event.target.value)}
                  rows={2}
                  className="field-input resize-none"
                  placeholder="Count, composition, finish…"
                />
              </div>
            </div>
            <div className="flex flex-wrap justify-end gap-2 border-t border-white/10 pt-4">
              <button type="button" onClick={() => setEditorOpen(false)} className="btn-ghost px-5 py-2.5 text-xs">
                Cancel
              </button>
              <button type="submit" className="btn-gold px-6 py-2.5 text-xs">
                <Boxes className="h-3.5 w-3.5" aria-hidden="true" />
                {editingId ? 'Save changes' : 'Create item'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
