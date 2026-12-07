/* @frag src/journal/js/preview.js — trade preview, stacked images + swipe: follow pvPlace pvLayout pvInfo preview pvClose pvNext. Shares the closure of the journal IIFE (built by build.py, not loadable alone). defines: follow pvPlace pvLayout pvInfo preview pvClose pvNext pt0 hold pv pst P pvT pvF */
  // keep the form scrolled to the bottom while a panel slides open, so it opens in view
  function follow() {
    const b = q('.jm-b'), end = performance.now() + 450;
    (function k() { b.scrollTop = b.scrollHeight; if (performance.now() < end) requestAnimationFrame(k); })();
  }
  dlg.addEventListener('scroll', e => {
    const c = e.target; if (c.classList && c.classList.contains('jm-b')) ddClose();
    if (!f || !c.classList || !c.classList.contains('jm-wc')) return;
    const i = Math.max(0, Math.min(c.children.length - 1, Math.round(c.scrollTop / 36))), cur = c.children[i];
    if (cur.classList.contains('on')) return;
    const prev = c.querySelector('.on'); if (prev) prev.classList.remove('on');
    cur.classList.add('on'); buzz(5);
    if (c.id === 'jm-wh') f.h = i; else f.mi = i;
    q('#jm-tv').textContent = p2(f.h) + ':' + p2(f.mi);
  }, true);
  dlg.addEventListener('change', e => {
    if (e.target.id !== 'jm-f' || !f) return;
    addImgs(e.target.files);
  });
  dlg.addEventListener('keydown', e => {
    if (e.key === 'Enter' && f && e.target.tagName === 'INPUT' && e.target.type !== 'file') { e.preventDefault(); f.kind === 'album' ? saveAlbum() : saveTrade(); }
  });
  let pt0 = 0;
  const hold = () => Math.max(0, 160 - (performance.now() - pt0));
  dlg.addEventListener('pointerdown', e => { const b = e.target.closest('.jm-bt'); if (b) { b.classList.add('pr'); pt0 = performance.now(); } });
  ['pointerup', 'pointercancel'].forEach(n => document.addEventListener(n, () => {
    dlg.querySelectorAll('.jm-bt.pr').forEach(b => setTimeout(() => b.classList.remove('pr'), hold()));
  }));
  mr.querySelector('.jm-back').addEventListener('click', mClose);
  document.addEventListener('keydown', e => {
    if (pv.classList.contains('open')) { if (e.key === 'Escape') pvClose(); else if (e.key === 'ArrowLeft') pvNext(-1, 0); else if (e.key === 'ArrowRight') pvNext(1, 0); else if (e.key === 'ArrowUp') pvNext(0, -1); else if (e.key === 'ArrowDown') pvNext(0, 1); return; }
    if (e.key === 'Escape') { if (dd) ddClose(); else mClose(); }
  });

  /* ---- preview: tap a trade card. stacked bare images, swipe to change ---- */
  const pv = document.createElement('div');
  pv.className = 'jv-root'; pv.tabIndex = -1;
  pv.setAttribute('role', 'dialog'); pv.setAttribute('aria-modal', 'true'); pv.setAttribute('aria-label', 'Trade preview');
  pv.innerHTML = '<div class="jv-back"></div><button class="jv-x" type="button" aria-label="Close preview">' + ic('x') + '</button><div class="jv-st"></div><div class="jv-in"></div>';
  document.body.appendChild(pv);
  const pst = pv.querySelector('.jv-st'), pin = pv.querySelector('.jv-in');
  let P = null, pOpener = null, pd = null;
  // layer `pos` (0 = front) peeks 12px above the one in front of it and is a little narrower
  const pvT = pos => pos > 0 ? 'translateY(' + (-12 * pos) + 'px) scaleX(' + (1 - .07 * pos) + ')' : '';
  const pvF = pos => pos > 0 ? 'brightness(' + (1 - .22 * pos) + ')' : '';
  function pvPlace(idx) {
    const pos = P.o.indexOf(idx), c = P.els[idx];
    c.style.zIndex = P.o.length - pos; c.style.opacity = pos > 2 ? 0 : 1;
    c.style.filter = pvF(pos); c.style.transform = pvT(pos);
  }
  function pvLayout(skip) { P.o.forEach(idx => { if (idx !== skip) pvPlace(idx); }); }
  function pvInfo(cur) {
    pin.querySelector('.jv-tf').textContent = P.sh[cur].tf;
    pin.querySelectorAll('.jv-dots i').forEach((d, i) => d.classList.toggle('on', i === cur));
  }
  const SES = { asia: 'Asia', london: 'London', ny: 'New York' };
  function preview(i, opener) {
    const t = T[i]; if (!t) return;
    const sh = shots(t, i), s = S[t[2]], m = t[4];
    P = { sh, o: sh.map((_, j) => j), els: [], busy: false };
    pst.innerHTML = '';
    sh.forEach(x => {
      const c = document.createElement('div'); c.className = 'jv-c';
      if (x.src) { const im = new Image(); im.alt = ''; im.draggable = false; im.src = x.src; c.appendChild(im); } else c.innerHTML = x.svg;
      pst.appendChild(c); P.els.push(c);
    });
    pin.innerHTML = `<div class="jv-pill">${sym(t[2])}<span>${t[2]}${s.f ? '<span class="f">!</span>' : ''}</span><i class="jv-sp"></i><span class="jv-tf"></span>${m && m.dir ? `<i class="jv-sp"></i><span class="jv-dir ${m.dir}">${ic(m.dir === 'long' ? 'trending-up' : 'trending-down')}${m.dir === 'long' ? 'Long' : 'Short'}</span>` : ''}</div><div class="jv-cp">${m ? `<i class="rs" style="background:${RC[m.res]}"></i>` : ''}${m && m.ses ? SES[m.ses] + ' · ' : ''}${A[t[0]][0]} · ${t[3]}</div>` + (sh.length > 1 ? `<div class="jv-dots">${sh.map(() => '<i></i>').join('')}</div>` : '');
    pvLayout(); pvInfo(0);
    pOpener = opener || document.activeElement;
    pv.classList.add('open'); body.classList.add('jmodal'); lock(true);
    pv.focus({ preventScroll: true });
  }
  function pvClose() {
    if (!pv.classList.contains('open')) return;
    pv.classList.remove('open'); body.classList.remove('jmodal'); lock(false);
    P = null; pd = null;
    if (pOpener && pOpener.focus && document.contains(pOpener)) pOpener.focus({ preventScroll: true });
  }
  // the front image slides out in the direction it was thrown, drops behind the stack, then settles at the back
  function pvNext(dx, dy) {
    if (!P || P.busy || P.o.length < 2) return;
    const st = P, idx = st.o[0], c = st.els[idx], w = pst.offsetWidth, m = Math.hypot(dx, dy) || 1, ux = dx / m, uy = dy / m;
    st.busy = true;
    c.style.zIndex = st.o.length + 1;
    c.style.transition = 'transform .26s cubic-bezier(.2,.8,.3,1)';
    c.style.transform = 'translate(' + ux * w * 1.05 + 'px,' + uy * w * 1.05 + 'px) rotate(' + ux * 16 + 'deg)';
    st.o.push(st.o.shift());
    pvInfo(st.o[0]);
    pvLayout(idx);                       // the rest of the stack moves up right away
    setTimeout(() => {
      if (P !== st) return;
      c.style.transition = '';           // back to the css spring
      pvPlace(idx);                      // slips behind the others into the last slot
      st.busy = false;
    }, 260);
  }
  pst.addEventListener('pointerdown', e => {
    if (!P || P.busy) return;
    if (pst.setPointerCapture) pst.setPointerCapture(e.pointerId);
    pd = { x: e.clientX, y: e.clientY, t: e.timeStamp, dx: 0, dy: 0, c: P.els[P.o[0]] };
    P.els.forEach(c => { c.style.transition = 'none'; });
  });
  // the front image follows the finger in any direction; the layers behind lean in as it leaves
  pst.addEventListener('pointermove', e => {
    if (!pd || !P) return;
    pd.dx = e.clientX - pd.x; pd.dy = e.clientY - pd.y;
    pd.c.style.transform = 'translate(' + pd.dx + 'px,' + pd.dy + 'px) rotate(' + Math.max(-25, Math.min(25, pd.dx / 14)) + 'deg)';
    const k = Math.min(1, Math.hypot(pd.dx, pd.dy) / (pst.offsetWidth * .55));
    P.o.forEach((idx, pos) => {
      if (!pos) return;
      const c = P.els[idx];
      c.style.transform = pvT(pos - k); c.style.filter = pvF(pos - k);
    });
  });
  const pdEnd = e => {
    if (!pd) return;
    const { dx, dy } = pd, dist = Math.hypot(dx, dy), v = dist / Math.max(1, e.timeStamp - pd.t);
    pd = null;
    if (!P) return;
    P.els.forEach(c => { c.style.transition = ''; });
    if (P.o.length > 1 && (dist > 70 || (v > .4 && dist > 20))) pvNext(dx, dy);
    else pvLayout();
  };
  ['pointerup', 'pointercancel'].forEach(n => pst.addEventListener(n, pdEnd));
  pv.addEventListener('click', e => { if (e.target === pv || e.target.classList.contains('jv-back') || e.target.closest('.jv-x')) pvClose(); });
