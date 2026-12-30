import { useMemo, useState, type FormEvent } from 'react';
import { Plus, Printer, Trash2, Truck } from 'lucide-react';
import type { DeliveryChallan, ErpDb } from '../../lib/erp';
import { formatQty, isoToDisplay, todayISO, unitShort } from '../../lib/erp';
import type { ErpActions } from '../../hooks/useErp';
import Modal from './Modal';
import ChallanPrint, { type ChallanPrintMode } from './ChallanPrint';
import { EmptyState, PageHeader } from './shared';
import { useReadOnly } from './readOnly';

interface ChallansProps {
  db: ErpDb;
  actions: Pick<ErpActions, 'addChallan' | 'deleteChallan'>;
  createSignal: number;
  onToast: (message: string) => void;
}

interface DraftChallanLine {
  key: string;
  itemId: string;
  qty: number;
}

interface DraftChallan {
  date: string;
  partyId: string;
  bales: string;
  vehicle: string;
  lrNo: string;
  lrDate: string;
  through: string;
  place: string;
  notes: string;
  lines: DraftChallanLine[];
}

let challanKey = 0;
const newChallanKey = (): string => {
  challanKey += 1;
  return `dc-line-${challanKey}`;
};

const blankChallan = (partyId: string): DraftChallan => ({
  date: todayISO(),
  partyId,
  bales: '1',
  vehicle: '',
  lrNo: '',
  lrDate: '',
  through: '',
  place: 'Salem',
  notes: '',
  lines: [],
});

export default function Challans({ db, actions, createSignal, onToast }: ChallansProps) {
  const readOnly = useReadOnly();
  const [formOpen, setFormOpen] = useState(createSignal > 0 && !readOnly);
  const [draft, setDraft] = useState<DraftChallan>(() => blankChallan(db.parties[0]?.id ?? ''));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [printing, setPrinting] = useState<{ challan: DeliveryChallan; mode: ChallanPrintMode } | null>(null);

  const sortedChallans = useMemo(
    () =>
      [...db.challans].sort((a, b) =>
        a.date === b.date ? b.dcNo.localeCompare(a.dcNo) : b.date.localeCompare(a.date),
      ),
    [db.challans],
  );

  const openForm = () => {
    if (readOnly) return;
    setDraft(blankChallan(db.parties[0]?.id ?? ''));
    setErrors({});
    setFormOpen(true);
  };

  const addLine = () => {
    setDraft(prev => ({ ...prev, lines: [...prev.lines, { key: newChallanKey(), itemId: '', qty: 1 }] }));
  };

  const patchLine = (key: string, patch: Partial<DraftChallanLine>) => {
    setDraft(prev => ({
      ...prev,
      lines: prev.lines.map(line => (line.key === key ? { ...line, ...patch } : line)),
    }));
    setErrors(prev => ({ ...prev, lines: '' }));
  };

  const removeLine = (key: string) => {
    setDraft(prev => ({ ...prev, lines: prev.lines.filter(line => line.key !== key) }));
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (readOnly) return;
    const found: Record<string, string> = {};
    if (!draft.partyId) found.party = 'Choose the consignee ledger.';
    if (!draft.date) found.date = 'Choose the challan date.';
    const filled = draft.lines.filter(line => line.itemId && line.qty > 0);
    if (filled.length === 0) found.lines = 'Add at least one item with quantity.';
    for (const line of draft.lines) {
      if (line.itemId && (!Number.isFinite(line.qty) || line.qty <= 0)) {
        found.lines = 'Quantities must be greater than zero.';
        break;
      }
    }
    if (Object.keys(found).length > 0) {
      setErrors(found);
      return;
    }

    const challan = actions.addChallan({
      date: draft.date,
      partyId: draft.partyId,
      bales: draft.bales.trim(),
      vehicle: draft.vehicle.trim(),
      lrNo: draft.lrNo.trim(),
      lrDate: draft.lrDate.trim(),
      through: draft.through.trim(),
      place: draft.place.trim(),
      notes: draft.notes.trim(),
      lines: filled.map(line => {
        const item = db.items.find(entry => entry.id === line.itemId)!;
        return { itemId: item.id, name: item.name, hsn: item.hsn, unit: item.unit, qty: line.qty };
      }),
    });

    setFormOpen(false);
    onToast(`${challan.dcNo} created — press Save to keep books`);
    setPrinting({ challan, mode: 'challan' });
  };

  const handleDelete = (challan: DeliveryChallan) => {
    if (readOnly) return;
    if (!window.confirm(`Delete ${challan.dcNo}?`)) return;
    actions.deleteChallan(challan.id);
    onToast(`${challan.dcNo} deleted — press Save to keep books`);
  };

  const printingParty = printing ? db.parties.find(party => party.id === printing.challan.partyId) : undefined;

  return (
    <div>
      <PageHeader title="Delivery Challan & Packing Slip" subtitle="Legacy F12 · DC Entry / Shift+F1 Packing Slip">
        {!readOnly && (
          <button type="button" onClick={openForm} className="btn-gold px-5 py-2.5 text-xs">
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            New challan
          </button>
        )}
      </PageHeader>

      {sortedChallans.length === 0 ? (
        <EmptyState
          title="No delivery challans yet"
          hint="Create a challan for goods moving out, then print it as a Delivery Challan or a Packing Slip."
        />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#0b0e18]/80">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead>
              <tr className="border-b border-white/10 font-mono text-[10px] uppercase tracking-[0.18em] text-white/40">
                <th scope="col" className="px-4 py-3 font-medium">D.C. No.</th>
                <th scope="col" className="px-4 py-3 font-medium">Date</th>
                <th scope="col" className="px-4 py-3 font-medium">Consignee</th>
                <th scope="col" className="px-4 py-3 font-medium">Goods</th>
                <th scope="col" className="px-4 py-3 font-medium">LR / Vehicle</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Print</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {sortedChallans.map(challan => {
                const party = db.parties.find(entry => entry.id === challan.partyId);
                return (
                  <tr key={challan.id} className="transition-colors hover:bg-white/[0.02]">
                    <td className="px-4 py-3 font-mono text-xs text-[#F0C75E]">{challan.dcNo}</td>
                    <td className="px-4 py-3 font-mono text-xs text-white/55">{isoToDisplay(challan.date)}</td>
                    <td className="px-4 py-3">
                      <p className="text-white">{party?.name ?? 'Unknown party'}</p>
                      <p className="text-xs text-white/40">{challan.bales ? `${challan.bales} bale(s)` : ''} {challan.place}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-white/60">
                      {challan.lines.map(line => `${line.name} — ${formatQty(line.qty)} ${unitShort(line.unit)}`).join(' · ')}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-white/50">
                      {challan.lrNo || '—'}
                      <br />
                      {challan.vehicle || '—'}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => setPrinting({ challan, mode: 'challan' })}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-2.5 py-1.5 text-[11px] text-white/60 transition-colors hover:border-[#D4AF37]/50 hover:text-[#F0C75E]"
                        >
                          <Truck className="h-3.5 w-3.5" aria-hidden="true" />
                          D.C.
                        </button>
                        <button
                          type="button"
                          onClick={() => setPrinting({ challan, mode: 'packing' })}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-2.5 py-1.5 text-[11px] text-white/60 transition-colors hover:border-[#D4AF37]/50 hover:text-[#F0C75E]"
                        >
                          <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                          Packing
                        </button>
                        {!readOnly && (
                          <button
                            type="button"
                            onClick={() => handleDelete(challan)}
                            className="grid h-8 w-8 place-items-center rounded-lg border border-white/10 text-white/50 transition-colors hover:border-rose-400/50 hover:text-rose-300"
                            aria-label={`Delete ${challan.dcNo}`}
                            title="Delete"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </div>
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
          title="Delivery Challan Entry"
          subtitle="Goods outward — print as a Delivery Challan or a Packing Slip."
          onClose={() => setFormOpen(false)}
          widthClass="max-w-4xl"
        >
          <form onSubmit={handleSubmit} noValidate className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="field-label" htmlFor="dc-party">Consignee *</label>
                <select
                  id="dc-party"
                  value={draft.partyId}
                  onChange={event => setDraft(prev => ({ ...prev, partyId: event.target.value }))}
                  className={`field-input ${errors.party ? 'field-input-error' : ''}`}
                >
                  <option value="">Select party…</option>
                  {db.parties.map(party => (
                    <option key={party.id} value={party.id}>{party.name}</option>
                  ))}
                </select>
                {errors.party && <p className="mt-1 text-xs text-rose-300">{errors.party}</p>}
              </div>
              <div>
                <label className="field-label" htmlFor="dc-date">Challan date *</label>
                <input
                  id="dc-date"
                  type="date"
                  value={draft.date}
                  onChange={event => setDraft(prev => ({ ...prev, date: event.target.value }))}
                  className="field-input"
                />
              </div>
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between">
                <label className="field-label mb-0">Goods</label>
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
                  Add the items being sent on this challan.
                </div>
              ) : (
                <div className="space-y-2">
                  {draft.lines.map(line => {
                    const item = db.items.find(entry => entry.id === line.itemId);
                    return (
                      <div key={line.key} className="grid gap-2 rounded-xl border border-white/10 bg-white/[0.02] p-3 sm:grid-cols-[1fr_110px_36px] sm:items-end">
                        <div>
                          <label className="field-label" htmlFor={`${line.key}-item`}>Item</label>
                          <select
                            id={`${line.key}-item`}
                            value={line.itemId}
                            onChange={event => patchLine(line.key, { itemId: event.target.value })}
                            className="field-input py-2 text-xs"
                          >
                            <option value="">Select item…</option>
                            {db.items.map(entry => (
                              <option key={entry.id} value={entry.id}>{entry.name}</option>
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
                        <button
                          type="button"
                          onClick={() => removeLine(line.key)}
                          className="grid h-9 w-9 place-items-center rounded-lg border border-white/10 text-white/40 transition-colors hover:border-rose-400/50 hover:text-rose-300"
                          aria-label="Remove line"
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

            <div className="grid gap-3 sm:grid-cols-3">
              {(
                [
                  ['bales', 'No of bales', '1'],
                  ['vehicle', 'Vehicle no.', 'TN 30 AB 4421'],
                  ['lrNo', 'L/R No.', 'VRL-884210'],
                  ['lrDate', 'L/R Date', '28/12/2026'],
                  ['through', 'L/R Through', 'Gugai'],
                  ['place', 'Place', 'Salem'],
                ] as const
              ).map(([key, label, placeholder]) => (
                <div key={key}>
                  <label className="field-label" htmlFor={`dc-${key}`}>{label}</label>
                  <input
                    id={`dc-${key}`}
                    value={draft[key]}
                    onChange={event => setDraft(prev => ({ ...prev, [key]: event.target.value }))}
                    className="field-input py-2 text-xs"
                    placeholder={placeholder}
                  />
                </div>
              ))}
            </div>

            <div>
              <label className="field-label" htmlFor="dc-notes">Remarks</label>
              <input
                id="dc-notes"
                value={draft.notes}
                onChange={event => setDraft(prev => ({ ...prev, notes: event.target.value }))}
                className="field-input"
                placeholder="Delivered along with invoice…"
              />
            </div>

            <div className="flex flex-wrap justify-end gap-2 border-t border-white/10 pt-4">
              <button type="button" onClick={() => setFormOpen(false)} className="btn-ghost px-5 py-2.5 text-xs">
                Cancel
              </button>
              <button type="submit" className="btn-gold px-6 py-2.5 text-xs">
                <Truck className="h-3.5 w-3.5" aria-hidden="true" />
                Save &amp; preview challan
              </button>
            </div>
          </form>
        </Modal>
      )}

      {printing && (
        <ChallanPrint
          challan={printing.challan}
          party={printingParty}
          initialMode={printing.mode}
          onModeChange={mode => setPrinting(prev => (prev ? { ...prev, mode } : prev))}
          onClose={() => setPrinting(null)}
        />
      )}
    </div>
  );
}
