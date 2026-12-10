/* @frag src/analytics/js/state.js — SOURCE (line to Journal), state, load. Shares the closure of the analytics IIFE (built by build.py, not loadable alone). defines: load pg MON IC ic pad fm ab cl lab esc dummy SRC start */
/* analytics.js (Analytics page, beta version)
   Tabs work like the playbook: Win rate · Equity · Calendar. Trade = {d:'YYYY-MM-DD', pnl}.
   shortcut: dummy trades (demo), swap for Journal data when Journal is wired. */
  const pg = document.getElementById('pg-analytics');
  const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const IC = {
    target: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
    up: '<path d="m22 7-8.5 8.5-5-5L2 17"/><path d="M16 7h6v6"/>',
    cal: '<path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/>',
    prev: '<path d="m15 18-6-6 6-6"/>', next: '<path d="m9 18 6-6-6-6"/>',
    grid: "<rect width=\"7\" height=\"7\" x=\"3\" y=\"3\" rx=\"1\"/><rect width=\"7\" height=\"7\" x=\"14\" y=\"3\" rx=\"1\"/><rect width=\"7\" height=\"7\" x=\"14\" y=\"14\" rx=\"1\"/><rect width=\"7\" height=\"7\" x=\"3\" y=\"14\" rx=\"1\"/>",
    coin: "<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8\"/><path d=\"M12 18V6\"/>",
    wallet: "<path d=\"M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1\"/><path d=\"M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4\"/>",
    flask: "<path d=\"M10 2v7.527a2 2 0 0 1-.211.896L4.72 20.55a1 1 0 0 0 .9 1.45h12.76a1 1 0 0 0 .9-1.45l-5.069-10.127A2 2 0 0 1 14 9.527V2\"/><path d=\"M8.5 2h7\"/><path d=\"M7 16h10\"/>",
    folder: "<path d=\"M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z\"/>"
  };
  const ic = n => '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + IC[n] + '</svg>';
  const pad = n => String(n).padStart(2, '0');
  let CUR = 'usd';   // currency of the numbers on screen: the album's own, or USD-equivalent when "All" mixes currencies
  const fm = (n, s) => Money.fmt(n, CUR, s);
  const ab = n => Money.compact(n, CUR);
  const cl = n => n < 0 ? 'neg' : 'pos';
  const lab = s => { const p = s.split('-'); return MON[p[1] - 1].slice(0, 3) + ' ' + +p[2]; };

  /* SOURCE: the line to Journal (not merged yet). Journal later calls Analytics.setSource({ albums, trades }):
       albums()   -> [{id, name, icon}]        icon: 'folder' | 'coin' | 'wallet' | 'flask'
       trades(id) -> [{d:'YYYY-MM-DD', pnl}]   oldest first; id = null means all albums
     Journal mapping: res profit -> +rr, loss -> -1, be -> 0. The page re-pulls every time it is shown (AnalyticsPage.enter).
     shortcut: dummy source below (same album names as the journal), seeded so it looks the same every load. */
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
  const dummy = (() => {
    const AL = [{ id: 0, name: 'Cent', icon: 'coin' }, { id: 1, name: 'Real', icon: 'wallet' }, { id: 2, name: 'Demo', icon: 'flask' }];
    let s = 7; const r = () => (s = s * 16807 % 2147483647) / 2147483647, all = [], dd = new Date(2026, 8, 1);
    for (; dd <= new Date(2026, 11, 3); dd.setDate(dd.getDate() + 1)) {
      if (dd.getDay() % 6 === 0 || r() < .25) continue;
      for (let n = 1 + (r() * 3 | 0); n--;) all.push({ a: r() * 3 | 0, d: `${dd.getFullYear()}-${pad(dd.getMonth() + 1)}-${pad(dd.getDate())}`, pnl: Math.round((r() < .58 ? 1 : -.8) * (60 + r() * 180)) });
    }
    return { albums: () => AL, trades: id => all.filter(x => id === null || x.a === id) };
  })();
  let SRC = dummy, sel = null, albums = [], trades = [], pts, ds, by, ms, W, Ls, rate, ci = 0;
  let start = 0;   // starting balance(s) of the selected album(s), set in load()
  function load() {
    albums = SRC.albums();
    if (sel !== null && !albums.some(x => x.id === sel)) sel = null;   // album was deleted: back to All
    const pick = sel === null ? albums : albums.filter(x => x.id === sel), cs = [...new Set(pick.map(x => x.cur || 'usd'))], one = cs.length === 1;
    CUR = one ? cs[0] : 'usd';
    const cv = (n, k) => one ? n : Money.toUsd(n, k || 'usd');   // mixed currencies in "All" are shown in USD
    start = pick.reduce((a, x) => a + cv(x.bal == null ? 10000 : x.bal, x.cur), 0);
    trades = SRC.trades(sel).map(t => ({ ...t, pnl: cv(t.pnl, t.cur) }));
    pts = [start]; ds = [null]; by = {}; ms = [];
    trades.forEach(t => {
      pts.push(pts.at(-1) + t.pnl); ds.push(t.d);
      const k = by[t.d] || (by[t.d] = { pnl: 0, n: 0, list: [] }); k.pnl += t.pnl; k.n++; k.list.push({ sym: t.sym, dir: t.dir, rr: t.rr, why: t.why, pnl: t.pnl });
      const m = t.d.slice(0, 7); if (ms.at(-1) !== m) ms.push(m);
    });
    W = trades.filter(t => t.pnl > 0).length; Ls = trades.filter(t => t.pnl < 0).length; rate = W + Ls ? W / (W + Ls) : 0;
    ci = Math.max(0, ms.length - 1);
  }

  const T = ['win', 'equity', 'cal'], N = { win: ['target', 'Win rate'], equity: ['up', 'Equity'], cal: ['cal', 'Calendar'] };
  const V = {
    win: () => `<div class="an-it an-lg an-wr" style="--k:0"><div class="an-ey">${ic('target')}Win rate</div><div class="an-ring" role="img" aria-label="Win rate ${Math.round(rate * 100)} percent"><svg viewBox="0 0 100 100" aria-hidden="true"><circle class="an-r0" cx="50" cy="50" r="42"/><circle class="an-r1" cx="50" cy="50" r="42" pathLength="100"/></svg><b></b></div></div><div class="an-tiles">${[['Wins', W, 'pos'], ['Losses', Ls, 'neg'], ['Trades', trades.length, '']].map((x, i) => `<div class="an-it an-nt an-tl" style="--k:${i + 1}"><span>${x[0]}</span><b class="${x[2]}">${x[1]}</b></div>`).join('')}</div>`,
    equity: () => `<div class="an-it an-lg" style="--k:0"><div class="an-ey">${ic('up')}Equity curve</div><div class="an-big"></div><div class="an-es"></div><svg class="an-eq"></svg></div>`,
    cal: () => `<div class="an-it an-lg an-cc" style="--k:0"><div class="an-hd"><div><div class="an-ey">${ic('cal')}Calendar</div><div class="an-mo"></div><div class="an-ms"></div></div><div class="an-nvs"><button class="an-nv" type="button" data-d="-1" aria-label="Previous month">${ic('prev')}</button><button class="an-nv" type="button" data-d="1" aria-label="Next month">${ic('next')}</button></div></div><div class="an-wd"><span>M</span><span>T</span><span>W</span><span>T</span><span>F</span><span>S</span><span>S</span></div><div class="an-cal"></div></div>`
  };

  pg.innerHTML = `<div class="an-tb"><div class="an-seg" id="an-sg"><div class="an-tabs" role="tablist"><span class="an-th"></span>${T.map(t => `<div class="an-tbn" role="tab" tabindex="0" data-t="${t}">${ic(N[t][0])}${N[t][1]}</div>`).join('')}</div></div></div><div class="an-al" role="group" aria-label="Album"></div><div class="an-ct" id="an-ct"></div>`;
  const sg = pg.querySelector('#an-sg'), ct = pg.querySelector('#an-ct'), al = pg.querySelector('.an-al');
  let tab = 'win', tm, sp, ro, sc, win, ro2, near = 0, raf, st;
  const q = x => ct.querySelector(x);
