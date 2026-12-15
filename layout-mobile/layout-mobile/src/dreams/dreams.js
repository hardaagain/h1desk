/* src/dreams/dreams.js — Dreams & goals (second tab of Overview). A dream = name + price + image. Profitable trades can be allocated to one from the trade form ("Allocate to"); the bar fills with their profit.
   Cards behave like the Playbook cards: tap = detail, hold = focus mode with the action bar (Edit / Select multiple / Delete by holding / Cancel), delete = dust effect.
   PORT (like Playbook): Dreams.snapshot() / hydrate(rows) / onChange(fn) for src/data/store.js; Dreams.list() + has(id) for the Journal form; Dreams.setSource({ trades }) with Journal.trades() items { dream, pnl, cur, sym, dir, d };
   Dreams.mount(el | null) = draw into / leave an element (called by Overview). Money: dream.cur is usd | cent | idr, a trade in another currency is converted at the Money.js rates.
   Image position: imgs[0].tf = "x,y,z,ar" (x,y 0..1 = which part of the picture sits where, z = zoom: 1 fills the card, below 1 shows the whole picture, ar = picture width / height). */
(function () {
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
  const IC = {
    sparkles: '<path d="M9.94 14.34 9 17l-.94-2.66a2 2 0 0 0-1.4-1.4L4 12l2.66-.94a2 2 0 0 0 1.4-1.4L9 7l.94 2.66a2 2 0 0 0 1.4 1.4L14 12l-2.66.94a2 2 0 0 0-1.4 1.4z"/><path d="M19 3v4"/><path d="M21 5h-4"/><path d="M19 17v4"/><path d="M21 19h-4"/>',
    plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    pencil: '<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/><path d="m15 5 4 4"/>',
    'image-plus': '<path d="M16 5h6"/><path d="M19 2v6"/><path d="M21 11.5V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7.5"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/><circle cx="9" cy="9" r="2"/>'
  };
  const ic = n => '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + IC[n] + '</svg>';
  const buzz = n => { try { navigator.vibrate && navigator.vibrate(n); } catch (e) {} };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  const D = [];                       // [{ id, name, target, cur, imgs: [{ src, tf? }] }]
  let SRC = {}, host = null, F = null, root = null, dlg = null, opener = null;
  const subs = new Set(), emit = () => subs.forEach(f => f());
  const q = s => dlg.querySelector(s);

  // saved so far = profit of the trades allocated to this dream, in the dream's currency
  const conv = (t, d) => (t.cur || 'usd') === d.cur ? t.pnl : Money.fromUsd(Money.toUsd(t.pnl, t.cur || 'usd'), d.cur);
  const tradesOf = d => (SRC.trades || []).filter(t => t.dream === d.id && t.pnl > 0);
  const savedOf = d => tradesOf(d).reduce((a, t) => a + conv(t, d), 0);
  const lab = s => { const p = s.split('-'); return MON[p[1] - 1] + ' ' + +p[2]; };

  // ---- image position: the card frame is 16:10, the picture is placed inside it by x / y / zoom ----
  const FA = 1.6;
  const parseTf = tf => { const a = String(tf || '').split(',').map(Number); return a.length === 4 && a.every(Number.isFinite) && a[3] > 0 ? { x: a[0], y: a[1], z: a[2], ar: a[3] } : null; };
  const tfStr = t => [t.x, t.y, t.z, t.ar].map(n => +n.toFixed(4)).join(',');
  const fitZ = ar => ar >= FA ? FA / ar : ar / FA;                                   // zoom at which the whole picture is visible
  const geo = t => { const wide = t.ar >= FA; return { wp: wide ? 100 * t.z * t.ar / FA : 100 * t.z, hp: wide ? 100 * t.z : 100 * t.z * FA / t.ar }; };   // picture size in % of the frame
  const imgStyle = t => { const g = geo(t); return `width:${g.wp.toFixed(2)}%;height:${g.hp.toFixed(2)}%;left:calc((100% - ${g.wp.toFixed(2)}%) * ${t.x.toFixed(4)});top:calc((100% - ${g.hp.toFixed(2)}%) * ${t.y.toFixed(4)})`; };
  const imgTag = (src, tf) => { const t = parseTf(tf); return `<img src="${esc(src)}" alt="" draggable="false"${t ? ` class="fx" style="${imgStyle(t)}"` : ''}>`; };

  function card(d, i, still) {
    const s = savedOf(d), r = d.target > 0 ? Math.min(1, s / d.target) : 0, done = d.target > 0 && s >= d.target, pc = done ? 100 : Math.floor(r * 100), im = d.imgs[0];
    return `<div class="dr-it dr-cd${done ? ' done' : ''}" role="button" tabindex="0" data-id="${d.id}" style="--k:${i}" aria-label="${esc(d.name)}, ${pc}% saved. Tap to open, hold for options">
      <div class="dr-im bz-dots">${im && im.src ? imgTag(im.src, im.tf) : ic('sparkles')}</div>
      <div class="dr-bd">
        <div class="dr-r1"><b class="dr-nm">${esc(d.name)}</b><span class="dr-tag ${done ? 'ok' : pc >= 50 ? 'mid' : ''}">${done ? 'Achieved' : pc + '%'}</span></div>
        <div class="dr-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pc}"><i class="dr-fl" style="width:${still ? (r * 100).toFixed(2) + '%' : 0}" data-w="${(r * 100).toFixed(2)}%"></i></div>
        <div class="dr-r2"><span><b>${Money.fmt(s, d.cur)}</b> saved</span><span>of ${Money.fmt(d.target, d.cur)}</span></div>
      </div></div>`;
  }

  function draw(still) {
    if (!host || !host.isConnected) return;
    host.innerHTML = `<div class="dr-ls${still ? ' still' : ''}">${D.map((d, i) => card(d, i, still)).join('')}${D.length ? '' : '<div class="dr-it ov-lg ov-em" style="--k:0">No dreams yet</div><p class="dr-hint">Tap + to add something you are trading for. Then pick it under "Allocate to" when you log a profitable trade, and the bar fills.</p>'}</div>`;
    if (!still) requestAnimationFrame(() => requestAnimationFrame(() => host && host.querySelectorAll('.dr-fl').forEach(b => { b.style.width = b.dataset.w; })));   // bars grow from empty
  }

  // ---- modal: add / edit / detail, same look as the Journal modal (.jm-*) ----
  const lock = on => document.querySelectorAll('.panel,.nav-host').forEach(x => { x.inert = on; });
  function ensureRoot() {
    if (root) return;
    root = document.createElement('div'); root.className = 'jm-root';
    root.innerHTML = '<div class="jm-back"></div><div class="jm" role="dialog" aria-modal="true" tabindex="-1"></div>';
    document.body.appendChild(root); dlg = root.querySelector('.jm');
    void root.offsetWidth;   // style the closed state first, or the first open has no transition
    root.querySelector('.jm-back').addEventListener('click', () => close());
    dlg.addEventListener('click', onDlg);
    dlg.addEventListener('change', onFile);
    dlg.addEventListener('input', onInput);
    dlg.addEventListener('pointerdown', dragStart); dlg.addEventListener('pointermove', dragMove);
    ['pointerup', 'pointercancel'].forEach(n => dlg.addEventListener(n, () => { drag = null; }));
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && root.classList.contains('open')) close(); });
  }
  const shell = (title, icon, inner, foot) => {
    ensureRoot(); opener = document.activeElement;
    dlg.innerHTML = `<div class="jm-h"><div class="jm-t">${ic(icon)}<span>${esc(title)}</span></div><button class="jm-x" type="button" data-x aria-label="Close">${ic('x')}</button></div><div class="jm-b">${inner}</div><div class="jm-f">${foot}</div>`;
    root.classList.add('open'); document.body.classList.add('jmodal'); lock(true);
    dlg.focus({ preventScroll: true });
  };
  function close(saved) {
    if (!root || !root.classList.contains('open')) return;
    if (!saved && F && F.src && F.src !== F.orig && F.src.startsWith('blob:')) URL.revokeObjectURL(F.src);
    F = null; drag = null; root.classList.remove('open'); document.body.classList.remove('jmodal'); lock(false);
    if (opener && opener.focus) opener.focus({ preventScroll: true });
  }

  // detail (tap on a card)
  function view(id) {
    const d = D.find(x => x.id === id); if (!d) return;
    const s = savedOf(d), r = d.target > 0 ? Math.min(1, s / d.target) : 0, done = d.target > 0 && s >= d.target, pc = done ? 100 : Math.floor(r * 100), im = d.imgs[0];
    const tr = tradesOf(d).sort((a, b) => a.d < b.d ? 1 : a.d > b.d ? -1 : 0);
    const rows = tr.map(t => `<div class="dr-tr">${window.Journal && Journal.symIcon && t.sym ? `<span class="dr-lg">${Journal.symIcon(t.sym)}</span>` : ''}<div><b>${esc(t.sym || 'Trade')}</b><i>${t.dir === 'short' ? 'Short' : 'Long'} · ${lab(t.d)}</i></div><span class="pos">${Money.fmt(t.pnl, t.cur || 'usd', true)}</span></div>`).join('');
    shell(d.name, 'sparkles', `
<div class="dr-im dr-vi bz-dots">${im && im.src ? imgTag(im.src, im.tf) : ic('sparkles')}</div>
<div><div class="dr-r1"><b class="dr-big">${Money.fmt(s, d.cur)}</b><span class="dr-tag ${done ? 'ok' : pc >= 50 ? 'mid' : ''}">${done ? 'Achieved' : pc + '%'}</span></div>
<div class="dr-bar"><i class="dr-fl" style="width:${(r * 100).toFixed(2)}%"></i></div>
<div class="bz-st dr-st"><div><i>${done ? 'status' : 'to go'}</i><b>${done ? 'Done' : Money.fmt(Math.max(0, d.target - s), d.cur)}</b></div><div><i>goal</i><b>${Money.fmt(d.target, d.cur)}</b></div><div><i>trades</i><b>${tr.length}</b></div></div></div>
<div><div class="jm-l">Allocated trades</div>${rows ? `<div class="dr-tl bz-tray">${rows}</div>` : '<div class="dr-none bz-tray">No trades allocated yet. Choose this dream under "Allocate to" when you log a profitable trade.</div>'}</div>`,
      `<button class="jm-bt" type="button" data-x>Close</button><button class="jm-bt pri" type="button" data-ed="${d.id}">Edit</button>`);
  }

  // add / edit
  const pickHtml = () => F.src
    ? `<div class="dr-pk has" id="dr-pk">${imgTag(F.src, F.tf && tfStr(F.tf))}<label class="dr-ch" for="dr-f">${ic('pencil')}Change</label></div>
<div class="dr-adj"><div class="jm-cs"><button class="jm-c" type="button" data-fx="fill" aria-pressed="false">Fill</button><button class="jm-c" type="button" data-fx="fit" aria-pressed="false">Fit</button></div>
<div class="dr-sl"><span>Zoom</span><input class="dr-z" id="dr-z" type="range" min="100" max="300" step="1" value="100" aria-label="Zoom" disabled></div>
<div class="dr-sl"><span>Left / Right</span><input class="dr-z" id="dr-px" type="range" min="0" max="100" step="1" value="50" aria-label="Move left or right" disabled></div>
<div class="dr-sl"><span>Up / Down</span><input class="dr-z" id="dr-py" type="range" min="0" max="100" step="1" value="50" aria-label="Move up or down" disabled></div>
<div class="dr-tip">Or drag the picture. A direction only moves when the picture is bigger than the card, so zoom in first.</div></div>`
    : `<label class="dr-pk" id="dr-pk" for="dr-f" tabindex="0">${ic('image-plus')}<span>Add image</span></label>`;
  function paint() {
    q('#dr-pw').innerHTML = pickHtml();
    const im = q('#dr-pk img'); if (!im) return;
    const go = () => { const ar = im.naturalWidth / im.naturalHeight; if (!(ar > 0) || !F) return; F.tf = F.tf ? { ...F.tf, ar } : { x: .5, y: .5, z: 1, ar }; syncAdj(); };
    im.complete && im.naturalWidth ? go() : im.addEventListener('load', go, { once: true });
  }
  function syncAdj() {
    const t = F && F.tf, im = q('#dr-pk img'), z = q('#dr-z'); if (!t || !im || !z) return;
    const fz = fitZ(t.ar), lo = Math.floor(Math.min(1, fz) * 100);
    z.min = lo; z.value = Math.round(clamp(t.z, lo / 100, 3) * 100); z.disabled = false;
    const g = geo(t);   // a direction can only move when the picture is wider / taller than the card
    [['#dr-px', t.x, g.wp], ['#dr-py', t.y, g.hp]].forEach(([id, v, sz]) => { const e = q(id); e.value = Math.round(v * 100); e.disabled = Math.abs(sz - 100) < .5; });
    im.classList.add('fx'); im.setAttribute('style', imgStyle(t));
    dlg.querySelectorAll('[data-fx]').forEach(b => b.setAttribute('aria-pressed', b.dataset.fx === 'fill' ? Math.abs(t.z - 1) < .01 : Math.abs(t.z - fz) < .01 && Math.abs(fz - 1) >= .01));
  }
  let drag = null;
  function dragStart(e) {
    const fr = e.target.closest('.dr-pk.has'); if (!fr || e.target.closest('.dr-ch') || !F || !F.tf) return;
    drag = { x: e.clientX, y: e.clientY, x0: F.tf.x, y0: F.tf.y, fr }; try { fr.setPointerCapture(e.pointerId); } catch (_) {}
  }
  function dragMove(e) {
    if (!drag || !F || !F.tf) return;
    const r = drag.fr.getBoundingClientRect(), g = geo(F.tf), w2 = r.width * g.wp / 100, h2 = r.height * g.hp / 100;
    if (Math.abs(r.width - w2) > 2) F.tf.x = clamp(drag.x0 + (e.clientX - drag.x) / (r.width - w2), 0, 1);   // the picture follows the finger
    if (Math.abs(r.height - h2) > 2) F.tf.y = clamp(drag.y0 + (e.clientY - drag.y) / (r.height - h2), 0, 1);
    syncAdj();
  }
  function onInput(e) {
    const w = e.target.closest('.jm-in'); if (w) w.classList.remove('bad');
    if (!F || !F.tf) return;
    if (e.target.id === 'dr-z') F.tf.z = +e.target.value / 100;
    else if (e.target.id === 'dr-px') F.tf.x = +e.target.value / 100;
    else if (e.target.id === 'dr-py') F.tf.y = +e.target.value / 100;
    else return;
    syncAdj();
  }

  function open(id) {
    const d = id ? D.find(x => x.id === id) : null, im = d && d.imgs[0];
    F = { id: d ? d.id : null, cur: d ? d.cur : 'usd', src: im && im.src || null, orig: im && im.src || null, tf: im ? parseTf(im.tf) : null };
    const cur = Money.list.map(k => `<button type="button" data-cu="${k}" aria-pressed="${k === F.cur}">${Money.label(k)}</button>`).join('');
    shell(d ? 'Edit dream' : 'New dream', d ? 'pencil' : 'sparkles', `
  <div><div class="jm-l">Image</div><div id="dr-pw"></div><input id="dr-f" type="file" accept="image/*" hidden></div>
  <div><label class="jm-l" for="dr-n">Name</label><div class="jm-in"><input id="dr-n" maxlength="40" autocomplete="off" placeholder="Supercar" value="${d ? esc(d.name) : ''}"></div></div>
  <div><div class="jm-l">Currency</div><div class="jm-seg" id="dr-cu" style="--n:3;--i:${Money.list.indexOf(F.cur)}" role="group" aria-label="Currency"><span class="jm-th"></span>${cur}</div></div>
  <div><label class="jm-l" for="dr-t">Price</label><div class="jm-in"><span class="jm-pf" id="dr-c">${Money.sym(F.cur)}</span><input id="dr-t" inputmode="decimal" autocomplete="off" placeholder="0" value="${d && d.target ? d.target : ''}"></div></div>`,
      `<button class="jm-bt" type="button" data-x>Cancel</button><button class="jm-bt pri" type="button" data-s>${d ? 'Save' : 'Add dream'}</button>`);
    paint();
  }
  function save() {
    const name = q('#dr-n').value.trim(), tv = parseFloat(q('#dr-t').value.replace(/\s/g, '').replace(',', '.')), target = Number.isFinite(tv) ? tv : 0;
    const bad = [!name && '#dr-n', !(target > 0) && '#dr-t'].filter(Boolean);
    if (bad.length) { bad.forEach(s => q(s).closest('.jm-in').classList.add('bad')); q(bad[0]).focus(); return; }
    const t = F.tf, moved = t && (Math.abs(t.z - 1) > .001 || Math.abs(t.x - .5) > .001 || Math.abs(t.y - .5) > .001);
    const imgs = F.src ? [moved ? { src: F.src, tf: tfStr(t) } : { src: F.src }] : [], d = F.id && D.find(x => x.id === F.id);
    if (d) Object.assign(d, { name, target, cur: F.cur, imgs }); else D.push({ id: uid(), name, target, cur: F.cur, imgs });
    if (F.orig && F.orig !== F.src && F.orig.startsWith('blob:')) URL.revokeObjectURL(F.orig);
    close(true); draw(true); emit();
  }
  function onDlg(e) {
    const t = e.target.closest('button'); if (!t) return;
    const ds = t.dataset;
    if ('x' in ds) return close();
    if ('s' in ds) return save();
    if ('ed' in ds) { close(); return open(ds.ed); }
    if ('cu' in ds) {
      F.cur = ds.cu; const g = t.parentNode, bs = [...g.querySelectorAll('button')];
      bs.forEach(b => b.setAttribute('aria-pressed', b === t)); g.style.setProperty('--i', bs.indexOf(t)); q('#dr-c').textContent = Money.sym(F.cur); return;
    }
    if ('fx' in ds && F && F.tf) { F.tf.x = F.tf.y = .5; F.tf.z = ds.fx === 'fit' ? fitZ(F.tf.ar) : 1; syncAdj(); }
  }
  // phone photos are big: scale to 1200px and re-encode, so the upload and the card stay light
  function shrink(file) {
    return new Promise(res => {
      const u = URL.createObjectURL(file), im = new Image();
      im.onload = () => {
        const k = Math.min(1, 1200 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u);
        c.toBlob(b => res(URL.createObjectURL(b || file)), 'image/jpeg', .85);
      };
      im.onerror = () => res(u);
      im.src = u;
    });
  }
  async function onFile(e) {
    if (e.target.id !== 'dr-f' || !e.target.files[0]) return;
    const u = await shrink(e.target.files[0]);
    if (!F) return URL.revokeObjectURL(u);
    if (F.src && F.src !== F.orig && F.src.startsWith('blob:')) URL.revokeObjectURL(F.src);
    F.src = u; F.tf = null; paint();
  }

  // ---- hold a card = focus mode + action bar (same behaviour as Playbook) ----
  const J = id => document.getElementById('drj-' + id), pgEl = document.getElementById('pg-overview'), body = document.body;
  let held = null, sm = false, sset = new Set(), ptm = 0, ht = 0, dt = 0, pt = 0, tt = 0, sx = 0, sy = 0;
  const items = () => host ? [...host.querySelectorAll('.dr-cd')] : [];
  function toast(s) { const e = document.getElementById('dr-ts'); e.textContent = s; e.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('on'), 1800); }
  function setMode(m) {
    pgEl.classList.toggle('hold', m === 'hold'); pgEl.classList.toggle('sel', m === 'sel');
    body.classList.toggle('dract', m !== ''); body.classList.toggle('drhold', m === 'hold'); body.classList.toggle('drsel', m === 'sel');
  }
  const sel = () => { items().forEach(x => x.classList.toggle('sl', sset.has(x.dataset.id))); J('cn').textContent = sset.size; };
  function enter(it) { held = it.dataset.id; it.classList.add('held'); setMode('hold'); ht = Date.now(); buzz(12); }
  function dStop(show) {
    if (!dt) return;
    clearTimeout(dt); dt = 0; J('dl').classList.remove('go');
    if (show) { const p = J('pop'); p.classList.add('on'); clearTimeout(pt); pt = setTimeout(() => p.classList.remove('on'), 1300); }
  }
  function exit() {
    dStop(false); J('pop').classList.remove('on');
    held = null; sm = false; sset.clear(); setMode('');
    items().forEach(x => x.classList.remove('held', 'sl'));
  }
  // delete effect: the card turns to ash and drifts apart (canvas, ~0.8s)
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
      const r = el.getBoundingClientRect(), im = el.querySelector('.dr-im'), ir = im && im.getBoundingClientRect();
      for (let y = r.top; y < r.bottom; y += step) for (let x = r.left; x < r.right; x += step) {
        const pal = ir && x >= ir.left && x <= ir.right && y >= ir.top && y <= ir.bottom ? light : dark;
        ps.push({ x, y, s: step, c: pal[(Math.random() * pal.length) | 0], ph: Math.random() * 6.3, d: ((x - r.left) / r.width * .55 + (y - r.top) / r.height * .15 + Math.random() * .3) * 200, life: 380 + Math.random() * 220, vx: 25 + Math.random() * 80, vy: -(20 + Math.random() * 80) });
      }
    });
    ps.sort((a, b) => a.c < b.c ? -1 : 1);
    els.forEach(el => { el.style.transition = 'opacity .12s linear'; el.style.opacity = '0'; });
    const t0 = performance.now(), end = Math.max(...ps.map(p => p.d + p.life), 0);
    setTimeout(commit, 220);
    (function frame(now) {
      const t = now - t0; ctx.clearRect(0, 0, innerWidth, innerHeight); let col = '';
      for (const p of ps) {
        const a = t - p.d; let x = p.x, y = p.y, sz = p.s, al = .95;
        if (a >= 0) { const k = a / p.life; if (k >= 1) continue; const sec = a / 1000; x += p.vx * sec + Math.sin(p.ph + sec * 8) * 3; y += p.vy * sec + 60 * sec * sec; sz = p.s * (1 - .6 * k); al = .95 * Math.pow(1 - k, 1.4); }
        if (p.c !== col) { ctx.fillStyle = col = p.c; }
        ctx.globalAlpha = al; ctx.fillRect(x, y, sz, sz);
      }
      if (t < end) requestAnimationFrame(frame); else cv.remove();
    })(t0);
  }
  // the remaining cards slide into the gap instead of jumping
  function flip(mutate) {
    const m = new Map(); host.querySelectorAll('.dr-it').forEach(el => m.set(el.dataset.id, [el.offsetLeft, el.offsetTop]));
    mutate();
    const mv = [];
    host.querySelectorAll('.dr-it').forEach(el => {
      const o = m.get(el.dataset.id); if (!o) return;
      const dx = o[0] - el.offsetLeft, dy = o[1] - el.offsetTop;
      if (dx || dy) { el.style.transition = 'none'; el.style.transform = 'translate(' + dx + 'px,' + dy + 'px)'; mv.push(el); }
    });
    if (!mv.length) return;
    void host.offsetWidth;
    mv.forEach(el => { el.style.transition = ''; el.style.transform = ''; });
  }
  function dStart() {
    if (dt || (held === null && !sm)) return;
    if (sm && !sset.size) { toast('Select a dream first'); return; }
    J('pop').classList.remove('on'); J('dl').classList.add('go');
    dt = setTimeout(() => {
      dt = 0; J('dl').classList.remove('go'); buzz(20);
      const gone = sm ? [...sset] : [held];
      dust(gone.map(i => host.querySelector('.dr-cd[data-id="' + i + '"]')), () => flip(() => {
        for (const i of gone) { const k = D.findIndex(x => x.id === i); if (k >= 0) D.splice(k, 1); }
        exit(); draw(true); emit(); toast(gone.length + (gone.length === 1 ? ' dream deleted' : ' dreams deleted'));
      }));
    }, 700);
  }
  const cancel = () => { clearTimeout(ptm); ptm = 0; items().forEach(x => x.classList.remove('pr')); };
  function onHostEvt(e) {
    if (e.type === 'pointerdown') {
      const it = e.target.closest('.dr-cd'); if (!it || held !== null || sm) return;
      sx = e.clientX; sy = e.clientY; it.classList.add('pr');
      ptm = setTimeout(() => { ptm = 0; it.classList.remove('pr'); enter(it); }, 450);
    } else if (e.type === 'pointermove') { if (ptm && Math.hypot(e.clientX - sx, e.clientY - sy) > 8) cancel(); }
    else if (e.type === 'click') {
      const it = e.target.closest('.dr-cd');
      if (!it) return;
      if (sm) { const i = it.dataset.id; sset.has(i) ? sset.delete(i) : sset.add(i); sel(); buzz(8); return; }
      if (held === null) view(it.dataset.id);
    } else if (e.type === 'keydown') {
      if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('.dr-cd')) { e.preventDefault(); e.target.click(); }
    } else if (e.type === 'contextmenu') e.preventDefault();
    else cancel();
  }
  const dl = J('dl');
  dl.addEventListener('pointerdown', dStart);
  dl.addEventListener('pointerup', () => dStop(true));
  ['pointercancel', 'pointerleave'].forEach(n => dl.addEventListener(n, () => dStop(false)));
  dl.addEventListener('contextmenu', e => e.preventDefault());
  dl.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); dStart(); } });
  dl.addEventListener('keyup', e => { if (e.key === 'Enter' || e.key === ' ') dStop(true); });
  pgEl.addEventListener('click', e => { if (held !== null && Date.now() - ht > 300 && !e.target.closest('.dr-cd.held')) exit(); });
  J('sl').addEventListener('click', () => {
    if (held === null) return;
    sm = true; sset = new Set([held]); held = null; items().forEach(x => x.classList.remove('held'));
    setMode('sel'); sel(); toast('Tap a card to select');
  });
  J('sa').addEventListener('click', () => { const a = items().map(x => x.dataset.id), all = a.every(i => sset.has(i)); a.forEach(i => all ? sset.delete(i) : sset.add(i)); sel(); });
  J('cx').addEventListener('click', exit);
  J('ed').addEventListener('click', () => { if (held === null) return; const id = held; exit(); open(id); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && (held !== null || sm)) exit(); });

  window.Dreams = {
    list: () => D.map(d => ({ id: d.id, name: d.name, cur: d.cur })),
    has: id => D.some(d => d.id === id),
    setSource(s) { SRC = s; draw(); },
    add() { if (held === null && !sm) open(); },
    onChange: fn => { subs.add(fn); return () => subs.delete(fn); },
    mount(el) {
      if (host !== el) exit();
      host = el;
      if (el && !el._dr) { el._dr = 1; ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'pointerleave', 'click', 'keydown', 'contextmenu'].forEach(n => el.addEventListener(n, onHostEvt)); }
      draw();
    },
    hydrate(rows) {
      exit(); D.length = 0;
      rows.forEach(r => D.push({ id: r.id, name: r.name, target: +r.target || 0, cur: r.currency || 'usd', imgs: r.imgs || [] }));
      draw();
    },
    snapshot: () => D.map((d, i) => ({ id: d.id, name: d.name, target: d.target, currency: d.cur, pos: i, imgs: d.imgs.filter(x => x.src).map(x => x.tf ? { src: x.src, tf: x.tf } : { src: x.src }) }))
  };
})();
