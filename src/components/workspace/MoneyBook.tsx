import { useMemo, useState, type FormEvent } from 'react';
import { HandCoins, Plus, Trash2 } from 'lucide-react';
import type { ErpDb, MoneyEntry, PaymentMode } from '../../lib/erp';
import {
  PAYMENT_MODES,
  buildBalanceMap,
  formatMoney,
  isoToDisplay,
  todayISO,
} from '../../lib/erp';
import type { ErpActions } from '../../hooks/useErp';
import Modal from './Modal';
import { EmptyState, PageHeader, StatusPill } from './shared';
import { useReadOnly } from './readOnly';

interface MoneyBookProps {
  kind: MoneyEntry['kind'];
  db: ErpDb;
  actions: Pick<ErpActions, 'addEntry' | 'deleteEntry'>;
  createSignal: number;
  onToast: (message: string) => void;
}

interface DraftEntry {
  date: string;
  partyId: string;
  amount: number;
  mode: PaymentMode;
  reference: string;
  notes: string;
}

export default function MoneyBook({ kind, db, actions, createSignal, onToast }: MoneyBookProps) {
  const readOnly = useReadOnly();
  const isReceipt = kind === 'Receipt';
  const relevantParties = useMemo(() => {
    const filtered = db.parties.filter(party =>
      isReceipt ? party.type !== 'Supplier' : party.type !== 'Customer',
    );
    return filtered.length > 0 ? filtered : db.parties;
  }, [db.parties, isReceipt]);

  const balances = useMemo(() => buildBalanceMap(db), [db]);

  const [formOpen, setFormOpen] = useState(createSignal > 0 && !readOnly);
  const [draft, setDraft] = useState<DraftEntry>(() => ({
    date: todayISO(),
    partyId: relevantParties[0]?.id ?? '',
    amount: 0,
    mode: isReceipt ? 'UPI' : 'Bank',
    reference: '',
    notes: '',
  }));
  const [errors, setErrors] = useState<Record<string, string>>({});

  const rows = useMemo(
    () =>
      db.entries
        .filter(entry => entry.kind === kind)
        .sort((a, b) => (b.date === a.date ? b.no.localeCompare(a.no) : b.date.localeCompare(a.date))),
    [db.entries, kind],
  );

  const total = rows.reduce((sum, row) => sum + row.amount, 0);

  const openForm = () => {
    if (readOnly) return;
    setDraft({
      date: todayISO(),
      partyId: relevantParties[0]?.id ?? '',
      amount: 0,
      mode: isReceipt ? 'UPI' : 'Bank',
      reference: '',
      notes: '',
    });
    setErrors({});
    setFormOpen(true);
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (readOnly) return;
    const found: Record<string, string> = {};
    if (!draft.partyId) found.party = 'Choose a party ledger.';
    if (!draft.date) found.date = 'Choose a date.';
    if (!Number.isFinite(draft.amount) || draft.amount <= 0) found.amount = 'Enter an amount greater than zero.';
    if (Object.keys(found).length > 0) {
      setErrors(found);
      return;
    }
    const entry = actions.addEntry(kind, {
      date: draft.date,
      partyId: draft.partyId,
      amount: draft.amount,
      mode: draft.mode,
      reference: draft.reference.trim(),
      notes: draft.notes.trim(),
    });
    setFormOpen(false);
    onToast(`${entry.kind} ${entry.no} recorded — press Save to keep books`);
  };

  const handleDelete = (entry: MoneyEntry) => {
    if (readOnly) return;
    if (!window.confirm(`Delete ${entry.kind.toLowerCase()} ${entry.no}? The ledger will be adjusted.`)) return;
    actions.deleteEntry(entry.id);
    onToast(`${entry.kind} ${entry.no} deleted — press Save to keep books`);
  };

  const selectedParty = db.parties.find(party => party.id === draft.partyId);
  const selectedBalance = selectedParty ? balances[selectedParty.id] ?? 0 : 0;

  return (
    <div>
      <PageHeader
        title={isReceipt ? 'Receipt Entry' : 'Payment Entry'}
        subtitle={isReceipt ? 'Legacy F9 · Receipt Entry' : 'Legacy F8 · Payment Entry'}
      >
        <span className="hidden rounded-full border border-white/10 px-3.5 py-2 font-mono text-[10px] uppercase tracking-[0.18em] text-white/45 sm:inline-flex">
          {rows.length} entries · {formatMoney(total)}
        </span>
        {!readOnly && (
          <button type="button" onClick={openForm} className="btn-gold px-5 py-2.5 text-xs">
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            New {kind.toLowerCase()}
          </button>
        )}
      </PageHeader>

      {rows.length === 0 ? (
        <EmptyState
          title={`No ${kind.toLowerCase()}s recorded`}
          hint={
            isReceipt
              ? 'Record money received from customers to reduce their outstanding balance.'
              : 'Record money paid to suppliers to reduce what the shop owes.'
          }
        />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#0b0e18]/80">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead>
              <tr className="border-b border-white/10 font-mono text-[10px] uppercase tracking-[0.18em] text-white/40">
                <th scope="col" className="px-4 py-3 font-medium">No.</th>
                <th scope="col" className="px-4 py-3 font-medium">Date</th>
                <th scope="col" className="px-4 py-3 font-medium">Party</th>
                <th scope="col" className="px-4 py-3 font-medium">Mode</th>
                <th scope="col" className="px-4 py-3 font-medium">Reference</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Amount</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {rows.map(entry => {
                const party = db.parties.find(item => item.id === entry.partyId);
                return (
                  <tr key={entry.id} className="transition-colors hover:bg-white/[0.02]">
                    <td className="px-4 py-3 font-mono text-xs text-[#F0C75E]">{entry.no}</td>
                    <td className="px-4 py-3 font-mono text-xs text-white/55">{isoToDisplay(entry.date)}</td>
                    <td className="px-4 py-3">
                      <p className="text-white">{party?.name ?? 'Unknown party'}</p>
                      {entry.notes && <p className="max-w-xs truncate text-xs text-white/35">{entry.notes}</p>}
                    </td>
                    <td className="px-4 py-3">
                      <StatusPill tone="neutral">{entry.mode}</StatusPill>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-white/50">{entry.reference || '—'}</td>
                    <td className={`px-4 py-3 text-right font-mono text-xs ${isReceipt ? 'text-emerald-300' : 'text-rose-300'}`}>
                      {formatMoney(entry.amount)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {!readOnly && (
                        <button
                          type="button"
                          onClick={() => handleDelete(entry)}
                          className="grid h-8 w-8 place-items-center rounded-lg border border-white/10 text-white/50 transition-colors hover:border-rose-400/50 hover:text-rose-300"
                          aria-label={`Delete ${entry.no}`}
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
          title={isReceipt ? 'Receipt Entry' : 'Payment Entry'}
          subtitle={
            isReceipt
              ? 'Money received from a customer — reduces their outstanding balance.'
              : 'Money paid to a supplier — reduces the amount the shop owes.'
          }
          onClose={() => setFormOpen(false)}
          widthClass="max-w-2xl"
        >
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="field-label" htmlFor="money-party">Party ledger *</label>
                <select
                  id="money-party"
                  value={draft.partyId}
                  onChange={event => setDraft(prev => ({ ...prev, partyId: event.target.value }))}
                  className={`field-input ${errors.party ? 'field-input-error' : ''}`}
                >
                  <option value="">Select party…</option>
                  {relevantParties.map(party => (
                    <option key={party.id} value={party.id}>
                      {party.name}
                    </option>
                  ))}
                </select>
                {errors.party && <p className="mt-1 text-xs text-rose-300">{errors.party}</p>}
                {selectedParty && (
                  <p className="mt-2 text-xs text-white/45">
                    Current balance:{' '}
                    <span className="font-mono text-white/75">{formatMoney(Math.abs(selectedBalance))}</span>{' '}
                    {selectedBalance > 0 ? 'receivable' : selectedBalance < 0 ? 'payable' : 'settled'}
                  </p>
                )}
              </div>
              <div>
                <label className="field-label" htmlFor="money-date">Date *</label>
                <input
                  id="money-date"
                  type="date"
                  value={draft.date}
                  onChange={event => setDraft(prev => ({ ...prev, date: event.target.value }))}
                  className="field-input"
                />
              </div>
              <div>
                <label className="field-label" htmlFor="money-amount">Amount (₹) *</label>
                <input
                  id="money-amount"
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={draft.amount}
                  onChange={event => updateAmount(Number(event.target.value))}
                  className={`field-input font-mono ${errors.amount ? 'field-input-error' : ''}`}
                  autoFocus
                />
                {errors.amount && <p className="mt-1 text-xs text-rose-300">{errors.amount}</p>}
              </div>
              <div>
                <label className="field-label" htmlFor="money-mode">Mode</label>
                <select
                  id="money-mode"
                  value={draft.mode}
                  onChange={event => setDraft(prev => ({ ...prev, mode: event.target.value as PaymentMode }))}
                  className="field-input"
                >
                  {PAYMENT_MODES.map(mode => (
                    <option key={mode} value={mode}>{mode}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="field-label" htmlFor="money-ref">Reference</label>
                <input
                  id="money-ref"
                  value={draft.reference}
                  onChange={event => setDraft(prev => ({ ...prev, reference: event.target.value }))}
                  className="field-input"
                  placeholder="UTR / Cheque no. / Bill ref"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="field-label" htmlFor="money-notes">Notes</label>
                <input
                  id="money-notes"
                  value={draft.notes}
                  onChange={event => setDraft(prev => ({ ...prev, notes: event.target.value }))}
                  className="field-input"
                  placeholder="Against invoice / bill…"
                />
              </div>
            </div>
            <div className="flex flex-wrap justify-end gap-2 border-t border-white/10 pt-4">
              <button type="button" onClick={() => setFormOpen(false)} className="btn-ghost px-5 py-2.5 text-xs">
                Cancel
              </button>
              <button type="submit" className="btn-gold px-6 py-2.5 text-xs">
                <HandCoins className="h-3.5 w-3.5" aria-hidden="true" />
                Save {kind.toLowerCase()}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );

  function updateAmount(value: number) {
    setDraft(prev => ({ ...prev, amount: value }));
    setErrors(prev => ({ ...prev, amount: '' }));
  }
}
