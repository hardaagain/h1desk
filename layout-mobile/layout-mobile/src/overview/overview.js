/* src/overview/overview.js — Overview page: Reminders + Latest trades. Port: Overview.setSource({notes,trades}) */
/* overview.js (Overview page, beta version)
   Two blocks: Reminders (Playbook notes) and Last trades (Journal, top 5 newest).
   PORT (the line to the other pages, not merged yet):
   Overview.setSource({ notes, trades })
     notes  = Playbook.notes()  -> [{id, name, desc}]   call again inside Playbook.onChange(fn)
     trades = [{sym, dir:'long'|'short', d:'YYYY-MM-DD', rr:number, pnl:number}]   any order, sorted + cut to 5 here
   shortcut: dummy data (demo), swap for Playbook / Journal data when the pages are merged. */
(function () {
  const pg = document.getElementById('pg-overview');
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
  const IC = {
    bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
    book: '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
    long: '<path d="M7 17 17 7"/><path d="M7 7h10v10"/>',
    short: '<path d="m7 7 10 10"/><path d="M17 7v10H7"/>',
    down: '<path d="m6 9 6 6 6-6"/>'
  };
  const ic = n => '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + IC[n] + '</svg>';
  const fm = (n, k) => Money.fmt(n, k, true);
  const symIcon = k => window.Journal && Journal.symIcon ? Journal.symIcon(k) : '<span class="sy" style="background:#3a3a3a">' + esc(String(k).slice(0, 2).toUpperCase()) + '</span>';
  const lab = s => { const p = s.split('-'); return MON[p[1] - 1] + ' ' + +p[2]; };

  let SRC = {
    notes: [
      { id: 1, name: 'Wait for M5 confirmation', desc: 'No entry before the confirmation candle closes above the level.' },
      { id: 2, name: 'Max risk 1%', desc: 'One trade, one percent. No revenge trades after a loss.' },
      { id: 3, name: 'Skip trades during news', desc: 'Check the economic calendar first. Stay out 15 minutes before and after the release.' }
    ],
    trades: [
      { sym: 'XAUUSD', dir: 'long', d: '2026-12-03', rr: 2.4, pnl: 312 },
      { sym: 'EURUSD', dir: 'short', d: '2026-12-02', rr: -1, pnl: -105 },
      { sym: 'GBPJPY', dir: 'long', d: '2026-12-02', rr: 1.8, pnl: 189 },
      { sym: 'BTCUSD', dir: 'short', d: '2026-11-28', rr: 3.1, pnl: 428 },
      { sym: 'USDJPY', dir: 'long', d: '2026-11-27', rr: 0, pnl: 0 },
      { sym: 'NAS100', dir: 'long', d: '2026-11-20', rr: 2, pnl: 240 }
    ]
  };

  function render() {
    let k = 0;
    const notes = SRC.notes || [];
    const tr = (SRC.trades || []).slice().sort((a, b) => a.d < b.d ? 1 : a.d > b.d ? -1 : 0).slice(0, 5);
    const N = notes.length
      ? notes.map(n => `<div class="ov-it ov-nt" style="--k:${k++}"><span class="ov-bar"></span><div><div class="ov-nm">${esc(n.name)}</div>${n.desc ? `<div class="ov-bt">${esc(n.desc)}</div>` : ''}</div>${ic('bell')}</div>`).join('')
      : `<div class="ov-it ov-lg ov-em" style="--k:${k++}">No reminders yet</div>`;
    const cu = [...new Set(tr.map(t => t.cur || 'usd'))], net = tr.reduce((a, t) => a + t.pnl, 0), many = tr.length > 1;
    const card = (t, i) => {
      const c = t.pnl < 0 ? 'l' : t.pnl > 0 ? 'w' : '', sh = t.dir === 'short';
      return `<div class="ov-cd ${c}" style="--n:${i};--p:${Math.min(i, 3)}"><span class="ov-tl">${symIcon(t.sym)}</span><div class="ov-tx"><div class="ov-sy">${esc(t.sym)}</div><div class="ov-mut">${ic(sh ? 'short' : 'long')}${sh ? 'Short' : 'Long'}<i>\u00b7</i>${lab(t.d)}</div></div><div class="ov-pn"><div class="ov-pv">${t.pnl ? fm(t.pnl, t.cur) : Money.fmt(0, t.cur)}</div><div class="ov-r">${t.rr ? (t.rr > 0 ? '+' : '\u2212') + Math.abs(t.rr) + 'R' : 'BE'}</div></div></div>`;
    };
    const T = tr.length
      ? `<div class="ov-it ov-sk${many ? ' multi' : ''}" style="--k:${k++}"${many ? ' role="button" tabindex="0" aria-expanded="false" aria-label="Latest trades, tap to expand"' : ''}>${tr.map(card).join('')}</div>`
        + (many ? `<button class="ov-it ov-tg" type="button" style="--k:${k++}" aria-expanded="false"><span></span>${ic('down')}</button>` : '')
      : `<div class="ov-it ov-lg ov-em" style="--k:${k++}">No trades yet</div>`;
    pg.innerHTML = `<div class="ov-ct"><div class="ov-it ov-ey" style="--k:0">${ic('bell')}Reminders${notes.length ? `<em>${notes.length}</em>` : ''}</div>${N}</div>
      <div class="ov-ct"><div class="ov-it ov-ey">${ic('book')}Latest trades${tr.length && cu.length === 1 ? `<em class="${net < 0 ? 'neg' : net > 0 ? 'pos' : ''}">${fm(net, cu[0])}</em>` : ''}</div>${T}</div>`;
  }
  // latest trades = a stack of small cards: the newest in front, the rest peeking out behind. Tap = fan out into a list, tap again = fold back.
  const H = 60, PK = 10, G = 8;
  let open = false;
  function apply() {
    const sk = pg.querySelector('.ov-sk.multi'); if (!sk) return;
    const n = sk.children.length;
    sk.classList.toggle('open', open); sk.setAttribute('aria-expanded', open);
    sk.style.height = (open ? n * H + (n - 1) * G : H + (Math.min(n, 4) - 1) * PK) + 'px';
    const tg = pg.querySelector('.ov-tg');
    if (tg) { tg.setAttribute('aria-expanded', open); tg.firstChild.textContent = open ? 'Show less' : 'Show all ' + n; }
  }
  pg.addEventListener('click', e => { if (e.target.closest('.ov-sk.multi,.ov-tg')) { open = !open; apply(); } });
  pg.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.ov-sk.multi')) { e.preventDefault(); open = !open; apply(); } });
  const enter = () => { open = false; render(); apply(); };
  enter();
  window.OverviewPage = { enter };
  window.Overview = { setSource(s) { SRC = s; render(); apply(); } };
})();
