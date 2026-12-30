import { useMemo, useState, type FormEvent } from 'react';
import { Eye, FileText, Plus, Trash2 } from 'lucide-react';
import type { ErpDb, SaleInvoice, TransportDetails } from '../../lib/erp';
import type { QuantityUnit } from '../../types';
import {
  EMPTY_TRANSPORT,
  ITEM_UNITS,
  formatMoney,
  isoToDisplay,
  saleToInvoiceData,
  todayISO,
} from '../../lib/erp';
import { computeTotals, round2 } from '../../lib/invoice';
import type { ErpActions, PartyInput } from '../../hooks/useErp';
import { INDIAN_STATES } from '../../data/site';
import Modal from './Modal';
import InvoicePreview from '../InvoicePreview';
import { EmptyState, PageHeader, StatusPill } from './shared';
import { useReadOnly } from './readOnly';

interface BillingProps {
  db: ErpDb;
  actions: Pick<ErpActions, 'addParty' | 'updateParty' | 'addItem' | 'addSale' | 'deleteSale'>;
  createSignal: number;
  onToast: (message: string) => void;
}

interface DraftLine {
  key: string;
  name: string;
  hsn: string;
  unit: QuantityUnit;
  qty: number;
  rate: number;
}

interface DraftBill {
  date: string;
  customerName: string;
  contact: string;
  phone: string;
  gstin: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  transport: TransportDetails;
  notes: string;
  lines: DraftLine[];
}

let lineKey = 0;
const newLineKey = (): string => {
  lineKey += 1;
  return `bill-line-${lineKey}`;
};

const blankLine = (): DraftLine => ({ key: newLineKey(), name: '', hsn: '', unit: 'Pes', qty: 1, rate: 0 });

const blankBill = (): DraftBill => ({
  date: todayISO(),
  customerName: '',
  contact: '',
  phone: '',
  gstin: '',
  address: '',
  city: '',
  state: 'Tamil Nadu',
  pincode: '',
  transport: { ...EMPTY_TRANSPORT },
  notes: '',
  lines: [blankLine()],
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

export default function Billing({ db, actions, createSignal, onToast }: BillingProps) {
  const readOnly = useReadOnly();
  const [formOpen, setFormOpen] = useState(createSignal > 0 && !readOnly);
  const [draft, setDraft] = useState<DraftBill>(blankBill);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [preview, setPreview] = useState<SaleInvoice | null>(null);
  const [search, setSearch] = useState('');

  const customerNameById = useMemo(() => {
    const map: Record<string, string> = {};
    for (const party of db.parties) map[party.id] = party.name;
    return map;
  }, [db.parties]);

  const itemNames = useMemo(() => {
    const seen = new Set<string>();
    const names: string[] = [];
    for (const item of db.items) {
      const trimmed = item.name.trim();
      if (!trimmed || seen.has(trimmed.toLowerCase())) continue;
      seen.add(trimmed.toLowerCase());
      names.push(trimmed);
    }
    return names;
  }, [db.items]);

  const activeLines = draft.lines.filter(line => line.name.trim().length > 0);
  const gross = round2(
    activeLines.reduce(
      (sum, line) =>
        sum + (Number.isFinite(line.qty) && Number.isFinite(line.rate) ? round2(line.qty * line.rate) : 0),
      0,
    ),
  );
  const totals = computeTotals(gross, draft.state || 'Tamil Nadu');

  const openForm = () => {
    if (readOnly) return;
    setDraft(blankBill());
    setErrors({});
    setFormOpen(true);
  };

  const patchDraft = (patch: Partial<Omit<DraftBill, 'lines' | 'transport'>>) => {
    setDraft(prev => ({ ...prev, ...patch }));
    if (Object.keys(errors).length > 0) setErrors({});
  };

  const patchTransport = (key: keyof TransportDetails, value: string) => {
    setDraft(prev => ({ ...prev, transport: { ...prev.transport, [key]: value } }));
  };

  const patchLine = (key: string, patch: Partial<DraftLine>) => {
    setDraft(prev => ({
      ...prev,
      lines: prev.lines.map(line => (line.key === key ? { ...line, ...patch } : line)),
    }));
    if (Object.keys(errors).length > 0) setErrors({});
  };

  const changeLineName = (key: string, value: string) => {
    const match = db.items.find(entry => entry.name.trim().toLowerCase() === value.trim().toLowerCase());
    if (match) {
      patchLine(key, {
        name: value,
        hsn: match.hsn,
        unit: match.unit,
        rate: match.rate,
      });
    } else {
      patchLine(key, { name: value });
    }
  };

  const addLine = () => {
    setDraft(prev => ({ ...prev, lines: [...prev.lines, blankLine()] }));
  };

  const removeLine = (key: string) => {
    setDraft(prev => ({
      ...prev,
      lines: prev.lines.length > 1 ? prev.lines.filter(line => line.key !== key) : [blankLine()],
    }));
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (readOnly) return;

    const found: Record<string, string> = {};
    const customerName = draft.customerName.trim();
    if (!customerName) found.customerName = 'Enter the customer name.';
    if (!draft.date) found.date = 'Choose a bill date.';

    const filled = draft.lines.filter(line => line.name.trim().length > 0);
    if (filled.length === 0) found.lines = 'Add at least one item or description line.';
    for (const line of filled) {
      if (!Number.isFinite(line.qty) || line.qty <= 0) {
        found.lines = `Enter a quantity greater than zero for ${line.name.trim()}.`;
        break;
      }
      if (!Number.isFinite(line.rate) || line.rate < 0) {
        found.lines = `Enter a valid rate for ${line.name.trim()}.`;
        break;
      }
    }
    if (Object.keys(found).length > 0) {
      setErrors(found);
      return;
    }

    const existingParty = db.parties.find(
      party => party.name.trim().toLowerCase() === customerName.toLowerCase(),
    );
    const partyInput: PartyInput = {
      name: customerName,
      contact: draft.contact.trim(),
      type: existingParty?.type === 'Supplier' ? 'Both' : 'Customer',
      phone: draft.phone.trim(),
      email: existingParty?.email ?? '',
      gstin: draft.gstin.trim().toUpperCase(),
      address: draft.address.trim(),
      city: draft.city.trim(),
      state: draft.state || 'Tamil Nadu',
      pincode: draft.pincode.trim(),
      openingBalance: existingParty?.openingBalance ?? 0,
    };
    let partyId: string;
    if (existingParty) {
      actions.updateParty(existingParty.id, partyInput);
      partyId = existingParty.id;
    } else {
      partyId = actions.addParty(partyInput).id;
    }

    const saleLines = filled.map(line => {
      const name = line.name.trim();
      const match = db.items.find(entry => entry.name.trim().toLowerCase() === name.toLowerCase());
      const itemId = match
        ? match.id
        : actions.addItem({
            name,
            category: 'Other',
            hsn: line.hsn.trim(),
            unit: line.unit,
            rate: line.rate,
            openingStock: 0,
            minStock: 0,
            notes: '',
          }).id;
      return {
        itemId,
        name,
        hsn: line.hsn.trim(),
        unit: line.unit,
        qty: line.qty,
        rate: line.rate,
        amount: round2(line.qty * line.rate),
      };
    });

    const sale = actions.addSale({
      date: draft.date,
      partyId,
      lines: saleLines,
      transport: draft.transport,
      notes: draft.notes.trim(),
    });

    setFormOpen(false);
    setDraft(blankBill());
    onToast(`Bill #${sale.invoiceNo} stored — press Save to publish`);
    setPreview(sale);
  };

  const handleDelete = (sale: SaleInvoice) => {
    if (readOnly) return;
    if (!window.confirm(`Delete bill #${sale.invoiceNo}? Press Save afterwards to publish the change.`)) return;
    actions.deleteSale(sale.id);
    onToast(`Bill #${sale.invoiceNo} deleted — press Save to publish`);
  };

  const sortedBills = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return [...db.sales]
      .sort((a, b) =>
        a.date === b.date
          ? b.invoiceNo.localeCompare(a.invoiceNo, undefined, { numeric: true })
          : b.date.localeCompare(a.date),
      )
      .filter(sale => {
        if (!needle) return true;
        const customer = customerNameById[sale.partyId] ?? '';
        return `${sale.invoiceNo} ${customer} ${sale.date} ${isoToDisplay(sale.date)}`
          .toLowerCase()
          .includes(needle);
      });
  }, [db.sales, customerNameById, search]);

  const previewParty = preview ? db.parties.find(party => party.id === preview.partyId) : undefined;

  return (
    <div>
      <PageHeader title="Billing" subtitle="Create, store and print GST tax bills">
        <input
          type="search"
          value={search}
          onChange={event => setSearch(event.target.value)}
          placeholder="Search bills…"
          className="field-input w-44 py-2.5 text-xs"
          aria-label="Search stored bills"
        />
        {!readOnly && (
          <button type="button" onClick={openForm} className="btn-gold px-5 py-2.5 text-xs">
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            New bill
          </button>
        )}
      </PageHeader>

      {sortedBills.length === 0 ? (
        <EmptyState
          title="No bills stored yet"
          hint="Raise a bill to store its GST tax invoice — saved bills are visible read-only to everyone on any device."
        />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#0b0e18]/80">
          <table className="w-full min-w-[780px] text-left text-sm">
            <thead>
              <tr className="border-b border-white/10 font-mono text-[10px] uppercase tracking-[0.18em] text-white/40">
                <th scope="col" className="px-4 py-3 font-medium">Bill</th>
                <th scope="col" className="px-4 py-3 font-medium">Date</th>
                <th scope="col" className="px-4 py-3 font-medium">Customer</th>
                <th scope="col" className="px-4 py-3 font-medium">Lines</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Gross</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Net total</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {sortedBills.map(sale => {
                const customer = customerNameById[sale.partyId] ?? 'Customer';
                return (
                  <tr key={sale.id} className="transition-colors hover:bg-white/[0.02]">
                    <td className="px-4 py-3 font-mono text-xs text-[#F0C75E]">#{sale.invoiceNo}</td>
                    <td className="px-4 py-3 font-mono text-xs text-white/55">{isoToDisplay(sale.date)}</td>
                    <td className="px-4 py-3">
                      <p className="text-white">{customer}</p>
                      <StatusPill tone={sale.totals.interState ? 'warn' : 'neutral'}>
                        {sale.totals.interState ? 'IGST' : 'CGST + SGST'}
                      </StatusPill>
                    </td>
                    <td className="px-4 py-3 text-white/60">
                      {sale.lines.length} line{sale.lines.length === 1 ? '' : 's'}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-white/60">
                      {formatMoney(sale.totals.gross)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-white">
                      {formatMoney(sale.totals.netTotal)}
                    </td>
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
                            aria-label={`Delete bill ${sale.invoiceNo}`}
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
          title="New bill"
          subtitle="Store a GST tax invoice — 2% cash discount, 5% GST and round-off are calculated for you."
          onClose={() => setFormOpen(false)}
          widthClass="max-w-5xl"
        >
          <form onSubmit={handleSubmit} noValidate className="space-y-5">
            <section>
              <p className="mb-3 font-mono text-[10px] uppercase tracking-[0.22em] text-[#D4AF37]">Customer</p>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <div className="lg:col-span-2">
                  <label className="field-label" htmlFor="bill-customer">Customer name *</label>
                  <input
                    id="bill-customer"
                    value={draft.customerName}
                    onChange={event => patchDraft({ customerName: event.target.value })}
                    placeholder="M/s. Sri Sakthi Silks"
                    className={`field-input ${errors.customerName ? 'field-input-error' : ''}`}
                    autoComplete="off"
                  />
                  {errors.customerName && <p className="mt-1 text-xs text-rose-300">{errors.customerName}</p>}
                </div>
                <div>
                  <label className="field-label" htmlFor="bill-date">Bill date *</label>
                  <input
                    id="bill-date"
                    type="date"
                    value={draft.date}
                    onChange={event => patchDraft({ date: event.target.value })}
                    className={`field-input ${errors.date ? 'field-input-error' : ''}`}
                  />
                  {errors.date && <p className="mt-1 text-xs text-rose-300">{errors.date}</p>}
                </div>
                <div>
                  <label className="field-label" htmlFor="bill-contact">Contact person</label>
                  <input
                    id="bill-contact"
                    value={draft.contact}
                    onChange={event => patchDraft({ contact: event.target.value })}
                    placeholder="Optional"
                    className="field-input"
                  />
                </div>
                <div>
                  <label className="field-label" htmlFor="bill-phone">Phone</label>
                  <input
                    id="bill-phone"
                    value={draft.phone}
                    onChange={event => patchDraft({ phone: event.target.value })}
                    placeholder="9876543210"
                    className="field-input"
                    inputMode="tel"
                  />
                </div>
                <div>
                  <label className="field-label" htmlFor="bill-gstin">GSTIN</label>
                  <input
                    id="bill-gstin"
                    value={draft.gstin}
                    onChange={event => patchDraft({ gstin: event.target.value })}
                    placeholder="33AABFS1234C1Z5"
                    className="field-input font-mono text-xs uppercase"
                    autoComplete="off"
                  />
                </div>
                <div className="sm:col-span-2 lg:col-span-3">
                  <label className="field-label" htmlFor="bill-address">Address</label>
                  <input
                    id="bill-address"
                    value={draft.address}
                    onChange={event => patchDraft({ address: event.target.value })}
                    placeholder="Street, area"
                    className="field-input"
                  />
                </div>
                <div>
                  <label className="field-label" htmlFor="bill-city">City</label>
                  <input
                    id="bill-city"
                    value={draft.city}
                    onChange={event => patchDraft({ city: event.target.value })}
                    placeholder="Salem"
                    className="field-input"
                  />
                </div>
                <div>
                  <label className="field-label" htmlFor="bill-state">Place of supply (state)</label>
                  <select
                    id="bill-state"
                    value={draft.state}
                    onChange={event => patchDraft({ state: event.target.value })}
                    className="field-input"
                  >
                    {INDIAN_STATES.map(state => (
                      <option key={state} value={state}>{state}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="field-label" htmlFor="bill-pincode">Pincode</label>
                  <input
                    id="bill-pincode"
                    value={draft.pincode}
                    onChange={event => patchDraft({ pincode: event.target.value })}
                    placeholder="636001"
                    className="field-input font-mono text-xs"
                    inputMode="numeric"
                  />
                </div>
              </div>
            </section>

            <section>
              <div className="mb-2 flex items-center justify-between">
                <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#D4AF37]">Items</p>
                <button
                  type="button"
                  onClick={addLine}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#D4AF37]/40 px-3 py-1.5 text-[11px] text-[#F0C75E] transition-colors hover:bg-[#D4AF37]/10"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Add line
                </button>
              </div>
              <datalist id="bill-item-options">
                {itemNames.map(name => (
                  <option key={name} value={name} />
                ))}
              </datalist>
              <div className="space-y-2">
                {draft.lines.map(line => (
                  <div
                    key={line.key}
                    className="grid gap-2 rounded-xl border border-white/10 bg-white/[0.02] p-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.4fr)_80px_74px_70px_84px_92px_36px] lg:items-end"
                  >
                    <div className="sm:col-span-2 lg:col-span-1">
                      <label className="field-label" htmlFor={`${line.key}-name`}>Item / description</label>
                      <input
                        id={`${line.key}-name`}
                        list="bill-item-options"
                        value={line.name}
                        onChange={event => changeLineName(line.key, event.target.value)}
                        placeholder="Fabric, yarn or description"
                        className="field-input py-2 text-xs"
                        autoComplete="off"
                      />
                    </div>
                    <div>
                      <label className="field-label" htmlFor={`${line.key}-hsn`}>HSN</label>
                      <input
                        id={`${line.key}-hsn`}
                        value={line.hsn}
                        onChange={event => patchLine(line.key, { hsn: event.target.value })}
                        placeholder="540710"
                        className="field-input py-2 font-mono text-xs"
                        inputMode="numeric"
                      />
                    </div>
                    <div>
                      <label className="field-label" htmlFor={`${line.key}-unit`}>Unit</label>
                      <select
                        id={`${line.key}-unit`}
                        value={line.unit}
                        onChange={event => patchLine(line.key, { unit: event.target.value as QuantityUnit })}
                        className="field-input py-2 text-xs"
                      >
                        {ITEM_UNITS.map(unit => (
                          <option key={unit} value={unit}>{unit}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="field-label" htmlFor={`${line.key}-qty`}>Qty</label>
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
                        {line.name.trim() ? formatMoney(round2((line.qty || 0) * (line.rate || 0))) : '—'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeLine(line.key)}
                      className="grid h-9 w-9 place-items-center justify-self-end rounded-lg border border-white/10 text-white/40 transition-colors hover:border-rose-400/50 hover:text-rose-300 lg:justify-self-auto"
                      aria-label="Remove line"
                      title="Remove line"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
              {errors.lines && <p className="mt-2 text-xs text-rose-300">{errors.lines}</p>}
            </section>

            <details className="rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3">
              <summary className="cursor-pointer font-mono text-[10px] uppercase tracking-[0.22em] text-white/50">
                Transport &amp; L/R details (optional)
              </summary>
              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                {TRANSPORT_FIELDS.map(field => (
                  <div key={field.key}>
                    <label className="sr-only" htmlFor={`bill-transport-${field.key}`}>{field.label}</label>
                    <input
                      id={`bill-transport-${field.key}`}
                      value={draft.transport[field.key]}
                      onChange={event => patchTransport(field.key, event.target.value)}
                      placeholder={field.label}
                      className="field-input py-2 text-xs"
                      aria-label={field.label}
                    />
                  </div>
                ))}
              </div>
            </details>

            <div>
              <label className="field-label" htmlFor="bill-notes">Notes</label>
              <input
                id="bill-notes"
                value={draft.notes}
                onChange={event => patchDraft({ notes: event.target.value })}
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
                  <dd className="font-mono text-white/80">{draft.state || 'Tamil Nadu'}</dd>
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
                    Store bill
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
