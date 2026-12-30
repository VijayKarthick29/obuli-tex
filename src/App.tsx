import { useCallback, useEffect, useRef, useState } from 'react';
import type { BasketItem } from './types';
import { fabricById } from './data/fabrics';
import { clampMeters } from './lib/invoice';
import Navbar from './components/Navbar';
import Hero from './sections/Hero';
import Marquee from './sections/Marquee';
import Collections from './sections/Collections';
import Craft from './sections/Craft';
import InvoiceBuilder from './sections/InvoiceBuilder';
import Suite from './sections/Suite';
import Testimonials from './sections/Testimonials';
import Footer from './sections/Footer';
import Workspace from './components/workspace/Workspace';
import WorkspaceGate from './components/WorkspaceGate';
import type { WorkspaceModule } from './components/workspace/nav';
import { isUnlocked, lockSession, touchSession } from './lib/auth';

export default function App() {
  const [basket, setBasket] = useState<BasketItem[]>([]);
  const [workspace, setWorkspace] = useState<{ open: boolean; module: WorkspaceModule }>({
    open: false,
    module: 'dashboard',
  });
  const [gateOpen, setGateOpen] = useState(false);
  const [ownerUnlocked, setOwnerUnlocked] = useState<boolean>(() => isUnlocked());
  const [toast, setToast] = useState<{ id: number; message: string } | null>(null);
  const toastTimer = useRef<number | null>(null);

  // Everyone can open the workspace read-only; editing needs the owner login.
  const openWorkspace = useCallback((module: WorkspaceModule = 'dashboard') => {
    setWorkspace({ open: true, module });
  }, []);

  const exitWorkspace = useCallback(() => {
    setWorkspace(prev => ({ ...prev, open: false }));
  }, []);

  const lockWorkspace = useCallback(() => {
    lockSession();
    setOwnerUnlocked(false);
    setGateOpen(false);
    setWorkspace(prev => ({ ...prev, open: true }));
  }, []);

  const showToast = useCallback((message: string) => {
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    setToast({ id: Date.now(), message });
    toastTimer.current = window.setTimeout(() => {
      setToast(null);
      toastTimer.current = null;
    }, 2600);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    };
  }, []);

  // Keep the owner session alive while unlocked; drop back to read-only after 30 minutes idle.
  useEffect(() => {
    if (!workspace.open) return undefined;
    let lastTouch = 0;
    const recordActivity = () => {
      const now = Date.now();
      if (now - lastTouch < 5_000) return;
      lastTouch = now;
      touchSession();
    };
    const events: Array<keyof WindowEventMap> = ['pointerdown', 'keydown', 'scroll', 'touchstart'];
    if (ownerUnlocked) {
      for (const name of events) window.addEventListener(name, recordActivity, { passive: true });
      touchSession();
    }
    const timer = window.setInterval(() => {
      if (ownerUnlocked && !isUnlocked()) {
        lockSession();
        setOwnerUnlocked(false);
        showToast('Owner session locked after 30 minutes idle — now read-only');
      }
    }, 15_000);
    return () => {
      for (const name of events) window.removeEventListener(name, recordActivity);
      window.clearInterval(timer);
    };
  }, [workspace.open, ownerUnlocked, showToast]);

  const addToBasket = useCallback(
    (fabricId: string, meters: number) => {
      const fabric = fabricById(fabricId);
      if (!fabric) return;
      const amount = clampMeters(meters);
      setBasket(previous => {
        const existing = previous.find(item => item.fabricId === fabricId);
        if (existing) {
          return previous.map(item =>
            item.fabricId === fabricId ? { ...item, meters: clampMeters(item.meters + amount) } : item,
          );
        }
        return [...previous, { fabricId, meters: amount }];
      });
      showToast(`${fabric.name} — ${amount} m added to the ledger`);
    },
    [showToast],
  );

  const setMeters = useCallback((fabricId: string, meters: number) => {
    setBasket(previous =>
      previous.map(item => (item.fabricId === fabricId ? { ...item, meters: clampMeters(meters) } : item)),
    );
  }, []);

  const removeFromBasket = useCallback(
    (fabricId: string) => {
      const fabric = fabricById(fabricId);
      setBasket(previous => previous.filter(item => item.fabricId !== fabricId));
      if (fabric) showToast(`${fabric.name} removed from the ledger`);
    },
    [showToast],
  );

  const clearBasket = useCallback(() => {
    setBasket([]);
    showToast('Ledger cleared');
  }, [showToast]);

  const metersInLedger = basket.reduce((sum, item) => sum + item.meters, 0);

  return (
    <div className="relative min-h-screen bg-[#070910] text-slate-100">
      <a
        href="#collections"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[200] focus:rounded-full focus:bg-[#D4AF37] focus:px-5 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-[#141002]"
      >
        Skip to collections
      </a>

      <Navbar metersInLedger={metersInLedger} onOpenWorkspace={openWorkspace} />

      <main>
        <Hero />
        <Marquee />
        <Collections onAdd={addToBasket} />
        <Craft />
        <InvoiceBuilder
          basket={basket}
          onAdd={addToBasket}
          onSetMeters={setMeters}
          onRemove={removeFromBasket}
          onClear={clearBasket}
          onToast={showToast}
        />
        <Suite onOpenWorkspace={openWorkspace} />
        <Testimonials />
      </main>

      <Footer />

      {workspace.open && (
        <Workspace
          onExit={exitWorkspace}
          onLock={lockWorkspace}
          onLogin={() => setGateOpen(true)}
          locked={!ownerUnlocked}
          initialModule={workspace.module}
        />
      )}

      {gateOpen && (
        <WorkspaceGate
          onUnlocked={() => {
            setGateOpen(false);
            setOwnerUnlocked(true);
          }}
          onCancel={() => setGateOpen(false)}
        />
      )}

      <div
        className="pointer-events-none fixed inset-x-0 bottom-6 z-[130] flex justify-center px-6"
        aria-live="polite"
        role="status"
      >
        {toast && (
          <div
            key={toast.id}
            className="animate-toast rounded-full border border-[#D4AF37]/40 bg-[#0b0e18]/95 px-5 py-3 text-sm text-[#F7E7B4] shadow-gold backdrop-blur-xl"
          >
            {toast.message}
          </div>
        )}
      </div>
    </div>
  );
}
