import { FileText, Settings, type LucideIcon } from 'lucide-react';
import LiquidEther from '../components/LiquidEther';
import type { WorkspaceModule } from '../components/workspace/nav';

interface SuiteProps {
  onOpenWorkspace: (module?: WorkspaceModule) => void;
}

const MODULES: Array<{
  module: WorkspaceModule;
  icon: LucideIcon;
  title: string;
  tag: string;
  copy: string;
}> = [
  {
    module: 'billing',
    icon: FileText,
    title: 'Billing',
    tag: 'Create & store GST bills',
    copy: 'Enter a customer and line items — 2% cash discount, 5% GST split, round-off and a print-ready tax invoice are calculated for you. Stored in the shared books on every device.',
  },
  {
    module: 'utilities',
    icon: Settings,
    title: 'Settings',
    tag: 'Owner password & backup',
    copy: 'Change the owner password, download a JSON backup or restore one. Only the logged-in owner can create, save or delete bills.',
  },
];

export default function Suite({ onOpenWorkspace }: SuiteProps) {
  return (
    <section id="suite" className="relative overflow-hidden border-t border-white/5 py-24 sm:py-32">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-85">
        <LiquidEther
          colors={['#1D0B3F', '#4C1D95', '#7B2CBF', '#D4AF37']}
          mouseForce={16}
          cursorSize={110}
          resolution={0.42}
          BFECC
          autoDemo
          autoSpeed={0.35}
          autoIntensity={1.4}
          autoResumeDelay={1600}
        />
      </div>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#070910] via-[#070910]/45 to-[#070910]"
      />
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
            <p className="eyebrow mb-4">Obuli Tex Billing · Web workspace</p>
            <h2 className="font-display text-3xl leading-tight text-white sm:text-4xl lg:text-5xl">
              The billing desk,
              <span className="gold-text"> rebuilt for the browser.</span>
            </h2>
          </div>
          <div>
            <p className="text-base leading-relaxed text-white/60">
              A single clean desk for Obuli Tex tax bills — enter the customer and line items, store the bill and
              print the bill-book invoice from phone or desktop. Everyone can view the shared bills read-only; the
              owner logs in with the password to create, save or delete bills.
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button type="button" onClick={() => onOpenWorkspace('billing')} className="btn-gold px-6 py-3 text-sm">
                Open billing
              </button>
              <a href="#invoice" className="btn-ghost px-6 py-3 text-sm">
                See the printed bill
              </a>
            </div>
            <p className="mt-3 font-mono text-[10px] uppercase tracking-[0.18em] text-white/35">
              Everyone views read-only · Owner password required to bill
            </p>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:max-w-4xl">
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
              <span className="mt-1 font-mono text-[9px] uppercase tracking-[0.18em] text-[#D4AF37]/80">{item.tag}</span>
              <span className="mt-3 text-xs leading-relaxed text-white/50">{item.copy}</span>
            </button>
          ))}
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#D4AF37]/20 bg-gradient-to-r from-[#141021] via-[#0b0e18] to-[#0b0e18] px-6 py-5">
          <div>
            <p className="font-display text-lg text-white">Stored once, visible everywhere</p>
            <p className="mt-1 text-sm text-white/50">
              The owner stores a bill and presses Save — everyone else sees it read-only on any phone or PC.
            </p>
          </div>
          <button type="button" onClick={() => onOpenWorkspace('billing')} className="btn-gold px-5 py-2.5 text-xs">
            <FileText className="h-3.5 w-3.5" aria-hidden="true" />
            Enter billing
          </button>
        </div>
      </div>
    </section>
  );
}
