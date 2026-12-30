import { useEffect, useState } from 'react';
import { ArrowUpRight, LayoutDashboard, Menu, ShoppingBag, X } from 'lucide-react';
import type { WorkspaceModule } from './workspace/nav';

const LINKS = [
  { label: 'Collections', href: '#collections' },
  { label: 'The Craft', href: '#craft' },
  { label: 'Ledger', href: '#invoice' },
  { label: 'Suite', href: '#suite' },
  { label: 'Visit', href: '#atelier' },
];

interface NavbarProps {
  metersInLedger: number;
  onOpenWorkspace: (module?: WorkspaceModule) => void;
}

export default function Navbar({ metersInLedger, onOpenWorkspace }: NavbarProps) {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-all duration-500 ${
        scrolled || open
          ? 'border-b border-white/10 bg-[#070910]/85 backdrop-blur-xl'
          : 'border-b border-transparent bg-transparent'
      }`}
    >
      <div className="mx-auto flex h-20 max-w-7xl items-center justify-between px-6 lg:px-10">
        <a href="#top" className="group flex items-center gap-3" aria-label="Obuli Tex — back to top">
          <span className="relative grid h-9 w-9 place-items-center">
            <span className="absolute inset-0 rotate-45 rounded-[6px] border border-[#D4AF37]/70 transition-transform duration-500 group-hover:rotate-[135deg]" />
            <span className="font-display text-sm font-bold text-[#F0C75E]">O</span>
          </span>
          <span className="flex flex-col leading-none">
            <span className="font-display text-sm font-semibold tracking-[0.28em] text-white">
              OBULI TEX
            </span>
            <span className="mt-1 font-mono text-[9px] uppercase tracking-[0.3em] text-white/40">
              Textiles &amp; Silks
            </span>
          </span>
        </a>

        <nav className="hidden items-center gap-6 lg:flex" aria-label="Primary">
          {LINKS.map(link => (
            <a
              key={link.href}
              href={link.href}
              className="text-sm text-white/60 transition-colors duration-200 hover:text-[#F0C75E]"
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-2.5">
          <a
            href="#invoice"
            className="relative hidden items-center gap-2 rounded-full border border-white/10 px-3.5 py-2 text-xs text-white/70 transition-colors hover:border-[#D4AF37]/50 hover:text-[#F7E7B4] sm:inline-flex"
            aria-label={`Open ledger, ${metersInLedger} metres selected`}
          >
            <ShoppingBag className="h-4 w-4" aria-hidden="true" />
            <span>Ledger</span>
            {metersInLedger > 0 && (
              <span className="rounded-full bg-[#D4AF37] px-1.5 py-0.5 font-mono text-[10px] font-semibold leading-none text-[#141002]">
                {metersInLedger}m
              </span>
            )}
          </a>
          <button
            type="button"
            onClick={() => onOpenWorkspace()}
            className="hidden items-center gap-2 rounded-full border border-[#D4AF37]/40 bg-[#D4AF37]/[0.06] px-3.5 py-2 text-xs text-[#F0C75E] transition-colors hover:bg-[#D4AF37]/15 md:inline-flex"
          >
            <LayoutDashboard className="h-3.5 w-3.5" aria-hidden="true" />
            Workspace
          </button>
          <a href="#invoice" className="btn-gold hidden px-5 py-2.5 text-xs sm:inline-flex">
            Request a quote
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
          <button
            type="button"
            onClick={() => setOpen(value => !value)}
            className="grid h-10 w-10 place-items-center rounded-full border border-white/10 text-white/80 lg:hidden"
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? 'Close menu' : 'Open menu'}
          >
            {open ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
          </button>
        </div>
      </div>

      {open && (
        <div id="mobile-menu" className="border-t border-white/5 bg-[#070910]/95 px-6 pb-8 pt-4 backdrop-blur-xl lg:hidden">
          <nav className="flex flex-col" aria-label="Mobile">
            {LINKS.map(link => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
                className="flex items-center justify-between border-b border-white/5 py-4 font-display text-lg text-white/85 transition-colors hover:text-[#F0C75E]"
              >
                {link.label}
                <ArrowUpRight className="h-4 w-4 text-[#D4AF37]" aria-hidden="true" />
              </a>
            ))}
          </nav>
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              onOpenWorkspace();
            }}
            className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-full border border-[#D4AF37]/40 bg-[#D4AF37]/[0.06] px-5 py-3 text-sm text-[#F0C75E]"
          >
            <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
            Open business workspace
          </button>
          <a href="#invoice" onClick={() => setOpen(false)} className="btn-gold mt-3 w-full">
            Request a quote
          </a>
        </div>
      )}
    </header>
  );
}
