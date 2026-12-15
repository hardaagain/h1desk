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
    note: '<path d="M15.5 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V8.5z"/><path d="M15 3v6h6"/>',
    bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
    book: '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
    long: '<path d="M7 17 17 7"/><path d="M7 7h10v10"/>',
    short: '<path d="m7 7 10 10"/><path d="M17 7v10H7"/>',
    down: '<path d="m6 9 6 6 6-6"/>',
    plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
    monitor: '<rect width="20" height="14" x="2" y="3" rx="2"/><path d="M8 21h8"/><path d="M12 17v4"/>',
    sparkles: '<path d="M9.94 14.34 9 17l-.94-2.66a2 2 0 0 0-1.4-1.4L4 12l2.66-.94a2 2 0 0 0 1.4-1.4L9 7l.94 2.66a2 2 0 0 0 1.4 1.4L14 12l-2.66.94a2 2 0 0 0-1.4 1.4z"/><path d="M19 3v4"/><path d="M21 5h-4"/><path d="M19 17v4"/><path d="M21 19h-4"/>'
  };
  const ic = n => '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + IC[n] + '</svg>';
  const fm = (n, k) => Money.fmt(n, k, true);
  const symIcon = k => window.Journal && Journal.symIcon ? Journal.symIcon(k) : '<span class="sy" style="background:#303030">' + esc(String(k).slice(0, 2).toUpperCase()) + '</span>';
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

  // two tabs: Overview (reminders + latest trades) and Dreams (goals, see src/dreams/dreams.js)
  let tab = 'overview';
  const TABS = [['overview', 'monitor', 'Desk'], ['dreams', 'sparkles', 'Dreams']];
  function shell() {
    if (pg.querySelector('.ov-bd')) return;
    pg.innerHTML = `<div class="ov-tb"><div class="ov-seg${tab === 'dreams' ? ' on' : ''}"><div class="ov-tabs" role="tablist" style="--i:${tab === 'dreams' ? 1 : 0}"><span class="ov-th"></span>${TABS.map(([k, i, l]) => `<div class="ov-tbn" role="tab" tabindex="0" data-t="${k}" aria-selected="${k === tab}">${ic(i)}${l}</div>`).join('')}</div><div class="ov-adw"${tab === 'dreams' ? '' : ' inert'}><span class="ov-dv"></span><div class="ov-ad" id="ov-add" role="button" tabindex="0" aria-label="New dream">${ic('plus')}</div></div></div></div><div class="ov-bd"></div>`;
  }
  function render() {
    shell();
    const bd = pg.querySelector('.ov-bd');
    if (tab === 'dreams') { bd.innerHTML = ''; Dreams.mount(bd); return; }
    Dreams.mount(null);
    let k = 0;
    const notes = SRC.notes || [];
    const tr = (SRC.trades || []).slice().sort((a, b) => a.d < b.d ? 1 : a.d > b.d ? -1 : 0).slice(0, 5);
    const N = notes.length
      ? notes.map((n, i) => `<div class="ov-it ov-nt bz" style="--k:${k++}"><div class="ov-lh"><span class="bz-chip">${ic('note')}${String(i + 1).padStart(2, '0')}</span>${ic('bell')}</div><div class="ov-nm">${esc(n.name)}</div>${n.desc ? `<div class="ov-bt">${esc(n.desc)}</div>` : ''}</div>`).join('')
      : `<div class="ov-it ov-em bz" style="--k:${k++}">No reminders yet</div>`;
    const cu = [...new Set(tr.map(t => t.cur || 'usd'))], net = tr.reduce((a, t) => a + t.pnl, 0), many = tr.length > 1;
    const card = t => {
      const c = t.pnl < 0 ? 'l' : t.pnl > 0 ? 'w' : '', sh = t.dir === 'short';
      return `<div class="ov-cd ${c}"><span class="ov-tl">${symIcon(t.sym)}</span><div class="ov-tx"><div class="ov-sy">${esc(t.sym)}</div><div class="ov-mut">${ic(sh ? 'short' : 'long')}${sh ? 'Short' : 'Long'}<i>\u00b7</i>${lab(t.d)}</div></div><div class="ov-pn"><div class="ov-pv">${t.pnl ? fm(t.pnl, t.cur) : Money.fmt(0, t.cur)}</div><div class="ov-r">${t.rr ? (t.rr > 0 ? '+' : '\u2212') + Math.abs(t.rr) + 'R' : 'BE'}</div></div></div>`;
    };
    const T = tr.length
      ? `<div class="ov-it ov-sk${many ? ' multi' : ''}" style="--k:${k++}"${many ? ' role="button" tabindex="0" aria-expanded="false" aria-label="Latest trades. Swipe up or down for the next one, double-tap to see all"' : ''}>${tr.map(card).join('')}</div>`
        + (many ? `<div class="ov-it ov-dots" style="--k:${k++}" aria-hidden="true">${tr.map(() => '<i></i>').join('')}</div>` : '')
      : `<div class="ov-it ov-em bz" style="--k:${k++}">No trades yet</div>`;
    bd.innerHTML = `<div class="ov-ct"><div class="ov-it ov-ey" style="--k:0">${ic('bell')}Reminders${notes.length ? `<em>${notes.length}</em>` : ''}</div>${N}</div>
      <div class="ov-ct"><div class="ov-it ov-ey">${ic('book')}Latest trades${tr.length && cu.length === 1 ? `<em class="${net < 0 ? 'neg' : net > 0 ? 'pos' : ''}">${fm(net, cu[0])}</em>` : ''}</div>${T}</div>`;
  }
  // latest trades = a stack of small cards. Swipe the front card up or down and the next one comes forward (it goes to the back). Double-tap = fan out into a list, double-tap again = fold back.
  const H = 60, PK = 10, G = 8, THR = 60;
  let open = false, off = 0, drag = null, tapAt = 0, tgl = 0;
  const sk = () => pg.querySelector('.ov-sk.multi');
  function layout() {
    const s = sk(); if (!s) return;
    const cs = [...s.querySelectorAll('.ov-cd')], n = cs.length;
    if (off >= n) off = 0;
    cs.forEach((c, i) => { const p = (i - off + n) % n; c.style.setProperty('--n', p); c.style.setProperty('--p', Math.min(p, 3)); c.classList.toggle('hid', p > 3); });
    s.classList.toggle('open', open); s.setAttribute('aria-expanded', open);
    const m = Math.min(n, 4);   // collapsed height = bottom edge of the last visible peeking card
    s.style.height = (open ? n * H + (n - 1) * G : (m - 1) * PK + H * (1 - .05 * (m - 1))) + 'px';
    pg.querySelectorAll('.ov-dots i').forEach((d, i) => d.classList.toggle('on', i === off));
    const dd = pg.querySelector('.ov-dots'); if (dd) dd.hidden = open;
  }
  const front = s => [...s.querySelectorAll('.ov-cd')].find(c => c.style.getPropertyValue('--n') === '0');
  function toggle() {
    const s = sk(); if (!s) return;
    open = !open; s.classList.add('tgl'); clearTimeout(tgl); tgl = setTimeout(() => s.classList.remove('tgl'), 700); layout();
  }
  function fling(card, dir) {
    const s = sk(); off = (off + 1) % s.querySelectorAll('.ov-cd').length;
    card.style.zIndex = 20; card.style.transition = 'transform .3s cubic-bezier(.32,.72,0,1),opacity .3s'; card.style.transform = `translateY(${dir * 80}px) scale(.96)`; card.style.opacity = 0;
    layout();
    setTimeout(() => { card.style.transition = 'none'; card.style.transform = ''; card.style.zIndex = ''; void card.offsetWidth; card.style.transition = ''; card.style.opacity = ''; }, 300);   // snap to the back, fade in there
  }
  pg.addEventListener('pointerdown', e => {
    const s = e.target.closest('.ov-sk.multi'); if (!s || !e.isPrimary) return;
    drag = { s, x: e.clientX, y: e.clientY, t: performance.now(), dy: 0, moved: false, card: open ? null : front(s) };
    try { s.setPointerCapture(e.pointerId); } catch (_) {}
  });
  pg.addEventListener('pointermove', e => {
    if (!drag) return;
    const dy = e.clientY - drag.y; drag.dy = dy;
    if (Math.abs(dy) > 6 || Math.abs(e.clientX - drag.x) > 6) drag.moved = true;
    if (drag.card && Math.abs(dy) > 6) { drag.card.style.transition = 'none'; drag.card.style.transform = `translateY(${dy}px)`; drag.card.style.opacity = Math.max(.3, 1 - Math.abs(dy) / 150); }
  });
  const end = (e, ok) => {
    if (!drag) return; const d = drag; drag = null;
    const dt = Math.max(1, performance.now() - d.t), swiped = d.card && Math.abs(d.dy) > 6;
    if (swiped) {
      if (ok && (Math.abs(d.dy) > THR || Math.abs(d.dy) / dt > .5)) fling(d.card, d.dy < 0 ? -1 : 1);
      else { d.card.style.transition = ''; d.card.style.transform = ''; d.card.style.opacity = ''; }   // not far enough: springs back
      tapAt = 0; return;
    }
    if (!ok || d.moved) { tapAt = 0; return; }
    const now = performance.now();
    if (now - tapAt < 320) { tapAt = 0; toggle(); } else tapAt = now;   // double-tap
  };
  pg.addEventListener('pointerup', e => end(e, true));
  pg.addEventListener('pointercancel', e => end(e, false));
  pg.addEventListener('keydown', e => {
    const s = e.target.closest && e.target.closest('.ov-sk.multi'); if (!s) return;
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); }
    else if (!open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { e.preventDefault(); off = (off + (e.key === 'ArrowDown' ? 1 : s.querySelectorAll('.ov-cd').length - 1)) % s.querySelectorAll('.ov-cd').length; layout(); }
  });
  function setTab(t) {
    if (t === tab) return;
    tab = t; open = false; off = 0;
    const tabs = pg.querySelector('.ov-tabs'); tabs.style.setProperty('--i', t === 'dreams' ? 1 : 0);
    tabs.querySelectorAll('.ov-tbn').forEach(x => x.setAttribute('aria-selected', x.dataset.t === t));
    pg.querySelector('.ov-seg').classList.toggle('on', t === 'dreams'); pg.querySelector('.ov-adw').inert = t !== 'dreams';   // the + sits next to the tabs, only on Dreams
    render(); layout();
  }
  pg.addEventListener('click', e => { const b = e.target.closest('.ov-tbn'); if (b) setTab(b.dataset.t); else if (e.target.closest('.ov-ad')) Dreams.add(); });
  pg.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('.ov-tbn,.ov-ad')) { e.preventDefault(); e.target.matches('.ov-ad') ? Dreams.add() : setTab(e.target.dataset.t); } });
  const enter = () => { open = false; off = 0; render(); layout(); };
  enter();
  window.OverviewPage = { enter };
  window.Overview = { setSource(s) { SRC = s; render(); layout(); } };
})();
