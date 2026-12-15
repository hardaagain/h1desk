/* @frag src/playbook/js/delete.js — delete effect (dust, slide-gap): dust flip dStart. Shares the closure of the playbook IIFE (built by build.py, not loadable alone). defines: dust flip dStart sx cancel dl */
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
      const r = el.getBoundingClientRect(), im = el.querySelector('.pb-im'), ir = im && im.getBoundingClientRect();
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
    const key = el => el.dataset.id, m = new Map();
    pg.querySelectorAll('.pb-it').forEach(el => m.set(key(el), [el.offsetLeft, el.offsetTop]));
    mutate();
    const mv = [];
    pg.querySelectorAll('.pb-it').forEach(el => {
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
    if (sm && !sset.size) { toast('Select an item first'); return; }
    J('pop').classList.remove('on'); J('dl').classList.add('go');
    dt = setTimeout(() => {
      dt = 0; J('dl').classList.remove('go'); buzz(20);
      const gone = sm ? [...sset] : [held];
      dust(gone.map(i => ct.querySelector('.pb-it[data-id="' + i + '"]')), () => flip(() => {
        D[tab] = D[tab].filter(x => !gone.includes(x.id));
        exit(); render(); emit(); toast(gone.length + (gone.length === 1 ? ' item deleted' : ' items deleted'));
      }));
    }, 700);
  }

  let sx = 0, sy = 0, ptm = 0;
  const cancel = () => { clearTimeout(ptm); ptm = 0; ct.querySelectorAll('.pb-it.pr').forEach(x => x.classList.remove('pr')); };
  ct.addEventListener('pointerdown', e => {
    const it = e.target.closest('.pb-it'); if (!it || held !== null || sm) return;
    sx = e.clientX; sy = e.clientY; it.classList.add('pr');
    ptm = setTimeout(() => { ptm = 0; it.classList.remove('pr'); enter(it); }, 450);
  });
  ct.addEventListener('pointermove', e => { if (ptm && Math.hypot(e.clientX - sx, e.clientY - sy) > 8) cancel(); });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(n => ct.addEventListener(n, cancel));
  ct.addEventListener('contextmenu', e => e.preventDefault());
  ct.addEventListener('click', e => {
    const it = e.target.closest('.pb-it'); if (!it) return;
    if (sm) { const i = it.dataset.id; sset.has(i) ? sset.delete(i) : sset.add(i); sel(); buzz(8); return; }
    if (held === null) view(it.dataset.id);
  });

  const dl = J('dl');
  dl.addEventListener('pointerdown', dStart);
  dl.addEventListener('pointerup', () => dStop(true));
  ['pointercancel', 'pointerleave'].forEach(n => dl.addEventListener(n, () => dStop(false)));
  dl.addEventListener('contextmenu', e => e.preventDefault());
  dl.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); dStart(); } });
  dl.addEventListener('keyup', e => { if (e.key === 'Enter' || e.key === ' ') dStop(true); });
  pg.addEventListener('click', e => { if (held !== null && Date.now() - ht > 300 && !e.target.closest('.pb-it.held')) exit(); });
  J('sl').addEventListener('click', () => {
    if (held === null) return;
    sm = true; sset = new Set([held]); held = null;
    ct.querySelectorAll('.held').forEach(x => x.classList.remove('held'));
    setMode('sel'); sel(); toast('Tap a card to select');
  });
  J('sa').addEventListener('click', () => {
    const a = [...ct.querySelectorAll('.pb-it')].map(x => x.dataset.id), all = a.every(i => sset.has(i));
    a.forEach(i => all ? sset.delete(i) : sset.add(i)); sel();
  });
  J('cx').addEventListener('click', exit);
  J('ed').addEventListener('click', () => { if (held === null) return; const id = held; exit(); open(id); });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') { exit(); return; }
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('#pg-playbook [role=button],#pg-playbook [role=tab]')) { e.preventDefault(); e.target.click(); }
  });
  mark(); render();
  setTimeout(() => { if (!pg.hidden && D[tab].length) toast('Hold a card for options'); }, 500);
