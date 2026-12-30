import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Eye, EyeOff, LockKeyhole, ShieldCheck } from 'lucide-react';
import { markUnlocked, verifyPassword } from '../lib/auth';
import { verifyCloudPassword } from '../lib/cloud';
import { COMPANY } from '../data/site';

interface WorkspaceGateProps {
  onUnlocked: () => void;
  onCancel: () => void;
}

const MAX_ATTEMPTS = 5;
const COOLDOWN_MS = 30_000;

export default function WorkspaceGate({ onUnlocked, onCancel }: WorkspaceGateProps) {
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [attempts, setAttempts] = useState(0);
  const [cooldownUntil, setCooldownUntil] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const remainingMs = Math.max(0, cooldownUntil - now);
  const lockedOut = remainingMs > 0;

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!cooldownUntil) return undefined;
    const timer = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(timer);
  }, [cooldownUntil]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', handleKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [onCancel]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy || lockedOut) return;
    if (!password) {
      setError('Enter the owner password to continue.');
      inputRef.current?.focus();
      return;
    }
    setBusy(true);
    try {
      const cloud = await verifyCloudPassword(password);
      const ok = cloud.available ? cloud.ok : await verifyPassword(password);
      if (ok) {
        markUnlocked(password);
        onUnlocked();
        return;
      }
      const next = attempts + 1;
      if (next >= MAX_ATTEMPTS) {
        setAttempts(0);
        setCooldownUntil(Date.now() + COOLDOWN_MS);
        setNow(Date.now());
        setError(`Too many wrong attempts. Try again in ${Math.ceil(COOLDOWN_MS / 1000)}s.`);
      } else {
        setAttempts(next);
        setError(`Wrong password. ${MAX_ATTEMPTS - next} attempt${MAX_ATTEMPTS - next === 1 ? '' : 's'} left.`);
      }
      setPassword('');
      inputRef.current?.focus();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[160] flex items-center justify-center overflow-y-auto bg-black/80 px-4 py-6 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gate-title"
      onMouseDown={event => {
        if (event.target === event.currentTarget) onCancel();
      }}
    >
      <div className="my-auto w-full max-w-md rounded-2xl border border-[#D4AF37]/25 bg-[#0b0e18] shadow-gold">
        <div className="border-b border-white/10 px-5 py-5 sm:px-6">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-[#D4AF37]/30 bg-[#D4AF37]/10 text-[#F0C75E]">
                <LockKeyhole className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <p className="font-mono text-[9px] uppercase tracking-[0.22em] text-[#F0C75E]/80">Owner access</p>
                <h2 id="gate-title" className="font-display text-xl text-white">
                  Owner login
                </h2>
              </div>
            </div>
            <span className="hidden shrink-0 items-center gap-1.5 rounded-full border border-emerald-400/25 bg-emerald-400/5 px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.14em] text-emerald-300/80 sm:inline-flex">
              <ShieldCheck className="h-3 w-3" aria-hidden="true" />
              Locked
            </span>
          </div>
          <p className="mt-4 text-sm leading-relaxed text-white/55">
            Everyone can view the {COMPANY.name} books read-only. Enter the owner password to add, edit or save
            entries in the billing desk.</p>
        </div>

        <form onSubmit={handleSubmit} className="px-5 py-5 sm:px-6">
          <label htmlFor="owner-password" className="mb-1.5 block font-mono text-[10px] uppercase tracking-[0.18em] text-white/45">
            Owner password
          </label>
          <div className="relative">
            <input
              ref={inputRef}
              id="owner-password"
              type={show ? 'text' : 'password'}
              value={password}
              onChange={event => {
                setPassword(event.target.value);
                if (error && !lockedOut) setError('');
              }}
              autoComplete="current-password"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              disabled={lockedOut}
              placeholder="Enter password"
              aria-invalid={Boolean(error)}
              aria-describedby={error ? 'gate-error' : undefined}
              className="field-input pr-12 disabled:cursor-not-allowed disabled:opacity-50"
            />
            <button
              type="button"
              onClick={() => setShow(prev => !prev)}
              className="absolute right-1.5 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full text-white/45 transition-colors hover:text-[#F0C75E]"
              aria-label={show ? 'Hide password' : 'Show password'}
              tabIndex={-1}
            >
              {show ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
            </button>
          </div>

          {error && (
            <p id="gate-error" role="alert" className="mt-2.5 text-xs leading-relaxed text-rose-300">
              {lockedOut ? `Too many wrong attempts. Try again in ${Math.ceil(remainingMs / 1000)}s.` : error}
            </p>
          )}

          <div className="mt-5 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
            <button type="button" onClick={onCancel} className="btn-ghost justify-center px-5 py-2.5 text-xs">
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy || lockedOut}
              className="btn-gold justify-center px-5 py-2.5 text-xs disabled:cursor-not-allowed disabled:opacity-45"
            >
              <LockKeyhole className="h-3.5 w-3.5" aria-hidden="true" />
              {busy ? 'Checking…' : lockedOut ? `Locked (${Math.ceil(remainingMs / 1000)}s)` : 'Login as owner'}
            </button>
          </div>

          <p className="mt-4 border-t border-white/5 pt-3.5 text-[11px] leading-relaxed text-white/35">
            Owner login lasts for this browser tab and expires after 30 minutes idle or when you press Lock.
          </p>
        </form>
      </div>
    </div>
  );
}
