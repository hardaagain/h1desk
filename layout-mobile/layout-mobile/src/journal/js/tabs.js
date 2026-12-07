/* @frag src/journal/js/tabs.js — Trade/Album tab swap animation: swap. Shares the closure of the journal IIFE (built by build.py, not loadable alone). defines: swap MON MONF mr dlg lock f */
  // leave the old view sideways first, then bring the new one in from the opposite side
  function swap(mutate, dir) {
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) { mutate(); draw(); return; }
    busy = true; mutate();
    $('sg').dataset.t = tab;                                   // the tab indicator starts moving right away
    pg.querySelectorAll('.tbn').forEach(b => b.setAttribute('aria-selected', b.dataset.t === tab));
    $('ct').classList.add('out-' + dir);
    setTimeout(() => { busy = false; draw(dir); }, 160);
  }
  $('sg').addEventListener('click', e => {
    const b = e.target.closest('.tbn'); if (!b || busy) return;
    const t = b.dataset.t;
    if (t === tab && !(t === 'album' && op !== null)) return;
    swap(() => { tab = t; op = null; }, t === 'album' && tab === 'trade' ? 'r' : 'l');
  });
  $('ch').addEventListener('click', e => { if (e.target.closest('#j-fx') && !busy) swap(() => { op = null; }, 'l'); });
  $('tg').addEventListener('click', () => { tab === 'album' && op === null ? albumForm() : tradeForm(); });
  $('sl').addEventListener('click', () => { if (held !== null) enterSel(); });
  $('sa').addEventListener('click', () => {
    const ids = [...pg.querySelectorAll('.item,.al')].map(x => +x.dataset.i);
    const all = ids.every(i => sset.has(i)); ids.forEach(i => all ? sset.delete(i) : sset.add(i)); mark();
  });
  $('cx').addEventListener('click', exit);
  $('ed').addEventListener('click', () => { if (held === null) return; if (tab === 'album' && op === null) albumForm(held); else tradeForm(held); });

  /* ---- add modal: trade form + album form ---- */
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const MONF = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const mr = document.createElement('div');
  mr.className = 'jm-root';
  mr.innerHTML = '<div class="jm-back"></div><section class="jm" role="dialog" aria-modal="true" tabindex="-1"></section>';
  document.body.appendChild(mr);
  const dlg = mr.querySelector('.jm'), q = s => dlg.querySelector(s), p2 = n => String(n).padStart(2, '0');
  const lock = on => document.querySelectorAll('.panel,.nav-host').forEach(x => { x.inert = on; });
  let f = null, opener = null;
