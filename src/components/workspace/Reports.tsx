import { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import type { ErpDb } from '../../lib/erp';
import {
  buildBalanceMap,
  buildStockMap,
  formatMoney,
  formatQty,
  isoToDisplay,
  unitShort,
} from '../../lib/erp';
import { round2 } from '../../lib/invoice';
import { downloadCsv } from '../../lib/csv';
import { PageHeader, StatusPill } from './shared';

interface ReportsProps {
  db: ErpDb;
  onToast: (message: string) => void;
}

type ReportTab = 'balances' | 'stock' | 'sales' | 'purchases' | 'pnl';

const TABS: Array<{ id: ReportTab; label: string }> = [
  { id: 'balances', label: 'Party Balances' },
  { id: 'stock', label: 'Stock Summary' },
  { id: 'sales', label: 'Sales Register' },
  { id: 'purchases', label: 'Purchase Register' },
  { id: 'pnl', label: 'P&L Snapshot' },
];

export default function Reports({ db, onToast }: ReportsProps) {
  const [tab, setTab] = useState<ReportTab>('balances');
  const balances = useMemo(() => buildBalanceMap(db), [db]);
  const stock = useMemo(() => buildStockMap(db), [db]);

  const stockRows = useMemo(() => {
    return db.items.map(item => {
      const inward = db.purchases.reduce(
        (sum, purchase) =>
          sum + purchase.lines.filter(line => line.itemId === item.id).reduce((lineSum, line) => lineSum + line.qty, 0),
        0,
      );
      const outward = db.sales.reduce(
        (sum, sale) =>
          sum + sale.lines.filter(line => line.itemId === item.id).reduce((lineSum, line) => lineSum + line.qty, 0),
        0,
      );
      const closing = stock[item.id] ?? 0;
      return { item, inward, outward, closing, value: closing * item.rate };
    });
  }, [db.items, db.purchases, db.sales, stock]);

  const totalSales = db.sales.reduce((sum, sale) => sum + sale.totals.netTotal, 0);
  const totalPurchases = db.purchases.reduce((sum, purchase) => sum + purchase.totals.netTotal, 0);
  const totalReceivable = Object.values(balances).filter(value => value > 0).reduce((sum, value) => sum + value, 0);
  const totalPayable = Object.values(balances).filter(value => value < 0).reduce((sum, value) => sum - value, 0);
  const stockValue = stockRows.reduce((sum, row) => sum + row.value, 0);

  const salesSubTotal = round2(db.sales.reduce((sum, sale) => sum + sale.totals.subTotal, 0));
  const salesTax = round2(db.sales.reduce((sum, sale) => sum + sale.totals.taxTotal, 0));
  const purchaseSubTotal = round2(db.purchases.reduce((sum, purchase) => sum + purchase.totals.gross, 0));
  const grossMargin = round2(salesSubTotal - purchaseSubTotal);

  const exportCurrent = () => {
    if (tab === 'balances') {
      const rows: Array<Array<string | number>> = [
        ['Party', 'Type', 'City', 'State', 'GSTIN', 'Receivable', 'Payable', 'Net balance'],
        ...db.parties.map(party => {
          const value = balances[party.id] ?? 0;
          return [
            party.name,
            party.type,
            party.city,
            party.state,
            party.gstin,
            value > 0 ? value : 0,
            value < 0 ? Math.abs(value) : 0,
            value,
          ];
        }),
      ];
      downloadCsv('obuli-tex-party-balances.csv', rows);
    } else if (tab === 'stock') {
      const rows: Array<Array<string | number>> = [
        ['Item', 'Category', 'HSN', 'Unit', 'Opening', 'Inward', 'Outward', 'Closing', 'Rate', 'Value'],
        ...stockRows.map(({ item, inward, outward, closing, value }) => [
          item.name,
          item.category,
          item.hsn,
          item.unit,
          item.openingStock,
          inward,
          outward,
          closing,
          item.rate,
          value,
        ]),
      ];
      downloadCsv('obuli-tex-stock-summary.csv', rows);
    } else if (tab === 'sales') {
      const rows: Array<Array<string | number>> = [
        ['Invoice', 'Date', 'Party', 'Gross', 'Cash discount', 'Sub total', 'GST', 'Round off', 'Net total', 'Supply'],
        ...db.sales.map(sale => [
          sale.invoiceNo,
          isoToDisplay(sale.date),
          db.parties.find(party => party.id === sale.partyId)?.name ?? '',
          sale.totals.gross,
          sale.totals.cashDiscount,
          sale.totals.subTotal,
          sale.totals.taxTotal,
          sale.totals.roundOff,
          sale.totals.netTotal,
          sale.totals.interState ? 'IGST' : 'CGST+SGST',
        ]),
      ];
      downloadCsv('obuli-tex-sales-register.csv', rows);
    } else if (tab === 'purchases') {
      const rows: Array<Array<string | number>> = [
        ['Purchase', 'Date', 'Supplier', 'Supplier bill', 'Gross', 'GST', 'Net total'],
        ...db.purchases.map(purchase => [
          purchase.purchaseNo,
          isoToDisplay(purchase.date),
          db.parties.find(party => party.id === purchase.partyId)?.name ?? '',
          purchase.supplierBillNo,
          purchase.totals.gross,
          purchase.totals.tax,
          purchase.totals.netTotal,
        ]),
      ];
      downloadCsv('obuli-tex-purchase-register.csv', rows);
    } else {
      const rows: Array<Array<string | number>> = [
        ['Metric', 'Amount'],
        ['Sales (taxable)', salesSubTotal],
        ['Sales GST', salesTax],
        ['Sales (billed)', totalSales],
        ['Purchases (taxable)', purchaseSubTotal],
        ['Purchases (billed)', totalPurchases],
        ['Gross margin (indicative)', grossMargin],
        ['Receivables', totalReceivable],
        ['Payables', totalPayable],
        ['Closing stock value', stockValue],
      ];
      downloadCsv('obuli-tex-pl-snapshot.csv', rows);
    }
    onToast('CSV exported');
  };

  return (
    <div>
      <PageHeader title="Reports & Ledgers" subtitle="Legacy F11 · M.I.S / Accounts">
        <button type="button" onClick={exportCurrent} className="btn-ghost px-5 py-2.5 text-xs">
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          Export CSV
        </button>
      </PageHeader>

      <div className="mb-5 flex flex-wrap gap-1.5" role="tablist" aria-label="Reports">
        {TABS.map(entry => (
          <button
            key={entry.id}
            type="button"
            role="tab"
            aria-selected={tab === entry.id}
            onClick={() => setTab(entry.id)}
            className={`rounded-full border px-4 py-2 text-xs transition-colors ${
              tab === entry.id
                ? 'border-[#D4AF37]/60 bg-[#D4AF37]/15 text-[#F7E7B4]'
                : 'border-white/10 text-white/55 hover:border-white/25 hover:text-white/85'
            }`}
          >
            {entry.label}
          </button>
        ))}
      </div>

      {tab === 'balances' && (
        <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#0b0e18]/80">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead>
              <tr className="border-b border-white/10 font-mono text-[10px] uppercase tracking-[0.18em] text-white/40">
                <th scope="col" className="px-4 py-3 font-medium">Party</th>
                <th scope="col" className="px-4 py-3 font-medium">Type</th>
                <th scope="col" className="px-4 py-3 font-medium">City</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Receivable</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Payable</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {db.parties.map(party => {
                const value = balances[party.id] ?? 0;
                return (
                  <tr key={party.id}>
                    <td className="px-4 py-3 text-white">{party.name}</td>
                    <td className="px-4 py-3"><StatusPill tone="neutral">{party.type}</StatusPill></td>
                    <td className="px-4 py-3 text-white/55">{party.city || '—'}</td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-emerald-300">
                      {value > 0 ? formatMoney(value) : '—'}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-rose-300">
                      {value < 0 ? formatMoney(Math.abs(value)) : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="border-t border-white/10 font-mono text-xs">
                <td colSpan={3} className="px-4 py-3 text-white/50">Totals</td>
                <td className="px-4 py-3 text-right text-emerald-300">{formatMoney(totalReceivable)}</td>
                <td className="px-4 py-3 text-right text-rose-300">{formatMoney(totalPayable)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}

      {tab === 'stock' && (
        <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#0b0e18]/80">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead>
              <tr className="border-b border-white/10 font-mono text-[10px] uppercase tracking-[0.18em] text-white/40">
                <th scope="col" className="px-4 py-3 font-medium">Item</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Opening</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Inward</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Outward</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Closing</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Value</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {stockRows.map(({ item, inward, outward, closing, value }) => (
                <tr key={item.id}>
                  <td className="px-4 py-3">
                    <p className="text-white">{item.name}</p>
                    <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-white/35">
                      {item.category} · {item.hsn} · {unitShort(item.unit)}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-xs text-white/55">{formatQty(item.openingStock)}</td>
                  <td className="px-4 py-3 text-right font-mono text-xs text-emerald-300">{inward ? `+${formatQty(inward)}` : '—'}</td>
                  <td className="px-4 py-3 text-right font-mono text-xs text-rose-300">{outward ? `−${formatQty(outward)}` : '—'}</td>
                  <td className="px-4 py-3 text-right font-mono text-xs text-white">{formatQty(closing)}</td>
                  <td className="px-4 py-3 text-right font-mono text-xs text-white/65">{formatMoney(value)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t border-white/10 font-mono text-xs">
                <td colSpan={5} className="px-4 py-3 text-white/50">Closing stock value</td>
                <td className="px-4 py-3 text-right text-[#F7E7B4]">{formatMoney(stockValue)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}

      {tab === 'sales' && (
        <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#0b0e18]/80">
          <table className="w-full min-w-[860px] text-left text-sm">
            <thead>
              <tr className="border-b border-white/10 font-mono text-[10px] uppercase tracking-[0.18em] text-white/40">
                <th scope="col" className="px-4 py-3 font-medium">Invoice</th>
                <th scope="col" className="px-4 py-3 font-medium">Date</th>
                <th scope="col" className="px-4 py-3 font-medium">Party</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Gross</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Discount</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">GST</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Net</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {[...db.sales]
                .sort((a, b) => b.date.localeCompare(a.date))
                .map(sale => (
                  <tr key={sale.id}>
                    <td className="px-4 py-3 font-mono text-xs text-[#F0C75E]">#{sale.invoiceNo}</td>
                    <td className="px-4 py-3 font-mono text-xs text-white/50">{isoToDisplay(sale.date)}</td>
                    <td className="px-4 py-3 text-white/80">
                      {db.parties.find(party => party.id === sale.partyId)?.name ?? 'Unknown party'}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-white/55">{formatMoney(sale.totals.gross)}</td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-white/55">{formatMoney(sale.totals.cashDiscount)}</td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-white/55">{formatMoney(sale.totals.taxTotal)}</td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-white">{formatMoney(sale.totals.netTotal)}</td>
                  </tr>
                ))}
              {db.sales.length === 0 && (
                <tr><td colSpan={7} className="px-4 py-8 text-center text-sm text-white/40">No sales recorded.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'purchases' && (
        <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#0b0e18]/80">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead>
              <tr className="border-b border-white/10 font-mono text-[10px] uppercase tracking-[0.18em] text-white/40">
                <th scope="col" className="px-4 py-3 font-medium">Purchase</th>
                <th scope="col" className="px-4 py-3 font-medium">Date</th>
                <th scope="col" className="px-4 py-3 font-medium">Supplier</th>
                <th scope="col" className="px-4 py-3 font-medium">Supplier bill</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Gross</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">GST</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">Net</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {[...db.purchases]
                .sort((a, b) => b.date.localeCompare(a.date))
                .map(purchase => (
                  <tr key={purchase.id}>
                    <td className="px-4 py-3 font-mono text-xs text-[#F0C75E]">{purchase.purchaseNo}</td>
                    <td className="px-4 py-3 font-mono text-xs text-white/50">{isoToDisplay(purchase.date)}</td>
                    <td className="px-4 py-3 text-white/80">
                      {db.parties.find(party => party.id === purchase.partyId)?.name ?? 'Unknown supplier'}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-white/50">{purchase.supplierBillNo || '—'}</td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-white/55">{formatMoney(purchase.totals.gross)}</td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-white/55">{formatMoney(purchase.totals.tax)}</td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-white">{formatMoney(purchase.totals.netTotal)}</td>
                  </tr>
                ))}
              {db.purchases.length === 0 && (
                <tr><td colSpan={7} className="px-4 py-8 text-center text-sm text-white/40">No purchases recorded.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'pnl' && (
        <div className="grid gap-4 lg:grid-cols-2">
          <section className="panel p-5">
            <h3 className="mb-4 font-display text-lg text-white">Trading snapshot</h3>
            <dl className="space-y-3 text-sm">
              <div className="flex justify-between gap-4"><dt className="text-white/55">Sales (taxable)</dt><dd className="font-mono text-white">{formatMoney(salesSubTotal)}</dd></div>
              <div className="flex justify-between gap-4"><dt className="text-white/55">Less: Purchases (taxable)</dt><dd className="font-mono text-white">{formatMoney(purchaseSubTotal)}</dd></div>
              <div className="flex justify-between gap-4 border-t border-white/10 pt-3">
                <dt className="font-medium text-white">Gross margin (indicative)</dt>
                <dd className={`font-mono ${grossMargin >= 0 ? 'text-emerald-300' : 'text-rose-300'}`}>{formatMoney(grossMargin)}</dd>
              </div>
              <div className="flex justify-between gap-4"><dt className="text-white/55">GST collected on sales</dt><dd className="font-mono text-white/80">{formatMoney(salesTax)}</dd></div>
              <div className="flex justify-between gap-4"><dt className="text-white/55">Sales billed (incl. GST)</dt><dd className="font-mono text-white/80">{formatMoney(totalSales)}</dd></div>
              <div className="flex justify-between gap-4"><dt className="text-white/55">Purchases billed (incl. GST)</dt><dd className="font-mono text-white/80">{formatMoney(totalPurchases)}</dd></div>
            </dl>
          </section>
          <section className="panel p-5">
            <h3 className="mb-4 font-display text-lg text-white">Position</h3>
            <dl className="space-y-3 text-sm">
              <div className="flex justify-between gap-4"><dt className="text-white/55">Receivables from customers</dt><dd className="font-mono text-emerald-300">{formatMoney(totalReceivable)}</dd></div>
              <div className="flex justify-between gap-4"><dt className="text-white/55">Payables to suppliers</dt><dd className="font-mono text-rose-300">{formatMoney(totalPayable)}</dd></div>
              <div className="flex justify-between gap-4"><dt className="text-white/55">Closing stock value</dt><dd className="font-mono text-white">{formatMoney(stockValue)}</dd></div>
              <div className="flex justify-between gap-4 border-t border-white/10 pt-3"><dt className="text-white/55">Party ledgers</dt><dd className="font-mono text-white/80">{db.parties.length}</dd></div>
              <div className="flex justify-between gap-4"><dt className="text-white/55">Stock items</dt><dd className="font-mono text-white/80">{db.items.length}</dd></div>
              <div className="flex justify-between gap-4"><dt className="text-white/55">Delivery challans</dt><dd className="font-mono text-white/80">{db.challans.length}</dd></div>
            </dl>
            <p className="mt-4 rounded-xl border border-white/10 bg-white/[0.02] p-3 text-xs leading-relaxed text-white/40">
              Indicative snapshot from the entries in this workspace — not a statutory statement. Purchase figures
              use the landed taxable value; closing stock is valued at the item selling rate.
            </p>
          </section>
        </div>
      )}
    </div>
  );
}
