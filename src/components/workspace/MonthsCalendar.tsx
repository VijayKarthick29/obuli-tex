import { useMemo, useState, type FormEvent } from 'react';
import { CalendarDays, Pencil, Plus, Trash2 } from 'lucide-react';
import type { ErpDb, MonthSummary } from '../../lib/erp';
import { MONTH_NAMES, buildMonthSummaries, formatMoney, isoToDisplay, monthBounds, monthKey, monthLabel } from '../../lib/erp';
import type { ErpActions } from '../../hooks/useErp';
import Modal from './Modal';
import { EmptyState, StatusPill } from './shared';
import { useReadOnly } from './readOnly';

interface MonthsCalendarProps {
  db: ErpDb;
  actions: Pick<ErpActions, 'addMonth' | 'deleteMonth'>;
  onToast: (message: string) => void;
}

interface MonthDraft {
  month: number;
  year: number;
  fromDate: string;
  toDate: string;
  notes: string;
}

const currentDate = new Date();

const blankMonth = (): MonthDraft => {
  const year = currentDate.getFullYear();
  const month = currentDate.getMonth() + 1;
  const bounds = monthBounds(year, month);
  return { month, year, ...bounds, notes: '' };
};

export default function MonthsCalendar({ db, actions, onToast }: MonthsCalendarProps) {
  const readOnly = useReadOnly();
  const [formOpen, setFormOpen] = useState(false);
  const [draft, setDraft] = useState<MonthDraft>(blankMonth);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [yearFilter, setYearFilter] = useState('all');

  const summaries = useMemo(() => buildMonthSummaries(db), [db]);
  const savedByKey = useMemo(() => {
    const map: Record<string, string> = {};
    for (const period of db.months ?? []) map[monthKey(period.year, period.month)] = period.id;
    return map;
  }, [db.months]);

  const years = useMemo(
    () => [...new Set(summaries.map(row => row.year))].sort((a, b) => b - a),
    [summaries],
  );

  const visible = useMemo(
    () => (yearFilter === 'all' ? summaries : summaries.filter(row => String(row.year) === yearFilter)),
    [summaries, yearFilter],
  );

  const totals = useMemo(
    () =>
      visible.reduce(
        (acc, row) => ({
          bills: acc.bills + row.bills,
          sales: acc.sales + row.salesTotal,
          payments: acc.payments + row.paymentsTotal,
          receipts: acc.receipts + row.receiptsTotal,
        }),
        { bills: 0, sales: 0, payments: 0, receipts: 0 },
      ),
    [visible],
  );

  const patchDraft = (patch: Partial<MonthDraft>) => {
    setDraft(prev => {
      const next = { ...prev, ...patch };
      const yearChanged = patch.year !== undefined || patch.month !== undefined;
      if (yearChanged && Number.isFinite(next.year) && next.year >= 1900 && next.year <= 2200) {
        const bounds = monthBounds(next.year, next.month);
        const oldBounds = monthBounds(prev.year, prev.month);
        // Only auto-fill date range when the owner has not customised it.
        const customised = prev.fromDate !== oldBounds.fromDate || prev.toDate !== oldBounds.toDate;
        if (!customised) {
          next.fromDate = bounds.fromDate;
          next.toDate = bounds.toDate;
        }
      }
      return next;
    });
    if (Object.keys(errors).length > 0) setErrors({});
  };

  const openAdd = () => {
    if (readOnly) return;
    setDraft(blankMonth());
    setErrors({});
    setFormOpen(true);
  };

  const openEdit = (row: MonthSummary) => {
    if (readOnly) return;
    setDraft({
      month: row.month,
      year: row.year,
      fromDate: row.fromDate,
      toDate: row.toDate,
      notes: row.notes,
    });
    setErrors({});
    setFormOpen(true);
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (readOnly) return;
    const found: Record<string, string> = {};
    if (!Number.isInteger(draft.month) || draft.month < 1 || draft.month > 12) found.month = 'Choose a month.';
    if (!Number.isInteger(draft.year) || draft.year < 1900 || draft.year > 2200) {
      found.year = 'Enter a year between 1900 and 2200.';
    }
    if (!draft.fromDate) found.fromDate = 'Choose a start date.';
    if (!draft.toDate) found.toDate = 'Choose an end date.';
    if (draft.fromDate && draft.toDate && draft.toDate < draft.fromDate) {
      found.toDate = 'End date cannot be before the start date.';
    }
    if (Object.keys(found).length > 0) {
      setErrors(found);
      return;
    }
    actions.addMonth({
      month: draft.month,
      year: draft.year,
      fromDate: draft.fromDate,
      toDate: draft.toDate,
      notes: draft.notes.trim(),
    });
    setFormOpen(false);
    onToast(`${monthLabel(draft.year, draft.month)} saved — press Save to publish`);
  };

  const handleDelete = (row: MonthSummary) => {
    if (readOnly) return;
    const id = savedByKey[row.key];
    if (!id) return;
    if (!window.confirm(`Remove the saved ${row.label} period? Transactions stay in the books.`)) return;
    actions.deleteMonth(id);
    onToast(`${row.label} period removed — press Save to publish`);
  };

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3 rounded-2xl border border-white/10 bg-[#0b0e18]/80 px-4 py-4">
        <div>
          <p className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-[#D4AF37]">
            <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
            Months &amp; year periods
          </p>
          <p className="mt-1 text-sm text-white/55">
            {visible.length} month{visible.length === 1 ? '' : 's'} ·{' '}
            <span className="font-mono text-white/80">{totals.bills}</span> bills ·{' '}
            <span className="font-mono text-white/80">{formatMoney(totals.sales)}</span> sales
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={yearFilter}
            onChange={event => setYearFilter(event.target.value)}
            className="field-input w-36 py-2.5 text-xs"
            aria-label="Filter months by year"
          >
            <option value="all">All years</option>
            {years.map(year => (
              <option key={year} value={String(year)}>{year}</option>
            ))}
          </select>
          {!readOnly && (
            <button type="button" onClick={openAdd} className="btn-gold px-5 py-2.5 text-xs">
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Add month / year
            </button>
          )}
        </div>
      </div>

      {visible.length === 0 ? (
        <EmptyState
          title="No months recorded yet"
          hint="Add a month and year period, or raise a bill / payment / receipt dated in that month."
        />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#0b0e18]/80">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead>
              <tr className="border-b border-white/10 font-mono text-[10px] uppercase tracking-[0.18em] text-white/40">
                <th scope="col" className="px-4 py-3 font-medium">Month / Year</th>
                <th scope="col" className="px-4 py-3 font-medium">Date range</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Bills</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Sales</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Payments</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Receipts</th>
                <th scope="col" className="px-4 py-3 font-medium">Status</th>
                {!readOnly && <th scope="col" className="px-4 py-3 text-right font-medium">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {visible.map(row => {
                const isSaved = row.saved;
                return (
                  <tr key={row.key} className="transition-colors hover:bg-white/[0.02]">
                    <td className="px-4 py-3">
                      <p className="font-medium text-white">{row.label}</p>
                      {row.notes && <p className="mt-0.5 text-xs text-white/40">{row.notes}</p>}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-white/55">
                      {isoToDisplay(row.fromDate)} – {isoToDisplay(row.toDate)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-white/70">{row.bills}</td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-white">{formatMoney(row.salesTotal)}</td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-white/70">{formatMoney(row.paymentsTotal)}</td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-white/70">{formatMoney(row.receiptsTotal)}</td>
                    <td className="px-4 py-3">
                      <StatusPill tone={isSaved ? 'good' : 'neutral'}>{isSaved ? 'Saved' : 'From bills'}</StatusPill>
                    </td>
                    {!readOnly && (
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(row)}
                            className="grid h-8 w-8 place-items-center rounded-lg border border-white/10 text-white/50 transition-colors hover:border-[#D4AF37]/50 hover:text-[#F0C75E]"
                            aria-label={`Edit ${row.label}`}
                            title="Edit / save period"
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          {isSaved && (
                            <button
                              type="button"
                              onClick={() => handleDelete(row)}
                              className="grid h-8 w-8 place-items-center rounded-lg border border-white/10 text-white/50 transition-colors hover:border-rose-400/50 hover:text-rose-300"
                              aria-label={`Delete ${row.label}`}
                              title="Delete"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          )}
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
          title="Save month & year period"
          subtitle="Choose the month and year, confirm the date range, and store it with the shared books."
          onClose={() => setFormOpen(false)}
          widthClass="max-w-2xl"
        >
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="field-label" htmlFor="month-period-month">Month *</label>
                <select
                  id="month-period-month"
                  value={draft.month}
                  onChange={event => patchDraft({ month: Number(event.target.value) })}
                  className={`field-input ${errors.month ? 'field-input-error' : ''}`}
                >
                  {MONTH_NAMES.map((name, index) => (
                    <option key={name} value={index + 1}>{name}</option>
                  ))}
                </select>
                {errors.month && <p className="mt-1 text-xs text-rose-300">{errors.month}</p>}
              </div>
              <div>
                <label className="field-label" htmlFor="month-period-year">Year *</label>
                <input
                  id="month-period-year"
                  type="number"
                  min="1900"
                  max="2200"
                  step="1"
                  value={draft.year}
                  onChange={event => patchDraft({ year: Number(event.target.value) })}
                  className={`field-input font-mono ${errors.year ? 'field-input-error' : ''}`}
                />
                {errors.year && <p className="mt-1 text-xs text-rose-300">{errors.year}</p>}
              </div>
              <div>
                <label className="field-label" htmlFor="month-period-from">From date *</label>
                <input
                  id="month-period-from"
                  type="date"
                  value={draft.fromDate}
                  onChange={event => patchDraft({ fromDate: event.target.value })}
                  className={`field-input ${errors.fromDate ? 'field-input-error' : ''}`}
                />
                {errors.fromDate && <p className="mt-1 text-xs text-rose-300">{errors.fromDate}</p>}
              </div>
              <div>
                <label className="field-label" htmlFor="month-period-to">To date *</label>
                <input
                  id="month-period-to"
                  type="date"
                  value={draft.toDate}
                  onChange={event => patchDraft({ toDate: event.target.value })}
                  className={`field-input ${errors.toDate ? 'field-input-error' : ''}`}
                />
                {errors.toDate && <p className="mt-1 text-xs text-rose-300">{errors.toDate}</p>}
              </div>
              <div className="sm:col-span-2">
                <label className="field-label" htmlFor="month-period-notes">Notes</label>
                <input
                  id="month-period-notes"
                  value={draft.notes}
                  onChange={event => patchDraft({ notes: event.target.value })}
                  placeholder="Period closed, GST filing month…"
                  className="field-input"
                />
              </div>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3 text-xs text-white/55">
              Saving {monthLabel(draft.year, draft.month)} from {isoToDisplay(draft.fromDate) || '—'} to{' '}
              {isoToDisplay(draft.toDate) || '—'}. Existing transactions in this month stay untouched.
            </div>
            <div className="flex justify-end gap-2 border-t border-white/10 pt-4">
              <button type="button" onClick={() => setFormOpen(false)} className="btn-ghost px-5 py-2.5 text-xs">
                Cancel
              </button>
              <button type="submit" className="btn-gold px-6 py-2.5 text-xs">
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Save period
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
