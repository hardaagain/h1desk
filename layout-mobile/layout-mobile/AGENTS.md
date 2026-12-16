# layout-mobile: map for AI agents

Static mobile app, no framework. `python3 build.py` assembles `src/**` into **`dist/index.html`**, one file you can deploy anywhere static.
Edit `src/`, never `dist/`. Read only the files your task needs (tables below).

## Run
- `python3 build.py`: build (file order = `manifest.json`).
- `python3 tests/smoke.py`: demo mode. Opens every page, adds trades with an image, checks the ports and the Settings sheet. Must print `OK`.
- `python3 tests/data.py`: Supabase mode against `tests/mock-supabase.js` (no network): sign-up, writes, reload, delete, failure + retry, sign-out, and a check that the real vendored supabase-js has every method the app calls. Must print `OK`.
- `python3 tests/pwa.py`: manifest and icons load with the right type and size. It cannot prove the install prompt (headless Chrome does not compute it): check on a phone.
- All three need `pip install playwright pillow && playwright install chromium`. They build into `dist-test/` and never touch a real project.
- New file: add its path to `manifest.json` (css list, or js list). Order matters: CSS cascade, script order.

## Task to file
| I want to change | Edit |
|---|---|
| nav tiles (labels, icons, order) | `src/nav-bar/nav-items.js` (order = page index = `data-page`) |
| nav bar look / behaviour | `src/nav-bar/nav-bar.css`, `nav-bar.js`, `src/motion/indfx.js` |
| glass (WebGL): nav, settings, action bars, action toasts: tint, rim, shadow, pill, drag lens | `src/nav-bar/nav-glass.js` (shader + numbers), `nav-glass.css` |
| springs, press feedback | `src/motion/spr.js`, `press.js` |
| toast that comes out of the nav (physics + label) | `src/toast/toast.js`, `toast.css`; its glass body and neck are in the shaders of `glass-real.js` / `nav-glass.js` (`sdM` / `sdS`) |
| Settings container (sheet) / its content | `src/sheet/*` / `src/settings/*` |
| page switch animation, router | `src/app/pages.js`, `src/app/page-transition.css` |
| how pages talk to each other | `src/app/wiring.js` |
| Overview | `src/overview/*` |
| Journal: grid, cards, tabs | `src/journal/journal.css`, `js/cards.js`, `js/tabs.js` |
| Journal: add trade/album modal | `journal-modal.css`, `js/add-modal.js` |
| Journal: hold-a-card actions, delete | `journal-actions.css/.html`, `js/selection.js`, `js/delete.js` |
| Journal: tap-a-card preview | `journal-preview.css`, `js/preview.js` |
| Playbook: cards / modal / actions | `playbook.css`+`js/list.js` / `playbook-overlays.css`+`js/modal.js` / `playbook-actions.*`+`js/selection.js`,`js/delete.js` |
| Analytics: charts / album picker / tabs | `js/charts.js` / `js/album-picker.js` / `js/tabs.js` (+ `analytics.css`) |

| app name, colors, home-screen icon | `src/pwa/manifest.webmanifest`, `src/pwa/icons/`, `tools/make_icons.py` |
| font of the whole app (Geist), digits | `src/layout/fonts.css` (`--font`), `src/fonts/` |
| any UI text | English only, see "Typography and language" |
| login, session, sign-out row | `src/data/auth.js`, `auth.css`, `auth.html` |
| what is saved where, sync, images | `src/data/store.js` |
| database tables, RLS, bucket | `supabase/schema.sql` |
| deploy / env vars | `vercel.json`, `build.py`, `.env.example` |

## Pages
Each page = `<section class="pg" id="pg-NAME" data-page="N">` in `src/NAME/NAME.html`. All its CSS is scoped under `#pg-NAME`. Page 0 is visible at start, the rest are `hidden`.
Class/id prefixes: Overview `ov-`, Journal `j-` `jm-` (modal) `jv-` (preview), Playbook `pb-` `pm-` (modal/viewer) `pbj-` (action bar), Analytics `an-`, Settings `#st`.

## Ports (the only way pages talk; all wired in `src/app/wiring.js`)
| Port | Contract |
|---|---|
| `Journal.trades(albumId?)` | `[{sym, dir, d:'YYYY-MM-DD', rr, pnl}]` oldest first. rr: profit=+rr, loss=-1, be=0. `pnl = rr x 100` is a shortcut (journal has no money field) |
| `Journal.albums()` | `[{id, name, icon}]` |
| `Journal.exit()` | leaves select mode (called by the router) |
| `Playbook.reasons()` / `.get(id)` / `.notes()` / `.onChange(fn)` | see header of `src/playbook/js/state.js` |
| `PlaybookPage.exit()` | leaves select mode |
| `Overview.setSource({notes, trades})`, `OverviewPage.enter()` | notes come from `Playbook.notes()` |
| `Analytics.setSource({albums(), trades(id)})`, `AnalyticsPage.enter()` | trades come from `Journal` |
| `Journal.hydrate({albums, trades})`, `.snapshot()`, `.onChange(fn)` | database rows <-> page state. Only `src/data/store.js` calls these |
| `Playbook.hydrate(rows)`, `.snapshot()` | same, for playbook items |
| `Data.on`, `Data.load(user)`, `Data.flush()`, `Data.pending()` | Supabase store (only when env vars were set at build) |
| `uid()` | uuid for new rows |
| `Pages.show(i)` | router + transition. Called by `NavInit` |
| `NavBar.mount`, `Toast.show`, `Sheet.open/close`, `Spr`, `Press`, `IndFx` | shared components |

## Supabase + Vercel
**Setup (once)**
1. Supabase: new project, SQL Editor, run `supabase/schema.sql` (safe to re-run). Authentication: create the 2-3 accounts (Users, Add user, or sign up in the app), then **turn off "Allow new users to sign up"** (Authentication settings; the dashboard layout changes, look for that toggle). Otherwise anyone who finds the URL can create an account (they still cannot see other people's data, RLS).
2. Vercel: import the repo, set env vars `SUPABASE_URL` and `SUPABASE_ANON_KEY` (Project Settings, Environment Variables). `vercel.json` already sets the build command and the `dist` folder.
3. Local: copy `.env.example` to `.env`, `python3 build.py`, then `python3 -m http.server -d dist`. Open it on http://localhost (not file://).
Both values are public by design (they are written into `dist/index.html`). Safety = RLS. `build.py` refuses a `service_role` / `sb_secret_` key.

**Without those env vars** the build is demo mode: no login, in-memory data (what `smoke.py` tests).

**Flow**: page loads covered by the login gate (`#auth`), then `Data.load(user)` reads albums, trades, playbook items, signs image urls (24 h), calls `Journal.hydrate` and `Playbook.hydrate`. After that every page change fires `Journal.onChange` / `Playbook.onChange`, the store takes a snapshot, compares it with what it last wrote and sends only the difference (upsert, delete) 0.7 s later. Failures show the banner `#data-banner` and retry with backoff. Images: new `blob:` images are uploaded to the private bucket `media` as `<user id>/<uuid>.<ext>`; files no row points to are removed.
**Row identity**: album id = `A[i][2]` (Journal), trade id = `T[i][4].id`, both kept on edit; Playbook ids come from `uid()`. Never drop them when you rebuild an entry, or the store will insert a duplicate and delete the old row.
**Not covered yet**: no realtime (a change on another device shows after reload), last write wins per row, signed image urls last 24 h (reload refreshes), images are not downscaled (8 MB cap, bigger ones are skipped with a banner), `trades.pnl` exists but nothing writes it (Overview/Analytics use R x 100).

## Install to home screen (PWA)
`build.py` copies `src/pwa/` (manifest + icons) to the root of `dist/`; the head tags are in `src/index.template.html`. No service worker on purpose: the app needs the network anyway, and a cache would show stale builds after a deploy.
- **Icons** in `src/pwa/icons/` are generated, do not edit them by hand: `python3 tools/darken_icons.py [0-1]` (default 0.65; needs Pillow) reads the owner's originals in `tools/icons-original/` (`icon-192/512` any, `icon-maskable-192/512` full-bleed for Android, `apple-touch-icon` 180 full-bleed, `favicon-32`), darkens the dark tones, keeps the white bars, and writes `src/pwa/icons/`. 0 = original, 1 = darkest. Commit the output.
- **Replace the artwork** from one square PNG (512 px or more, 1024 best): `python3 tools/make_icons.py my-icon.png` (overwrites all icons, no darkening; also copy your files into `tools/icons-original/` if you want `darken_icons.py` to keep working on them).
- **Change the name / colors**: `name`, `short_name` in `src/pwa/manifest.webmanifest`, plus `<title>` and `apple-mobile-web-app-title` in the template. `theme_color` / `background_color` = `#000000` (the bezel).
- **Install**: Android Chrome menu, "Install app" (or "Add to Home screen"). iPhone Safari: Share, "Add to Home Screen".
- An installed icon does not refresh by itself: remove the app from the home screen and add it again.

## Typography and language
- **One font for the whole app: Geist** (variable weight, latin, OFL license). `src/layout/fonts.css` defines `--font`; every component CSS uses `font-family:var(--font)` (never write `system-ui` again). `build.py` inlines the woff2 as base64 into `index.html`, so there is no extra request and it works from `file://` too (an external font file is blocked by CORS there). Digits are tabular (`font-variant-numeric`) so P&L and R columns line up. Latin only: other scripts fall back to `system-ui`.
- **Change the font**: drop another woff2 into `src/fonts/`, then in `src/layout/fonts.css` change the file name after `@font:` and the family in `--font`. Candidates already checked in the real UI (no layout break): Inter, Manrope, DM Sans (`@fontsource-variable/<name>` on npm, `files/<name>-latin-wght-normal.woff2`).
- **Language: the whole UI is English.** No mixed languages: labels, errors, banners, confirm dialogs, aria-labels. Strings live next to their code (`src/settings/settings.js`, `src/data/auth.js`, `src/data/store.js`, the page `.html` files).

## Login screen (`src/data/auth.*`)
Built from the app's own pieces so it looks like the rest: the bezel + panel frame, the modal's segmented control (Sign in / Sign up), the modal's field style (label above, dark box) and pill buttons (white = main, outlined = other). Rules it follows, keep them when you edit:
- Labels are always visible (never placeholder-only). Errors are specific, sit under the fields in `#au-err` (`role="alert"`), mark the field (`aria-invalid`) and move focus to it. The Settings row "Sign out" is its own group at the bottom of the sheet (reach it by pulling the sheet to full). Messages are mapped in `friendly()` (Supabase codes to plain English).
- Password managers and paste work (`autocomplete` switches between `current-password` and `new-password`; nothing blocks paste). Show/hide password is a real button with `aria-pressed`.
- Inputs are 16 px (iOS does not zoom), touch targets are at least 44 px, keyboard open = the screen scrolls instead of hiding the button (`visualViewport`).
- Motion is transform + opacity only; reduced motion = cross-fade. States: normal, busy (spinner in the button), `au-load` (restoring the session), `au-retry` (data load failed: "Try again" / "Sign out").
- Test ids used by `tests/data.py`: `#au-e` `#au-p` `#au-go` `#au-in` `#au-up` `#au-eye` `#au-err` `#au-out` `#auth`.

## JS fragments (important)
`src/journal/js/*`, `src/playbook/js/*`, `src/analytics/js/*` are **slices of one closure per page**. `build.py` wraps them in one `(function () { ... })();`.
So a fragment may use any variable or function from the other fragments of the same page, but it cannot be loaded alone. Each fragment's first line lists what it `defines`.
To cut a page into real modules later you must first pass shared state explicitly. Not done yet on purpose (no refactor risk).

## Palette (layout.css `:root`; the only neutral colours in the app)
| token | hex | role |
|---|---|---|
| `--c-void` | #000000 | main background (bezel, panel) |
| `--c-deep` | #080808 | primary surface (cards, dialogs' base) |
| `--c-carbon` | #101010 | secondary surface (small close buttons, quiet fills) |
| `--c-graphite` | #181818 | elevated surface (inputs, sheets, selected chips) |
| `--c-slate` | #222222 | interactive surface (controls, dividers, tracks) |
| `--c-iron` | #303030 | hover / active, borders, pressed fills |
| `--c-silver` | #C8C8C8 | secondary text and icons (`--muted`, `--dim` are Silver at .7 / .45) |
| `--c-white` | #F2F2F2 | primary text |
Use a token or one of them at lower opacity; no new greys. Only semantic colours stay outside the palette: gain/loss (`--up`, `--dn`), the symbol badges in `journal/js/state.js`, delete red in auth.
Plain fills are solid tokens (alpha ladder: <=.04 Carbon, <=.08 Graphite, <=.12 Slate, above Iron; `:active` = Iron). Dots, the sheet grab handle and the preview spinner stay alpha on purpose (they are shapes). PWA icons: `python3 tools/darken_icons.py` (default strength puts the icon background on Deep).

## Do not revert (measured decisions)
- Backdrops `.sh-back` `.jm-back` `.jv-back` `.pm-back` blur what is behind them (`backdrop-filter`) **on purpose** (owner's decision). Keep the blur, even though it costs frames (the sheet measured 13 late frames per 105 with blur, 1.7 without). The moving `.sheet` itself has no `backdrop-filter` (alpha .95): keep it that way.
- Glass: the dialogs' backdrop blur stays (see above). Under `html.gt-on` the dialogs only get a lower alpha (`--gt-a`, .8) so the already-blurred backdrop shows through; the moving `.sheet`/`.jm`/`.pm` still have no `backdrop-filter`. Real mode keeps modals, sheet and the page-transition ghost OUTSIDE the canvas (appended to body); do not move them in without re-testing taps, focus and the file input.
- Tabs: to switch a tab or press a page's + button in a test, click the glass control (`.tg[data-page=pg-journal] .tg-tabs .nb-tile`, `.tg-add .nb-tile`), not `.tbn / #j-tg / #pb-add / #ov-add` (those are invisible spacers now). The engines draw every `.tab-host .nb`, so a new page tab bar only needs an entry in `PAGES` in tab-glass.js (its tab count must be fixed: the engines read the tiles at start-up).
- Tests that use fixed waits load `?glass=0` (software GL is a few fps; `?glass=0` switches every glass engine off, `?gl=0` only real mode, `?gt=0` only dialog glass, `?ng=0` only overlay glass). Real glass, liquid toast and the plain-toast path are covered by `tests/glass.py` (needs Chromium >= 157, skips otherwise).
- Toast: liquid glass (motion ported from `Nav_bar_liquid_glass.html`). `toast.js` owns only the physics and the text label and publishes the body to `window.ToastLiquid`; the glass engines draw body + neck as ONE smooth-min shape with the nav bar. Geometry is cached in `show()`: no layout reads inside the per-frame loop. Without a glass engine the same motion moves a plain DOM capsule (`.toast.plain`).
- Page transition: `Pages.show` makes a ghost clone of the old page (`.pg-ghost`). The ghost keeps the same ids on purpose (CSS is scoped by `#pg-NAME`); the router only touches `.panel > .pg`. Interrupts continue from the live value. Reduced motion = cross-fade.
- Playbook's action bar is a copy of the Journal's: ids `pbj-*`, body state classes `pjact` `pjhold` `pjsel`. Never share ids or state classes between the two.

## State and gaps
- Demo mode (no env vars): everything is in memory, reload loses it. With Supabase it is saved per user. The Settings background always stays in localStorage (per device).
- Journal demo trades have no result, so they are not counted in Overview/Analytics until real trades exist.
- Not built: Journal "choose reason" from `Playbook.reasons()`. See "Not covered yet" above for the data layer.

## Desktop merge
Keep the naming of the original repo: `NAME.css` (shared), `NAME.mobile.css`, `NAME.desktop.css`. Shared components (`nav-bar`, `toast`, `sheet`) already follow it. Page CSS is mobile-tuned today: when the desktop layout lands, rename it to `NAME.mobile.css` and add `NAME.desktop.css`, and load both through the manifest.

## Files
### CSS (cascade order)
| File | What |
|---|---|
| `src/layout/fonts.css` | the one font of the app: Geist (variable weight, latin, self-hosted in src/fonts, inlined into index.html by build.py: no extra request, works from file:// too). Change the look of the whole app here via --font. |
| `src/layout/layout.css` | app shell: bezel, panel, page container (shared) |
| `src/layout/layout.mobile.css` | mobile shell: sizes, safe areas |
| `src/nav-bar/nav-bar.css` | bottom nav bar + settings button (shared) |
| `src/nav-bar/nav-bar.mobile.css` | nav bar: mobile placement |
| `src/glass/glass-real.css` | real-glass mode (`html.gr-on`): panel placement inside the canvas, `?glhud` box |
| `src/glass/glass-top.css` | glass for the Settings sheet and the add/edit modals (`html.gt-on`): dialog alpha `--gt-a` (.8), canvas `#gt` above them |
| `src/nav-bar/tab-glass.css` | floating glass tab bars (`.tab-host`), label tiles, the + bar; hides the pages' own segmented controls (`html.tg-on`) |
| `src/nav-bar/nav-glass.css` | glass look of those surfaces, only under `html.ng-on` (no WebGL = old look stays) |
| `src/toast/toast.css` | liquid toast label (shared); the glass body is drawn by the glass engine |
| `src/toast/toast.mobile.css` | toast: mobile placement |
| `src/sheet/sheet.mobile.css` | bottom sheet (Settings container): mobile |
| `src/overview/overview.css` | Overview page |
| `src/journal/journal.css` | Journal page: tabs, trade/album grid, cards |
| `src/journal/journal-actions.css` | Journal: hold-a-card action bar, popover, toast |
| `src/journal/journal-modal.css` | Journal: add trade/album modal, form, calendar, timeframe dropdown |
| `src/journal/journal-preview.css` | Journal: trade preview (stacked images, swipe) |
| `src/playbook/playbook.css` | Playbook page: tabs, model/logic/note cards |
| `src/playbook/playbook-overlays.css` | Playbook: add/edit modal, image viewer, toast |
| `src/playbook/playbook-actions.css` | Playbook: hold-a-card action bar (copy of the journal one, ids pbj-*, state classes pjact/pjhold/pjsel) |
| `src/analytics/analytics.css` | Analytics page: win rate, equity, calendar, album picker |
| `src/settings/settings.css` | Settings sheet content (#st) |
| `src/app/page-transition.css` | page transition: panel clip + ghost layer of the outgoing page |
| `src/data/auth.css` | login screen, built from the app's own pieces: the bezel + panel frame, the modal's segmented control, inputs and pill buttons. Plus the sync banner. |
### HTML (inlined by the template, `src/index.template.html`)
| File | What |
|---|---|
| `src/analytics/analytics.html` | markup |
| `src/data/auth.html` | markup |
| `src/journal/journal-actions.html` | markup |
| `src/journal/journal-toast.html` | markup |
| `src/journal/journal.html` | markup |
| `src/overview/overview.html` | markup |
| `src/playbook/playbook-actions.html` | markup |
| `src/playbook/playbook-toast.html` | markup |
| `src/playbook/playbook.html` | markup |
### JS (script order; `js/` files are closure fragments)
| File | What |
|---|---|
| `src/data/uid.js` | uid(): uuid for rows created in the browser (also works on plain http) |
| `src/data/client.js` | Data.on = Supabase is configured (window.__ENV is injected by build.py); Db = the client. Without it the app runs on in-memory demo data. |
| `src/nav-bar/nav-bar.js` | NavBar.mount(host,{items,size,start,onChange}) component (shared) |
| `src/nav-bar/nav-items.js` | NAV_ITEMS (4 pages) + NAV_SETTINGS: labels + icons |
| `src/motion/spr.js` | Spr: spring engine (damping ratio + response), Spr.calm = reduced motion |
| `src/motion/press.js` | Press(el): press feedback on pointer-down |
| `src/motion/indfx.js` | IndFx(el): nav indicator feedback layers |
| `src/toast/toast.js` | Toast.show(item,dir,i): liquid toast (geometry cached per show, no layout reads per frame) |
| `src/sheet/sheet.js` | Sheet.open()/close(): bottom sheet, stops closed/half/full |
| `src/overview/overview.js` | Overview page: Reminders + Latest trades. Port: Overview.setSource({notes,trades}) |
| `src/journal/js/state.js` | icons IC, album/trade data (A, T), view state, helpers |
| `src/journal/js/cards.js` | trade/album cards and grid render: sym chart shots card mark draw |
| `src/journal/js/feedback.js` | toast, pop, buzz |
| `src/journal/js/selection.js` | hold-a-card select mode + action bar: setMode enter enterSel dStop exit |
| `src/journal/js/delete.js` | delete effect (dust canvas, cards slide into the gap), delete albums: dust flip dStart delAlbums cancel |
| `src/journal/js/tabs.js` | Trade/Album tab swap animation: swap |
| `src/journal/js/add-modal.js` | add trade/album modal: dropdown, images, calendar, forms, save |
| `src/journal/js/preview.js` | trade preview, stacked images + swipe: follow pvPlace pvLayout pvInfo preview pvClose pvNext |
| `src/journal/js/port.js` | public API: Journal.trades/albums/exit (pages), hydrate/snapshot/onChange (Supabase store). pnl = R x 100 shortcut. Ends with first draw() |
| `src/playbook/js/state.js` | header (PORT contract), icons, data D, Playbook API (reasons/get/notes/onChange) |
| `src/playbook/js/list.js` | tabs + card lists: chart render mark go toast |
| `src/playbook/js/modal.js` | add/edit modal + image viewer: build drawImgs open view close done save |
| `src/playbook/js/selection.js` | hold-a-card select mode + action bar, PlaybookPage.exit: sel setMode enter dStop exit |
| `src/playbook/js/delete.js` | delete effect (dust, slide-gap): dust flip dStart |
| `src/analytics/js/state.js` | SOURCE (line to Journal), state, load |
| `src/analytics/js/charts.js` | win rate / equity / calendar render: setWin setEq setCal slideCal render paint |
| `src/analytics/js/album-picker.js` | album chips picker (loops both ways): centerOn wrap choose buildAl markAl |
| `src/analytics/js/tabs.js` | tabs mark/go + public API: AnalyticsPage.enter, Analytics.setSource |
| `src/settings/settings.js` | Settings sheet content: account, sync, reload, background |
| `src/app/wiring.js` | WIRING: connects pages (Overview <- Playbook notes + Journal trades; Analytics <- Journal) |
| `src/app/pages.js` | Pages.show(i): router + page transition (ghost of old page leaves, new page enters; WAAPI transform/opacity) |
| `src/app/nav-init.js` | NavInit('m'): mounts the nav, calls Pages.show on change |
| `src/glass/glass-real.js` | REAL glass, Chrome 157+ (HTML-in-Canvas): `.panel` lives in `<canvas id=gr content=drawable>`, drawn into a WebGL texture; the shader refracts it under nav, action bars, toasts. Undoes itself on any failure (`glass-fallback` event, nav-glass.js takes over). `?gl=0` off, `?glhud` frame HUD. `window.GlassReal.undo()` |
| `src/glass/glass-top.js` | glass edge (rim + bevel light) on `.sheet .jm .pm`, in a canvas ABOVE them (the backdrops blur whatever is under them). Needs no real mode. `?gt=0` off |
| `src/nav-bar/tab-glass.js` | floating glass tab bar per page (Overview, Journal, Playbook, Analytics), built with `NavBar.mount({labels:true})`: same indicator animation, press and drag as the bottom nav. It MIRRORS the page's own tabs (labels, selected, + button, dim) and forwards taps/swipes as a click on the real tab; page code is untouched. The pages' own `.ov-seg / .seg / .pb-seg / .an-seg` stay in the flow, invisible, as spacer + click target. `TabGlass.surfaces()` feeds the glass engines |
| `src/nav-bar/nav-glass.js` | WebGL glass engine over `#nav`, `#settings`, `.nb.jact/.pjact/.dract`, `#j-ts #pb-ts #dr-ts` (self-mounting, after nav-init.js; one canvas, one shader, one entry per surface). Geometry read from DOM rects; CSS `.ng-frost` blurs the page behind (shader cannot sample DOM). Loop runs only while something moves. MIT notice in header: keep it |
| `src/data/store.js` | Supabase store. Data.load(user) fills the pages, then every change is written behind the scenes: snapshot of the pages vs what was last written, only the difference goes out. Images go to Storage. |
| `src/data/auth.js` | login gate (Supabase Auth, email + password): validation, friendly errors, show/hide password, session restore, "Sign out" row in Settings. Does nothing when Data.on is false. |
