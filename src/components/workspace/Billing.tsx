import { useMemo, useState, type FormEvent } from 'react';
import { BookOpen, CalendarDays, Eye, FileText, HandCoins, ListOrdered, Plus, Trash2, Wallet } from 'lucide-react';
import type { ErpDb, Party, SaleInvoice, SalesInfo, TransportDetails } from '../../lib/erp';
import type { QuantityUnit } from '../../types';
import {
  EMPTY_TRANSPORT,
  ITEM_UNITS,
  PAY_TERMS_OPTIONS,
  PAY_TYPE_OPTIONS,
  RATE_GROUPS,
  SALES_ACCOUNTS,
  emptySalesInfo,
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
import PartyLedger from './PartyLedger';
import MoneyEntries from './MoneyEntries';
import MonthsCalendar from './MonthsCalendar';
import { EmptyState, PageHeader, StatusPill } from './shared';
import { useReadOnly } from './readOnly';

type BillingTab = 'sales' | 'ledger' | 'payments' | 'receipts' | 'months';

const BILLING_TABS: Array<{ id: BillingTab; label: string; icon: typeof ListOrdered }> = [
  { id: 'sales', label: 'Sales List', icon: ListOrdered },
  { id: 'ledger', label: 'Party Ledger', icon: BookOpen },
  { id: 'payments', label: 'Payments', icon: Wallet },
  { id: 'receipts', label: 'Receipts', icon: HandCoins },
  { id: 'months', label: 'Months', icon: CalendarDays },
];

interface BillingProps {
  db: ErpDb;
  actions: Pick<
    ErpActions,
    'addParty' | 'updateParty' | 'addItem' | 'addSale' | 'deleteSale' | 'addEntry' | 'deleteEntry' | 'addMonth' | 'deleteMonth'
  >;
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
  ledgerArea: string;
  salesInfo: SalesInfo;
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
  ledgerArea: '',
  salesInfo: emptySalesInfo(),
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

const partyArea = (party: Party): string => party.ledgerArea?.trim() || party.city || party.state || '—';

export default function Billing({ db, actions, createSignal, onToast }: BillingProps) {
  const readOnly = useReadOnly();
  const [tab, setTab] = useState<BillingTab>('sales');
  const [formOpen, setFormOpen] = useState(createSignal > 0 && !readOnly);
  const [draft, setDraft] = useState<DraftBill>(blankBill);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [partySearch, setPartySearch] = useState('');
  const [salesMonth, setSalesMonth] = useState('all');
  const [salesYear, setSalesYear] = useState('all');

  const partyNameById = useMemo(() => {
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

  const partiesSorted = useMemo(
    () => [...db.parties].sort((a, b) => a.name.localeCompare(b.name)),
    [db.parties],
  );

  const filteredParties = useMemo(() => {
    const needle = partySearch.trim().toLowerCase();
    if (!needle) return partiesSorted;
    return partiesSorted.filter(party =>
      `${party.name} ${party.contact} ${party.city} ${party.state} ${party.ledgerArea ?? ''} ${party.gstin} ${party.phone}`
        .toLowerCase()
        .includes(needle),
    );
  }, [partiesSorted, partySearch]);

  const paymentCount = useMemo(
    () => db.entries.filter(entry => entry.kind === 'Payment').length,
    [db.entries],
  );
  const receiptCount = useMemo(
    () => db.entries.filter(entry => entry.kind === 'Receipt').length,
    [db.entries],
  );
  const monthCount = useMemo(() => {
    const keys = new Set<string>();
    for (const sale of db.sales) keys.add(sale.date.slice(0, 7));
    for (const purchase of db.purchases) keys.add(purchase.date.slice(0, 7));
    for (const entry of db.entries) keys.add(entry.date.slice(0, 7));
    for (const period of db.months ?? []) keys.add(`${period.year}-${String(period.month).padStart(2, '0')}`);
    return keys.size;
  }, [db.sales, db.purchases, db.entries, db.months]);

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

  const patchDraft = (patch: Partial<Omit<DraftBill, 'lines' | 'transport' | 'salesInfo'>>) => {
    setDraft(prev => ({ ...prev, ...patch }));
    if (Object.keys(errors).length > 0) setErrors({});
  };

  const patchSalesInfo = (patch: Partial<SalesInfo>) => {
    setDraft(prev => ({
      ...prev,
      salesInfo: { ...prev.salesInfo, ...patch },
      ...(patch.payType !== undefined ? { transport: { ...prev.transport, mode: patch.payType } } : {}),
    }));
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

  const selectParty = (party: Party) => {
    setDraft(prev => ({
      ...prev,
      customerName: party.name,
      contact: party.contact,
      phone: party.phone,
      gstin: party.gstin,
      address: party.address,
      city: party.city,
      state: party.state || 'Tamil Nadu',
      pincode: party.pincode,
      ledgerArea: partyArea(party) === '—' ? '' : partyArea(party),
    }));
    setErrors({});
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
      ledgerArea: draft.ledgerArea.trim() || existingParty?.ledgerArea || existingParty?.city || '',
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
      salesInfo: { ...draft.salesInfo },
    });

    setFormOpen(false);
    setDraft(blankBill());
    setTab('sales');
    onToast(`Bill #${sale.invoiceNo} stored — press Save to publish`);
    setPreviewId(sale.id);
  };

  const handleDelete = (sale: SaleInvoice) => {
    if (readOnly) return;
    if (!window.confirm(`Delete bill #${sale.invoiceNo}? Press Save afterwards to publish the change.`)) return;
    actions.deleteSale(sale.id);
    onToast(`Bill #${sale.invoiceNo} deleted — press Save to publish`);
  };

  const orderedBills = useMemo(
    () =>
      [...db.sales].sort((a, b) =>
        a.date === b.date
          ? b.invoiceNo.localeCompare(a.invoiceNo, undefined, { numeric: true })
          : b.date.localeCompare(a.date),
      ),
    [db.sales],
  );

  const salesYears = useMemo(
    () => [...new Set(db.sales.map(sale => sale.date.slice(0, 4)))].filter(Boolean).sort((a, b) => b.localeCompare(a)),
    [db.sales],
  );
  const salesMonths = useMemo(() => {
    const keys = new Set<string>();
    for (const sale of db.sales) {
      if (salesYear !== 'all' && sale.date.slice(0, 4) !== salesYear) continue;
      keys.add(sale.date.slice(0, 7));
    }
    return [...keys]
      .sort((a, b) => b.localeCompare(a))
      .map(key => {
        const [year, month] = key.split('-');
        const name = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][Number(month) - 1] ?? month;
        return { key, label: `${name} ${year}` };
      });
  }, [db.sales, salesYear]);

  const sortedBills = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return orderedBills.filter(sale => {
      if (salesYear !== 'all' && sale.date.slice(0, 4) !== salesYear) return false;
      if (salesMonth !== 'all' && sale.date.slice(0, 7) !== salesMonth) return false;
      if (!needle) return true;
      const customer = partyNameById[sale.partyId] ?? '';
      const info = sale.salesInfo;
      const haystack = `${sale.invoiceNo} ${customer} ${sale.date} ${isoToDisplay(sale.date)} ${
        info?.salesAccount ?? ''
      } ${info?.agentName ?? ''} ${info?.payTerms ?? ''} ${info?.payType ?? ''}`;
      return haystack.toLowerCase().includes(needle);
    });
  }, [orderedBills, partyNameById, search, salesYear, salesMonth]);

  const previewIndex = previewId ? orderedBills.findIndex(sale => sale.id === previewId) : -1;
  const previewSale = previewIndex >= 0 ? orderedBills[previewIndex] : null;
  const previewParty = previewSale ? db.parties.find(party => party.id === previewSale.partyId) : undefined;

  const navTo = (index: number) => {
    const target = orderedBills[index];
    if (target) setPreviewId(target.id);
  };

  const tabCount = (id: BillingTab): number => {
    if (id === 'sales') return db.sales.length;
    if (id === 'ledger') return db.parties.length;
    if (id === 'months') return monthCount;
    return id === 'payments' ? paymentCount : receiptCount;
  };

  const activeCustomerKey = draft.customerName.trim().toLowerCase();

  return (
    <div>
      <PageHeader
        title="Billing"
        subtitle="Sales list, party ledger, payments, receipts & saved months — GST tax bills for OBULI TEX"
      >
        {tab === 'sales' ? (
          <>
            <select
              value={salesYear}
              onChange={event => {
                setSalesYear(event.target.value);
                setSalesMonth('all');
              }}
              className="field-input w-28 py-2.5 text-xs"
              aria-label="Filter bills by year"
            >
              <option value="all">All years</option>
              {salesYears.map(year => (
                <option key={year} value={year}>{year}</option>
              ))}
            </select>
            <select
              value={salesMonth}
              onChange={event => setSalesMonth(event.target.value)}
              className="field-input w-32 py-2.5 text-xs"
              aria-label="Filter bills by month"
            >
              <option value="all">All months</option>
              {salesMonths.map(month => (
                <option key={month.key} value={month.key}>{month.label}</option>
              ))}
            </select>
            <input
              type="search"
              value={search}
              onChange={event => setSearch(event.target.value)}
              placeholder="Search bills, party, agent…"
              className="field-input w-44 py-2.5 text-xs"
              aria-label="Search stored bills"
            />
            {!readOnly && (
              <button type="button" onClick={openForm} className="btn-gold px-5 py-2.5 text-xs">
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                New bill
              </button>
            )}
          </>
        ) : undefined}
      </PageHeader>

      <div
        className="mb-5 flex flex-wrap items-center gap-1.5 rounded-2xl border border-white/10 bg-[#0b0e18]/80 p-1.5"
        role="tablist"
        aria-label="Billing sections"
      >
        {BILLING_TABS.map(item => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-medium transition-colors ${
                active
                  ? 'bg-[#D4AF37]/12 text-[#F7E7B4] ring-1 ring-inset ring-[#D4AF37]/30'
                  : 'text-white/55 hover:bg-white/[0.04] hover:text-white'
              }`}
            >
              <item.icon className={`h-3.5 w-3.5 ${active ? 'text-[#F0C75E]' : 'text-white/40'}`} aria-hidden="true" />
              {item.label}
              <span
                className={`rounded-full px-1.5 py-0.5 font-mono text-[9px] ${
                  active ? 'bg-[#D4AF37]/20 text-[#F7E7B4]' : 'bg-white/[0.06] text-white/40'
                }`}
              >
                {tabCount(item.id)}
              </span>
            </button>
          );
        })}
      </div>

      {tab === 'sales' && (
        <>
          {sortedBills.length === 0 ? (
            <EmptyState
              title={db.sales.length === 0 ? 'No bills stored yet' : 'No bills match this search'}
              hint="Raise a bill to store its GST tax invoice — saved bills are visible read-only to everyone on any device."
            />
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#0b0e18]/80">
              <table className="w-full min-w-[900px] text-left text-sm">
                <thead>
                  <tr className="border-b border-white/10 font-mono text-[10px] uppercase tracking-[0.18em] text-white/40">
                    <th scope="col" className="px-4 py-3 font-medium">Bill</th>
                    <th scope="col" className="px-4 py-3 font-medium">Date</th>
                    <th scope="col" className="px-4 py-3 font-medium">Customer</th>
                    <th scope="col" className="px-4 py-3 font-medium">Sales A/c</th>
                    <th scope="col" className="px-4 py-3 font-medium">Lines</th>
                    <th scope="col" className="px-4 py-3 text-right font-medium">Net total</th>
                    <th scope="col" className="px-4 py-3 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {sortedBills.map(sale => {
                    const customer = partyNameById[sale.partyId] ?? 'Customer';
                    const info = sale.salesInfo;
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
                        <td className="px-4 py-3">
                          <p className="text-xs text-white/80">{info?.salesAccount ?? 'Sales'}</p>
                          <p className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.1em] text-white/35">
                            {info ? `${info.accountMode} · ${info.payTerms || '—'}` : '—'}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-white/60">
                          {sale.lines.length} line{sale.lines.length === 1 ? '' : 's'}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-xs text-white">
                          {formatMoney(sale.totals.netTotal)}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => setPreviewId(sale.id)}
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
        </>
      )}

      {tab === 'ledger' && <PartyLedger db={db} />}

      {tab === 'payments' && (
        <MoneyEntries db={db} kind="Payment" actions={actions} onToast={onToast} />
      )}

      {tab === 'receipts' && (
        <MoneyEntries db={db} kind="Receipt" actions={actions} onToast={onToast} />
      )}

      {tab === 'months' && (
        <MonthsCalendar db={db} actions={actions} onToast={onToast} />
      )}

      {formOpen && !readOnly && (
        <Modal
          title="New bill"
          subtitle="Sales information, party pick and GST tax invoice — 2% cash discount, 5% GST and round-off calculated for you."
          onClose={() => setFormOpen(false)}
          widthClass="max-w-6xl"
        >
          <form onSubmit={handleSubmit} noValidate className="space-y-5">
            <div className="grid gap-5 lg:grid-cols-[230px_minmax(0,1fr)]">
              <aside className="min-w-0 rounded-2xl border border-white/10 bg-white/[0.02] p-3">
                <p className="mb-2 font-mono text-[10px] uppercase tracking-[0.22em] text-[#D4AF37]">Party list</p>
                <input
                  type="search"
                  value={partySearch}
                  onChange={event => setPartySearch(event.target.value)}
                  placeholder="Search party / area…"
                  className="field-input py-2 text-xs"
                  aria-label="Search parties"
                />
                <div className="mt-2 max-h-48 space-y-1 overflow-y-auto pr-1 lg:max-h-[640px]">
                  {filteredParties.length === 0 && (
                    <p className="px-1 py-3 text-xs leading-relaxed text-white/40">
                      No matching party. Type the new name in Customer name to create one.
                    </p>
                  )}
                  {filteredParties.map(party => {
                    const selected = activeCustomerKey === party.name.trim().toLowerCase();
                    return (
                      <button
                        key={party.id}
                        type="button"
                        onClick={() => selectParty(party)}
                        className={`w-full rounded-xl border px-2.5 py-2 text-left transition-colors ${
                          selected
                            ? 'border-[#D4AF37]/45 bg-[#D4AF37]/10'
                            : 'border-white/5 bg-white/[0.02] hover:border-white/15 hover:bg-white/[0.05]'
                        }`}
                      >
                        <span className={`block truncate text-xs font-medium ${selected ? 'text-[#F7E7B4]' : 'text-white/80'}`}>
                          {party.name}
                        </span>
                        <span className="mt-0.5 flex items-center justify-between gap-2 font-mono text-[9px] uppercase tracking-[0.1em] text-white/35">
                          <span className="truncate">Ledger Area: {partyArea(party)}</span>
                          <span className="shrink-0">{party.type === 'Both' ? 'Cust' : party.type}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </aside>

              <div className="min-w-0 space-y-5">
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
                    <div>
                      <label className="field-label" htmlFor="bill-ledger-area">Ledger area</label>
                      <input
                        id="bill-ledger-area"
                        value={draft.ledgerArea}
                        onChange={event => patchDraft({ ledgerArea: event.target.value })}
                        placeholder="Salem / Erode route"
                        className="field-input"
                      />
                    </div>
                  </div>
                </section>

                <section>
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#D4AF37]">
                      Sales information
                    </p>
                    <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-white/30">
                      Stored with the bill
                    </span>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    <div>
                      <label className="field-label" htmlFor="bill-sales-account">Sales A/C</label>
                      <select
                        id="bill-sales-account"
                        value={draft.salesInfo.salesAccount}
                        onChange={event => patchSalesInfo({ salesAccount: event.target.value })}
                        className="field-input"
                      >
                        {SALES_ACCOUNTS.map(account => (
                          <option key={account} value={account}>{account}</option>
                        ))}
                      </select>
                    </div>
                    <fieldset>
                      <legend className="field-label">Sales A/c posting</legend>
                      <div className="flex min-h-[41px] items-center gap-5 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-2.5">
                        {(['Current', 'Credit'] as const).map(mode => (
                          <label key={mode} className="inline-flex cursor-pointer items-center gap-2 text-xs text-white/75">
                            <input
                              type="radio"
                              name="bill-account-mode"
                              value={mode}
                              checked={draft.salesInfo.accountMode === mode}
                              onChange={() => patchSalesInfo({ accountMode: mode })}
                              className="h-3.5 w-3.5 accent-[#D4AF37]"
                            />
                            {mode}
                          </label>
                        ))}
                      </div>
                    </fieldset>
                    <div>
                      <label className="field-label" htmlFor="bill-pay-terms">Pay terms</label>
                      <select
                        id="bill-pay-terms"
                        value={draft.salesInfo.payTerms}
                        onChange={event => patchSalesInfo({ payTerms: event.target.value })}
                        className="field-input"
                      >
                        {PAY_TERMS_OPTIONS.map(term => (
                          <option key={term} value={term}>{term}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="field-label" htmlFor="bill-order-date">Order date</label>
                      <input
                        id="bill-order-date"
                        type="date"
                        value={draft.salesInfo.orderDate}
                        onChange={event => patchSalesInfo({ orderDate: event.target.value })}
                        className="field-input"
                      />
                    </div>
                    <div>
                      <label className="field-label" htmlFor="bill-distance">Distance</label>
                      <input
                        id="bill-distance"
                        value={draft.salesInfo.distance}
                        onChange={event => patchSalesInfo({ distance: event.target.value })}
                        placeholder="e.g. 240 km"
                        className="field-input"
                      />
                    </div>
                    <div>
                      <label className="field-label" htmlFor="bill-godown">Godown</label>
                      <input
                        id="bill-godown"
                        value={draft.salesInfo.godown}
                        onChange={event => patchSalesInfo({ godown: event.target.value })}
                        placeholder="Main Godown"
                        className="field-input"
                      />
                    </div>
                    <div>
                      <label className="field-label" htmlFor="bill-rate-group">Rate group</label>
                      <select
                        id="bill-rate-group"
                        value={draft.salesInfo.rateGroup}
                        onChange={event => patchSalesInfo({ rateGroup: event.target.value })}
                        className="field-input"
                      >
                        {RATE_GROUPS.map(group => (
                          <option key={group} value={group}>{group}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="field-label" htmlFor="bill-dispatch">Dispatch</label>
                      <input
                        id="bill-dispatch"
                        value={draft.salesInfo.dispatch}
                        onChange={event => patchSalesInfo({ dispatch: event.target.value })}
                        placeholder="Vehicle / dispatch details"
                        className="field-input"
                      />
                    </div>
                    <div>
                      <label className="field-label" htmlFor="bill-goods-through">Goods through</label>
                      <input
                        id="bill-goods-through"
                        value={draft.salesInfo.goodsThrough}
                        onChange={event => patchSalesInfo({ goodsThrough: event.target.value })}
                        placeholder="Transporter / route"
                        className="field-input"
                      />
                    </div>
                    <div>
                      <label className="field-label" htmlFor="bill-bank-name">Bank name</label>
                      <input
                        id="bill-bank-name"
                        value={draft.salesInfo.bankName}
                        onChange={event => patchSalesInfo({ bankName: event.target.value })}
                        placeholder="HDFC Bank"
                        className="field-input"
                      />
                    </div>
                    <div>
                      <label className="field-label" htmlFor="bill-goods-sent-to">Goods sent to</label>
                      <input
                        id="bill-goods-sent-to"
                        value={draft.salesInfo.goodsSentTo}
                        onChange={event => patchSalesInfo({ goodsSentTo: event.target.value })}
                        placeholder="Consignee / branch"
                        className="field-input"
                      />
                    </div>
                    <div>
                      <label className="field-label" htmlFor="bill-pay-type">Pay / To Pay</label>
                      <select
                        id="bill-pay-type"
                        value={draft.salesInfo.payType}
                        onChange={event => patchSalesInfo({ payType: event.target.value })}
                        className="field-input"
                      >
                        {PAY_TYPE_OPTIONS.map(option => (
                          <option key={option} value={option}>{option}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="field-label" htmlFor="bill-agent-name">Agent name</label>
                      <input
                        id="bill-agent-name"
                        value={draft.salesInfo.agentName}
                        onChange={event => patchSalesInfo({ agentName: event.target.value })}
                        placeholder="Agent / broker"
                        className="field-input"
                      />
                    </div>
                    <div>
                      <label className="field-label" htmlFor="bill-commission">Commission %</label>
                      <input
                        id="bill-commission"
                        type="number"
                        min="0"
                        max="100"
                        step="0.01"
                        value={draft.salesInfo.commission}
                        onChange={event => patchSalesInfo({ commission: event.target.value })}
                        placeholder="0.00"
                        className="field-input font-mono text-xs"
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
                    <div className="flex justify-between gap-4 text-white/60">
                      <dt>Sales A/C</dt>
                      <dd className="font-mono text-white/80">
                        {draft.salesInfo.salesAccount} · {draft.salesInfo.accountMode}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-4 text-white/60">
                      <dt>Pay terms</dt>
                      <dd className="font-mono text-white/80">{draft.salesInfo.payTerms}</dd>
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
              </div>
            </div>
          </form>
        </Modal>
      )}

      {previewSale && previewParty && (
        <InvoicePreview
          invoice={saleToInvoiceData(previewSale, previewParty)}
          onClose={() => setPreviewId(null)}
          recordNav={{
            position: previewIndex,
            total: orderedBills.length,
            onFirst: () => navTo(0),
            onPrev: () => navTo(previewIndex - 1),
            onNext: () => navTo(previewIndex + 1),
            onLast: () => navTo(orderedBills.length - 1),
          }}
        />
      )}
    </div>
  );
}
