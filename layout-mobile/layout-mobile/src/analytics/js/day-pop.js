/* @frag src/analytics/js/day-pop.js — calendar day popup: tap = info popup that grows out of the day, hold = focus mode (everything else blurred, like holding a card in Journal). Shares the closure of the analytics IIFE (built by build.py, not loadable alone). defines: openDay closeDay */
  const HOLD = 380, DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  let pop = null, popKey = null, ptr = null, outT = 0;
  const buzz = n => { try { navigator.vibrate && navigator.vibrate(n); } catch (e) {} };
  const dayName = k => { const p = k.split('-').map(Number); return DOW[new Date(p[0], p[1] - 1, p[2]).getDay()] + ' · ' + lab(k); };
  const rrTxt = r => (r < 0 ? '\u2212' : '+') + Math.abs(Math.round(r * 100) / 100) + 'R';
  const logo = s => s && window.Journal && Journal.symIcon ? `<span class="an-pl">${Journal.symIcon(s)}</span>` : '';

  function closeDay(now) {
    if (!pop) return;
    const p = pop; pop = null; popKey = null; clearTimeout(outT);
    pg.classList.remove('cfocus'); document.body.classList.remove('ahold');
    pg.querySelectorAll('.an-d.pick').forEach(c => c.classList.remove('pick'));
    if (now || Spr.calm.matches) return p.remove();
    p.style.pointerEvents = 'none';
    p.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: p.dataset.from }], { duration: 170, easing: 'cubic-bezier(.4,0,1,1)', fill: 'forwards' }).finished.then(() => p.remove(), () => p.remove());
  }

  function openDay(cell, focus) {
    const key = cell.dataset.k, b = by[key]; if (!b) return;
    if (pop && popKey === key && !focus) return closeDay();   // tap the same day again = close
    closeDay(true);
    const w = b.list.filter(x => x.pnl > 0).length, l = b.list.filter(x => x.pnl < 0).length, rr = b.list.reduce((a, x) => a + (x.rr || 0), 0);
    const rows = b.list.slice(0, 4).map(x => `<div class="an-pr">${logo(x.sym)}<div class="an-px"><b>${esc(x.sym || 'Trade')}</b><i>${x.dir === 'short' ? 'Short' : 'Long'}${x.rr ? ' \u00b7 ' + rrTxt(x.rr) : ''}</i></div><span class="${x.pnl < 0 ? 'neg' : x.pnl > 0 ? 'pos' : ''}">${fm(x.pnl, x.pnl !== 0)}</span>${x.why ? `<p>${esc(x.why)}</p>` : ''}</div>`).join('')
      + (b.list.length > 4 ? `<div class="an-pm">+${b.list.length - 4} more</div>` : '');
    const el = document.createElement('div');
    el.className = 'an-pop'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', dayName(key));
    el.innerHTML = `<div class="an-ph"><div><div class="an-pd">${dayName(key)}</div><div class="an-ps">${b.n} ${b.n === 1 ? 'trade' : 'trades'} \u00b7 ${w}W ${l}L${rr ? ' \u00b7 ' + rrTxt(rr) : ''}</div></div><b class="${b.pnl < 0 ? 'neg' : b.pnl > 0 ? 'pos' : ''}">${fm(b.pnl, b.pnl !== 0)}</b></div><div class="an-pb">${rows}</div>`;
    el.style.visibility = 'hidden'; pg.appendChild(el);
    const pr = pg.getBoundingClientRect(), cr = cell.getBoundingClientRect(), W = Math.min(272, pr.width - 24), h = el.offsetHeight;
    el.style.width = W + 'px';
    const hh = el.offsetHeight, cx = cr.left - pr.left + cr.width / 2, cy = cr.top - pr.top + cr.height / 2;
    const left = Math.max(12, Math.min(pr.width - W - 12, cx - W / 2));
    const below = cr.bottom + 8 + hh + 112 < innerHeight;   // 112 = room for the nav bar
    const top = below ? cr.bottom - pr.top + 8 : Math.max(8, cr.top - pr.top - 8 - hh);
    el.style.left = left + 'px'; el.style.top = top + 'px'; el.style.transformOrigin = (cx - left) + 'px ' + (cy - top) + 'px';
    el.dataset.from = `scale(${(cr.width / W).toFixed(3)}, ${(cr.height / hh).toFixed(3)})`;   // grows out of the day it belongs to
    el.style.visibility = '';
    pop = el; popKey = key; cell.classList.add('pick');
    if (focus) { pg.classList.add('cfocus'); document.body.classList.add('ahold'); buzz(12); }
    if (!Spr.calm.matches) el.animate([{ opacity: 0, transform: el.dataset.from }, { opacity: 1, transform: 'none' }], { duration: 400, easing: 'cubic-bezier(.32,.72,0,1)' });
  }

  ct.addEventListener('pointerdown', e => {
    const c = e.target.closest('.an-d.has'); if (!c || !e.isPrimary) return;
    ptr = { c, x: e.clientX, y: e.clientY, held: false };
    ptr.tm = setTimeout(() => { if (ptr) { ptr.held = true; openDay(c, true); } }, HOLD);
  });
  ct.addEventListener('pointermove', e => { if (ptr && !ptr.held && Math.hypot(e.clientX - ptr.x, e.clientY - ptr.y) > 8) { clearTimeout(ptr.tm); ptr = null; } });
  const lift = e => { if (!ptr) return; clearTimeout(ptr.tm); const p = ptr; ptr = null; if (e.type === 'pointerup' && !p.held) openDay(p.c, false); };   // held: the popup is already up and stays until you tap away
  ct.addEventListener('pointerup', lift); ct.addEventListener('pointercancel', lift);
  ct.addEventListener('contextmenu', e => { if (e.target.closest('.an-d')) e.preventDefault(); });
  document.addEventListener('pointerdown', e => { if (pop && !e.target.closest('.an-pop,.an-d.has')) closeDay(); }, true);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeDay(); });
