// Client helpers for the shared cloud books (Vercel serverless API at /api/workspace).
// On hosts without the API (plain static mirrors), every call resolves unavailable
// and the workspace falls back to this browser's local books and password.

import type { ErpDb } from './erp';

const ENDPOINT = '/api/workspace';

// Mirror of the server's "custom password active" flag, filled by the books fetch.
let cachedCustomPassword: boolean | null = null;

const parseJson = async <T,>(res: Response): Promise<T | null> => {
  try {
    const type = res.headers.get('content-type') || '';
    if (!type.includes('application/json')) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
};

export const getCachedCustomPassword = (): boolean | null => cachedCustomPassword;

export const fetchCloudBooks = async (): Promise<{ available: boolean; books: ErpDb | null }> => {
  try {
    const res = await fetch(`${ENDPOINT}?t=${Date.now()}`, { headers: { Accept: 'application/json' } });
    const data = await parseJson<{ books?: ErpDb | null; passwordCustom?: boolean }>(res);
    if (!res.ok || !data) return { available: false, books: null };
    if (typeof data.passwordCustom === 'boolean') cachedCustomPassword = data.passwordCustom;
    return { available: true, books: data.books ?? null };
  } catch {
    return { available: false, books: null };
  }
};

export const fetchCloudAuthStatus = async (): Promise<{ available: boolean; custom: boolean }> => {
  try {
    const res = await fetch(`${ENDPOINT}?t=${Date.now()}`, { headers: { Accept: 'application/json' } });
    const data = await parseJson<{ passwordCustom?: boolean }>(res);
    if (!res.ok || !data || typeof data.passwordCustom !== 'boolean') {
      return { available: false, custom: false };
    }
    cachedCustomPassword = data.passwordCustom;
    return { available: true, custom: data.passwordCustom };
  } catch {
    return { available: false, custom: false };
  }
};

export const verifyCloudPassword = async (
  password: string,
): Promise<{ available: boolean; ok: boolean }> => {
  try {
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ action: 'verify', password }),
    });
    const data = await parseJson<{ ok?: boolean }>(res);
    if (!res.ok && res.status !== 401) return { available: false, ok: false };
    if (!data) return { available: false, ok: false };
    return { available: true, ok: res.ok && data.ok === true };
  } catch {
    return { available: false, ok: false };
  }
};

export const saveCloudBooks = async (
  books: ErpDb,
  password: string,
): Promise<{ available: boolean; ok: boolean; error?: string }> => {
  try {
    const res = await fetch(ENDPOINT, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ password, books }),
    });
    const data = await parseJson<{ ok?: boolean; error?: string }>(res);
    if (!data) return { available: false, ok: false };
    if (res.status === 401) return { available: true, ok: false, error: data.error || 'Owner login expired.' };
    if (!res.ok) return { available: true, ok: false, error: data.error || 'Cloud save failed.' };
    return { available: true, ok: data.ok === true };
  } catch {
    return { available: false, ok: false };
  }
};

export const changeCloudPassword = async (
  currentPassword: string,
  newPassword: string,
): Promise<{ available: boolean; ok: boolean; error?: string }> => {
  try {
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ action: 'password', password: currentPassword, newPassword }),
    });
    const data = await parseJson<{ ok?: boolean; error?: string }>(res);
    if (!data) return { available: false, ok: false };
    if (!res.ok) return { available: true, ok: false, error: data.error || 'Could not update password.' };
    cachedCustomPassword = true;
    return { available: true, ok: data.ok === true };
  } catch {
    return { available: false, ok: false };
  }
};

export const resetCloudPassword = async (
  currentPassword: string,
): Promise<{ available: boolean; ok: boolean; error?: string }> => {
  try {
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ action: 'reset-password', password: currentPassword }),
    });
    const data = await parseJson<{ ok?: boolean; error?: string }>(res);
    if (!data) return { available: false, ok: false };
    if (!res.ok) return { available: true, ok: false, error: data.error || 'Could not reset password.' };
    cachedCustomPassword = false;
    return { available: true, ok: data.ok === true };
  } catch {
    return { available: false, ok: false };
  }
};
