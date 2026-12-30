import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Check, Command, Eye, LockKeyhole, LogIn, Menu, Save, Search, Sparkles, X } from 'lucide-react';
import { useErp } from '../../hooks/useErp';
import { useModalBehavior } from '../../hooks/useModalBehavior';
import { COMPANY } from '../../data/site';
import { NAV_GROUPS, LEGACY_SHORTCUTS, MODULE_META, type WorkspaceModule } from './nav';
import Dashboard from './Dashboard';
import Parties from './Parties';
import Items from './Items';
import Sales from './Sales';
import Purchases from './Purchases';
import MoneyBook from './MoneyBook';
import Challans from './Challans';
import RateList from './RateList';
import Reports from './Reports';
import Utilities from './Utilities';
import { ReadOnlyProvider } from './shared';

interface WorkspaceProps {
  onExit: () => void;
  onLock: () => void;
  onLogin: () => void;
  locked: boolean;
  initialModule?: WorkspaceModule;
}

interface ViewState {
  module: WorkspaceModule;
  create: boolean;
  stamp: number;
}

interface PaletteCommand {
  id: string;
  label: string;
  hint: string;
  module: WorkspaceModule;
  create?: boolean;
}

const F_KEY_MODULES: Record<string, { module: WorkspaceModule; create?: boolean }> = {
  F4: { module: 'parties', create: true },
  F5: { module: 'items', create: true },
  F6: { module: 'purchases', create: true },
  F7: { module: 'sales', create: true },
  F8: { module: 'payments', create: true },
  F9: { module: 'receipts', create: true },
  F11: { module: 'reports' },
  F12: { module: 'challans', create: true },
};

export default function Workspace({ onExit, onLock, onLogin, locked, initialModule = 'dashboard' }: WorkspaceProps) {
  // Everyone browses read-only; only the logged-in owner gets a writable workspace.
  const readOnly = locked;
  const { db, dirty, lastSavedAt, actions } = useErp(readOnly);
  const [view, setView] = useState<ViewState>({ module: initialModule, create: false, stamp: 0 });
  const [navOpen, setNavOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteQuery, setPaletteQuery] = useState('');
  const [toast, setToast] = useState<{ id: number; message: string } | null>(null);
  const toastTimer = useRef<number | null>(null);
  const paletteInputRef = useRef<HTMLInputElement>(null);

  const showToast = useCallback((message: string) => {
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    setToast({ id: Date.now(), message });
    toastTimer.current = window.setTimeout(() => {
      setToast(null);
      toastTimer.current = null;
    }, 2800);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    };
  }, []);

  const navigate = useCallback((module: WorkspaceModule, options?: { create?: boolean }) => {
    setView(prev => ({ module, create: !readOnly && Boolean(options?.create), stamp: prev.stamp + 1 }));
    setNavOpen(false);
    setPaletteOpen(false);
    setPaletteQuery('');
  }, [readOnly]);

  const handleSave = useCallback(async () => {
    if (readOnly) {
      showToast('Owner login required to save');
      return;
    }
    if (!dirty) {
      showToast('No unsaved changes');
      return;
    }
    const result = await actions.saveBooks();
    showToast(result.message);
  }, [actions, dirty, readOnly, showToast]);

  const handleExit = useCallback(() => {
    if (dirty && !window.confirm('You have unsaved entries. Leave the workspace and discard them?')) return;
    onExit();
  }, [dirty, onExit]);

  const handleLock = useCallback(() => {
    if (dirty && !window.confirm('You have unsaved entries. Lock the workspace and discard them?')) return;
    actions.discardChanges();
    onLock();
  }, [actions, dirty, onLock]);

  useEffect(() => {
    if (!dirty) return undefined;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [dirty]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const mod = event.ctrlKey || event.metaKey;
      if (mod && event.key.toLowerCase() === 's') {
        event.preventDefault();
        handleSave();
        return;
      }
      if (mod && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setPaletteOpen(prev => !prev);
        setPaletteQuery('');
        return;
      }
      if (mod && event.key.toLowerCase() === 'l') {
        event.preventDefault();
        navigate('rates');
        return;
      }
      const target = event.target as HTMLElement | null;
      const typing =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement ||
        target?.isContentEditable === true;
      if (typing) return;
      const mapping = F_KEY_MODULES[event.key];
      if (mapping) {
        event.preventDefault();
        navigate(mapping.module, { create: mapping.create });
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleSave, navigate]);

  useEffect(() => {
    if (paletteOpen) {
      const id = window.setTimeout(() => paletteInputRef.current?.focus(), 30);
      return () => window.clearTimeout(id);
    }
    return undefined;
  }, [paletteOpen]);

  const commands = useMemo<PaletteCommand[]>(() => {
    const navCommands: PaletteCommand[] = NAV_GROUPS.flatMap(group =>
      group.items.map(item => ({
        id: `go-${item.id}`,
        label: item.label,
        hint: `${group.label} · ${item.shortcut ? `${item.shortcut} · ` : ''}${item.legacy}`,
        module: item.id,
      })),
    );
    if (readOnly) return navCommands;
    const createCommands: PaletteCommand[] = [
      { id: 'new-sale', label: 'New sales bill', hint: 'Sales Entry · F7', module: 'sales', create: true },
      { id: 'new-purchase', label: 'New purchase', hint: 'Purchase Entry · F6', module: 'purchases', create: true },
      { id: 'new-receipt', label: 'New receipt', hint: 'Receipt Entry · F9', module: 'receipts', create: true },
      { id: 'new-payment', label: 'New payment', hint: 'Payment Entry · F8', module: 'payments', create: true },
      { id: 'new-party', label: 'Create ledger', hint: 'Parties · F4', module: 'parties', create: true },
      { id: 'new-item', label: 'Create item', hint: 'Items · F5', module: 'items', create: true },
      { id: 'new-challan', label: 'New delivery challan', hint: 'Challan · F12', module: 'challans', create: true },
    ];
    return [...createCommands, ...navCommands];
  }, [readOnly]);

  useModalBehavior(paletteOpen, () => setPaletteOpen(false));

  const filteredCommands = useMemo(() => {
    const needle = paletteQuery.trim().toLowerCase();
    if (!needle) return commands;
    return commands.filter(cmd => `${cmd.label} ${cmd.hint}`.toLowerCase().includes(needle));
  }, [commands, paletteQuery]);

  const activeMeta = MODULE_META[view.module];
  const createSignal = view.create ? view.stamp : 0;

  return (
    <div className="fixed inset-0 z-[90] flex overflow-hidden bg-[#070910] text-slate-100">
      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-[272px] flex-col border-r border-white/10 bg-[#0a0d16] transition-transform duration-300 lg:static lg:z-auto lg:translate-x-0 ${
          navOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
        aria-label="Workspace navigation"
      >
        <div className="flex h-20 shrink-0 items-center justify-between border-b border-white/10 px-5">
          <div className="flex items-center gap-3">
            <span className="relative grid h-9 w-9 place-items-center">
              <span className="absolute inset-0 rotate-45 rounded-[6px] border border-[#D4AF37]/70" />
              <span className="font-display text-sm font-bold text-[#F0C75E]">O</span>
            </span>
            <span className="flex flex-col leading-none">
              <span className="font-display text-xs font-semibold tracking-[0.22em] text-white">OBULI TEX</span>
              <span className="mt-1 font-mono text-[9px] uppercase tracking-[0.22em] text-white/40">Business Workspace</span>
            </span>
          </div>
          <button
            type="button"
            onClick={() => setNavOpen(false)}
            className="grid h-8 w-8 place-items-center rounded-full border border-white/10 text-white/60 lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-4">
          {NAV_GROUPS.map(group => (
            <div key={group.label} className="mb-4">
              <p className="mb-1.5 px-3 font-mono text-[9px] uppercase tracking-[0.24em] text-white/30">{group.label}</p>
              <div className="space-y-0.5">
                {group.items.map(item => {
                  const active = view.module === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => navigate(item.id)}
                      aria-current={active ? 'page' : undefined}
                      className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition-colors ${
                        active
                          ? 'bg-[#D4AF37]/12 text-[#F7E7B4] ring-1 ring-inset ring-[#D4AF37]/30'
                          : 'text-white/60 hover:bg-white/[0.04] hover:text-white'
                      }`}
                    >
                      <item.icon className={`h-4 w-4 shrink-0 ${active ? 'text-[#F0C75E]' : 'text-white/40'}`} aria-hidden="true" />
                      <span className="min-w-0 flex-1 truncate">{item.label}</span>
                      {item.shortcut && (
                        <kbd className="shrink-0 rounded border border-white/10 bg-black/30 px-1.5 py-0.5 font-mono text-[9px] text-white/40">
                          {item.shortcut}
                        </kbd>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <div className="shrink-0 border-t border-white/10 p-4">
          <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3.5">
            <p className="font-mono text-[9px] uppercase tracking-[0.22em] text-white/35">Fin 2.7 · Web Edition</p>
            <p className="mt-1 text-xs leading-relaxed text-white/50">
              {readOnly ? (
                <>Read-only view. Everyone can browse the shared books — owner login is required to edit or save.</>
              ) : (
                <>Entries stay in this tab until you press <span className="text-white/80">Save</span> — saved books update for everyone.</>
              )}
            </p>
          </div>
          <button type="button" onClick={handleExit} className="btn-ghost mt-3 w-full px-4 py-2.5 text-xs">
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to storefront
          </button>
          {readOnly ? (
            <button
              type="button"
              onClick={onLogin}
              className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-full border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-4 py-2.5 text-xs text-[#F0C75E] transition-colors hover:bg-[#D4AF37]/15"
            >
              <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
              Owner login
            </button>
          ) : (
            <button
              type="button"
              onClick={handleLock}
              className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-full border border-[#D4AF37]/25 px-4 py-2.5 text-xs text-[#F0C75E] transition-colors hover:bg-[#D4AF37]/10"
            >
              <LockKeyhole className="h-3.5 w-3.5" aria-hidden="true" />
              Lock workspace
            </button>
          )}
        </div>
      </aside>

      {navOpen && (
        <button
          type="button"
          aria-label="Close navigation overlay"
          onClick={() => setNavOpen(false)}
          className="fixed inset-0 z-30 bg-black/60 backdrop-blur-sm lg:hidden"
        />
      )}

      {/* Main */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print flex h-16 shrink-0 items-center justify-between gap-2 border-b border-white/10 bg-[#070910]/90 px-3 backdrop-blur-xl sm:h-20 sm:gap-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setNavOpen(true)}
              className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-white/10 text-white/70 lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={handleExit}
              className="hidden h-10 items-center gap-2 rounded-full border border-white/10 px-4 text-xs text-white/60 transition-colors hover:border-[#D4AF37]/40 hover:text-[#F7E7B4] xl:inline-flex"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Storefront
            </button>
            <div className="min-w-0">
              <p className="truncate font-display text-sm text-white sm:text-base">{activeMeta.title}</p>
              <p className="truncate font-mono text-[9px] uppercase tracking-[0.2em] text-white/35 sm:text-[10px]">{activeMeta.legacy}</p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {readOnly ? (
              <>
                <span className="hidden items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-sky-300/80 lg:inline-flex">
                  <Eye className="h-3 w-3" aria-hidden="true" />
                  Read-only view
                </span>
                <button
                  type="button"
                  onClick={onLogin}
                  aria-label="Owner login"
                  title="Owner login"
                  className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border border-[#D4AF37]/50 bg-[#D4AF37]/10 px-3.5 text-xs font-semibold text-[#F0C75E] transition-colors hover:bg-[#D4AF37]/20 sm:gap-2 sm:px-4"
                >
                  <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                  Login
                </button>
              </>
            ) : (
              <>
                <span
                  aria-live="polite"
                  className={`hidden text-right font-mono text-[10px] uppercase tracking-[0.16em] lg:inline ${
                    dirty ? 'text-amber-300' : 'text-white/35'
                  }`}
                >
                  {dirty
                    ? 'Unsaved changes'
                    : lastSavedAt
                      ? `Saved ${new Date(lastSavedAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}`
                      : 'Books saved'}
                </span>
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={!dirty}
                  aria-label={dirty ? 'Save books' : 'Books saved'}
                  title={dirty ? 'Save books (Ctrl+S)' : 'All changes saved'}
                  className={`inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition-all sm:gap-2 sm:px-4 ${
                    dirty
                      ? 'bg-gradient-to-r from-[#F0C75E] via-[#D4AF37] to-[#B8860B] text-[#141002] shadow-gold hover:brightness-110'
                      : 'cursor-default border border-emerald-400/25 bg-emerald-400/5 text-emerald-300/85'
                  }`}
                >
                  {dirty ? (
                    <Save className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  {dirty ? 'Save' : 'Saved'}
                </button>
                <button
                  type="button"
                  onClick={handleLock}
                  aria-label="Lock workspace"
                  title="Lock workspace"
                  className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-white/10 text-white/55 transition-colors hover:border-[#D4AF37]/50 hover:text-[#F0C75E]"
                >
                  <LockKeyhole className="h-4 w-4" aria-hidden="true" />
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => {
                setPaletteOpen(true);
                setPaletteQuery('');
              }}
              className="inline-flex h-10 items-center gap-2.5 rounded-full border border-white/10 bg-white/[0.03] px-3 text-xs text-white/50 transition-colors hover:border-[#D4AF37]/40 hover:text-white sm:px-4"
              aria-label="Open command palette"
            >
              <Search className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden md:inline">Jump to module or action…</span>
              <kbd className="ml-1 hidden items-center gap-0.5 rounded border border-white/10 bg-black/30 px-1.5 py-0.5 font-mono text-[9px] text-white/45 md:inline-flex">
                <Command className="h-2.5 w-2.5" aria-hidden="true" />K
              </kbd>
            </button>
            <div className="hidden items-center gap-2 rounded-full border border-[#D4AF37]/25 bg-[#D4AF37]/5 px-3.5 py-2 font-mono text-[10px] uppercase tracking-[0.16em] text-[#F0C75E] xl:inline-flex">
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              {COMPANY.name} · Salem
            </div>
          </div>
        </header>

        <main id="workspace-main" className="flex-1 overflow-y-auto px-4 py-5 sm:px-6 sm:py-6 lg:px-8 lg:py-8">
          <div className="mx-auto w-full max-w-7xl">
            {readOnly && (
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sky-400/20 bg-sky-400/[0.04] px-4 py-3">
                <p className="flex min-w-0 items-start gap-2.5 text-xs leading-relaxed text-white/60 sm:items-center">
                  <Eye className="mt-0.5 h-4 w-4 shrink-0 text-sky-300/80 sm:mt-0" aria-hidden="true" />
                  <span>
                    <span className="text-white/85">Read-only view.</span> Everyone can browse the shared books on any
                    device. Owner login is required to add, edit or save entries.
                  </span>
                </p>
                <button
                  type="button"
                  onClick={onLogin}
                  className="inline-flex shrink-0 items-center gap-2 rounded-full border border-[#D4AF37]/50 bg-[#D4AF37]/10 px-4 py-2 text-xs font-semibold text-[#F0C75E] transition-colors hover:bg-[#D4AF37]/20"
                >
                  <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                  Owner login
                </button>
              </div>
            )}
            <ReadOnlyProvider value={readOnly}>
            {view.module === 'dashboard' && <Dashboard key={view.stamp} db={db} onNavigate={navigate} />}
            {view.module === 'parties' && (
              <Parties key={view.stamp} db={db} actions={actions} createSignal={createSignal} onToast={showToast} />
            )}
            {view.module === 'items' && (
              <Items key={view.stamp} db={db} actions={actions} createSignal={createSignal} onToast={showToast} />
            )}
            {view.module === 'sales' && (
              <Sales key={view.stamp} db={db} actions={actions} createSignal={createSignal} onToast={showToast} />
            )}
            {view.module === 'purchases' && (
              <Purchases key={view.stamp} db={db} actions={actions} createSignal={createSignal} onToast={showToast} />
            )}
            {view.module === 'receipts' && (
              <MoneyBook key={view.stamp} kind="Receipt" db={db} actions={actions} createSignal={createSignal} onToast={showToast} />
            )}
            {view.module === 'payments' && (
              <MoneyBook key={view.stamp} kind="Payment" db={db} actions={actions} createSignal={createSignal} onToast={showToast} />
            )}
            {view.module === 'challans' && (
              <Challans key={view.stamp} db={db} actions={actions} createSignal={createSignal} onToast={showToast} />
            )}
            {view.module === 'rates' && <RateList key={view.stamp} db={db} />}
            {view.module === 'reports' && <Reports key={view.stamp} db={db} onToast={showToast} />}
            {view.module === 'utilities' && (
              <Utilities key={view.stamp} db={db} dirty={dirty} actions={actions} onToast={showToast} />
            )}
            </ReadOnlyProvider>
          </div>
        </main>
      </div>

      {/* Command palette */}
      {paletteOpen && (
        <div
          className="fixed inset-0 z-[130] flex items-start justify-center bg-black/70 px-4 pt-24 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Command palette"
          onMouseDown={event => {
            if (event.target === event.currentTarget) setPaletteOpen(false);
          }}
        >
          <div className="w-full max-w-xl overflow-hidden rounded-2xl border border-white/10 bg-[#0b0e18] shadow-2xl">
            <div className="flex items-center gap-3 border-b border-white/10 px-4">
              <Search className="h-4 w-4 shrink-0 text-white/35" aria-hidden="true" />
              <input
                ref={paletteInputRef}
                value={paletteQuery}
                onChange={event => setPaletteQuery(event.target.value)}
                onKeyDown={event => {
                  if (event.key === 'Enter' && filteredCommands[0]) {
                    const cmd = filteredCommands[0];
                    navigate(cmd.module, { create: cmd.create });
                  }
                }}
                placeholder="Search modules and actions — F7, sales, receipt…"
                className="h-14 flex-1 bg-transparent text-sm text-white placeholder:text-white/30 focus:outline-none"
                aria-label="Search commands"
              />
              <kbd className="rounded border border-white/10 px-1.5 py-0.5 font-mono text-[9px] text-white/35">Esc</kbd>
            </div>
            <ul className="max-h-80 overflow-y-auto p-2">
              {filteredCommands.length === 0 && (
                <li className="px-3 py-6 text-center text-sm text-white/40">No matching module or action.</li>
              )}
              {filteredCommands.map((cmd, index) => (
                <li key={cmd.id}>
                  <button
                    type="button"
                    onClick={() => navigate(cmd.module, { create: cmd.create })}
                    className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition-colors ${
                      index === 0 ? 'bg-[#D4AF37]/10 text-[#F7E7B4]' : 'text-white/75 hover:bg-white/[0.04]'
                    }`}
                  >
                    <span>{cmd.label}</span>
                    <span className="shrink-0 font-mono text-[10px] uppercase tracking-[0.14em] text-white/35">{cmd.hint}</span>
                  </button>
                </li>
              ))}
            </ul>
            <div className="flex items-center justify-between border-t border-white/10 px-4 py-2.5 font-mono text-[10px] uppercase tracking-[0.16em] text-white/30">
              <span>{LEGACY_SHORTCUTS.length} legacy keys mapped</span>
              <span>Enter to open</span>
            </div>
          </div>
        </div>
      )}

      {/* Toast */}
      <div className="pointer-events-none fixed inset-x-0 bottom-6 z-[140] flex justify-center px-6" aria-live="polite" role="status">
        {toast && (
          <div
            key={toast.id}
            className="animate-toast max-w-[92vw] rounded-2xl border border-[#D4AF37]/40 bg-[#0b0e18]/95 px-5 py-3 text-center text-sm text-[#F7E7B4] shadow-gold backdrop-blur-xl sm:rounded-full"
          >
            {toast.message}
          </div>
        )}
      </div>
    </div>
  );
}
