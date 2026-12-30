import {
  BarChart3,
  Boxes,
  FileText,
  LayoutDashboard,
  Package,
  Receipt,
  ScrollText,
  Settings,
  Truck,
  Users,
  type LucideIcon,
} from 'lucide-react';
import type { WorkspaceModule } from '../components/workspace/nav';

interface SuiteProps {
  onOpenWorkspace: (module?: WorkspaceModule) => void;
}

const MODULES: Array<{
  module: WorkspaceModule;
  icon: LucideIcon;
  title: string;
  legacy: string;
  copy: string;
}> = [
  {
    module: 'dashboard',
    icon: LayoutDashboard,
    title: 'Dashboard',
    legacy: 'Home Menu',
    copy: 'Sales, purchases, receivables, payables, stock value and reorder alerts at a glance.',
  },
  {
    module: 'parties',
    icon: Users,
    title: 'Parties & Ledgers',
    legacy: 'F4 · Ledger Create',
    copy: 'Customers and suppliers with GSTIN, place of supply, opening balances and a running ledger.',
  },
  {
    module: 'items',
    icon: Boxes,
    title: 'Items & Stock',
    legacy: 'F5 · Item Create',
    copy: 'Fabrics, yarn counts and garments with HSN, unit, rate and live stock after every entry.',
  },
  {
    module: 'sales',
    icon: FileText,
    title: 'Sales Entry',
    legacy: 'F7 · Sales Entry',
    copy: 'Bill-book tax invoice with 2% cash discount, GST split, transport details and print-ready preview.',
  },
  {
    module: 'purchases',
    icon: Package,
    title: 'Purchase Entry',
    legacy: 'F6 · Purchase Entry',
    copy: 'Record supplier bills with their bill number, update stock inward and track payables.',
  },
  {
    module: 'receipts',
    icon: Receipt,
    title: 'Receipt & Payment',
    legacy: 'F9 / F8',
    copy: 'Money in and money out across cash, bank, UPI, cheque and NEFT — ledger balances move instantly.',
  },
  {
    module: 'challans',
    icon: Truck,
    title: 'Delivery Challan',
    legacy: 'F12 · D.C. / Packing Slip',
    copy: 'Goods outward with bales, LR and vehicle details — print as a Delivery Challan or Packing Slip.',
  },
  {
    module: 'rates',
    icon: ScrollText,
    title: 'Sales Rate List',
    legacy: 'Ctrl+L · Yarn & Fabric',
    copy: 'Filterable price list by category with live stock, ready to print on the firm letterhead.',
  },
  {
    module: 'reports',
    icon: BarChart3,
    title: 'Reports & M.I.S',
    legacy: 'F11 · Accounts / M.I.S',
    copy: 'Party balances, stock summary, sales and purchase registers, P&L snapshot — export any view to CSV.',
  },
  {
    module: 'utilities',
    icon: Settings,
    title: 'Utilities & Backup',
    legacy: 'Control Settings',
    copy: 'One-click JSON backup and restore, demo books, clean slate and the legacy shortcut map.',
  },
];

const SHORTCUTS = ['F4', 'F5', 'F6', 'F7', 'F8', 'F9', 'F11', 'F12', 'Ctrl+L', 'Ctrl+K', 'Ctrl+S'];

export default function Suite({ onOpenWorkspace }: SuiteProps) {
  return (
    <section id="suite" className="relative overflow-hidden border-t border-white/5 py-24 sm:py-32">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-40 top-20 h-96 w-96 rounded-full bg-[#7B2CBF]/15 blur-[120px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-32 bottom-10 h-96 w-96 rounded-full bg-[#D4AF37]/10 blur-[120px]"
      />

      <div className="relative mx-auto max-w-7xl px-6 lg:px-10">
        <div className="mb-12 grid gap-8 lg:grid-cols-[1.15fr_1fr] lg:items-end">
          <div>
            <p className="eyebrow mb-4">Obuli Tex Workspace · Fin 2.7, web edition</p>
            <h2 className="font-display text-3xl leading-tight text-white sm:text-4xl lg:text-5xl">
              The old billing desk,
              <span className="gold-text"> rebuilt for the browser.</span>
            </h2>
          </div>
          <div>
            <p className="text-base leading-relaxed text-white/60">
              Every menu from the Obuli Tex accounting software — ledgers, items, sales, purchase, receipts,
              payments, delivery challans, packing slips, rate lists and reports — now a clean workspace
              built for phone and desktop. Everyone can view the shared books read-only on any device; the owner
              logs in with the password to add, edit or save entries. Entries save only when you press Save, and the
              Fin key habits still work.
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button type="button" onClick={() => onOpenWorkspace()} className="btn-gold px-6 py-3 text-sm">
                Open workspace
              </button>
              <a href="#invoice" className="btn-ghost px-6 py-3 text-sm">
                See the printed bill
              </a>
            </div>
            <p className="mt-3 font-mono text-[10px] uppercase tracking-[0.18em] text-white/35">
              Everyone views read-only · Owner password required to edit
            </p>
          </div>
        </div>

        <div className="mb-10 flex flex-wrap items-center gap-2">
          <span className="mr-2 font-mono text-[10px] uppercase tracking-[0.24em] text-white/35">Legacy keys mapped</span>
          {SHORTCUTS.map(key => (
            <kbd
              key={key}
              className="rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1 font-mono text-[11px] text-[#F0C75E]"
            >
              {key}
            </kbd>
          ))}
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {MODULES.map(item => (
            <button
              key={item.module}
              type="button"
              onClick={() => onOpenWorkspace(item.module)}
              className="group flex h-full flex-col rounded-2xl border border-white/10 bg-[#0b0e18]/70 p-5 text-left backdrop-blur-xl transition-all duration-300 hover:-translate-y-1 hover:border-[#D4AF37]/45 hover:bg-[#0b0e18]"
            >
              <span className="mb-4 grid h-10 w-10 place-items-center rounded-xl border border-[#D4AF37]/25 bg-[#D4AF37]/10 text-[#F0C75E] transition-transform duration-300 group-hover:scale-110">
                <item.icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="font-display text-base text-white">{item.title}</span>
              <span className="mt-1 font-mono text-[9px] uppercase tracking-[0.18em] text-[#D4AF37]/80">{item.legacy}</span>
              <span className="mt-3 text-xs leading-relaxed text-white/50">{item.copy}</span>
            </button>
          ))}
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#D4AF37]/20 bg-gradient-to-r from-[#141021] via-[#0b0e18] to-[#0b0e18] px-6 py-5">
          <div>
            <p className="font-display text-lg text-white">Three firms, one desk</p>
            <p className="mt-1 text-sm text-white/50">
              Built around Obuli Tex, with the group’s other concerns in mind — Obuli Chetty Silk and Obuli Ramana Silk.
            </p>
          </div>
          <button type="button" onClick={() => onOpenWorkspace('dashboard')} className="btn-gold px-5 py-2.5 text-xs">
            <FileText className="h-3.5 w-3.5" aria-hidden="true" />
            Enter the workspace
          </button>
        </div>
      </div>
    </section>
  );
}
