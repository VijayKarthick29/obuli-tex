import { useMemo, useState, type FormEvent } from 'react';
import { Package, Plus, Trash2 } from 'lucide-react';
import type { ErpDb, PurchaseEntry } from '../../lib/erp';
import {
  computePurchaseTotals,
  formatMoney,
  formatQty,
  isoToDisplay,
  todayISO,
  unitShort,
} from '../../lib/erp';
import { round2 } from '../../lib/invoice';
import type { ErpActions } from '../../hooks/useErp';
import Modal from './Modal';
import { EmptyState, PageHeader, StatusPill } from './shared';
import { useReadOnly } from './readOnly';

interface PurchasesProps {
  db: ErpDb;
  actions: Pick<ErpActions, 'addPurchase' | 'deletePurchase'>;
  createSignal: number;
  onToast: (message: string) => void;
}

interface DraftLine {
  key: string;
  itemId: string;
  qty: number;
  rate: number;
}

interface DraftPurchase {
  date: string;
  partyId: string;
  supplierBillNo: string;
  notes: string;
  lines: DraftLine[];
}

let purchaseLineKey = 0;
const nextLineKey = (): string => {
  purchaseLineKey += 1;
  return `purchase-line-${purchaseLineKey}`;
};

const blankPurchase = (partyId: string): DraftPurchase => ({
  date: todayISO(),
  partyId,
  supplierBillNo: '',
  notes: '',
  lines: [],
});

export default function Purchases({ db, actions, createSignal, onToast }: PurchasesProps) {
  const readOnly = useReadOnly();
  const suppliers = useMemo(() => db.parties.filter(party => party.type !== 'Customer'), [db.parties]);
  const buyableParties = suppliers.length > 0 ? suppliers : db.parties;

  const [formOpen, setFormOpen] = useState(createSignal > 0 && !readOnly);
  const [draft, setDraft] = useState<DraftPurchase>(() => blankPurchase(buyableParties[0]?.id ?? ''));
  const [errors, setErrors] = useState<Record<string, string>>({});

  const party = db.parties.find(entry => entry.id === draft.partyId);

  const gross = round2(
    draft.lines.reduce((sum, line) => {
      const item = db.items.find(entry => entry.id === line.itemId);
      if (!item) return sum;
      return sum + round2(line.qty * line.rate);
    }, 0),
  );
  const totals = computePurchaseTotals(gross, party?.state ?? 'Tamil Nadu');

  const openForm = () => {
    if (readOnly) return;
    setDraft(blankPurchase(buyableParties[0]?.id ?? ''));
    setErrors({});
    setFormOpen(true);
  };

  const addLine = () => {
    setDraft(prev => ({
      ...prev,
      lines: [...prev.lines, { key: nextLineKey(), itemId: '', qty: 1, rate: 0 }],
    }));
  };

  const patchLine = (key: string, patch: Partial<DraftLine>) => {
    setDraft(prev => ({
      ...prev,
      lines: prev.lines.map(line => (line.key === key ? { ...line, ...patch } : line)),
    }));
    setErrors({});
  };

  const chooseItem = (key: string, itemId: string) => {
    const item = db.items.find(entry => entry.id === itemId);
    patchLine(key, { itemId, rate: item?.rate ?? 0 });
  };

  const removeLine = (key: string) => {
    setDraft(prev => ({ ...prev, lines: prev.lines.filter(line => line.key !== key) }));
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (readOnly) return;
    const found: Record<string, string> = {};
    if (!draft.partyId) found.party = 'Choose a supplier ledger.';
    if (!draft.date) found.date = 'Choose the purchase date.';
    if (draft.lines.filter(line => line.itemId).length === 0) found.lines = 'Add at least one item line.';

    for (const line of draft.lines) {
      if (!line.itemId) continue;
      if (!Number.isFinite(line.qty) || line.qty <= 0) {
        found.lines = 'Every purchase line needs a quantity greater than zero.';
        break;
      }
      if (!Number.isFinite(line.rate) || line.rate < 0) {
        found.lines = 'Every purchase line needs a valid rate.';
        break;
      }
    }
    if (Object.keys(found).length > 0) {
      setErrors(found);
      return;
    }

    const purchase = actions.addPurchase({
      date: draft.date,
      partyId: draft.partyId,
      supplierBillNo: draft.supplierBillNo.trim(),
      notes: draft.notes.trim(),
      lines: draft.lines
        .filter(line => line.itemId)
        .map(line => {
          const item = db.items.find(entry => entry.id === line.itemId)!;
          return {
            itemId: item.id,
            name: item.name,
            hsn: item.hsn,
            unit: item.unit,
            qty: line.qty,
            rate: line.rate,
            amount: round2(line.qty * line.rate),
          };
        }),
    });

    setFormOpen(false);
    onToast(`${purchase.purchaseNo} added — press Save to keep books`);
  };

  const handleDelete = (purchase: PurchaseEntry) => {
    if (readOnly) return;
    if (!window.confirm(`Delete ${purchase.purchaseNo}? Stock and supplier ledger will be adjusted.`)) return;
    actions.deletePurchase(purchase.id);
    onToast(`${purchase.purchaseNo} deleted — press Save to keep books`);
  };

  const sortedPurchases = useMemo(
    () =>
      [...db.purchases].sort((a, b) =>
        a.date === b.date ? b.purchaseNo.localeCompare(a.purchaseNo) : b.date.localeCompare(a.date),
      ),
    [db.purchases],
  );

  return (
    <div>
      <PageHeader title="Purchase Entry" subtitle="Legacy F6 · Purchase Entry">
        {!readOnly && (
          <button type="button" onClick={openForm} className="btn-gold px-5 py-2.5 text-xs">
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            New purchase
          </button>
        )}
      </PageHeader>

      {sortedPurchases.length === 0 ? (
        <EmptyState
          title="No purchases yet"
          hint="Record supplier bills to add stock and track what the shop owes."
        />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#0b0e18]/80">
          <table className="w-full min-w-[780px] text-left text-sm">
            <thead>
              <tr className="border-b border-white/10 font-mono text-[10px] uppercase tracking-[0.18em] text-white/40">
                <th scope="col" className="px-4 py-3 font-medium">Purchase</th>
                <th scope="col" className="px-4 py-3 font-medium">Date</th>
                <th scope="col" className="px-4 py-3 font-medium">Supplier</th>
                <th scope="col" className="px-4 py-3 font-medium">Supplier bill</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Tax</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Net total</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {sortedPurchases.map(purchase => {
                const supplier = db.parties.find(entry => entry.id === purchase.partyId);
                return (
                  <tr key={purchase.id} className="transition-colors hover:bg-white/[0.02]">
                    <td className="px-4 py-3 font-mono text-xs text-[#F0C75E]">{purchase.purchaseNo}</td>
                    <td className="px-4 py-3 font-mono text-xs text-white/55">{isoToDisplay(purchase.date)}</td>
                    <td className="px-4 py-3">
                      <p className="text-white">{supplier?.name ?? 'Unknown supplier'}</p>
                      <StatusPill tone={purchase.totals.interState ? 'warn' : 'neutral'}>
                        {purchase.totals.interState ? 'IGST' : 'CGST + SGST'}
                      </StatusPill>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-white/55">{purchase.supplierBillNo || '—'}</td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-white/60">{formatMoney(purchase.totals.tax)}</td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-white">{formatMoney(purchase.totals.netTotal)}</td>
                    <td className="px-4 py-3 text-right">
                      {!readOnly && (
                        <button
                          type="button"
                          onClick={() => handleDelete(purchase)}
                          className="grid h-8 w-8 place-items-center rounded-lg border border-white/10 text-white/50 transition-colors hover:border-rose-400/50 hover:text-rose-300"
                          aria-label={`Delete ${purchase.purchaseNo}`}
                          title="Delete"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {formOpen && !readOnly && (
        <Modal
          title="Purchase Entry"
          subtitle="Supplier bill inward — stock and supplier ledger update on save."
          onClose={() => setFormOpen(false)}
          widthClass="max-w-4xl"
        >
          <form onSubmit={handleSubmit} noValidate className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="field-label" htmlFor="purchase-party">Supplier ledger *</label>
                <select
                  id="purchase-party"
                  value={draft.partyId}
                  onChange={event => setDraft(prev => ({ ...prev, partyId: event.target.value }))}
                  className={`field-input ${errors.party ? 'field-input-error' : ''}`}
                >
                  <option value="">Select supplier…</option>
                  {buyableParties.map(entry => (
                    <option key={entry.id} value={entry.id}>
                      {entry.name} · {entry.state}
                    </option>
                  ))}
                </select>
                {errors.party && <p className="mt-1 text-xs text-rose-300">{errors.party}</p>}
              </div>
              <div>
                <label className="field-label" htmlFor="purchase-date">Purchase date *</label>
                <input
                  id="purchase-date"
                  type="date"
                  value={draft.date}
                  onChange={event => setDraft(prev => ({ ...prev, date: event.target.value }))}
                  className="field-input"
                />
              </div>
              <div>
                <label className="field-label" htmlFor="purchase-bill">Supplier bill no.</label>
                <input
                  id="purchase-bill"
                  value={draft.supplierBillNo}
                  onChange={event => setDraft(prev => ({ ...prev, supplierBillNo: event.target.value }))}
                  className="field-input"
                  placeholder="CCM/2412"
                />
              </div>
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between">
                <label className="field-label mb-0">Items received</label>
                <button
                  type="button"
                  onClick={addLine}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#D4AF37]/40 px-3 py-1.5 text-[11px] text-[#F0C75E] transition-colors hover:bg-[#D4AF37]/10"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Add line
                </button>
              </div>
              {draft.lines.length === 0 ? (
                <div className="rounded-xl border border-dashed border-white/10 px-4 py-6 text-center text-sm text-white/40">
                  No lines yet. Add the items received against this bill.
                </div>
              ) : (
                <div className="space-y-2">
                  {draft.lines.map(line => {
                    const item = db.items.find(entry => entry.id === line.itemId);
                    return (
                      <div key={line.key} className="grid gap-2 rounded-xl border border-white/10 bg-white/[0.02] p-3 sm:grid-cols-[1fr_88px_110px_110px_36px] sm:items-end">
                        <div>
                          <label className="field-label" htmlFor={`${line.key}-item`}>Item</label>
                          <select
                            id={`${line.key}-item`}
                            value={line.itemId}
                            onChange={event => chooseItem(line.key, event.target.value)}
                            className="field-input py-2 text-xs"
                          >
                            <option value="">Select item…</option>
                            {db.items.map(entry => (
                              <option key={entry.id} value={entry.id}>
                                {entry.name} ({formatQty(entry.openingStock)} {unitShort(entry.unit)} opening)
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="field-label" htmlFor={`${line.key}-qty`}>
                            Qty {item ? `(${unitShort(item.unit)})` : ''}
                          </label>
                          <input
                            id={`${line.key}-qty`}
                            type="number"
                            min="0.01"
                            step="0.01"
                            value={line.qty}
                            onChange={event => patchLine(line.key, { qty: Number(event.target.value) })}
                            className="field-input py-2 font-mono text-xs"
                          />
                        </div>
                        <div>
                          <label className="field-label" htmlFor={`${line.key}-rate`}>Cost rate (₹)</label>
                          <input
                            id={`${line.key}-rate`}
                            type="number"
                            min="0"
                            step="0.01"
                            value={line.rate}
                            onChange={event => patchLine(line.key, { rate: Number(event.target.value) })}
                            className="field-input py-2 font-mono text-xs"
                          />
                        </div>
                        <div>
                          <p className="field-label">Amount</p>
                          <p className="rounded-xl border border-white/5 bg-black/20 px-3 py-2 text-right font-mono text-xs text-white">
                            {item ? formatMoney(round2(line.qty * line.rate)) : '—'}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeLine(line.key)}
                          className="grid h-9 w-9 place-items-center rounded-lg border border-white/10 text-white/40 transition-colors hover:border-rose-400/50 hover:text-rose-300"
                          aria-label="Remove line"
                          title="Remove line"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
              {errors.lines && <p className="mt-2 text-xs text-rose-300">{errors.lines}</p>}
            </div>

            <div>
              <label className="field-label" htmlFor="purchase-notes">Notes</label>
              <input
                id="purchase-notes"
                value={draft.notes}
                onChange={event => setDraft(prev => ({ ...prev, notes: event.target.value }))}
                className="field-input"
                placeholder="Lot details, discount terms…"
              />
            </div>

            <div className="rounded-2xl border border-[#D4AF37]/25 bg-gradient-to-br from-[#141021] to-[#0b0e18] p-4 sm:p-5">
              <p className="mb-3 font-mono text-[10px] uppercase tracking-[0.22em] text-[#D4AF37]">Purchase summary</p>
              <dl className="grid gap-2 text-sm sm:grid-cols-2">
                <div className="flex justify-between gap-4 text-white/60">
                  <dt>Gross value</dt>
                  <dd className="font-mono text-white/80">{formatMoney(totals.gross)}</dd>
                </div>
                <div className="flex justify-between gap-4 text-white/60">
                  <dt>{totals.interState ? 'IGST 5%' : 'CGST 2.5% + SGST 2.5%'}</dt>
                  <dd className="font-mono text-white/80">{formatMoney(totals.tax)}</dd>
                </div>
                <div className="flex justify-between gap-4 text-white/60">
                  <dt>Round off</dt>
                  <dd className="font-mono text-white/80">{formatMoney(totals.roundOff)}</dd>
                </div>
                <div className="flex justify-between gap-4 text-white/60">
                  <dt>Supplier state</dt>
                  <dd className="font-mono text-white/80">{party?.state ?? 'Tamil Nadu'}</dd>
                </div>
              </dl>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-white/40">Net payable</p>
                  <p className="font-display text-2xl text-[#F7E7B4]">{formatMoney(totals.netTotal)}</p>
                </div>
                <div className="flex gap-2">
                  <button type="button" onClick={() => setFormOpen(false)} className="btn-ghost px-5 py-2.5 text-xs">
                    Cancel
                  </button>
                  <button type="submit" className="btn-gold px-6 py-2.5 text-xs">
                    <Package className="h-3.5 w-3.5" aria-hidden="true" />
                    Save purchase
                  </button>
                </div>
              </div>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
