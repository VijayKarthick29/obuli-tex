import { useMemo, useRef, useState, useEffect } from 'react';
import { BookOpen, Printer, X } from 'lucide-react';
import type { ErpDb, LedgerRow, MonthlyLedgerRow, Party } from '../../lib/erp';
import {
  buildLedger,
  buildMonthlyLedger,
  formatMoney,
  isoToDisplay,
  ledgerBalanceLabel,
  todayISO,
} from '../../lib/erp';
import { COMPANY } from '../../data/site';
import { useModalBehavior } from '../../hooks/useModalBehavior';
import { EmptyState } from './shared';

interface PartyLedgerProps {
  db: ErpDb;
}

const partyArea = (party: Party): string => party.ledgerArea?.trim() || party.city || party.state || '—';

function LedgerPrintPreview({
  party,
  monthly,
  rows,
  closing,
  onClose,
}: {
  party: Party;
  monthly: MonthlyLedgerRow[];
  rows: LedgerRow[];
  closing: number;
  onClose: () => void;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);
  useModalBehavior(true, onClose);

  useEffect(() => {
    closeRef.current?.focus();
  }, []);

  const periods = rows.map(row => row.date).sort();
  const periodLabel =
    periods.length > 0 ? `${isoToDisplay(periods[0])} to ${isoToDisplay(periods[periods.length - 1])}` : 'No transactions';
  const totalDebit = rows.reduce((sum, row) => sum + row.debit, 0);
  const totalCredit = rows.reduce((sum, row) => sum + row.credit, 0);

  return (
    <div
      className="print-overlay fixed inset-0 z-[120] overflow-y-auto bg-black/85 p-4 backdrop-blur-md sm:p-8"
      role="dialog"
      aria-modal="true"
      aria-label={`Party ledger print preview — ${party.name}`}
      onMouseDown={event => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="mx-auto w-full max-w-4xl">
        <div className="no-print mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-xl text-white">Party ledger preview</h2>
          <div className="flex items-center gap-2">
            <button
              ref={closeRef}
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-2 rounded-full border border-white/15 px-4 py-2.5 text-xs text-white/80 transition-colors hover:border-white/35 hover:text-white"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              Close
            </button>
            <button type="button" onClick={() => window.print()} className="btn-gold px-5 py-2.5 text-xs">
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              Print / Save PDF
            </button>
          </div>
        </div>

        <div className="print-bill-scroll overflow-x-auto pb-2">
          <article className="print-bill-container bill-serif min-w-[720px] border-[1.5px] border-black bg-white text-[11px] leading-snug text-black shadow-2xl">
            <header className="border-b border-black px-4 py-3 text-center">
              <p className="text-[11px] font-bold uppercase tracking-[0.2em]">Party Ledger Statement</p>
              <p className="mt-1 text-[28px] font-extrabold leading-none tracking-[0.04em]">
                {COMPANY.name.toUpperCase()}
              </p>
              <p className="mt-1.5 font-bold uppercase">{COMPANY.addressLines.join(', ')}</p>
              <p className="mt-0.5">GSTIN: {COMPANY.gstin}</p>
            </header>

            <section className="grid grid-cols-[1.6fr_1fr] border-b border-black">
              <div className="border-r border-black px-4 py-3 leading-relaxed">
                <p className="text-[12px] font-bold">Ledger of M/s. {party.name}</p>
                <p>{[party.address, party.city, party.pincode].filter(Boolean).join(', ')}</p>
                <p>{party.state}</p>
                <p>GSTIN: {party.gstin || 'Unregistered'}</p>
              </div>
              <div className="px-4 py-3 leading-relaxed">
                <p>
                  <span className="font-bold">Ledger Area : </span>
                  {partyArea(party)}
                </p>
                <p>
                  <span className="font-bold">Period : </span>
                  {periodLabel}
                </p>
                <p>
                  <span className="font-bold">Printed on : </span>
                  {isoToDisplay(todayISO())}
                </p>
              </div>
            </section>

            <section className="border-b border-black px-4 py-2.5">
              <p className="mb-1.5 font-bold">Monthly Summary</p>
              <table className="w-full border-collapse text-[11px]">
                <thead>
                  <tr className="border-y border-black text-left">
                    <th className="px-2 py-1 font-bold">Month</th>
                    <th className="px-2 py-1 text-right font-bold">Opening</th>
                    <th className="px-2 py-1 text-right font-bold">Debit</th>
                    <th className="px-2 py-1 text-right font-bold">Credit</th>
                    <th className="px-2 py-1 text-right font-bold">Balance</th>
                  </tr>
                </thead>
                <tbody>
                  {monthly.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-2 py-2 text-center">
                        No ledger movements yet.
                      </td>
                    </tr>
                  )}
                  {monthly.map(row => (
                    <tr key={row.key} className="border-b border-black/30">
                      <td className="px-2 py-1">{row.label}</td>
                      <td className="px-2 py-1 text-right tabular-nums">{formatMoney(row.opening)}</td>
                      <td className="px-2 py-1 text-right tabular-nums">{formatMoney(row.debit)}</td>
                      <td className="px-2 py-1 text-right tabular-nums">{formatMoney(row.credit)}</td>
                      <td className="px-2 py-1 text-right font-bold tabular-nums">{ledgerBalanceLabel(row.closing)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>

            <section className="px-4 py-2.5">
              <p className="mb-1.5 font-bold">Transaction Details</p>
              <table className="w-full border-collapse text-[11px]">
                <thead>
                  <tr className="border-y border-black text-left">
                    <th className="w-[72px] px-2 py-1 font-bold">Date</th>
                    <th className="px-2 py-1 font-bold">Particulars</th>
                    <th className="w-[64px] px-2 py-1 font-bold">Ref</th>
                    <th className="w-[86px] px-2 py-1 text-right font-bold">Debit</th>
                    <th className="w-[86px] px-2 py-1 text-right font-bold">Credit</th>
                    <th className="w-[104px] px-2 py-1 text-right font-bold">Balance</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-2 py-3 text-center">
                        No transactions recorded for this party.
                      </td>
                    </tr>
                  )}
                  {rows.map(row => (
                    <tr key={row.id} className="border-b border-black/30 align-top">
                      <td className="px-2 py-1">{isoToDisplay(row.date)}</td>
                      <td className="px-2 py-1">{row.particulars}</td>
                      <td className="px-2 py-1">{row.ref}</td>
                      <td className="px-2 py-1 text-right tabular-nums">{row.debit ? formatMoney(row.debit) : ''}</td>
                      <td className="px-2 py-1 text-right tabular-nums">{row.credit ? formatMoney(row.credit) : ''}</td>
                      <td className="px-2 py-1 text-right tabular-nums">{ledgerBalanceLabel(row.balance)}</td>
                    </tr>
                  ))}
                  {rows.length > 0 && (
                    <tr className="border-t border-black font-bold">
                      <td className="px-2 py-1" colSpan={3}>
                        Total
                      </td>
                      <td className="px-2 py-1 text-right tabular-nums">{formatMoney(totalDebit)}</td>
                      <td className="px-2 py-1 text-right tabular-nums">{formatMoney(totalCredit)}</td>
                      <td className="px-2 py-1 text-right tabular-nums">{ledgerBalanceLabel(closing)}</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </section>

            <footer className="flex items-end justify-between border-t border-black px-4 py-3">
              <div>
                <p className="text-[10px] uppercase">Opening Balance</p>
                <p className="text-[12px] font-bold tabular-nums">{ledgerBalanceLabel(party.openingBalance)}</p>
              </div>
              <div>
                <p className="text-[10px] uppercase">Closing Balance</p>
                <p className="text-[13px] font-bold tabular-nums">{ledgerBalanceLabel(closing)}</p>
              </div>
              <div className="text-right">
                <p className="font-bold">For {COMPANY.name.toUpperCase()}</p>
                <p className="mt-6">Authorised Signature</p>
              </div>
            </footer>
          </article>
        </div>
      </div>
    </div>
  );
}

export default function PartyLedger({ db }: PartyLedgerProps) {
  const sortedParties = useMemo(
    () => [...db.parties].sort((a, b) => a.name.localeCompare(b.name)),
    [db.parties],
  );
  const defaultParty = sortedParties.find(entry => entry.type !== 'Supplier') ?? sortedParties[0];
  const [partyId, setPartyId] = useState(() => defaultParty?.id ?? '');
  const [printOpen, setPrintOpen] = useState(false);
  const [filterMonth, setFilterMonth] = useState('all');
  const [filterYear, setFilterYear] = useState('all');

  const activeId = sortedParties.some(party => party.id === partyId) ? partyId : (defaultParty?.id ?? '');
  const party = sortedParties.find(entry => entry.id === activeId);

  const allRows = useMemo(() => (party ? buildLedger(db, party.id) : []), [db, party]);
  const monthlyAll = useMemo(() => (party ? buildMonthlyLedger(db, party.id) : []), [db, party]);

  const years = [...new Set(monthlyAll.map(row => row.key.slice(0, 4)))].sort((a, b) => b.localeCompare(a));
  const monthOptions = monthlyAll
    .filter(row => filterYear === 'all' || row.key.startsWith(`${filterYear}-`))
    .map(row => ({ key: row.key, label: row.label }));
  const activeMonth = filterMonth === 'all' || monthOptions.some(option => option.key === filterMonth) ? filterMonth : 'all';

  const monthly = activeMonth === 'all' ? monthlyAll : monthlyAll.filter(row => row.key === activeMonth);
  const rows = activeMonth === 'all' ? allRows : allRows.filter(row => row.date.slice(0, 7) === activeMonth);

  const totalDebit = rows.reduce((sum, row) => sum + row.debit, 0);
  const totalCredit = rows.reduce((sum, row) => sum + row.credit, 0);
  const closing = rows.length > 0 ? rows[rows.length - 1].balance : (party?.openingBalance ?? 0);

  if (sortedParties.length === 0 || !party) {
    return (
      <EmptyState
        title="No parties in the books yet"
        hint="Raise a bill with a customer name first — the party ledger builds itself from bills, receipts and payments."
      />
    );
  }

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3 rounded-2xl border border-white/10 bg-[#0b0e18]/80 px-4 py-4">
        <div className="min-w-0 flex-1">
          <label className="field-label" htmlFor="ledger-party">Ledger of</label>
          <select
            id="ledger-party"
            value={activeId}
            onChange={event => setPartyId(event.target.value)}
            className="field-input max-w-xl py-2.5 text-sm"
          >
            {sortedParties.map(entry => (
              <option key={entry.id} value={entry.id}>
                {entry.name} — {partyArea(entry)}
              </option>
            ))}
          </select>
          <p className="mt-2 text-xs text-white/45">
            {[party.address, party.city, party.state, party.pincode].filter(Boolean).join(', ') || 'No address on file'}
            {party.gstin ? ` · GSTIN ${party.gstin}` : ''}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={filterYear}
            onChange={event => {
              setFilterYear(event.target.value);
              setFilterMonth('all');
            }}
            className="field-input w-28 py-2.5 text-xs"
            aria-label="Filter ledger by year"
          >
            <option value="all">All years</option>
            {years.map(year => (
              <option key={year} value={year}>{year}</option>
            ))}
          </select>
          <select
            value={activeMonth}
            onChange={event => setFilterMonth(event.target.value)}
            className="field-input w-40 py-2.5 text-xs"
            aria-label="Filter ledger by month"
          >
            <option value="all">All months</option>
            {monthOptions.map(option => (
              <option key={option.key} value={option.key}>{option.label}</option>
            ))}
          </select>
          <button type="button" onClick={() => setPrintOpen(true)} className="btn-gold px-5 py-2.5 text-xs">
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            Print ledger
          </button>
        </div>
      </div>

      <div className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-white/10 bg-white/[0.02] px-4 py-3">
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-white/40">Opening balance</p>
          <p className="mt-1 font-mono text-lg text-white">{ledgerBalanceLabel(party.openingBalance)}</p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-white/[0.02] px-4 py-3">
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-white/40">Total debit</p>
          <p className="mt-1 font-mono text-lg text-white">{formatMoney(totalDebit)}</p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-white/[0.02] px-4 py-3">
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-white/40">Total credit</p>
          <p className="mt-1 font-mono text-lg text-white">{formatMoney(totalCredit)}</p>
        </div>
        <div className="rounded-2xl border border-[#D4AF37]/30 bg-[#D4AF37]/[0.06] px-4 py-3">
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#D4AF37]">Closing balance</p>
          <p className="mt-1 font-mono text-lg text-[#F7E7B4]">{ledgerBalanceLabel(closing)}</p>
        </div>
      </div>

      <section className="mb-5">
        <h3 className="mb-2 flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.22em] text-[#D4AF37]">
          <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
          Monthly ledger
        </h3>
        <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#0b0e18]/80">
          <table className="w-full min-w-[620px] text-left text-sm">
            <thead>
              <tr className="border-b border-white/10 font-mono text-[10px] uppercase tracking-[0.18em] text-white/40">
                <th scope="col" className="px-4 py-3 font-medium">Month</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Opening</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Debit</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Credit</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Balance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {monthly.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-sm text-white/45">
                    No ledger movements for this period.
                  </td>
                </tr>
              )}
              {monthly.map(row => (
                <tr key={row.key} className="transition-colors hover:bg-white/[0.02]">
                  <td className="px-4 py-3 text-white">{row.label}</td>
                  <td className="px-4 py-3 text-right font-mono text-xs text-white/55">{formatMoney(row.opening)}</td>
                  <td className="px-4 py-3 text-right font-mono text-xs text-white/80">{formatMoney(row.debit)}</td>
                  <td className="px-4 py-3 text-right font-mono text-xs text-white/80">{formatMoney(row.credit)}</td>
                  <td className="px-4 py-3 text-right font-mono text-xs text-[#F7E7B4]">
                    {ledgerBalanceLabel(row.closing)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h3 className="mb-2 font-mono text-[10px] uppercase tracking-[0.22em] text-[#D4AF37]">
          Ledger details
        </h3>
        <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#0b0e18]/80">
          <table className="w-full min-w-[780px] text-left text-sm">
            <thead>
              <tr className="border-b border-white/10 font-mono text-[10px] uppercase tracking-[0.18em] text-white/40">
                <th scope="col" className="px-4 py-3 font-medium">Date</th>
                <th scope="col" className="px-4 py-3 font-medium">Particulars</th>
                <th scope="col" className="px-4 py-3 font-medium">Ref</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Debit</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Credit</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Balance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              <tr className="bg-white/[0.02]">
                <td className="px-4 py-2.5 font-mono text-xs text-white/45" colSpan={5}>
                  Opening balance
                </td>
                <td className="px-4 py-2.5 text-right font-mono text-xs text-white/70">
                  {ledgerBalanceLabel(party.openingBalance)}
                </td>
              </tr>
              {rows.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-sm text-white/45">
                    No transactions recorded for this period.
                  </td>
                </tr>
              )}
              {rows.map(row => (
                <tr key={row.id} className="transition-colors hover:bg-white/[0.02]">
                  <td className="px-4 py-3 font-mono text-xs text-white/55">{isoToDisplay(row.date)}</td>
                  <td className="px-4 py-3">
                    <p className="text-white/85">{row.particulars}</p>
                    <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-white/35">{row.type}</p>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-white/50">{row.ref}</td>
                  <td className="px-4 py-3 text-right font-mono text-xs text-white/80">
                    {row.debit ? formatMoney(row.debit) : '—'}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-xs text-white/80">
                    {row.credit ? formatMoney(row.credit) : '—'}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-xs text-[#F7E7B4]">
                    {ledgerBalanceLabel(row.balance)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {printOpen && (
        <LedgerPrintPreview
          party={party}
          monthly={monthlyAll}
          rows={allRows}
          closing={allRows.length > 0 ? allRows[allRows.length - 1].balance : party.openingBalance}
          onClose={() => setPrintOpen(false)}
        />
      )}
    </div>
  );
}
