/* @frag src/playbook/js/modal.js — add/edit modal + image viewer: build drawImgs open view close done save. Shares the closure of the playbook IIFE (built by build.py, not loadable alone). defines: build drawImgs open view close done save pg buzz */
  function build() {
    root = document.createElement('div');
    root.className = 'pm-root';
    root.innerHTML = `<div class="pm-back"></div><section class="pm" role="dialog" aria-modal="true" aria-labelledby="pm-tt" tabindex="-1"><div class="pm-h"><div class="pm-t" id="pm-tt"></div><button class="pm-x" type="button" aria-label="Close">${ic('x')}</button></div><div class="pm-b"><div class="pm-fld"><div><label class="pm-l" for="pm-n"></label><div class="pm-in"><input id="pm-n" maxlength="80" autocomplete="off"></div></div><div><label class="pm-l" for="pm-d"></label><div class="pm-in ta"><textarea id="pm-d" maxlength="600"></textarea></div></div><div id="pm-im"><div class="pm-l">Images <span>up to ${MAX}</span></div><div class="pm-ig"></div></div></div><div class="pm-vw" hidden></div></div><div class="pm-f"><button class="pm-bt pri" type="button">Save</button></div></section>`;
    body.append(root); void root.offsetWidth;   // style the closed state first, or the first open has no transition
    const q = s => root.querySelector(s);
    el = { tt: q('#pm-tt'), n: q('#pm-n'), d: q('#pm-d'), nl: q('label[for=pm-n]'), dl: q('label[for=pm-d]'), im: q('#pm-im'), g: q('.pm-ig'), sv: q('.pri'), f: q('.pm-fld'), vw: q('.pm-vw'), dg: q('.pm'), ft: q('.pm-f') };
    q('.pm-back').onclick = q('.pm-x').onclick = close;
    el.sv.onclick = save;
    el.g.onclick = e => { const b = e.target.closest('.pm-rm'); if (b) { imgs.splice(+b.dataset.i, 1); drawImgs(); } };
    el.g.onchange = e => {
      [...e.target.files].slice(0, MAX - imgs.length).forEach(f => imgs.push({ src: URL.createObjectURL(f) }));   // blob: like Journal and Dreams, the store uploads only blob: images (a data: URL was never saved)
      drawImgs();
    };
    addEventListener('keydown', e => { if (e.key === 'Escape' && root.classList.contains('open')) close(); });
  }
  function drawImgs() {
    el.g.innerHTML = imgs.map((m, i) => `<div class="pm-it"><span class="pm-ti">${im(m)}<button class="pm-rm" type="button" data-i="${i}" aria-label="Remove image">${ic('x')}</button></span></div>`).join('') +
      (imgs.length < MAX ? `<div class="pm-it"><label class="pm-ti pm-add">${ic('img')}Add<input class="pm-fi" type="file" accept="image/*" multiple></label></div>` : '');
  }
  function open(id) {
    if (!root) build();
    opener = document.activeElement;
    el.f.hidden = false; el.ft.hidden = false; el.vw.hidden = true; el.dg.classList.remove('pv');
    const c = C[tab], x = id && D[tab].find(i => i.id === id);
    cur = { id: x ? x.id : null, tab };
    el.tt.innerHTML = ic(c.ic) + (x ? 'Edit ' : 'New ') + c.one;
    el.nl.textContent = c.n[0]; el.dl.textContent = c.d[0];
    el.n.placeholder = c.n[1]; el.d.placeholder = c.d[1];
    el.n.value = x ? x.name : ''; el.d.value = x ? x.desc : '';
    imgs = x ? x.imgs.slice() : [];
    el.im.hidden = !c.img; if (c.img) drawImgs();
    body.classList.add('pmodal'); root.classList.add('open');
    root.querySelector('.pm').focus();
  }
  function view(id) {
    if (!root) build();
    opener = document.activeElement;
    const x = D[tab].find(i => i.id === id), c = C[tab];
    el.tt.innerHTML = ic(c.ic) + c.label;
    el.f.hidden = true; el.ft.hidden = true; el.vw.hidden = false; el.dg.classList.add('pv');
    const k = ST[x.id] || { w: 0, l: 0 }, n = k.w + k.l, r = n ? Math.round(100 * k.w / n) : 0, nI = x.imgs.length;
    const gal = nI ? `<div class="pm-vg"><div class="pm-vs bz-tray">${x.imgs.map(m => `<div class="pm-vi">${im(m)}</div>`).join('')}</div><span class="bz-chip pb-ch pm-vc">${ic('layers')}<span><b>1</b>${nI > 1 ? '/' + nI : ''}</span></span></div>` : '';
    const head = `<div class="pm-vh"><div class="pm-vn">${esc(x.name)}</div>${x.type === 'logic' && n ? `<span class="pb-lr"><i>win rate</i><b>${r}%</b></span>` : ''}</div>${x.desc ? `<div class="pm-vt">${esc(x.desc)}</div>` : ''}`;
    const foot = x.type === 'model' ? `<div class="bz-st pb-st"><div><i>win rate</i><b>${n ? r + '%' : '\u2014'}</b></div><div><i>win</i><b>${k.w}</b></div><div><i>losses</i><b>${k.l}</b></div></div>`
      : x.type === 'logic' ? `<div class="pb-lb"><div class="pb-bar2"><i style="width:${r}%"></i></div><div class="pb-lt"><span>${n ? k.w + ' win' : 'No trades yet'}</span>${n ? `<span>${k.l} ${k.l === 1 ? 'loss' : 'losses'}</span>` : ''}</div></div>` : '';
    el.vw.innerHTML = gal + `<div class="pm-vb">${head}</div>` + foot;
    const sc = el.vw.querySelector('.pm-vs'), cn = el.vw.querySelector('.pm-vc b');
    if (sc && cn) sc.addEventListener('scroll', () => { cn.textContent = Math.round(sc.scrollLeft / (sc.firstChild.offsetWidth + 6)) + 1; }, { passive: true });   // which picture is showing
    body.classList.add('pmodal'); root.classList.add('open'); el.dg.focus();
  }
  function close() { root.classList.remove('open'); body.classList.remove('pmodal'); opener && opener.focus(); }
  function done(msg) { close(); render(); emit(); toast(msg); }
  function save() {
    const name = el.n.value.trim();
    if (!name) { el.n.focus(); toast(C[cur.tab].n[0] + ' is required'); return; }
    const o = { id: cur.id || uid(), type: C[cur.tab].type, name, desc: el.d.value.trim(), imgs: C[cur.tab].img ? imgs : [] }, l = D[cur.tab];
    if (cur.id) l[l.findIndex(x => x.id === cur.id)] = o; else l.unshift(o);
    done('Saved');
  }

  document.querySelectorAll('#pg-playbook .pb-tbn').forEach(b => {
    const c = C[b.dataset.t]; b.innerHTML = ic(c.ic) + c.label;
    b.addEventListener('click', () => go(b.dataset.t));
  });
  $('add').innerHTML = ic('plus');
  $('add').addEventListener('click', () => open());

  /* hold a card = options bar (the journal's own action bar: edit, select, hold to delete). Tap = view. */
  const pg = document.getElementById('pg-playbook'), J = id => document.getElementById('pbj-' + id);
  const buzz = n => { try { navigator.vibrate && navigator.vibrate(n); } catch (e) {} };
