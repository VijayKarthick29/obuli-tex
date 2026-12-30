import { useMemo, useState, type FormEvent } from 'react';
import { Eye, FileText, Plus, Trash2 } from 'lucide-react';
import type { ErpDb, SaleInvoice, TransportDetails } from '../../lib/erp';
import {
  EMPTY_TRANSPORT,
  buildStockMap,
  formatMoney,
  formatQty,
  isoToDisplay,
  saleToInvoiceData,
  todayISO,
  unitShort,
} from '../../lib/erp';
import { computeTotals, round2 } from '../../lib/invoice';
import type { ErpActions } from '../../hooks/useErp';
import Modal from './Modal';
import InvoicePreview from '../InvoicePreview';
import { EmptyState, PageHeader, StatusPill } from './shared';
import { useReadOnly } from './readOnly';

interface SalesProps {
  db: ErpDb;
  actions: Pick<ErpActions, 'addSale' | 'deleteSale'>;
  createSignal: number;
  onToast: (message: string) => void;
}

interface DraftLine {
  key: string;
  itemId: string;
  qty: number;
  rate: number;
}

interface DraftSale {
  date: string;
  partyId: string;
  transport: TransportDetails;
  notes: string;
  lines: DraftLine[];
}

let lineKey = 0;
const newLineKey = (): string => {
  lineKey += 1;
  return `line-${lineKey}`;
};

const blankDraft = (partyId: string): DraftSale => ({
  date: todayISO(),
  partyId,
  transport: { ...EMPTY_TRANSPORT },
  notes: '',
  lines: [],
});

const TRANSPORT_FIELDS: Array<{ key: keyof TransportDetails; label: string; placeholder: string }> = [
  { key: 'bales', label: 'No of bales', placeholder: '1' },
  { key: 'transport', label: 'Transport', placeholder: 'VRL / KPN / Own' },
  { key: 'place', label: 'Place', placeholder: 'Salem' },
  { key: 'lrNo', label: 'L/R No.', placeholder: 'VRL-884210' },
  { key: 'lrDate', label: 'L/R Date', placeholder: '28/12/2026' },
  { key: 'lrThrough', label: 'L/R Through', placeholder: 'Gugai' },
  { key: 'weight', label: 'Weight', placeholder: '72 kg' },
  { key: 'freight', label: 'Freight', placeholder: 'To Pay / Paid' },
  { key: 'mode', label: 'Mode', placeholder: 'To Pay / Paid' },
];

export default function Sales({ db, actions, createSignal, onToast }: SalesProps) {
  const readOnly = useReadOnly();
  const customers = useMemo(
    () => db.parties.filter(party => party.type !== 'Supplier'),
    [db.parties],
  );
  const sellableParties = customers.length > 0 ? customers : db.parties;

  const [formOpen, setFormOpen] = useState(createSignal > 0 && !readOnly);
  const [draft, setDraft] = useState<DraftSale>(() => blankDraft(sellableParties[0]?.id ?? ''));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [preview, setPreview] = useState<SaleInvoice | null>(null);
  const [search, setSearch] = useState('');

  const stock = useMemo(() => buildStockMap(db), [db]);
  const stockById = (id: string) => stock[id] ?? 0;

  const party = db.parties.find(entry => entry.id === draft.partyId);

  const lineDetails = draft.lines.map(line => ({
    line,
    item: db.items.find(entry => entry.id === line.itemId),
  }));

  const gross = round2(
    draft.lines.reduce((sum, line) => {
      const item = db.items.find(entry => entry.id === line.itemId);
      if (!item) return sum;
      return sum + round2(line.qty * line.rate);
    }, 0),
  );

  const totals = computeTotals(gross, party?.state ?? 'Tamil Nadu');

  const openForm = () => {
    if (readOnly) return;
    setDraft(blankDraft(sellableParties[0]?.id ?? ''));
    setErrors({});
    setFormOpen(true);
  };

  const addLine = () => {
    setDraft(prev => ({
      ...prev,
      lines: [...prev.lines, { key: newLineKey(), itemId: '', qty: 1, rate: 0 }],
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

  const patchTransport = (key: keyof TransportDetails, value: string) => {
    setDraft(prev => ({ ...prev, transport: { ...prev.transport, [key]: value } }));
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (readOnly) return;
    const found: Record<string, string> = {};
    if (!draft.partyId) found.party = 'Choose a customer ledger.';
    if (!draft.date) found.date = 'Choose an invoice date.';

    const filled = draft.lines.filter(line => line.itemId);
    if (filled.length === 0) found.lines = 'Add at least one item line.';

    const perItem = new Map<string, number>();
    for (const line of draft.lines) {
      if (!line.itemId) continue;
      const item = db.items.find(entry => entry.id === line.itemId);
      if (!item) {
        found.lines = 'One of the selected items no longer exists.';
        continue;
      }
      if (!Number.isFinite(line.qty) || line.qty <= 0) {
        found.lines = `Enter a quantity greater than zero for ${item.name}.`;
        break;
      }
      if (!Number.isFinite(line.rate) || line.rate < 0) {
        found.lines = `Enter a valid rate for ${item.name}.`;
        break;
      }
      perItem.set(item.id, round2((perItem.get(item.id) ?? 0) + line.qty));
    }
    if (!found.lines) {
      for (const [itemId, qty] of perItem) {
        const available = stockById(itemId);
        if (qty > available) {
          const item = db.items.find(entry => entry.id === itemId);
          found.lines = `${item?.name ?? 'Item'} has only ${formatQty(available)} ${unitShort(item?.unit ?? 'Pes')} in stock.`;
          break;
        }
      }
    }

    if (Object.keys(found).length > 0) {
      setErrors(found);
      return;
    }

    const sale = actions.addSale({
      date: draft.date,
      partyId: draft.partyId,
      transport: draft.transport,
      notes: draft.notes.trim(),
      lines: filled.map(line => {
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
    onToast(`Invoice #${sale.invoiceNo} added — press Save to keep books`);
    setPreview(sale);
  };

  const handleDelete = (sale: SaleInvoice) => {
    if (readOnly) return;
    if (!window.confirm(`Delete invoice #${sale.invoiceNo}? Stock and ledger will be restored.`)) return;
    actions.deleteSale(sale.id);
    onToast(`Invoice #${sale.invoiceNo} deleted — press Save to keep books`);
  };

  const sortedSales = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return [...db.sales]
      .sort((a, b) => (b.date === a.date ? b.invoiceNo.localeCompare(a.invoiceNo) : b.date.localeCompare(a.date)))
      .filter(sale => {
        if (!needle) return true;
        const partyName = db.parties.find(entry => entry.id === sale.partyId)?.name ?? '';
        return `${sale.invoiceNo} ${partyName} ${sale.date}`.toLowerCase().includes(needle);
      });
  }, [db.sales, db.parties, search]);

  const previewParty = preview ? db.parties.find(entry => entry.id === preview.partyId) : undefined;

  return (
    <div>
      <PageHeader title="Sales Entry" subtitle="Legacy F7 · Sales Entry / Bill Print">
        <input
          type="search"
          value={search}
          onChange={event => setSearch(event.target.value)}
          placeholder="Search invoices…"
          className="field-input w-44 py-2.5 text-xs"
          aria-label="Search sales invoices"
        />
        {!readOnly && (
          <button type="button" onClick={openForm} className="btn-gold px-5 py-2.5 text-xs">
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            New sales bill
          </button>
        )}
      </PageHeader>

      {sortedSales.length === 0 ? (
        <EmptyState
          title="No sales invoices yet"
          hint="Raise a sales bill to update stock, the customer ledger and GST totals automatically."
        />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#0b0e18]/80">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead>
              <tr className="border-b border-white/10 font-mono text-[10px] uppercase tracking-[0.18em] text-white/40">
                <th scope="col" className="px-4 py-3 font-medium">Invoice</th>
                <th scope="col" className="px-4 py-3 font-medium">Date</th>
                <th scope="col" className="px-4 py-3 font-medium">Party</th>
                <th scope="col" className="px-4 py-3 font-medium">Items</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Gross</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Net total</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {sortedSales.map(sale => {
                const partyName = db.parties.find(entry => entry.id === sale.partyId)?.name ?? 'Unknown party';
                return (
                  <tr key={sale.id} className="transition-colors hover:bg-white/[0.02]">
                    <td className="px-4 py-3 font-mono text-xs text-[#F0C75E]">#{sale.invoiceNo}</td>
                    <td className="px-4 py-3 font-mono text-xs text-white/55">{isoToDisplay(sale.date)}</td>
                    <td className="px-4 py-3">
                      <p className="text-white">{partyName}</p>
                      <StatusPill tone={sale.totals.interState ? 'warn' : 'neutral'}>
                        {sale.totals.interState ? 'IGST' : 'CGST + SGST'}
                      </StatusPill>
                    </td>
                    <td className="px-4 py-3 text-white/60">{sale.lines.length} line{sale.lines.length === 1 ? '' : 's'}</td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-white/60">{formatMoney(sale.totals.gross)}</td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-white">{formatMoney(sale.totals.netTotal)}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => setPreview(sale)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-2.5 py-1.5 text-[11px] text-white/60 transition-colors hover:border-[#D4AF37]/50 hover:text-[#F0C75E]"
                        >
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          View / Print
                        </button>
                        {!readOnly && (
                          <button
                            type="button"
                            onClick={() => handleDelete(sale)}
                            className="grid h-8 w-8 place-items-center rounded-lg border border-white/10 text-white/50 transition-colors hover:border-rose-400/50 hover:text-rose-300"
                            aria-label={`Delete invoice ${sale.invoiceNo}`}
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
          title="Sales Entry"
          subtitle="Bill-book tax invoice with 2% cash discount and GST — stock and ledger update on save."
          onClose={() => setFormOpen(false)}
          widthClass="max-w-5xl"
        >
          <form onSubmit={handleSubmit} noValidate className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="field-label" htmlFor="sale-party">Customer ledger *</label>
                <select
                  id="sale-party"
                  value={draft.partyId}
                  onChange={event => {
                    setDraft(prev => ({ ...prev, partyId: event.target.value }));
                    setErrors(prev => ({ ...prev, party: '' }));
                  }}
                  className={`field-input ${errors.party ? 'field-input-error' : ''}`}
                >
                  <option value="">Select customer…</option>
                  {sellableParties.map(entry => (
                    <option key={entry.id} value={entry.id}>
                      {entry.name} · {entry.state}
                    </option>
                  ))}
                </select>
                {errors.party && <p className="mt-1 text-xs text-rose-300">{errors.party}</p>}
              </div>
              <div>
                <label className="field-label" htmlFor="sale-date">Invoice date *</label>
                <input
                  id="sale-date"
                  type="date"
                  value={draft.date}
                  onChange={event => setDraft(prev => ({ ...prev, date: event.target.value }))}
                  className={`field-input ${errors.date ? 'field-input-error' : ''}`}
                />
                {errors.date && <p className="mt-1 text-xs text-rose-300">{errors.date}</p>}
              </div>
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between">
                <label className="field-label mb-0">Items</label>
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
                  No lines yet. Click “Add line” to pick items from stock.
                </div>
              ) : (
                <div className="space-y-2">
                  {lineDetails.map(({ line, item }) => (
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
                              {entry.name} ({formatQty(stockById(entry.id))} {unitShort(entry.unit)})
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
                        <label className="field-label" htmlFor={`${line.key}-rate`}>Rate (₹)</label>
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
                  ))}
                </div>
              )}
              {errors.lines && <p className="mt-2 text-xs text-rose-300">{errors.lines}</p>}
            </div>

            <div>
              <p className="field-label">Transport &amp; L/R details (optional)</p>
              <div className="grid gap-3 sm:grid-cols-3">
                {TRANSPORT_FIELDS.map(field => (
                  <div key={field.key}>
                    <label className="sr-only" htmlFor={`sale-transport-${field.key}`}>{field.label}</label>
                    <input
                      id={`sale-transport-${field.key}`}
                      value={draft.transport[field.key]}
                      onChange={event => patchTransport(field.key, event.target.value)}
                      placeholder={field.label}
                      className="field-input py-2 text-xs"
                      aria-label={field.label}
                    />
                  </div>
                ))}
              </div>
            </div>

            <div>
              <label className="field-label" htmlFor="sale-notes">Notes</label>
              <input
                id="sale-notes"
                value={draft.notes}
                onChange={event => setDraft(prev => ({ ...prev, notes: event.target.value }))}
                placeholder="Order reference, delivery instructions…"
                className="field-input"
              />
            </div>

            <div className="rounded-2xl border border-[#D4AF37]/25 bg-gradient-to-br from-[#141021] to-[#0b0e18] p-4 sm:p-5">
              <p className="mb-3 font-mono text-[10px] uppercase tracking-[0.22em] text-[#D4AF37]">Bill summary</p>
              <dl className="grid gap-2 text-sm sm:grid-cols-2">
                <div className="flex justify-between gap-4 text-white/60">
                  <dt>Gross value</dt>
                  <dd className="font-mono text-white/80">{formatMoney(totals.gross)}</dd>
                </div>
                <div className="flex justify-between gap-4 text-white/60">
                  <dt>Cash discount 2%</dt>
                  <dd className="font-mono text-white/80">− {formatMoney(totals.cashDiscount)}</dd>
                </div>
                <div className="flex justify-between gap-4 text-white/60">
                  <dt>Sub total</dt>
                  <dd className="font-mono text-white/80">{formatMoney(totals.subTotal)}</dd>
                </div>
                <div className="flex justify-between gap-4 text-white/60">
                  <dt>{totals.interState ? 'IGST 5%' : 'CGST 2.5% + SGST 2.5%'}</dt>
                  <dd className="font-mono text-white/80">{formatMoney(totals.taxTotal)}</dd>
                </div>
                <div className="flex justify-between gap-4 text-white/60">
                  <dt>Round off</dt>
                  <dd className="font-mono text-white/80">{formatMoney(totals.roundOff)}</dd>
                </div>
                <div className="flex justify-between gap-4 text-white/60">
                  <dt>Place of supply</dt>
                  <dd className="font-mono text-white/80">{party?.state ?? 'Tamil Nadu'}</dd>
                </div>
              </dl>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-white/40">Net total</p>
                  <p className="font-display text-2xl text-[#F7E7B4]">{formatMoney(totals.netTotal)}</p>
                </div>
                <div className="flex gap-2">
                  <button type="button" onClick={() => setFormOpen(false)} className="btn-ghost px-5 py-2.5 text-xs">
                    Cancel
                  </button>
                  <button type="submit" className="btn-gold px-6 py-2.5 text-xs">
                    <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                    Save &amp; preview invoice
                  </button>
                </div>
              </div>
            </div>
          </form>
        </Modal>
      )}

      {preview && previewParty && (
        <InvoicePreview invoice={saleToInvoiceData(preview, previewParty)} onClose={() => setPreview(null)} />
      )}
    </div>
  );
}
