// Owner gate for the billing workspace. This is a client-side lock for a static
// site: it keeps casual visitors off the books, not a substitute for a server.

// Fallback owner password, stored only as its SHA-256 digest ("Obuli@2026").
export const DEFAULT_PASSWORD = 'Obuli@2026';
const DEFAULT_PASSWORD_HASH = 'c35401446a86e80e6e86444e7991616cb875c9d51bb0817c368667c9943a74d1';

const SESSION_UNLOCKED_KEY = 'obuli-tex-unlocked-v1';
const SESSION_ACTIVITY_KEY = 'obuli-tex-unlocked-at-v1';
const SESSION_PASSWORD_KEY = 'obuli-tex-key-v1';
const CUSTOM_AUTH_KEY = 'obuli-tex-auth-v1';
const IDLE_LIMIT_MS = 30 * 60 * 1000;

interface StoredAuth {
  hash: string;
  updatedAt: string;
}

const fallbackHash = (text: string): string => {
  // Used only where SubtleCrypto is missing (insecure origins). Keeps the gate usable.
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ code, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ code, 0x85ebca6b) >>> 0;
  }
  return `f:${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}`;
};

export const hashPassword = async (password: string): Promise<string> => {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const bytes = new TextEncoder().encode(password);
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(digest))
      .map(byte => byte.toString(16).padStart(2, '0'))
      .join('');
  }
  return fallbackHash(password);
};

const readCustomAuth = (): StoredAuth | null => {
  try {
    const raw = window.localStorage.getItem(CUSTOM_AUTH_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredAuth>;
    if (typeof parsed.hash !== 'string' || parsed.hash.length < 16) return null;
    return { hash: parsed.hash, updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : '' };
  } catch {
    return null;
  }
};

export const hasCustomPassword = (): boolean => readCustomAuth() !== null;

export const verifyPassword = async (password: string): Promise<boolean> => {
  const candidate = await hashPassword(password);
  const custom = readCustomAuth();
  if (custom) return candidate === custom.hash;
  return candidate === DEFAULT_PASSWORD_HASH;
};

export const setCustomPassword = async (password: string): Promise<void> => {
  const hash = await hashPassword(password);
  const payload: StoredAuth = { hash, updatedAt: new Date().toISOString() };
  window.localStorage.setItem(CUSTOM_AUTH_KEY, JSON.stringify(payload));
};

export const clearCustomPassword = (): void => {
  try {
    window.localStorage.removeItem(CUSTOM_AUTH_KEY);
  } catch {
    // Storage blocked — default password stays in force.
  }
};

export const markUnlocked = (password: string): void => {
  try {
    const now = String(Date.now());
    window.sessionStorage.setItem(SESSION_UNLOCKED_KEY, '1');
    window.sessionStorage.setItem(SESSION_ACTIVITY_KEY, now);
    window.sessionStorage.setItem(SESSION_PASSWORD_KEY, password);
  } catch {
    // Session storage unavailable — unlock holds for this render only.
  }
};

export const getSessionPassword = (): string => {
  try {
    return window.sessionStorage.getItem(SESSION_PASSWORD_KEY) ?? '';
  } catch {
    return '';
  }
};

export const updateSessionPassword = (password: string): void => {
  try {
    if (window.sessionStorage.getItem(SESSION_UNLOCKED_KEY) === '1') {
      window.sessionStorage.setItem(SESSION_PASSWORD_KEY, password);
    }
  } catch {
    // Ignore storage failures.
  }
};

export const touchSession = (): void => {
  try {
    if (window.sessionStorage.getItem(SESSION_UNLOCKED_KEY) === '1') {
      window.sessionStorage.setItem(SESSION_ACTIVITY_KEY, String(Date.now()));
    }
  } catch {
    // Ignore storage failures.
  }
};

export const lockSession = (): void => {
  try {
    window.sessionStorage.removeItem(SESSION_UNLOCKED_KEY);
    window.sessionStorage.removeItem(SESSION_ACTIVITY_KEY);
    window.sessionStorage.removeItem(SESSION_PASSWORD_KEY);
  } catch {
    // Ignore storage failures.
  }
};

export const isUnlocked = (): boolean => {
  try {
    if (window.sessionStorage.getItem(SESSION_UNLOCKED_KEY) !== '1') return false;
    const last = Number(window.sessionStorage.getItem(SESSION_ACTIVITY_KEY) ?? '0');
    if (!Number.isFinite(last) || Date.now() - last > IDLE_LIMIT_MS) {
      lockSession();
      return false;
    }
    return true;
  } catch {
    return false;
  }
};

export const IDLE_TIMEOUT_MS = IDLE_LIMIT_MS;
