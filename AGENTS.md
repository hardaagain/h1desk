# Harda: foundation (UI rebuilt from scratch)

The old DOM/CSS UI (Overview, Journal, Playbook, Analytics, Dreams, nav, toast, sheet, glass engines) was deleted on purpose. It is kept in git: `git checkout legacy` (tag, commit 0d817f8) or browse it on GitHub. What is left is the build, the PWA shell, the backend and the sync engine. The new UI is WebGL-first.

## Direction for the new UI (decided)
- WebGL first, designed for it. Not "CSS first, glass added later": that is what caused the back-and-forth in the old UI.
- DOM stays for text, inputs and accessibility; the glass is drawn by WebGL. Main path: HTML-in-Canvas (`<canvas content="drawable">`, `texElementSubImage2D`, `updateElementGeometry`), Chrome 157+ (owner uses Android Chrome). Plan the fallback (Safari / Firefox / older Chrome) before the first screen, not after.
- Lessons from the old glass work (in the `legacy` tag, old paths: `layout-mobile/layout-mobile/src/glass/`, `src/nav-bar/nav-glass.js`, `tab-glass.js`): upload only visible surfaces to the shader; paints only while something changes; shaders must stay light for software GL in tests; keep a per-feature opt-out URL flag.

## Layout (repo root)
| path | what |
|---|---|
| `build.py` | `python3 build.py [layout]` (default `mobile`) -> `dist/index.html` (one static file) + PWA files. `DIST_DIR=other` changes the output folder. The files and their order come from `<layout>/manifest.json` |
| `mobile/` | the mobile UI: `index.template.html` (empty shell: `<div id="app">` + login overlay + injected css/js) and `manifest.json` (template + css + js lists, paths from the repo root). A future `desktop/` goes next to it with its own two files and reuses `data/` and `shared/` |
| `data/` | GLOBAL, shared by every layout: backend client, sync engine, login overlay (see below) |
| `supabase/` | `schema.sql` + `migrations/` (run in the Supabase SQL editor). `.env.example` -> `.env` (URL + anon key; the build refuses a secret key) |
| `shared/` | GLOBAL: `layout.css` (design tokens + reset), `fonts.css` + `fonts/` (Geist, inlined at build), `pwa/` (`manifest.webmanifest` + `icons/`, copied to `dist/`) |
| `tools/` | `make_icons.py`, `darken_icons.py` rebuild `shared/pwa/icons` (default strength puts the icon background on Deep) |
| `tests/` | `smoke.py` (empty app + tokens), `data.py` (sync engine vs mock backend, no UI), `pwa.py` (manifest, icons, font), `mock-supabase.js` |
| `vercel.json` | static deploy: `python3 build.py`, output `dist`. Vercel's Root Directory = the repo root |

## Data layer (`data/`)
- `client.js`: `Data.on` (Supabase configured) and `Db` (the client). Without Supabase there is no persistence.
- `auth.js` + `auth.html/css`: login overlay (email + password), session restore, friendly errors. Locks `#app` (inert) until signed in. `Data.signOut()` for the UI's account screen. Fires window event `data:ready` (detail = user) after the first load.
- `store.js`: sync engine. `Data.load(user)` is called by auth; every change is diffed against what was last written and only the difference goes out; images go to Storage (`media` bucket, first folder = user id).
  **The UI plugs in with `Data.bind({ snapshot, hydrate, onChange, loaded })`** (contract in the file header): `snapshot()` -> `{albums, trades, items, dreams}`, `hydrate(d)` fills the app, `onChange(fn)` = "something changed". Call `Data.bind` before sign-in finishes (right at start-up).
- `money.js`, `uid.js`: small helpers (currency format, `uid()`).
- Tables: `albums`, `trades`, `playbook_items`, `dreams` (+ Storage). The data already in the database is untouched; the new UI reads the same rows.

## Palette (`layout.css` `:root`; the only neutral colours)
| token | hex | role |
|---|---|---|
| `--c-void` | #000000 | main background |
| `--c-deep` | #080808 | primary surface (cards) |
| `--c-carbon` | #101010 | secondary surface |
| `--c-graphite` | #181818 | elevated surface (inputs, sheets, modals) |
| `--c-slate` | #222222 | interactive surface |
| `--c-iron` | #303030 | hover / active, borders, dividers, pressed |
| `--c-silver` | #C8C8C8 | secondary text and icons (`--muted` .7, `--dim` .45) |
| `--c-white` | #F2F2F2 | primary text |
Semantic colours stay outside the palette: `--up` / `--dn` (gain / loss), symbol badge colours. Use a token or a token at lower opacity; no new greys.

## Rules
- Every file starts with a one-line comment saying what it is (`path — purpose`); keep the table above in sync when files move.
- Tests: `python3 tests/smoke.py`, `data.py`, `pwa.py` (needs `pip install playwright pillow` and `playwright install chromium`). New screens get their own test; fixed waits must not assume fast GL.
- Never ship a secret Supabase key (the build refuses it). `.env` is git-ignored.
