import { useMemo, useState } from 'react';
import { Printer, Search, X } from 'lucide-react';
import type { ErpDb, ItemCategory } from '../../lib/erp';
import { ITEM_CATEGORIES, buildStockMap, formatMoney, formatQty, unitShort } from '../../lib/erp';
import { COMPANY } from '../../data/site';
import { PageHeader } from './shared';
import { useModalBehavior } from '../../hooks/useModalBehavior';

interface RateListProps {
  db: ErpDb;
}

const RATE_LIST_DATE = new Date().toLocaleDateString('en-IN', { day: '2-digit', month: '2-digit', year: 'numeric' });

export default function RateList({ db }: RateListProps) {
  const [category, setCategory] = useState<'All' | ItemCategory>('All');
  const [query, setQuery] = useState('');
  const [printing, setPrinting] = useState(false);

  const stock = useMemo(() => buildStockMap(db), [db]);

  const rows = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return db.items
      .filter(item => category === 'All' || item.category === category)
      .filter(item => {
        if (!needle) return true;
        return [item.name, item.hsn].join(' ').toLowerCase().includes(needle);
      })
      .sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name));
  }, [db.items, category, query]);

  return (
    <div>
      <PageHeader title="Sales Rate List" subtitle="Legacy Ctrl+L · Yarn & Fabric Prices">
        <button
          type="button"
          onClick={() => setPrinting(true)}
          disabled={rows.length === 0}
          className="btn-gold px-5 py-2.5 text-xs disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Printer className="h-3.5 w-3.5" aria-hidden="true" />
          Print rate list
        </button>
      </PageHeader>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative min-w-[180px] flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/30" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={event => setQuery(event.target.value)}
            placeholder="Search item or HSN…"
            className="field-input pl-10"
            aria-label="Search rate list"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(['All', ...ITEM_CATEGORIES] as const).map(entry => (
            <button
              key={entry}
              type="button"
              onClick={() => setCategory(entry)}
              className={`rounded-full border px-3.5 py-2 font-mono text-[10px] uppercase tracking-[0.16em] transition-colors ${
                category === entry
                  ? 'border-[#D4AF37]/60 bg-[#D4AF37]/15 text-[#F7E7B4]'
                  : 'border-white/10 text-white/50 hover:border-white/25 hover:text-white/80'
              }`}
            >
              {entry}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#0b0e18]/80">
        <table className="w-full min-w-[680px] text-left text-sm">
          <thead>
            <tr className="border-b border-white/10 font-mono text-[10px] uppercase tracking-[0.18em] text-white/40">
              <th scope="col" className="px-4 py-3 font-medium">Item</th>
              <th scope="col" className="px-4 py-3 font-medium">Category</th>
              <th scope="col" className="px-4 py-3 font-medium">HSN</th>
              <th scope="col" className="px-4 py-3 font-medium">Unit</th>
              <th scope="col" className="px-4 py-3 text-right font-medium">Rate</th>
              <th scope="col" className="px-4 py-3 text-right font-medium">Stock</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {rows.map(item => (
              <tr key={item.id} className="transition-colors hover:bg-white/[0.02]">
                <td className="px-4 py-3">
                  <p className="font-medium text-white">{item.name}</p>
                  {item.notes && <p className="text-xs text-white/35">{item.notes}</p>}
                </td>
                <td className="px-4 py-3 text-white/60">{item.category}</td>
                <td className="px-4 py-3 font-mono text-xs text-white/55">{item.hsn}</td>
                <td className="px-4 py-3 text-white/55">{item.unit}</td>
                <td className="px-4 py-3 text-right font-mono text-xs text-[#F7E7B4]">{formatMoney(item.rate)}</td>
                <td className="px-4 py-3 text-right font-mono text-xs text-white/60">
                  {formatQty(stock[item.id] ?? 0)} {unitShort(item.unit)}
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-sm text-white/40">
                  No items match this filter.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {printing && (
        <PrintRateList
          rows={rows}
          stock={stock}
          category={category}
          onClose={() => setPrinting(false)}
        />
      )}
    </div>
  );
}

function PrintRateList({
  rows,
  stock,
  category,
  onClose,
}: {
  rows: ErpDb['items'];
  stock: Record<string, number>;
  category: string;
  onClose: () => void;
}) {
  useModalBehavior(true, onClose);

  return (
    <div
      className="print-overlay fixed inset-0 z-[100] overflow-y-auto bg-black/85 p-4 backdrop-blur-md sm:p-8"
      role="dialog"
      aria-modal="true"
      aria-label="Rate list preview"
      onMouseDown={event => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="mx-auto w-full max-w-3xl">
        <div className="no-print mb-4 flex items-center justify-between gap-3">
          <h2 className="font-display text-lg text-white">Sales rate list preview</h2>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-2 rounded-full border border-white/15 px-4 py-2.5 text-xs text-white/80"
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
          <article className="print-bill-container bill-serif border-[1.5px] border-black bg-white px-6 py-5 text-[12px] text-black shadow-2xl">
            <header className="border-b border-black pb-3 text-center">
              <p className="text-[11px] font-bold uppercase tracking-[0.12em]">Sales Rate List · {category === 'All' ? 'All Items' : category}</p>
              <p className="mt-1 text-[28px] font-extrabold leading-none tracking-[0.05em]">{COMPANY.name.toUpperCase()}</p>
              <p className="mt-1 font-bold uppercase">{COMPANY.addressLines.join(', ')}</p>
              <p className="mt-1 font-bold">GSTIN: {COMPANY.gstin} · Ph: {COMPANY.phones.join(' / ')}</p>
              <p className="mt-1">Date: {RATE_LIST_DATE}</p>
            </header>
            <table className="mt-4 w-full table-fixed border-collapse">
              <colgroup>
                <col className="w-10" />
                <col />
                <col className="w-[70px]" />
                <col className="w-[70px]" />
                <col className="w-[90px]" />
                <col className="w-[80px]" />
              </colgroup>
              <thead>
                <tr className="border-y border-black text-center font-bold">
                  <th className="border-r border-black px-1 py-1.5">S.No.</th>
                  <th className="border-r border-black px-2 py-1.5">Description</th>
                  <th className="border-r border-black px-1 py-1.5">HSN</th>
                  <th className="border-r border-black px-1 py-1.5">Unit</th>
                  <th className="border-r border-black px-1 py-1.5">Rate (₹)</th>
                  <th className="px-1 py-1.5">Stock</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((item, index) => (
                  <tr key={item.id} className="border-b border-black/40">
                    <td className="border-r border-black px-1 py-1.5 text-center">{index + 1}</td>
                    <td className="border-r border-black px-2 py-1.5 font-bold uppercase">{item.name}</td>
                    <td className="border-r border-black px-1 py-1.5 text-center">{item.hsn}</td>
                    <td className="border-r border-black px-1 py-1.5 text-center">{unitShort(item.unit)}</td>
                    <td className="border-r border-black px-2 py-1.5 text-right font-semibold">{formatMoney(item.rate)}</td>
                    <td className="px-1 py-1.5 text-right">{formatQty(stock[item.id] ?? 0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-4 text-[10px] italic">
              Rates are ex-godown, Salem. GST @5% and 2% cash discount apply as per the tax invoice. Subject to Salem jurisdiction.
            </p>
          </article>
        </div>
      </div>
    </div>
  );
}
