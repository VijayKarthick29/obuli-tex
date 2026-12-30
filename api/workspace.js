// Cloud books for the Obuli Tex workspace.
// GET  /api/workspace            -> public read of the shared books
// POST /api/workspace {action}   -> verify | password | reset-password (owner only)
// PUT  /api/workspace {books}    -> save shared books (owner only)
// Storage: data/books.json and data/auth.json in this GitHub repository.

import { createHash } from 'node:crypto';

const REPO = process.env.GITHUB_DATA_REPO || 'VijayKarthick29/obuli-tex';
const BRANCH = process.env.GITHUB_DATA_BRANCH || 'main';
const TOKEN = process.env.GITHUB_DATA_TOKEN || '';
const DEFAULT_HASH = 'c35401446a86e80e6e86444e7991616cb875c9d51bb0817c368667c9943a74d1';
const BOOKS_PATH = 'data/books.json';
const AUTH_PATH = 'data/auth.json';

const sha256 = text => createHash('sha256').update(String(text)).digest('hex');

const gh = async (path, options = {}) => {
  const res = await fetch(`https://api.github.com/repos/${REPO}/contents/${path}`, {
    ...options,
    headers: {
      Accept: 'application/vnd.github+json',
      'User-Agent': 'obuli-tex-workspace',
      ...(TOKEN ? { Authorization: `token ${TOKEN}` } : {}),
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(options.headers || {}),
    },
  });
  return res;
};

const readJson = async path => {
  try {
    if (TOKEN) {
      const res = await gh(`${path}?ref=${encodeURIComponent(BRANCH)}`);
      if (res.status === 404) return null;
      if (!res.ok) return null;
      const payload = await res.json();
      if (!payload || typeof payload.content !== 'string') return null;
      return JSON.parse(Buffer.from(payload.content, 'base64').toString('utf8'));
    }
    const res = await fetch(
      `https://raw.githubusercontent.com/${REPO}/${encodeURIComponent(BRANCH)}/${path}?t=${Date.now()}`,
      { headers: { 'User-Agent': 'obuli-tex-workspace' } },
    );
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
};

const readFile = async path => {
  try {
    if (!TOKEN) return null;
    const res = await gh(`${path}?ref=${encodeURIComponent(BRANCH)}`);
    if (!res.ok) return null;
    const payload = await res.json();
    if (!payload || typeof payload.content !== 'string') return null;
    return { sha: payload.sha, json: JSON.parse(Buffer.from(payload.content, 'base64').toString('utf8')) };
  } catch {
    return null;
  }
};

const writeJson = async (path, data, message) => {
  if (!TOKEN) return { ok: false, reason: 'Server storage is not configured.' };
  const existing = await readFile(path);
  const body = {
    message,
    content: Buffer.from(`${JSON.stringify(data, null, 2)}\n`, 'utf8').toString('base64'),
    branch: BRANCH,
    ...(existing?.sha ? { sha: existing.sha } : {}),
  };
  const res = await gh(path, { method: 'PUT', body: JSON.stringify(body) });
  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    return { ok: false, reason: `GitHub storage error (${res.status}) ${detail.slice(0, 120)}` };
  }
  return { ok: true };
};

const readAuthHash = async () => {
  const stored = await readFile(AUTH_PATH);
  const hash = stored?.json?.hash;
  return typeof hash === 'string' && hash.length === 64 ? hash : DEFAULT_HASH;
};

const verify = async password => {
  if (typeof password !== 'string' || !password) return false;
  const expected = await readAuthHash();
  return sha256(password) === expected;
};

const validDb = books => {
  if (!books || typeof books !== 'object') return false;
  if (books.version !== 1) return false;
  const keys = ['parties', 'items', 'sales', 'purchases', 'entries', 'challans'];
  return keys.every(key => Array.isArray(books[key]));
};

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'GET') {
    const books = await readJson(BOOKS_PATH);
    const hash = await readAuthHash();
    res.status(200).json({
      books: validDb(books) ? books : null,
      passwordCustom: hash !== DEFAULT_HASH,
    });
    return;
  }

  if (req.method === 'PUT') {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
    if (!(await verify(body.password))) {
      res.status(401).json({ error: 'Owner password required.' });
      return;
    }
    if (!validDb(body.books)) {
      res.status(400).json({ error: 'Invalid books payload.' });
      return;
    }
    const result = await writeJson(BOOKS_PATH, body.books, 'Update shared books');
    if (!result.ok) {
      res.status(503).json({ error: result.reason });
      return;
    }
    res.status(200).json({ ok: true, savedAt: new Date().toISOString() });
    return;
  }

  if (req.method === 'POST') {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
    const action = body.action || 'verify';

    if (action === 'verify') {
      if (await verify(body.password)) {
        res.status(200).json({ ok: true });
      } else {
        res.status(401).json({ error: 'Wrong owner password.' });
      }
      return;
    }

    if (action === 'password') {
      if (!(await verify(body.password))) {
        res.status(401).json({ error: 'Current owner password is wrong.' });
        return;
      }
      const next = typeof body.newPassword === 'string' ? body.newPassword : '';
      if (next.length < 6) {
        res.status(400).json({ error: 'New password needs at least 6 characters.' });
        return;
      }
      const result = await writeJson(
        AUTH_PATH,
        { hash: sha256(next), updatedAt: new Date().toISOString() },
        'Update owner password',
      );
      if (!result.ok) {
        res.status(503).json({ error: result.reason });
        return;
      }
      res.status(200).json({ ok: true });
      return;
    }

    if (action === 'reset-password') {
      if (!(await verify(body.password))) {
        res.status(401).json({ error: 'Current owner password is wrong.' });
        return;
      }
      const result = await writeJson(
        AUTH_PATH,
        { hash: DEFAULT_HASH, updatedAt: new Date().toISOString() },
        'Reset owner password to default',
      );
      if (!result.ok) {
        res.status(503).json({ error: result.reason });
        return;
      }
      res.status(200).json({ ok: true });
      return;
    }

    res.status(400).json({ error: 'Unknown action.' });
    return;
  }

  res.setHeader('Allow', 'GET, PUT, POST');
  res.status(405).json({ error: 'Method not allowed.' });
}
