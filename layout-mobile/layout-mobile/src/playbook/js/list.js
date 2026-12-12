/* @frag src/playbook/js/list.js — tabs + card lists: chart render mark go toast. Shares the closure of the playbook IIFE (built by build.py, not loadable alone). defines: chart render mark go toast D seq subs all im CARD ct root */
  function chart(sd) {
    const r = () => (sd = (sd * 9301 + 49297) % 233280) / 233280;
    let o = '', y = 50;
    for (let i = 0; i < 5; i++) {
      const x = 9 + i * 14, h = 6 + r() * 16, t = Math.max(14, Math.min(70, y + (r() - .55) * 18)); y = t;
      o += `<line x1="${x + 4}" x2="${x + 4}" y1="${t - 5}" y2="${t + h + 5}" stroke="#2b2b2b" stroke-width=".7"/><rect x="${x}" y="${t}" width="8" height="${h}" fill="#dfe3e6" stroke="#2b2b2b" stroke-width=".7"/>`;
    }
    return { svg: `<svg class="ch" viewBox="0 0 80 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${o}</svg>` };
  }
  const D = {
    model: [
      { id: 'm1', type: 'model', name: 'Liquidity sweep reversal', desc: 'Price takes the prior high, closes back inside, then we enter on the retest.', imgs: [chart(3), chart(8), chart(13)] },
      { id: 'm2', type: 'model', name: 'Break and retest', desc: 'Clean break of structure, wait for the pullback, enter with the trend.', imgs: [chart(21)] }
    ],
    logic: [
      { id: 'l1', type: 'logic', name: 'Wait for the close', desc: 'No entry on a wick. Let the candle close first, then decide.', imgs: [chart(5)] },
      { id: 'l2', type: 'logic', name: 'One setup per session', desc: 'Pick the best setup and skip the rest.\nBoredom is not a signal.', imgs: [] }
    ],
    notes: [
      { id: 'n1', type: 'note', name: 'Protect the first loss', desc: 'A small first loss beats a big revenge trade.', imgs: [] },
      { id: 'n2', type: 'note', name: 'Review before you trade', desc: 'Read the playbook once before the session opens.', imgs: [] }
    ]
  };
  let seq = 10, tab = 'model', tm = 0, tt = 0, dt = 0, held = null, sm = false, sset = new Set(), ht = 0, pt = 0;
  const subs = new Set(), emit = () => subs.forEach(f => f());
  const all = () => [].concat(D.model, D.logic, D.notes);
  let SRC = { trades: [] }, ST = {}, sig = '';                      // trades from the Journal -> win / loss per model
  const stats = () => { const m = {}; (SRC.trades || []).forEach(t => (t.reasons || []).forEach(id => { const x = m[id] || (m[id] = { w: 0, l: 0 }); if (t.res === 'profit') x.w++; else if (t.res === 'loss') x.l++; })); return m; };   // breakeven counts as neither
  window.Playbook = {
    setSource(s) { SRC = s; render(); },
    sync() { if (JSON.stringify(stats()) !== sig) render(); },   // the Journal changed: redraw only if a model's numbers moved
    reasons: () => D.model.concat(D.logic).map(x => ({ ...x })),
    get: id => { const x = all().find(i => i.id === id); return x && { ...x }; },
    notes: () => D.notes.map(x => ({ ...x })),
    onChange: fn => { subs.add(fn); return () => subs.delete(fn); },
    // data port for src/data/store.js: plain rows, hydrate() replaces everything
    snapshot: () => [D.model, D.logic, D.notes].flatMap(l => l.map((x, i) => ({ id: x.id, type: x.type, name: x.name, body: x.desc, pos: i, imgs: x.imgs.filter(m => m.src).map(m => ({ src: m.src })) }))),
    hydrate(rows) {
      exit(); D.model.length = D.logic.length = D.notes.length = 0;
      rows.forEach(r => D[r.type === 'note' ? 'notes' : r.type].push({ id: r.id, type: r.type, name: r.name, desc: r.body || '', imgs: r.imgs || [] }));
      render();
    }
  };

  const im = m => m.src ? `<img src="${m.src}" alt="">` : m.svg;
  const CARD = {
    model: (m, i) => {
      const n = m.imgs.length;
      return `<div class="pb-it pb-mr bz" role="button" tabindex="0" data-id="${m.id}" style="--k:${i}" aria-label="Open model ${esc(m.name)}"><div class="pb-im${n ? '' : ' no'}">${n ? im(m.imgs[0]) + `<span class="bz-chip pb-ch">${ic('layers')}${n}</span>` : ic('layers')}</div><div class="pb-mb"><div class="pb-nm">${esc(m.name)}</div>${m.desc ? `<div class="pb-ds">${esc(m.desc)}</div>` : ''}${(() => { const x = ST[m.id] || { w: 0, l: 0 }; return `<div class="bz-st pb-st"><div><i>win rate</i><b>${x.w + x.l ? Math.round(100 * x.w / (x.w + x.l)) + '%' : '\u2014'}</b></div><div><i>win</i><b>${x.w}</b></div><div><i>losses</i><b>${x.l}</b></div></div>`; })()}</div></div>`;
    },
    logic: (m, i) => { const x = ST[m.id] || { w: 0, l: 0 }, n = x.w + x.l, r = n ? Math.round(100 * x.w / n) : 0;
      return `<div class="pb-it pb-lg bz" role="button" tabindex="0" data-id="${m.id}" style="--k:${i}" aria-label="Open logic ${esc(m.name)}"><div class="pb-lh"><span class="bz-chip">${ic('bulb')}${String(i + 1).padStart(2, '0')}</span>${n ? `<span class="pb-lr"><i>win rate</i><b>${r}%</b></span>` : ''}</div><div class="pb-nm">${esc(m.name)}</div>${m.desc ? `<div class="pb-bt">${esc(m.desc)}</div>` : ''}${m.imgs.length ? `<div class="bz-tray pb-tr">${m.imgs.map(y => `<span>${im(y)}</span>`).join('')}</div>` : ''}<div class="pb-lb"><div class="pb-bar2"><i style="width:${r}%"></i></div><div class="pb-lt"><span>${n ? x.w + ' win' : 'No trades yet'}</span>${n ? `<span>${x.l} ${x.l === 1 ? 'loss' : 'losses'}</span>` : ''}</div></div></div>`; },
    notes: (m, i) => `<div class="pb-it pb-nt bz" role="button" tabindex="0" data-id="${m.id}" style="--k:${i}" aria-label="Open note ${esc(m.name)}"><div class="pb-lh"><span class="bz-chip">${ic('note')}${String(i + 1).padStart(2, '0')}</span>${ic('bell')}</div><div class="pb-nm">${esc(m.name)}</div>${m.desc ? `<div class="pb-bt">${esc(m.desc)}</div>` : ''}</div>`
  };
  const ct = $('ct'), sg = $('sg');
  function render() {
    const l = D[tab]; ST = stats(); sig = JSON.stringify(ST);
    ct.dataset.t = tab;
    ct.innerHTML = l.length ? l.map(CARD[tab]).join('') : `<div class="pb-em">${ic(C[tab].ic)}<div>No ${C[tab].one}s yet. Tap + to add one.</div></div>`;
  }
  function mark() {
    sg.style.setProperty('--i', T.indexOf(tab));
    document.querySelectorAll('#pg-playbook .pb-tbn').forEach(b => b.setAttribute('aria-selected', b.dataset.t === tab));
    $('add').setAttribute('aria-label', 'Add ' + C[tab].one);
  }
  // direction follows tab order; a new tap during a transition just restarts it (never locks input)
  function go(t) {
    if (t === tab) return;
    exit();
    const d = T.indexOf(t) > T.indexOf(tab) ? 'r' : 'l';
    tab = t; mark(); clearTimeout(tm);
    ct.className = 'pb-ct out-' + d;
    tm = setTimeout(() => { render(); ct.className = 'pb-ct in-' + d; tm = setTimeout(() => { ct.className = 'pb-ct'; }, 460); }, 160);
  }
  function toast(s) {
    const e = $('ts'); e.textContent = s; e.classList.add('on');
    clearTimeout(tt); tt = setTimeout(() => e.classList.remove('on'), 1800);
  }

  // modal: add + edit in one (same glass as the journal modal)
  let root, cur, imgs = [], opener, el = {};
