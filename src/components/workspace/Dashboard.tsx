import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  BadgeIndianRupee,
  Boxes,
  FileText,
  Package,
  Receipt,
  TrendingDown,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import type { ErpDb } from '../../lib/erp';
import { buildBalanceMap, buildStockMap, formatMoney, isoToDisplay } from '../../lib/erp';
import { COMPANY } from '../../data/site';
import type { WorkspaceModule } from './nav';
import { useReadOnly } from './readOnly';

interface DashboardProps {
  db: ErpDb;
  onNavigate: (module: WorkspaceModule, options?: { create?: boolean }) => void;
}

interface ActivityRow {
  key: string;
  date: string;
  label: string;
  party: string;
  amount: number;
  tone: 'in' | 'out';
  module: WorkspaceModule;
}

export default function Dashboard({ db, onNavigate }: DashboardProps) {
  const readOnly = useReadOnly();
  const balances = buildBalanceMap(db);
  const stock = buildStockMap(db);

  const totalSales = db.sales.reduce((sum, sale) => sum + sale.totals.netTotal, 0);
  const totalPurchases = db.purchases.reduce((sum, purchase) => sum + purchase.totals.netTotal, 0);
  const receivable = Object.values(balances).filter(value => value > 0).reduce((sum, value) => sum + value, 0);
  const payable = Object.values(balances).filter(value => value < 0).reduce((sum, value) => sum - value, 0);
  const stockValue = db.items.reduce((sum, item) => sum + (stock[item.id] ?? 0) * item.rate, 0);
  const lowStock = db.items.filter(item => (stock[item.id] ?? 0) <= item.minStock);

  const partyName = (id: string) => db.parties.find(party => party.id === id)?.name ?? 'Unknown party';

  const activity: ActivityRow[] = [
    ...db.sales.map(sale => ({
      key: sale.id,
      date: sale.date,
      label: `Sales invoice #${sale.invoiceNo}`,
      party: partyName(sale.partyId),
      amount: sale.totals.netTotal,
      tone: 'in' as const,
      module: 'sales' as WorkspaceModule,
    })),
    ...db.purchases.map(purchase => ({
      key: purchase.id,
      date: purchase.date,
      label: `Purchase ${purchase.purchaseNo}`,
      party: partyName(purchase.partyId),
      amount: purchase.totals.netTotal,
      tone: 'out' as const,
      module: 'purchases' as WorkspaceModule,
    })),
    ...db.entries.map(entry => ({
      key: entry.id,
      date: entry.date,
      label: `${entry.kind} ${entry.no} · ${entry.mode}`,
      party: partyName(entry.partyId),
      amount: entry.amount,
      tone: entry.kind === 'Receipt' ? ('in' as const) : ('out' as const),
      module: (entry.kind === 'Receipt' ? 'receipts' : 'payments') as WorkspaceModule,
    })),
  ]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 8);

  const kpis = [
    {
      label: 'Sales booked',
      value: formatMoney(totalSales),
      meta: `${db.sales.length} invoices`,
      icon: TrendingUp,
      accent: 'text-emerald-300',
    },
    {
      label: 'Purchases booked',
      value: formatMoney(totalPurchases),
      meta: `${db.purchases.length} bills`,
      icon: TrendingDown,
      accent: 'text-sky-300',
    },
    {
      label: 'Receivables',
      value: formatMoney(receivable),
      meta: 'Customer balances',
      icon: ArrowDownLeft,
      accent: 'text-[#F0C75E]',
    },
    {
      label: 'Payables',
      value: formatMoney(payable),
      meta: 'Supplier balances',
      icon: ArrowUpRight,
      accent: 'text-rose-300',
    },
    {
      label: 'Stock value',
      value: formatMoney(stockValue),
      meta: `${db.items.length} items`,
      icon: Boxes,
      accent: 'text-violet-300',
    },
    {
      label: 'Low stock alerts',
      value: String(lowStock.length),
      meta: lowStock.length ? 'Reorder soon' : 'All healthy',
      icon: AlertTriangle,
      accent: lowStock.length ? 'text-amber-300' : 'text-emerald-300',
    },
  ];

  const shortcuts: Array<{
    label: string;
    hint: string;
    module: WorkspaceModule;
    create?: boolean;
    icon: typeof Users;
  }> = [
    { label: 'New Sales Bill', hint: 'F7', module: 'sales', create: true, icon: FileText },
    { label: 'Purchase Entry', hint: 'F6', module: 'purchases', create: true, icon: Package },
    { label: 'Receipt Entry', hint: 'F9', module: 'receipts', create: true, icon: Receipt },
    { label: 'Payment Entry', hint: 'F8', module: 'payments', create: true, icon: Wallet },
    { label: 'Ledger Create', hint: 'F4', module: 'parties', create: true, icon: Users },
    { label: 'Item Create', hint: 'F5', module: 'items', create: true, icon: Boxes },
    { label: 'Delivery Challan', hint: 'F12', module: 'challans', create: true, icon: BadgeIndianRupee },
    { label: 'Sales Rate List', hint: 'Ctrl+L', module: 'rates', icon: BadgeIndianRupee },
  ];

  return (
    <div>
      <div className="mb-6 overflow-hidden rounded-3xl border border-[#D4AF37]/20 bg-gradient-to-br from-[#141021] via-[#0b0e18] to-[#0b0e18] p-6 sm:p-8">
        <p className="eyebrow mb-2">{COMPANY.name} · Workspace</p>
        <h2 className="font-display text-2xl text-white sm:text-3xl">Namaste. The books are open.</h2>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/55">
          Billing, ledgers, stock and textile registers for {COMPANY.name}, Karungalpatty, Salem — carrying
          the full Fin 2.7 workflow into one clean desk. {readOnly
            ? 'These are the shared books, visible read-only on every PC and mobile. Owner login is required to add, edit or save entries.'
            : 'Entries stay in this tab until you press Save — then the saved books update for everyone.'}
        </p>
        <div className="mt-5 flex flex-wrap gap-2 font-mono text-[10px] uppercase tracking-[0.18em] text-white/45">
          <span className="rounded-full border border-white/10 px-3 py-1">GSTIN {COMPANY.gstin}</span>
          <span className="rounded-full border border-white/10 px-3 py-1">FY 2026–27</span>
          <span className="rounded-full border border-white/10 px-3 py-1">{readOnly ? 'Read-only view' : 'Shared books · cloud sync'}</span>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {kpis.map(card => (
          <div key={card.label} className="panel p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-white/40">{card.label}</p>
                <p className="mt-2 font-display text-xl text-white sm:text-2xl">{card.value}</p>
              </div>
              <card.icon className={`h-5 w-5 ${card.accent}`} aria-hidden="true" />
            </div>
            <p className="mt-2 text-xs text-white/40">{card.meta}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <section className="panel min-w-0 p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h3 className="font-display text-lg text-white">Recent activity</h3>
            <span className="shrink-0 font-mono text-[10px] uppercase tracking-[0.2em] text-white/35">Last 8 entries</span>
          </div>
          {activity.length === 0 ? (
            <p className="rounded-xl border border-dashed border-white/10 px-4 py-8 text-center text-sm text-white/40">
              No entries yet. Start with a sales bill or purchase entry.
            </p>
          ) : (
            <ul className="divide-y divide-white/5">
              {activity.map(row => (
                <li key={row.key}>
                  <button
                    type="button"
                    onClick={() => onNavigate(row.module)}
                    className="flex w-full min-w-0 items-center justify-between gap-4 py-3 text-left transition-colors hover:text-white"
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      <span
                        className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg border ${
                          row.tone === 'in'
                            ? 'border-emerald-400/20 bg-emerald-400/10 text-emerald-300'
                            : 'border-rose-400/20 bg-rose-400/10 text-rose-300'
                        }`}
                      >
                        {row.tone === 'in' ? (
                          <ArrowDownLeft className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                        )}
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-sm text-white/85">{row.label}</span>
                        <span className="block truncate text-xs text-white/40">
                          {row.party} · {isoToDisplay(row.date)}
                        </span>
                      </span>
                    </span>
                    <span
                      className={`shrink-0 font-mono text-xs ${
                        row.tone === 'in' ? 'text-emerald-300' : 'text-rose-300'
                      }`}
                    >
                      {formatMoney(row.amount)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="panel min-w-0 p-5 sm:p-6">
          <h3 className="mb-4 font-display text-lg text-white">Shortcuts</h3>
          <div className="grid grid-cols-2 gap-2.5">
            {shortcuts.map(item => (
              <button
                key={item.label}
                type="button"
                onClick={() => onNavigate(item.module, { create: item.create })}
                className="group flex flex-col gap-2 rounded-xl border border-white/10 bg-white/[0.02] p-3.5 text-left transition-all hover:border-[#D4AF37]/40 hover:bg-white/[0.05]"
              >
                <span className="flex items-center justify-between">
                  <item.icon className="h-4 w-4 text-[#D4AF37]" aria-hidden="true" />
                  <kbd className="rounded border border-white/10 bg-black/30 px-1.5 py-0.5 font-mono text-[9px] text-white/40">
                    {item.hint}
                  </kbd>
                </span>
                <span className="text-xs text-white/75 group-hover:text-white">{item.label}</span>
              </button>
            ))}
          </div>
          {lowStock.length > 0 && (
            <div className="mt-5 rounded-xl border border-amber-400/20 bg-amber-400/5 p-4">
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-amber-300">Reorder alerts</p>
              <ul className="mt-2 space-y-1.5 text-xs text-white/65">
                {lowStock.slice(0, 4).map(item => (
                  <li key={item.id} className="flex items-center justify-between gap-3">
                    <span className="truncate">{item.name}</span>
                    <span className="shrink-0 font-mono text-amber-200">
                      {(stock[item.id] ?? 0).toFixed(2)} / min {item.minStock}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
