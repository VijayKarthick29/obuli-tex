import { useMemo, useState, type FormEvent } from 'react';
import { HandCoins, Plus, Trash2, Wallet } from 'lucide-react';
import type { ErpDb, MoneyEntry, PaymentMode } from '../../lib/erp';
import { PAYMENT_MODES, formatMoney, isoToDisplay, todayISO } from '../../lib/erp';
import type { ErpActions } from '../../hooks/useErp';
import Modal from './Modal';
import { EmptyState, StatusPill } from './shared';
import { useReadOnly } from './readOnly';

interface MoneyEntriesProps {
  db: ErpDb;
  kind: MoneyEntry['kind'];
  actions: Pick<ErpActions, 'addEntry' | 'deleteEntry'>;
  onToast: (message: string) => void;
}

interface EntryDraft {
  date: string;
  partyId: string;
  amount: string;
  mode: PaymentMode;
  reference: string;
  notes: string;
}

const blankEntry = (partyId = ''): EntryDraft => ({
  date: todayISO(),
  partyId,
  amount: '',
  mode: 'Cash',
  reference: '',
  notes: '',
});

const partyArea = (party: { ledgerArea?: string; city: string; state: string }): string =>
  party.ledgerArea?.trim() || party.city || party.state || '—';

export default function MoneyEntries({ db, kind, actions, onToast }: MoneyEntriesProps) {
  const readOnly = useReadOnly();
  const isPayment = kind === 'Payment';
  const [search, setSearch] = useState('');
  const [monthFilter, setMonthFilter] = useState('all');
  const [yearFilter, setYearFilter] = useState('all');
  const [formOpen, setFormOpen] = useState(false);
  const [draft, setDraft] = useState<EntryDraft>(blankEntry);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const partyNameById = useMemo(() => {
    const map: Record<string, string> = {};
    for (const party of db.parties) map[party.id] = party.name;
    return map;
  }, [db.parties]);

  const sortedParties = useMemo(
    () => [...db.parties].sort((a, b) => a.name.localeCompare(b.name)),
    [db.parties],
  );

  const kindEntries = useMemo(
    () => db.entries.filter(entry => entry.kind === kind),
    [db.entries, kind],
  );
  const years = useMemo(
    () => [...new Set(kindEntries.map(entry => entry.date.slice(0, 4)))].filter(Boolean).sort((a, b) => b.localeCompare(a)),
    [kindEntries],
  );
  const months = useMemo(() => {
    const keys = new Set<string>();
    for (const entry of kindEntries) {
      if (yearFilter !== 'all' && entry.date.slice(0, 4) !== yearFilter) continue;
      keys.add(entry.date.slice(0, 7));
    }
    return [...keys].sort((a, b) => b.localeCompare(a)).map(key => {
      const [year, month] = key.split('-');
      const name = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][Number(month) - 1] ?? month;
      return { key, label: `${name} ${year}` };
    });
  }, [kindEntries, yearFilter]);

  const entries = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return kindEntries
      .filter(entry => yearFilter === 'all' || entry.date.slice(0, 4) === yearFilter)
      .filter(entry => monthFilter === 'all' || entry.date.slice(0, 7) === monthFilter)
      .sort((a, b) =>
        a.date === b.date ? b.no.localeCompare(a.no, undefined, { numeric: true }) : b.date.localeCompare(a.date),
      )
      .filter(entry => {
        if (!needle) return true;
        const party = partyNameById[entry.partyId] ?? '';
        return `${entry.no} ${entry.date} ${isoToDisplay(entry.date)} ${party} ${entry.mode} ${entry.reference} ${entry.notes}`
          .toLowerCase()
          .includes(needle);
      });
  }, [kindEntries, search, partyNameById, yearFilter, monthFilter]);

  const total = useMemo(
    () =>
      db.entries
        .filter(entry => entry.kind === kind)
        .reduce((sum, entry) => sum + entry.amount, 0),
    [db.entries, kind],
  );

  const openForm = () => {
    if (readOnly) return;
    if (sortedParties.length === 0) {
      onToast('Add a party through a bill first');
      return;
    }
    setDraft(blankEntry(sortedParties[0]?.id ?? ''));
    setErrors({});
    setFormOpen(true);
  };

  const patchDraft = (patch: Partial<EntryDraft>) => {
    setDraft(prev => ({ ...prev, ...patch }));
    if (Object.keys(errors).length > 0) setErrors({});
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (readOnly) return;
    const found: Record<string, string> = {};
    if (!draft.date) found.date = 'Choose a date.';
    if (!draft.partyId) found.partyId = 'Select the party.';
    const amount = Number(draft.amount);
    if (!Number.isFinite(amount) || amount <= 0) found.amount = 'Enter an amount greater than zero.';
    if (Object.keys(found).length > 0) {
      setErrors(found);
      return;
    }
    const created = actions.addEntry(kind, {
      date: draft.date,
      partyId: draft.partyId,
      amount,
      mode: draft.mode,
      reference: draft.reference.trim(),
      notes: draft.notes.trim(),
    });
    setFormOpen(false);
    setDraft(blankEntry());
    onToast(`${kind} ${created.no} stored — press Save to publish`);
  };

  const handleDelete = (entry: MoneyEntry) => {
    if (readOnly) return;
    if (!window.confirm(`Delete ${entry.kind.toLowerCase()} ${entry.no}? Press Save afterwards to publish the change.`)) return;
    actions.deleteEntry(entry.id);
    onToast(`${kind} ${entry.no} deleted — press Save to publish`);
  };

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3 rounded-2xl border border-white/10 bg-[#0b0e18]/80 px-4 py-4">
        <div>
          <p className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-[#D4AF37]">
            {isPayment ? (
              <Wallet className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <HandCoins className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {kind}s to parties
          </p>
          <p className="mt-1 text-sm text-white/55">
            {entries.length} {isPayment ? 'payment' : 'receipt'}{entries.length === 1 ? '' : 's'} ·{' '}
            <span className="font-mono text-white/80">{formatMoney(total)}</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={yearFilter}
            onChange={event => {
              setYearFilter(event.target.value);
              setMonthFilter('all');
            }}
            className="field-input w-28 py-2.5 text-xs"
            aria-label={`Filter ${kind.toLowerCase()}s by year`}
          >
            <option value="all">All years</option>
            {years.map(year => (
              <option key={year} value={year}>{year}</option>
            ))}
          </select>
          <select
            value={monthFilter}
            onChange={event => setMonthFilter(event.target.value)}
            className="field-input w-32 py-2.5 text-xs"
            aria-label={`Filter ${kind.toLowerCase()}s by month`}
          >
            <option value="all">All months</option>
            {months.map(month => (
              <option key={month.key} value={month.key}>{month.label}</option>
            ))}
          </select>
          <input
            type="search"
            value={search}
            onChange={event => setSearch(event.target.value)}
            placeholder={`Search ${kind.toLowerCase()}s…`}
            className="field-input w-40 py-2.5 text-xs"
            aria-label={`Search ${kind.toLowerCase()} entries`}
          />
          {!readOnly && (
            <button type="button" onClick={openForm} className="btn-gold px-5 py-2.5 text-xs">
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              New {kind.toLowerCase()}
            </button>
          )}
        </div>
      </div>

      {entries.length === 0 ? (
        <EmptyState
          title={`No ${kind.toLowerCase()}s recorded yet`}
          hint={
            isPayment
              ? 'Record money paid to a supplier — it posts to their party ledger and the shared books.'
              : 'Record money received from a customer — it posts to their party ledger and the shared books.'
          }
        />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#0b0e18]/80">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead>
              <tr className="border-b border-white/10 font-mono text-[10px] uppercase tracking-[0.18em] text-white/40">
                <th scope="col" className="px-4 py-3 font-medium">No.</th>
                <th scope="col" className="px-4 py-3 font-medium">Date</th>
                <th scope="col" className="px-4 py-3 font-medium">Party</th>
                <th scope="col" className="px-4 py-3 font-medium">Mode</th>
                <th scope="col" className="px-4 py-3 font-medium">Reference</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Amount</th>
                {!readOnly && <th scope="col" className="px-4 py-3 text-right font-medium">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {entries.map(entry => {
                const partyName = partyNameById[entry.partyId] ?? 'Party';
                return (
                  <tr key={entry.id} className="transition-colors hover:bg-white/[0.02]">
                    <td className="px-4 py-3 font-mono text-xs text-[#F0C75E]">{entry.no}</td>
                    <td className="px-4 py-3 font-mono text-xs text-white/55">{isoToDisplay(entry.date)}</td>
                    <td className="px-4 py-3">
                      <p className="text-white">{partyName}</p>
                      {entry.notes && <p className="mt-0.5 text-xs text-white/40">{entry.notes}</p>}
                    </td>
                    <td className="px-4 py-3">
                      <StatusPill tone="neutral">{entry.mode}</StatusPill>
                    </td>
                    <td className="px-4 py-3 text-xs text-white/55">{entry.reference || '—'}</td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-white">{formatMoney(entry.amount)}</td>
                    {!readOnly && (
                      <td className="px-4 py-3">
                        <div className="flex justify-end">
                          <button
                            type="button"
                            onClick={() => handleDelete(entry)}
                            className="grid h-8 w-8 place-items-center rounded-lg border border-white/10 text-white/50 transition-colors hover:border-rose-400/50 hover:text-rose-300"
                            aria-label={`Delete ${entry.kind.toLowerCase()} ${entry.no}`}
                            title="Delete"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {formOpen && !readOnly && (
        <Modal
          title={`New ${kind.toLowerCase()}`}
          subtitle={
            isPayment
              ? 'Money paid to a supplier — posts to the party ledger as a debit.'
              : 'Money received from a customer — posts to the party ledger as a credit.'
          }
          onClose={() => setFormOpen(false)}
          widthClass="max-w-2xl"
        >
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="field-label" htmlFor="entry-party">Party *</label>
                <select
                  id="entry-party"
                  value={draft.partyId}
                  onChange={event => patchDraft({ partyId: event.target.value })}
                  className={`field-input ${errors.partyId ? 'field-input-error' : ''}`}
                >
                  <option value="">Select party…</option>
                  {sortedParties.map(party => (
                    <option key={party.id} value={party.id}>
                      {party.name} — {partyArea(party)}
                    </option>
                  ))}
                </select>
                {errors.partyId && <p className="mt-1 text-xs text-rose-300">{errors.partyId}</p>}
              </div>
              <div>
                <label className="field-label" htmlFor="entry-date">Date *</label>
                <input
                  id="entry-date"
                  type="date"
                  value={draft.date}
                  onChange={event => patchDraft({ date: event.target.value })}
                  className={`field-input ${errors.date ? 'field-input-error' : ''}`}
                />
                {errors.date && <p className="mt-1 text-xs text-rose-300">{errors.date}</p>}
              </div>
              <div>
                <label className="field-label" htmlFor="entry-amount">Amount (₹) *</label>
                <input
                  id="entry-amount"
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={draft.amount}
                  onChange={event => patchDraft({ amount: event.target.value })}
                  placeholder="0.00"
                  className={`field-input font-mono text-sm ${errors.amount ? 'field-input-error' : ''}`}
                />
                {errors.amount && <p className="mt-1 text-xs text-rose-300">{errors.amount}</p>}
              </div>
              <div>
                <label className="field-label" htmlFor="entry-mode">Mode</label>
                <select
                  id="entry-mode"
                  value={draft.mode}
                  onChange={event => patchDraft({ mode: event.target.value as PaymentMode })}
                  className="field-input"
                >
                  {PAYMENT_MODES.map(mode => (
                    <option key={mode} value={mode}>{mode}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="field-label" htmlFor="entry-reference">Reference / UTR / Cheque</label>
                <input
                  id="entry-reference"
                  value={draft.reference}
                  onChange={event => patchDraft({ reference: event.target.value })}
                  placeholder="UTR / cheque no."
                  className="field-input"
                  autoComplete="off"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="field-label" htmlFor="entry-notes">Notes</label>
                <input
                  id="entry-notes"
                  value={draft.notes}
                  onChange={event => patchDraft({ notes: event.target.value })}
                  placeholder="Against bill / advance…"
                  className="field-input"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-white/10 pt-4">
              <button type="button" onClick={() => setFormOpen(false)} className="btn-ghost px-5 py-2.5 text-xs">
                Cancel
              </button>
              <button type="submit" className="btn-gold px-6 py-2.5 text-xs">
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Store {kind.toLowerCase()}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
