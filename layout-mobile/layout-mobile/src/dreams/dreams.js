/* src/dreams/dreams.js — Dreams & goals (second tab of Overview). A dream = name + price + image. Profitable trades can be allocated to one from the trade form ("Allocate to"); the bar fills with their profit.
   PORT (like Playbook): Dreams.snapshot() / hydrate(rows) / onChange(fn) for src/data/store.js; Dreams.list() + has(id) for the Journal form; Dreams.setSource({ trades }) with Journal.trades() items { dream, pnl, cur };
   Dreams.mount(el | null) = draw into / leave an element (called by Overview). Money amounts: dream.cur is usd | cent | idr, a trade in another currency is converted at the Money.js rates. */
(function () {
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

  const D = [];                       // [{ id, name, target, cur, imgs: [{ src }] }]
  let SRC = {}, host = null, F = null, root = null, dlg = null, opener = null;
  const subs = new Set(), emit = () => subs.forEach(f => f());
  const q = s => dlg.querySelector(s);

  // saved so far = profit of the trades allocated to this dream, in the dream's currency
  const savedOf = d => (SRC.trades || []).reduce((a, t) => t.dream === d.id && t.pnl > 0 ? a + ((t.cur || 'usd') === d.cur ? t.pnl : Money.fromUsd(Money.toUsd(t.pnl, t.cur || 'usd'), d.cur)) : a, 0);

  function card(d, i) {
    const s = savedOf(d), r = d.target > 0 ? Math.min(1, s / d.target) : 0, done = d.target > 0 && s >= d.target, pc = done ? 100 : Math.floor(r * 100), img = d.imgs[0] && d.imgs[0].src;
    return `<div class="dr-it dr-cd${done ? ' done' : ''}" role="button" tabindex="0" data-id="${d.id}" style="--k:${i}" aria-label="${esc(d.name)}, ${pc}% saved. Tap to edit">
      <div class="dr-im">${img ? `<img src="${esc(img)}" alt="" draggable="false">` : ic('sparkles')}${done ? `<span class="dr-ok">${ic('check')}Achieved</span>` : ''}</div>
      <div class="dr-bd">
        <div class="dr-r1"><b class="dr-nm">${esc(d.name)}</b><span class="dr-pr">${Money.fmt(d.target, d.cur)}</span></div>
        <div class="dr-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pc}"><i class="dr-fl" style="width:0" data-w="${(r * 100).toFixed(2)}%"></i></div>
        <div class="dr-r2"><span><b>${Money.fmt(s, d.cur)}</b> saved</span><span>${pc}%</span></div>
      </div></div>`;
  }

  function draw() {
    if (!host || !host.isConnected) return;
    host.innerHTML = `<div class="dr-ls">${D.map(card).join('')}<button class="dr-it dr-new" type="button" data-new style="--k:${D.length}">${ic('plus')}<span>New dream</span></button>${D.length ? '' : '<p class="dr-hint">Add something you are trading for. Then pick it under "Allocate to" when you log a profitable trade, and the bar fills.</p>'}</div>`;
    requestAnimationFrame(() => requestAnimationFrame(() => host && host.querySelectorAll('.dr-fl').forEach(b => { b.style.width = b.dataset.w; })));   // bars grow from empty
  }

  // ---- add / edit modal: same look as the Journal modal (.jm-*) ----
  const lock = on => document.querySelectorAll('.panel,.nav-host').forEach(x => { x.inert = on; });
  function ensureRoot() {
    if (root) return;
    root = document.createElement('div'); root.className = 'jm-root';
    root.innerHTML = '<div class="jm-back"></div><div class="jm" role="dialog" aria-modal="true" tabindex="-1"></div>';
    document.body.appendChild(root); dlg = root.querySelector('.jm');
    root.querySelector('.jm-back').addEventListener('click', close);
    dlg.addEventListener('click', onDlg);
    dlg.addEventListener('change', onFile);
    dlg.addEventListener('input', e => { const w = e.target.closest('.jm-in'); if (w) w.classList.remove('bad'); });
    dlg.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'dr-pk') { e.preventDefault(); q('#dr-f').click(); } });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && root.classList.contains('open')) close(); });
  }
  const picker = () => F.src ? `<img src="${esc(F.src)}" alt=""><span class="dr-ch">${ic('pencil')}Change</span>` : `${ic('image-plus')}<span>Add image</span>`;
  function open(id) {
    const d = id ? D.find(x => x.id === id) : null, im = d && d.imgs[0] ? d.imgs[0].src : null;
    F = { id: d ? d.id : null, cur: d ? d.cur : 'usd', src: im, orig: im, arm: 0 };
    ensureRoot(); opener = document.activeElement;
    const cur = Money.list.map(k => `<button type="button" data-cu="${k}" aria-pressed="${k === F.cur}">${Money.label(k)}</button>`).join('');
    dlg.innerHTML = `<div class="jm-h"><div class="jm-t">${ic(d ? 'pencil' : 'sparkles')}<span>${d ? 'Edit dream' : 'New dream'}</span></div><button class="jm-x" type="button" data-x aria-label="Close">${ic('x')}</button></div>
<div class="jm-b">
  <div><div class="jm-l">Image</div><label class="dr-pk${F.src ? ' has' : ''}" id="dr-pk" for="dr-f" tabindex="0">${picker()}</label><input id="dr-f" type="file" accept="image/*" hidden></div>
  <div><label class="jm-l" for="dr-n">Name</label><div class="jm-in"><input id="dr-n" maxlength="40" autocomplete="off" placeholder="Supercar" value="${d ? esc(d.name) : ''}"></div></div>
  <div><div class="jm-l">Currency</div><div class="jm-seg" id="dr-cu" style="--n:3;--i:${Money.list.indexOf(F.cur)}" role="group" aria-label="Currency"><span class="jm-th"></span>${cur}</div></div>
  <div><label class="jm-l" for="dr-t">Price</label><div class="jm-in"><span class="jm-pf" id="dr-c">${Money.sym(F.cur)}</span><input id="dr-t" inputmode="decimal" autocomplete="off" placeholder="0" value="${d && d.target ? d.target : ''}"></div></div>
  ${d ? '<button class="jm-bt dr-del" type="button" data-del>Delete dream</button>' : ''}
</div>
<div class="jm-f"><button class="jm-bt" type="button" data-x>Cancel</button><button class="jm-bt pri" type="button" data-s>${d ? 'Save' : 'Add dream'}</button></div>`;
    root.classList.add('open'); document.body.classList.add('jmodal'); lock(true);
    dlg.focus({ preventScroll: true });
  }
  function close(saved) {
    if (!root || !root.classList.contains('open')) return;
    if (!saved && F && F.src && F.src !== F.orig && F.src.startsWith('blob:')) URL.revokeObjectURL(F.src);
    F = null; root.classList.remove('open'); document.body.classList.remove('jmodal'); lock(false);
    if (opener && opener.focus) opener.focus({ preventScroll: true });
  }
  function save() {
    const name = q('#dr-n').value.trim(), tv = parseFloat(q('#dr-t').value.replace(/\s/g, '').replace(',', '.')), target = Number.isFinite(tv) ? tv : 0;
    const bad = [!name && '#dr-n', !(target > 0) && '#dr-t'].filter(Boolean);
    if (bad.length) { bad.forEach(s => q(s).closest('.jm-in').classList.add('bad')); q(bad[0]).focus(); return; }
    const imgs = F.src ? [{ src: F.src }] : [], d = F.id && D.find(x => x.id === F.id);
    if (d) Object.assign(d, { name, target, cur: F.cur, imgs }); else D.push({ id: uid(), name, target, cur: F.cur, imgs });
    if (F.orig && F.orig !== F.src && F.orig.startsWith('blob:')) URL.revokeObjectURL(F.orig);
    close(true); draw(); emit();
  }
  function onDlg(e) {
    const t = e.target.closest('button'); if (!t) return;
    if ('x' in t.dataset) return close();
    if ('s' in t.dataset) return save();
    if ('cu' in t.dataset) {
      F.cur = t.dataset.cu; const g = t.parentNode, bs = [...g.querySelectorAll('button')];
      bs.forEach(b => b.setAttribute('aria-pressed', b === t)); g.style.setProperty('--i', bs.indexOf(t)); q('#dr-c').textContent = Money.sym(F.cur); return;
    }
    if ('del' in t.dataset) {
      if (!F.arm) { F.arm = 1; t.textContent = 'Tap again to delete'; setTimeout(() => { if (F && t.isConnected) { F.arm = 0; t.textContent = 'Delete dream'; } }, 3000); return; }
      const i = D.findIndex(x => x.id === F.id); if (i >= 0) D.splice(i, 1);
      close(true); draw(); emit();
    }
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
    F.src = u; const p = q('#dr-pk'); p.classList.add('has'); p.innerHTML = picker();
  }

  function onHost(e) {
    if (e.type === 'keydown' && !(e.key === 'Enter' || e.key === ' ')) return;
    const c = e.target.closest('.dr-cd, .dr-new'); if (!c) return;
    e.preventDefault(); open(c.dataset.id);
  }

  window.Dreams = {
    list: () => D.map(d => ({ id: d.id, name: d.name, cur: d.cur })),
    has: id => D.some(d => d.id === id),
    setSource(s) { SRC = s; draw(); },
    onChange: fn => { subs.add(fn); return () => subs.delete(fn); },
    mount(el) {
      host = el;
      if (el && !el._dr) { el._dr = 1; el.addEventListener('click', onHost); el.addEventListener('keydown', onHost); }
      draw();
    },
    hydrate(rows) {
      D.length = 0;
      rows.forEach(r => D.push({ id: r.id, name: r.name, target: +r.target || 0, cur: r.currency || 'usd', imgs: r.imgs || [] }));
      draw();
    },
    snapshot: () => D.map((d, i) => ({ id: d.id, name: d.name, target: d.target, currency: d.cur, pos: i, imgs: d.imgs.filter(x => x.src).map(x => ({ src: x.src })) }))
  };
})();
