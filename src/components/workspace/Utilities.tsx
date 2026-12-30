import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Database, Download, KeyRound, RotateCcw, Save, ShieldCheck, Trash2, Undo2, Upload } from 'lucide-react';
import type { ErpDb } from '../../lib/erp';
import { downloadJson } from '../../lib/erp';
import type { ErpActions } from '../../hooks/useErp';
import {
  DEFAULT_PASSWORD,
  clearCustomPassword,
  getSessionPassword,
  hasCustomPassword,
  setCustomPassword,
  updateSessionPassword,
} from '../../lib/auth';
import {
  changeCloudPassword,
  fetchCloudAuthStatus,
  getCachedCustomPassword,
  resetCloudPassword,
} from '../../lib/cloud';
import { COMPANY } from '../../data/site';
import { EXTRA_LEGACY_KEYS, LEGACY_SHORTCUTS } from './nav';
import { PageHeader } from './shared';
import { useReadOnly } from './readOnly';

interface UtilitiesProps {
  db: ErpDb;
  dirty: boolean;
  actions: Pick<ErpActions, 'importDb' | 'resetDemo' | 'clearAll' | 'saveBooks' | 'discardChanges'>;
  onToast: (message: string) => void;
}

export default function Utilities({ db, dirty, actions, onToast }: UtilitiesProps) {
  const readOnly = useReadOnly();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [customPw, setCustomPw] = useState(() => {
    const cached = getCachedCustomPassword();
    return cached !== null ? cached : hasCustomPassword();
  });
  const [cloudPw, setCloudPw] = useState(() => getCachedCustomPassword() !== null);
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [pwError, setPwError] = useState('');
  const [pwBusy, setPwBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetchCloudAuthStatus().then(status => {
      if (cancelled || !status.available) return;
      setCloudPw(true);
      setCustomPw(status.custom);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const handlePasswordUpdate = async (event: FormEvent) => {
    event.preventDefault();
    if (pwBusy || readOnly) return;
    if (newPw.length < 6) {
      setPwError('Password needs at least 6 characters.');
      return;
    }
    if (newPw !== confirmPw) {
      setPwError('The two passwords do not match.');
      return;
    }
    setPwBusy(true);
    setPwError('');
    try {
      const cloud = await changeCloudPassword(getSessionPassword(), newPw);
      if (cloud.available) {
        if (!cloud.ok) {
          setPwError(cloud.error || 'Could not update the owner password.');
          return;
        }
        updateSessionPassword(newPw);
      } else {
        await setCustomPassword(newPw);
      }
      setCustomPw(true);
      setNewPw('');
      setConfirmPw('');
      onToast('Owner password updated');
    } catch {
      setPwError('Could not save the password.');
    } finally {
      setPwBusy(false);
    }
  };

  const resetPassword = async () => {
    if (readOnly) return;
    if (!window.confirm('Reset the owner password to the default password?')) return;
    setPwBusy(true);
    setPwError('');
    try {
      const cloud = await resetCloudPassword(getSessionPassword());
      if (cloud.available) {
        if (!cloud.ok) {
          setPwError(cloud.error || 'Could not reset the owner password.');
          return;
        }
        updateSessionPassword(DEFAULT_PASSWORD);
      } else {
        clearCustomPassword();
      }
      setCustomPw(false);
      setNewPw('');
      setConfirmPw('');
      onToast('Password reset to default');
    } finally {
      setPwBusy(false);
    }
  };

  const counts = [
    { label: 'Parties', value: db.parties.length },
    { label: 'Items', value: db.items.length },
    { label: 'Sales invoices', value: db.sales.length },
    { label: 'Purchases', value: db.purchases.length },
    { label: 'Receipts & payments', value: db.entries.length },
    { label: 'Challans', value: db.challans.length },
  ];

  const backup = () => {
    const stamp = new Date().toISOString().slice(0, 10);
    downloadJson(`obuli-tex-backup-${stamp}.json`, db);
    onToast('Backup downloaded (includes unsaved entries)');
  };

  const handleFile = (file: File | undefined) => {
    if (!file || readOnly) return;
    setBusy(true);
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const ok = actions.importDb(text);
      setBusy(false);
      if (ok) onToast('Backup loaded — press Save to keep it');
      else onToast('That file is not a valid Obuli Tex backup.');
      if (fileRef.current) fileRef.current.value = '';
    };
    reader.onerror = () => {
      setBusy(false);
      onToast('Could not read that file.');
    };
    reader.readAsText(file);
  };

  const loadDemo = () => {
    if (readOnly) return;
    if (!window.confirm('Replace the current working books with the demo ledger? Nothing is saved until you press Save.')) return;
    actions.resetDemo();
    onToast('Demo books loaded — press Save to keep them');
  };

  const clearBooks = () => {
    if (readOnly) return;
    if (!window.confirm('Clear all parties, items and transactions from the working books? Nothing is saved until you press Save.')) return;
    actions.clearAll();
    onToast('Working books cleared — press Save to keep it');
  };

  const saveNow = async () => {
    if (readOnly) return;
    const result = await actions.saveBooks();
    onToast(result.message);
  };

  const revert = () => {
    if (readOnly) return;
    if (!window.confirm('Discard unsaved changes and reload the last saved books?')) return;
    actions.discardChanges();
    onToast('Unsaved changes discarded');
  };

  return (
    <div>
      <PageHeader title="Utilities & Backup" subtitle="Legacy Utilities · Control Settings / Tally Export" />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <section className="panel min-w-0 p-5 sm:p-6">
          <div className="mb-4 flex items-center gap-2">
            <Database className="h-4 w-4 text-[#D4AF37]" aria-hidden="true" />
            <h3 className="font-display text-lg text-white">Books &amp; storage</h3>
          </div>
          <p className="mb-4 text-sm leading-relaxed text-white/50">
            Entries are held in this tab as unsaved work. Press <span className="text-white/80">Save</span> (top bar or{' '}
            <kbd className="rounded border border-white/15 bg-black/30 px-1.5 py-0.5 font-mono text-[10px] text-[#F0C75E]">Ctrl+S</kbd>)
            to publish the books to the shared ledger — everyone, on any PC or mobile, then sees the saved books
            read-only. Leaving without saving discards the unsaved entries.
          </p>

          <div className="mb-5 flex flex-wrap items-center gap-2 rounded-xl border border-white/10 bg-white/[0.02] px-3.5 py-3 text-xs">
            <span
              className={`h-2 w-2 shrink-0 rounded-full ${readOnly ? 'bg-sky-400' : dirty ? 'bg-amber-300' : 'bg-emerald-400'}`}
              aria-hidden="true"
            />
            <span className="text-white/65">
              {readOnly
                ? 'Read-only view — owner login is required to add, edit or save books.'
                : dirty
                  ? 'You have unsaved changes.'
                  : 'All changes are saved and shared.'}
            </span>
          </div>

          <div className="mb-5 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {counts.map(entry => (
              <div key={entry.label} className="rounded-xl border border-white/10 bg-white/[0.02] p-3">
                <p className="font-display text-xl text-white">{entry.value}</p>
                <p className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.16em] text-white/40">{entry.label}</p>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-2.5">
            {!readOnly && (
              <>
                <button
                  type="button"
                  onClick={saveNow}
                  disabled={!dirty}
                  className="btn-gold px-5 py-2.5 text-xs disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Save className="h-3.5 w-3.5" aria-hidden="true" />
                  {dirty ? 'Save books' : 'Books saved'}
                </button>
                <button
                  type="button"
                  onClick={revert}
                  disabled={!dirty}
                  className="btn-ghost px-5 py-2.5 text-xs disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Discard unsaved changes
                </button>
              </>
            )}
            <button type="button" onClick={backup} className="btn-ghost px-5 py-2.5 text-xs">
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Download backup
            </button>
            {!readOnly && (
              <>
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  disabled={busy}
                  className="btn-ghost px-5 py-2.5 text-xs"
                >
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  {busy ? 'Restoring…' : 'Restore backup'}
                </button>
                <input
                  ref={fileRef}
                  type="file"
                  accept="application/json,.json"
                  className="hidden"
                  onChange={event => handleFile(event.target.files?.[0])}
                />
                <button
                  type="button"
                  onClick={loadDemo}
                  className="inline-flex items-center gap-2 rounded-full border border-white/15 px-5 py-2.5 text-xs text-white/75 transition-colors hover:border-[#D4AF37]/50 hover:text-[#F7E7B4]"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  Load demo books
                </button>
                <button
                  type="button"
                  onClick={clearBooks}
                  className="inline-flex items-center gap-2 rounded-full border border-rose-400/30 px-5 py-2.5 text-xs text-rose-300 transition-colors hover:bg-rose-400/10"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Clear all books
                </button>
              </>
            )}
          </div>
        </section>

        <section className="panel min-w-0 p-5 sm:p-6">
          <h3 className="mb-4 font-display text-lg text-white">Company profile</h3>
          <dl className="space-y-3 text-sm">
            <div>
              <dt className="font-mono text-[10px] uppercase tracking-[0.18em] text-white/40">Firm</dt>
              <dd className="mt-0.5 text-white">{COMPANY.name}</dd>
            </div>
            <div>
              <dt className="font-mono text-[10px] uppercase tracking-[0.18em] text-white/40">Address</dt>
              <dd className="mt-0.5 leading-relaxed text-white/70">{COMPANY.addressLines.join(', ')}</dd>
            </div>
            <div>
              <dt className="font-mono text-[10px] uppercase tracking-[0.18em] text-white/40">Phones</dt>
              <dd className="mt-0.5 font-mono text-xs text-white/70">{COMPANY.phones.join(' · ')}</dd>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <dt className="font-mono text-[10px] uppercase tracking-[0.18em] text-white/40">GSTIN</dt>
                <dd className="mt-0.5 font-mono text-xs text-white/70">{COMPANY.gstin}</dd>
              </div>
              <div>
                <dt className="font-mono text-[10px] uppercase tracking-[0.18em] text-white/40">UDYAM</dt>
                <dd className="mt-0.5 font-mono text-xs text-white/70">{COMPANY.udyam}</dd>
              </div>
            </div>
            <div>
              <dt className="font-mono text-[10px] uppercase tracking-[0.18em] text-white/40">Bank</dt>
              <dd className="mt-0.5 text-white/70">
                {COMPANY.bankLine} · A/c {COMPANY.account} · IFSC {COMPANY.ifsc}
              </dd>
            </div>
          </dl>
        </section>

        <section className="panel min-w-0 p-5 sm:p-6 lg:col-span-2">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-[#D4AF37]" aria-hidden="true" />
              <h3 className="font-display text-lg text-white">Owner password</h3>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[10px] uppercase tracking-[0.14em] ${
                customPw
                  ? 'border-emerald-400/25 bg-emerald-400/5 text-emerald-300/85'
                  : 'border-white/10 bg-white/[0.02] text-white/45'
              }`}
            >
              <ShieldCheck className="h-3 w-3" aria-hidden="true" />
              {customPw ? 'Custom password active' : 'Default password active'}
            </span>
          </div>
          <p className="mb-4 max-w-2xl text-sm leading-relaxed text-white/50">
            {readOnly
              ? 'The owner password protects adding, editing and saving the shared books. Sign in as the owner to change it.'
              : cloudPw
                ? 'The password protects editing the shared books on every device. It is checked by the cloud API and stored there only as a hash; visitors can still view the books read-only.'
                : 'The password protects editing the billing workspace on this browser. It is stored as a hash in local storage; the storefront and read-only books stay public. Connect the cloud API to share one owner password across devices.'}
          </p>
          {!readOnly && (
            <>
              <form onSubmit={handlePasswordUpdate} className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
                <div>
                  <label htmlFor="new-owner-pw" className="mb-1.5 block font-mono text-[10px] uppercase tracking-[0.18em] text-white/45">
                    New password
                  </label>
                  <input
                    id="new-owner-pw"
                    type="password"
                    value={newPw}
                    onChange={event => {
                      setNewPw(event.target.value);
                      if (pwError) setPwError('');
                    }}
                    autoComplete="new-password"
                    placeholder="At least 6 characters"
                    className="field-input"
                  />
                </div>
                <div>
                  <label htmlFor="confirm-owner-pw" className="mb-1.5 block font-mono text-[10px] uppercase tracking-[0.18em] text-white/45">
                    Confirm password
                  </label>
                  <input
                    id="confirm-owner-pw"
                    type="password"
                    value={confirmPw}
                    onChange={event => {
                      setConfirmPw(event.target.value);
                      if (pwError) setPwError('');
                    }}
                    autoComplete="new-password"
                    placeholder="Repeat new password"
                    className="field-input"
                  />
                </div>
                <button
                  type="submit"
                  disabled={pwBusy}
                  className="btn-gold justify-center px-5 py-2.5 text-xs disabled:cursor-not-allowed disabled:opacity-45"
                >
                  {pwBusy ? 'Updating…' : 'Update password'}
                </button>
              </form>
              {pwError && (
                <p role="alert" className="mt-2.5 text-xs text-rose-300">
                  {pwError}
                </p>
              )}
              {customPw && (
                <button
                  type="button"
                  onClick={resetPassword}
                  disabled={pwBusy}
                  className="mt-3 text-xs text-white/45 underline decoration-white/20 underline-offset-4 transition-colors hover:text-[#F7E7B4] disabled:opacity-40"
                >
                  Reset to default password
                </button>
              )}
            </>
          )}
        </section>

        <section className="panel min-w-0 p-5 sm:p-6 lg:col-span-2">
          <h3 className="mb-1 font-display text-lg text-white">Legacy shortcut map</h3>
          <p className="mb-4 text-xs text-white/45">
            Fin 2.7 key habits still work inside the workspace. Ctrl+S saves the books, Ctrl+K opens the command palette.
          </p>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {LEGACY_SHORTCUTS.map(entry => (
              <div key={entry.keys} className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.02] px-3.5 py-2.5">
                <span className="text-xs text-white/70">{entry.label}</span>
                <kbd className="shrink-0 rounded border border-white/10 bg-black/30 px-2 py-0.5 font-mono text-[10px] text-[#F0C75E]">
                  {entry.keys}
                </kbd>
              </div>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 font-mono text-[10px] uppercase tracking-[0.12em] text-white/30">
            {EXTRA_LEGACY_KEYS.map(key => (
              <span key={key}>{key}</span>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
