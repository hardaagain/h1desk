/* @frag src/journal/js/delete.js — delete effect (dust canvas, cards slide into the gap), delete albums: dust flip dStart delAlbums cancel. Shares the closure of the journal IIFE (built by build.py, not loadable alone). defines: dust flip dStart delAlbums cancel ct */
  // delete effect: the card turns to ash and the ash drifts apart and fades (canvas, ~0.8s)
  function dust(els, commit) {
    els = els.filter(Boolean);
    const g = els.length && !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) && (() => {
      const cv = document.createElement('canvas'); cv.className = 'j-dust';
      return cv.getContext && cv.getContext('2d') ? cv : null;
    })();
    if (!g) { commit(); return; }
    const cv = g, ctx = cv.getContext('2d'), dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = innerWidth * dpr; cv.height = innerHeight * dpr; ctx.scale(dpr, dpr);
    document.body.appendChild(cv);
    const area = els.reduce((a, el) => { const r = el.getBoundingClientRect(); return a + r.width * r.height; }, 0);
    const step = Math.max(5, Math.sqrt(area / 5000));
    const light = ['#C8C8C8', '#C8C8C8', '#C8C8C8', '#C8C8C8'], dark = ['#303030', '#303030', 'rgb(200 200 200/.45)', '#181818'];
    const ps = [];
    els.forEach(el => {
      const r = el.getBoundingClientRect(), im = el.querySelector('.im'), ir = im && im.getBoundingClientRect();
      for (let y = r.top; y < r.bottom; y += step) for (let x = r.left; x < r.right; x += step) {
        const pal = ir && x >= ir.left && x <= ir.right && y >= ir.top && y <= ir.bottom ? light : dark;
        ps.push({
          x, y, s: step, c: pal[(Math.random() * pal.length) | 0], ph: Math.random() * 6.3,
          d: ((x - r.left) / r.width * .55 + (y - r.top) / r.height * .15 + Math.random() * .3) * 200,   // dissolves left to right
          life: 380 + Math.random() * 220, vx: 25 + Math.random() * 80, vy: -(20 + Math.random() * 80)
        });
      }
    });
    ps.sort((a, b) => a.c < b.c ? -1 : 1);                     // fewer fillStyle switches
    els.forEach(el => { el.style.transition = 'opacity .12s linear'; el.style.opacity = '0'; });
    const t0 = performance.now(), end = Math.max(...ps.map(p => p.d + p.life), 0);
    setTimeout(commit, 220);
    (function frame(now) {
      const t = now - t0;
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      let col = '';
      for (const p of ps) {
        const a = t - p.d; let x = p.x, y = p.y, sz = p.s, al = .95;
        if (a >= 0) {
          const k = a / p.life; if (k >= 1) continue;
          const sec = a / 1000;
          x += p.vx * sec + Math.sin(p.ph + sec * 8) * 3; y += p.vy * sec + 60 * sec * sec;
          sz = p.s * (1 - .6 * k); al = .95 * Math.pow(1 - k, 1.4);
        }
        if (p.c !== col) { ctx.fillStyle = col = p.c; }
        ctx.globalAlpha = al; ctx.fillRect(x, y, sz, sz);
      }
      if (t < end) requestAnimationFrame(frame); else cv.remove();
    })(t0);
  }
  // let the remaining cards slide into the gap instead of jumping
  function flip(mutate) {
    const key = el => (el.classList.contains('al') ? A : T)[+el.dataset.i], m = new Map();
    pg.querySelectorAll('.item,.al').forEach(el => m.set(key(el), [el.offsetLeft, el.offsetTop]));
    mutate();
    const mv = [];
    pg.querySelectorAll('.item,.al').forEach(el => {
      const o = m.get(key(el)); if (!o) return;
      const dx = o[0] - el.offsetLeft, dy = o[1] - el.offsetTop;
      if (dx || dy) { el.style.transition = 'none'; el.style.transform = 'translate(' + dx + 'px,' + dy + 'px)'; mv.push(el); }
    });
    if (!mv.length) return;
    void pg.offsetWidth;
    mv.forEach(el => { el.style.transition = ''; el.style.transform = ''; });
  }
  function dStart() {
    if (dt || (held === null && !sm)) return;
    const fold = tab === 'album' && op === null;
    if (sm && sset.size === 0) { toast('Select ' + (fold ? 'an album' : 'a trade') + ' first'); return; }
    $('pop').classList.remove('on'); $('dl').classList.add('go');
    dt = setTimeout(() => {
      dt = null; $('dl').classList.remove('go'); buzz(20);
      const sel = fold ? '.al' : '.item', gone = (sm ? [...sset] : [held]).map(i => ct.querySelector(sel + '[data-i="' + i + '"]'));
      busy = true;
      dust(gone, () => {
        busy = false;
        flip(() => {
          if (fold) {
            const ids = sm ? [...sset] : [held], r = delAlbums(ids), n = ids.length; exit(); draw();
            toast(n + (n === 1 ? ' album deleted' : ' albums deleted') + (r ? ' · ' + r + (r === 1 ? ' trade removed' : ' trades removed') : ''));
          }
          else if (sm) { const n = sset.size;[...sset].sort((a, b) => b - a).forEach(i => T.splice(i, 1)); exit(); draw(); toast(n + (n === 1 ? ' trade deleted' : ' trades deleted')); }
          else { T.splice(held, 1); exit(); draw(); toast('Trade deleted'); }
        });
      });
    }, 700);
  }
  // deleting an album also deletes its trades; trades of later albums are re-indexed
  function delAlbums(ids) {
    let n = 0;
    [...ids].sort((a, b) => b - a).forEach(i => {
      for (let k = T.length - 1; k >= 0; k--) { if (T[k][0] === i) { T.splice(k, 1); n++; } else if (T[k][0] > i) T[k][0]--; }
      A.splice(i, 1);
    });
    return n;
  }
  function cancel() { if (tm) { clearTimeout(tm); tm = null; } pg.querySelectorAll('.item.pr,.al.pr').forEach(x => x.classList.remove('pr')); }

  const ct = $('ct'), dl = $('dl');
  ct.addEventListener('pointerdown', e => {
    const it = e.target.closest('.item,.al'); if (!it || held !== null || sm) return;
    sx = e.clientX; sy = e.clientY; it.classList.add('pr');
    tm = setTimeout(() => { tm = null; it.classList.remove('pr'); enter(it); }, 450);
  });
  ct.addEventListener('pointermove', e => { if (tm && Math.hypot(e.clientX - sx, e.clientY - sy) > 8) cancel(); });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(n => ct.addEventListener(n, cancel));
  ct.addEventListener('contextmenu', e => e.preventDefault());
  ct.addEventListener('click', e => {
    if (sm) { const it = e.target.closest('.item,.al'); if (!it) return; const i = +it.dataset.i; sset.has(i) ? sset.delete(i) : sset.add(i); mark(); buzz(8); return; }
    if (held !== null) return;
    if (!(tab === 'album' && op === null)) { const c = e.target.closest('.item'); if (c) preview(+c.dataset.i, c); return; }
    const b = e.target.closest('.al'); if (!b || busy) return;
    busy = true; b.classList.add('on');
    setTimeout(() => { op = +b.dataset.i; busy = false; draw('r'); }, 380);
  });

  dl.addEventListener('pointerdown', dStart);
  dl.addEventListener('pointerup', () => dStop(true));
  dl.addEventListener('pointercancel', () => dStop(false));
  dl.addEventListener('pointerleave', () => dStop(false));
  dl.addEventListener('contextmenu', e => e.preventDefault());
  dl.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); dStart(); } });
  dl.addEventListener('keyup', e => { if (e.key === 'Enter' || e.key === ' ') dStop(true); });

  pg.addEventListener('click', e => { if (held !== null && Date.now() - ht > 300 && !e.target.closest('.item.held,.al.held')) exit(); });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') { exit(); return; }
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('#pg-journal [role=button],#pg-journal [role=tab]')) { e.preventDefault(); e.target.click(); }
  });
