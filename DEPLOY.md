# Hosting Obuli Tex on the internet

The site is a static React + Vite build. `npm run build` writes everything to `dist/` — about 190 KB zipped. Any static host serves it, and it works the same on phone and PC.

Deploy files already in the project:

- `netlify.toml` — Netlify build + cache headers + SPA fallback
- `vercel.json` — Vercel build + fallback
- `public/_redirects` — SPA fallback copied into `dist/`
- `.github/workflows/deploy.yml` — auto-deploy to GitHub Pages on push
- `obuli-tex-dist.zip` — prebuilt `dist/` for drag-and-drop hosts

---

## Option A — Netlify (easiest, free, HTTPS, custom domain)

### A1. Drag and drop (fastest, no Git)
1. Go to https://app.netlify.com/drop (create a free account if asked).
2. Drag the **`dist`** folder (or `obuli-tex-dist.zip`) onto the page.
3. Netlify gives you a live URL like `https://obuli-tex.netlify.app` — works on mobile data and PC.
4. Site settings → Change site name → pick something like `obulitex`.
5. Optional: Domain management → Add custom domain (e.g. `obulitex.in`) and follow the DNS records Netlify shows.

### A2. From the project folder (updates on every deploy)
```bash
npx netlify-cli login
npx netlify-cli deploy --prod --dir=dist
```
Or connect the folder as a Git repo in Netlify — `netlify.toml` already tells it to run `npm run build` and publish `dist`.

---

## Option B — Cloudflare Pages (free, fast in India)

1. Go to https://dash.cloudflare.com → Workers & Pages → Create → Pages → **Direct Upload**.
2. Upload `obuli-tex-dist.zip` (or the `dist` folder).
3. Project name → `obuli-tex` → live at `https://obuli-tex.pages.dev`.
4. Or connect a GitHub repo: build command `npm run build`, output directory `dist`.

---

## Option C — Vercel

1. Go to https://vercel.com/new and import the project (Git) — `vercel.json` is already set up.
2. Or from this folder:
```bash
npx vercel login
npx vercel --prod
```
3. Live at `https://obuli-tex.vercel.app`.

---

## Option D — GitHub Pages (free, versioned)

1. Create a GitHub repo named `obuli-tex` and push this folder to `main`.
2. Repo → Settings → Pages → Source: **GitHub Actions**.
3. The included workflow builds and deploys on every push.
4. Live at `https://<username>.github.io/obuli-tex/` — `vite.config.ts` uses `base: './'`, so subpath hosting works without changes.

---

## Phone install (optional, feels like an app)

The site is responsive and works in any mobile browser. For an app icon on the home screen:

- **Android Chrome:** menu ⋮ → *Add to Home screen*.
- **iPhone Safari:** Share → *Add to Home Screen*.

---

## Shared books across PC and mobile (Vercel serverless API)

The Vercel deployment ships `api/workspace.js` at `/api/workspace`:

- **Everyone** on any PC or mobile opens the workspace read-only and sees the same saved books.
- **Owner** logs in with the owner password (default `Obuli@2026`) to add, edit and press Save. Saves are written to `data/books.json` in the GitHub repo (`VijayKarthick29/obuli-tex`).
- The owner password is verified server-side; its SHA-256 hash lives in `data/auth.json` (created when the owner changes the password in Utilities). Reset with `POST /api/workspace {"action":"reset-password","password":"<current>"}`.
- Set these Vercel environment variables (Project → Settings → Environment Variables, or `vercel env add`):
  - `GITHUB_DATA_TOKEN` — fine-grained GitHub token with **Contents: Read and write** on `VijayKarthick29/obuli-tex` (required for saving books and password changes).
  - `GITHUB_DATA_REPO` — optional, defaults to `VijayKarthick29/obuli-tex`.
  - `GITHUB_DATA_BRANCH` — optional, defaults to `main`.
- Redeploy after adding env vars: `npx vercel --prod`.

Other static hosts (Netlify, Cloudflare Pages, GitHub Pages) have no `/api/workspace`, so they fall back to browser-local books and the browser-local owner password — visitors there see only their own local copy.

## Notes

- On Vercel, workspace data (ledgers, invoices, settings) is shared through `data/books.json` and cached in each browser's `localStorage` for offline fallback. On static hosts without the API, data lives only in each browser's `localStorage` — export/restore via Utilities → Backup / Restore.
- Every rebuild needs `npm run build` first; `obuli-tex-dist.zip` must be regenerated from `dist/` if code changes.
- HTTPS is automatic on all four hosts.
