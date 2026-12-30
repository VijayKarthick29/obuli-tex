import { useMemo, useState, type FormEvent } from 'react';
import { BookOpen, Pencil, Plus, Search, Trash2, Users } from 'lucide-react';
import type { Party, PartyType } from '../../lib/erp';
import {
  EMAIL_PATTERN,
  GSTIN_PATTERN,
  PARTY_TYPES,
  buildBalanceMap,
  buildLedger,
  formatMoney,
  isoToDisplay,
  normalisePhone,
} from '../../lib/erp';
import type { PartyInput } from '../../hooks/useErp';
import type { ErpActions } from '../../hooks/useErp';
import { INDIAN_STATES } from '../../data/site';
import Modal from './Modal';
import { EmptyState, PageHeader, StatusPill } from './shared';
import { useReadOnly } from './readOnly';

interface PartiesProps {
  db: import('../../lib/erp').ErpDb;
  actions: Pick<ErpActions, 'addParty' | 'updateParty' | 'deleteParty'>;
  createSignal: number;
  onToast: (message: string) => void;
}

const blankParty = (): PartyInput => ({
  name: '',
  contact: '',
  type: 'Customer',
  phone: '',
  email: '',
  gstin: '',
  address: '',
  city: '',
  state: 'Tamil Nadu',
  pincode: '',
  openingBalance: 0,
});

type PartyErrors = Partial<Record<keyof PartyInput | 'form', string>>;

export default function Parties({ db, actions, createSignal, onToast }: PartiesProps) {
  const readOnly = useReadOnly();
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'All' | PartyType>('All');
  const [editorOpen, setEditorOpen] = useState(createSignal > 0 && !readOnly);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<PartyInput>(blankParty);
  const [errors, setErrors] = useState<PartyErrors>({});
  const [ledgerPartyId, setLedgerPartyId] = useState<string | null>(null);

  const balances = useMemo(() => buildBalanceMap(db), [db]);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return db.parties
      .filter(party => (typeFilter === 'All' || party.type === typeFilter))
      .filter(party => {
        if (!needle) return true;
        return [party.name, party.contact, party.city, party.phone, party.gstin]
          .join(' ')
          .toLowerCase()
          .includes(needle);
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [db.parties, query, typeFilter]);

  const ledgerParty = ledgerPartyId ? db.parties.find(party => party.id === ledgerPartyId) ?? null : null;
  const ledgerRows = useMemo(() => (ledgerPartyId ? buildLedger(db, ledgerPartyId) : []), [db, ledgerPartyId]);

  const openCreate = () => {
    if (readOnly) return;
    setEditingId(null);
    setDraft(blankParty());
    setErrors({});
    setEditorOpen(true);
  };

  const openEdit = (party: Party) => {
    if (readOnly) return;
    setEditingId(party.id);
    setDraft({
      name: party.name,
      contact: party.contact,
      type: party.type,
      phone: party.phone,
      email: party.email,
      gstin: party.gstin,
      address: party.address,
      city: party.city,
      state: party.state,
      pincode: party.pincode,
      openingBalance: party.openingBalance,
    });
    setErrors({});
    setEditorOpen(true);
  };

  const validate = (input: PartyInput): PartyErrors => {
    const next: PartyErrors = {};
    if (!input.name.trim()) next.name = 'Party name is required.';
    if (input.gstin.trim() && !GSTIN_PATTERN.test(input.gstin.trim().toUpperCase())) {
      next.gstin = 'Use a valid 15-character GSTIN, e.g. 33ABYPO2406P1Z1.';
    }
    if (input.email.trim() && !EMAIL_PATTERN.test(input.email.trim())) {
      next.email = 'Enter a valid email address.';
    }
    if (input.phone.trim() && normalisePhone(input.phone).length !== 10) {
      next.phone = 'Enter a 10-digit mobile number.';
    }
    if (!Number.isFinite(input.openingBalance)) next.openingBalance = 'Opening balance must be a number.';
    return next;
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (readOnly) return;
    const cleaned: PartyInput = {
      ...draft,
      name: draft.name.trim(),
      contact: draft.contact.trim(),
      gstin: draft.gstin.trim().toUpperCase(),
      phone: normalisePhone(draft.phone),
      email: draft.email.trim(),
      city: draft.city.trim(),
      address: draft.address.trim(),
      pincode: draft.pincode.trim(),
    };
    const found = validate(cleaned);
    if (Object.keys(found).length > 0) {
      setErrors(found);
      return;
    }
    if (editingId) {
      actions.updateParty(editingId, cleaned);
      onToast(`${cleaned.name} updated — press Save to keep books`);
    } else {
      actions.addParty(cleaned);
      onToast(`${cleaned.name} added to ledgers — press Save to keep books`);
    }
    setEditorOpen(false);
  };

  const handleDelete = (party: Party) => {
    if (readOnly) return;
    if (!window.confirm(`Delete ${party.name}? This cannot be undone.`)) return;
    const removed = actions.deleteParty(party.id);
    if (removed) onToast(`${party.name} removed`);
    else onToast(`${party.name} has transactions and cannot be deleted.`);
  };

  const setField = <K extends keyof PartyInput>(key: K, value: PartyInput[K]) => {
    setDraft(prev => ({ ...prev, [key]: value }));
    setErrors(prev => ({ ...prev, [key]: undefined }));
  };

  return (
    <div>
      <PageHeader title="Parties & Ledgers" subtitle="Legacy F4 · Ledger Create">
        {!readOnly && (
          <button type="button" onClick={openCreate} className="btn-gold px-5 py-2.5 text-xs">
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            New party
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
            placeholder="Search party, contact, city, GSTIN…"
            className="field-input pl-10"
            aria-label="Search parties"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(['All', ...PARTY_TYPES] as const).map(type => (
            <button
              key={type}
              type="button"
              onClick={() => setTypeFilter(type)}
              className={`rounded-full border px-3.5 py-2 font-mono text-[10px] uppercase tracking-[0.16em] transition-colors ${
                typeFilter === type
                  ? 'border-[#D4AF37]/60 bg-[#D4AF37]/15 text-[#F7E7B4]'
                  : 'border-white/10 text-white/50 hover:border-white/25 hover:text-white/80'
              }`}
            >
              {type}
            </button>
          ))}
        </div>
      </div>

      {visible.length === 0 ? (
        <EmptyState
          title={db.parties.length === 0 ? 'No parties yet' : 'No matches'}
          hint={
            db.parties.length === 0
              ? 'Create customers and suppliers to start raising bills and tracking balances.'
              : 'Try a different name, city or GSTIN.'
          }
        />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#0b0e18]/80">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead>
              <tr className="border-b border-white/10 font-mono text-[10px] uppercase tracking-[0.18em] text-white/40">
                <th scope="col" className="px-4 py-3 font-medium">Party</th>
                <th scope="col" className="px-4 py-3 font-medium">Type</th>
                <th scope="col" className="px-4 py-3 font-medium">GSTIN</th>
                <th scope="col" className="px-4 py-3 font-medium">City</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Balance</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {visible.map(party => {
                const balance = balances[party.id] ?? 0;
                return (
                  <tr key={party.id} className="transition-colors hover:bg-white/[0.02]">
                    <td className="px-4 py-3">
                      <p className="font-medium text-white">{party.name}</p>
                      {party.contact && <p className="text-xs text-white/40">{party.contact}</p>}
                      {party.phone && <p className="font-mono text-[11px] text-white/35">{party.phone}</p>}
                    </td>
                    <td className="px-4 py-3">
                      <StatusPill tone={party.type === 'Customer' ? 'good' : party.type === 'Supplier' ? 'warn' : 'neutral'}>
                        {party.type}
                      </StatusPill>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-white/55">{party.gstin || '—'}</td>
                    <td className="px-4 py-3 text-white/60">{party.city || '—'}</td>
                    <td className="px-4 py-3 text-right">
                      <p className="font-mono text-xs text-white">{formatMoney(Math.abs(balance))}</p>
                      <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-white/35">
                        {balance > 0 ? 'Receivable · Dr' : balance < 0 ? 'Payable · Cr' : 'Settled'}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => setLedgerPartyId(party.id)}
                          className="grid h-8 w-8 place-items-center rounded-lg border border-white/10 text-white/50 transition-colors hover:border-[#D4AF37]/50 hover:text-[#F0C75E]"
                          aria-label={`View ledger for ${party.name}`}
                          title="View ledger"
                        >
                          <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        {!readOnly && (
                          <>
                            <button
                              type="button"
                              onClick={() => openEdit(party)}
                              className="grid h-8 w-8 place-items-center rounded-lg border border-white/10 text-white/50 transition-colors hover:border-white/30 hover:text-white"
                              aria-label={`Edit ${party.name}`}
                              title="Edit"
                            >
                              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(party)}
                              className="grid h-8 w-8 place-items-center rounded-lg border border-white/10 text-white/50 transition-colors hover:border-rose-400/50 hover:text-rose-300"
                              aria-label={`Delete ${party.name}`}
                              title="Delete"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </>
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

      {editorOpen && !readOnly && (
        <Modal
          title={editingId ? 'Edit party' : 'Ledger Create'}
          subtitle={editingId ? 'Update contact, GSTIN and opening balance.' : 'Create a customer or supplier ledger (legacy F4).'}
          onClose={() => setEditorOpen(false)}
          widthClass="max-w-3xl"
        >
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="field-label" htmlFor="party-name">Party / Firm name *</label>
                <input
                  id="party-name"
                  value={draft.name}
                  onChange={event => setField('name', event.target.value)}
                  className={`field-input ${errors.name ? 'field-input-error' : ''}`}
                  placeholder="Sri Sakthi Silks"
                  autoFocus
                />
                {errors.name && <p className="mt-1 text-xs text-rose-300">{errors.name}</p>}
              </div>
              <div>
                <label className="field-label" htmlFor="party-type">Ledger type</label>
                <select
                  id="party-type"
                  value={draft.type}
                  onChange={event => setField('type', event.target.value as PartyType)}
                  className="field-input"
                >
                  {PARTY_TYPES.map(type => (
                    <option key={type} value={type}>{type}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="field-label" htmlFor="party-contact">Kind attention / contact</label>
                <input
                  id="party-contact"
                  value={draft.contact}
                  onChange={event => setField('contact', event.target.value)}
                  className="field-input"
                  placeholder="K. Sakthivel"
                />
              </div>
              <div>
                <label className="field-label" htmlFor="party-phone">Phone</label>
                <input
                  id="party-phone"
                  value={draft.phone}
                  onChange={event => setField('phone', event.target.value)}
                  className={`field-input ${errors.phone ? 'field-input-error' : ''}`}
                  placeholder="98430 12345"
                  inputMode="tel"
                />
                {errors.phone && <p className="mt-1 text-xs text-rose-300">{errors.phone}</p>}
              </div>
              <div>
                <label className="field-label" htmlFor="party-email">Email</label>
                <input
                  id="party-email"
                  type="email"
                  value={draft.email}
                  onChange={event => setField('email', event.target.value)}
                  className={`field-input ${errors.email ? 'field-input-error' : ''}`}
                  placeholder="accounts@firm.in"
                />
                {errors.email && <p className="mt-1 text-xs text-rose-300">{errors.email}</p>}
              </div>
              <div>
                <label className="field-label" htmlFor="party-gstin">GSTIN</label>
                <input
                  id="party-gstin"
                  value={draft.gstin}
                  onChange={event => setField('gstin', event.target.value.toUpperCase())}
                  className={`field-input font-mono uppercase ${errors.gstin ? 'field-input-error' : ''}`}
                  placeholder="33AABFS1234C1Z5"
                  maxLength={15}
                />
                {errors.gstin && <p className="mt-1 text-xs text-rose-300">{errors.gstin}</p>}
              </div>
              <div>
                <label className="field-label" htmlFor="party-opening">Opening balance (₹)</label>
                <input
                  id="party-opening"
                  type="number"
                  step="0.01"
                  value={Number.isFinite(draft.openingBalance) ? draft.openingBalance : 0}
                  onChange={event => setField('openingBalance', Number(event.target.value))}
                  className="field-input font-mono"
                />
                <p className="mt-1 text-[11px] text-white/35">Positive = customer owes you. Negative = you owe them.</p>
                {errors.openingBalance && <p className="mt-1 text-xs text-rose-300">{errors.openingBalance}</p>}
              </div>
              <div className="sm:col-span-2">
                <label className="field-label" htmlFor="party-address">Address</label>
                <input
                  id="party-address"
                  value={draft.address}
                  onChange={event => setField('address', event.target.value)}
                  className="field-input"
                  placeholder="42, Brough Road"
                />
              </div>
              <div>
                <label className="field-label" htmlFor="party-city">City</label>
                <input
                  id="party-city"
                  value={draft.city}
                  onChange={event => setField('city', event.target.value)}
                  className="field-input"
                  placeholder="Salem"
                />
              </div>
              <div>
                <label className="field-label" htmlFor="party-pincode">Pincode</label>
                <input
                  id="party-pincode"
                  value={draft.pincode}
                  onChange={event => setField('pincode', event.target.value)}
                  className="field-input font-mono"
                  placeholder="636001"
                  inputMode="numeric"
                  maxLength={6}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="field-label" htmlFor="party-state">State (GST place of supply)</label>
                <select
                  id="party-state"
                  value={draft.state}
                  onChange={event => setField('state', event.target.value)}
                  className="field-input"
                >
                  {INDIAN_STATES.map(state => (
                    <option key={state} value={state}>{state}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="flex flex-wrap justify-end gap-2 border-t border-white/10 pt-4">
              <button type="button" onClick={() => setEditorOpen(false)} className="btn-ghost px-5 py-2.5 text-xs">
                Cancel
              </button>
              <button type="submit" className="btn-gold px-6 py-2.5 text-xs">
                <Users className="h-3.5 w-3.5" aria-hidden="true" />
                {editingId ? 'Save changes' : 'Create ledger'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {ledgerParty && (
        <Modal
          title={`Ledger · ${ledgerParty.name}`}
          subtitle={`Opening balance ${formatMoney(ledgerParty.openingBalance)} · ${ledgerParty.city || 'No city'}`}
          onClose={() => setLedgerPartyId(null)}
          widthClass="max-w-4xl"
        >
          <div className="mb-4 grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3">
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-white/40">Opening</p>
              <p className="mt-1 font-mono text-sm text-white">{formatMoney(ledgerParty.openingBalance)}</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3">
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-white/40">Entries</p>
              <p className="mt-1 font-mono text-sm text-white">{ledgerRows.length}</p>
            </div>
            <div className="rounded-xl border border-[#D4AF37]/25 bg-[#D4AF37]/5 p-3">
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#D4AF37]">Closing balance</p>
              <p className="mt-1 font-mono text-sm text-[#F7E7B4]">
                {formatMoney(Math.abs(balances[ledgerParty.id] ?? 0))}{' '}
                {(balances[ledgerParty.id] ?? 0) >= 0 ? 'Dr' : 'Cr'}
              </p>
            </div>
          </div>
          <div className="max-h-[50vh] overflow-auto rounded-xl border border-white/10">
            <table className="w-full min-w-[620px] text-left text-sm">
              <thead className="sticky top-0 bg-[#0f1320]">
                <tr className="font-mono text-[10px] uppercase tracking-[0.16em] text-white/40">
                  <th scope="col" className="px-3 py-2.5 font-medium">Date</th>
                  <th scope="col" className="px-3 py-2.5 font-medium">Particulars</th>
                  <th scope="col" className="px-3 py-2.5 text-right font-medium">Debit</th>
                  <th scope="col" className="px-3 py-2.5 text-right font-medium">Credit</th>
                  <th scope="col" className="px-3 py-2.5 text-right font-medium">Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {ledgerRows.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-3 py-8 text-center text-sm text-white/40">
                      No transactions recorded for this ledger yet.
                    </td>
                  </tr>
                )}
                {ledgerRows.map(row => (
                  <tr key={`${row.type}-${row.id}`}>
                    <td className="whitespace-nowrap px-3 py-2.5 font-mono text-xs text-white/55">{isoToDisplay(row.date)}</td>
                    <td className="px-3 py-2.5">
                      <span className="mr-2 rounded border border-white/10 px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.14em] text-white/45">
                        {row.type}
                      </span>
                      <span className="text-white/80">{row.particulars}</span>
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono text-xs text-emerald-300">
                      {row.debit ? formatMoney(row.debit) : '—'}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono text-xs text-rose-300">
                      {row.credit ? formatMoney(row.credit) : '—'}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono text-xs text-white">{formatMoney(row.balance)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Modal>
      )}
    </div>
  );
}
