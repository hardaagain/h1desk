/* @frag src/analytics/js/charts.js — win rate / equity / calendar render: setWin setEq setCal slideCal render paint. Shares the closure of the analytics IIFE (built by build.py, not loadable alone). defines: setWin setEq setCal slideCal render paint ctok EASE SET G cp */
  function setWin() {
    const r1 = q('.an-r1'), rb = q('.an-ring b');
    if (sp) sp.set(0);
    sp = new Spr.Spring(0, { response: .9, on: x => { r1.style.strokeDasharray = (x * 100).toFixed(2) + ' 100'; rb.textContent = Math.round(x * 100) + '%'; } }).to(rate);
  }

  // equity: touch/drag scrubs 1:1, release returns to latest
  function setEq() {
    const svg = q('.an-eq'), big = q('.an-big'), es = q('.an-es'), H = 190, P = 6; let X, Y;
    const show = (i, on) => {
      const d = pts[i] - start, t = pts.at(-1) - start;
      big.textContent = fm(pts[i]);
      es.className = 'an-es ' + cl(on ? d : t);
      es.textContent = on ? (i ? lab(ds[i]) : 'Start') + ' · ' + fm(d, true) : fm(t, true) + ' all time';
      const c = svg.querySelector('.an-cur'); if (!c) return;
      c.setAttribute('visibility', on ? 'visible' : 'hidden');
      c.firstChild.setAttribute('x1', X(i)); c.firstChild.setAttribute('x2', X(i));
      c.lastChild.setAttribute('cx', X(i)); c.lastChild.setAttribute('cy', Y(pts[i]));
    };
    const draw = () => {
      const w = svg.clientWidth || 300, lo = Math.min(...pts), rg = Math.max(...pts) - lo || 1, n = pts.length - 1;
      X = i => P + i * (w - 2 * P) / n;
      Y = v => H - P - (v - lo) / rg * (H - 2 * P);
      const l = pts.map((v, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1)).join('');
      svg.setAttribute('viewBox', `0 0 ${w} ${H}`);
      svg.style.color = pts.at(-1) >= start ? 'var(--up)' : 'var(--dn)';
      svg.innerHTML = `<defs><linearGradient id="an-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="currentColor" stop-opacity=".28"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs><line class="an-bl" x1="0" x2="${w}" y1="${Y(start)}" y2="${Y(start)}"/><path d="${l}L${X(n)} ${H}L${X(0)} ${H}Z" fill="url(#an-g)"/><path class="an-ln" d="${l}"/><g class="an-cur" visibility="hidden"><line y1="0" y2="${H}"/><circle r="4.5"/></g>`;
      show(n, false);
    };
    const at = e => { const b = svg.getBoundingClientRect(); return Math.max(0, Math.min(pts.length - 1, Math.round((e.clientX - b.left - P) / (b.width - 2 * P) * (pts.length - 1)))); };
    const back = () => show(pts.length - 1, false);
    svg.addEventListener('pointerdown', e => { svg.setPointerCapture(e.pointerId); show(at(e), true); });
    svg.addEventListener('pointermove', e => { if (svg.hasPointerCapture(e.pointerId)) show(at(e), true); });
    svg.addEventListener('pointerup', back); svg.addEventListener('pointercancel', back);
    ro && ro.disconnect(); ro = new ResizeObserver(draw); ro.observe(svg);
    draw();
  }

  // calendar: day tint = pnl strength within the month
  function setCal() {
    closeDay(true);
    const p = ms[ci].split('-'), y = +p[0], m = p[1] - 1, off = (new Date(y, m, 1).getDay() + 6) % 7, dim = new Date(y, m + 1, 0).getDate(), days = [];
    let tot = 0, cnt = 0, mx = 1;
    for (let d = 1; d <= dim; d++) { const b = by[`${y}-${pad(m + 1)}-${pad(d)}`]; days.push(b); if (b) { tot += b.pnl; cnt += b.n; mx = Math.max(mx, Math.abs(b.pnl)); } }
    q('.an-mo').textContent = MON[m] + ' ' + y;
    const e = q('.an-ms'); e.className = 'an-ms ' + cl(tot); e.textContent = fm(tot, true) + ' · ' + cnt + (cnt === 1 ? ' trade' : ' trades');
    q('.an-cal').innerHTML = '<i></i>'.repeat(off) + days.map((b, i) => {
      const we = (off + i) % 7 > 4 ? ' we' : '';
      const k = `${y}-${pad(m + 1)}-${pad(i + 1)}`;
      return b ? `<button type="button" class="an-d has ${b.pnl < 0 ? 'gd' : b.pnl > 0 ? 'gu' : 'be'}${we}" data-k="${k}" style="--a:${(.18 + .52 * Math.sqrt(Math.abs(b.pnl) / mx)).toFixed(2)}" aria-label="${lab(k)}: ${fm(b.pnl, true)}, ${b.n} ${b.n === 1 ? 'trade' : 'trades'}"><span>${i + 1}</span></button>` : `<div class="an-d${we}"><span>${i + 1}</span></div>`;
    }).join('');
    const nv = ct.querySelectorAll('.an-nv');
    nv[0].disabled = ci === 0; nv[1].disabled = ci === ms.length - 1;
    nv.forEach(b => { if (!b.pr) { b.pr = 1; Press(b, { scale: .88 }); } });
  }

  // month change: the grid slides out against the direction of travel, the new month slides in and its days pop in on a short stagger.
  // A new tap restarts it (ci moves at once, so quick taps never lock or skip a month).
  let ctok = 0, cAn = [];
  const EASE = 'cubic-bezier(.22,1,.36,1)';
  function slideCal(d) {
    const n = Math.max(0, Math.min(ms.length - 1, ci + d)); if (n === ci) return;   // never past the first or last month
    ci = n;
    const nv = ct.querySelectorAll('.an-nv'); nv[0].disabled = ci === 0; nv[1].disabled = ci === ms.length - 1;
    if (Spr.calm.matches) return setCal();
    const g = q('.an-cal'), tok = ++ctok; cAn.forEach(a => a.cancel());
    const out = g.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: `translateX(${-d * 28}px)` }], { duration: 140, easing: 'cubic-bezier(.4,0,1,1)', fill: 'forwards' });
    cAn = [out];
    out.finished.then(() => {
      if (tok !== ctok) return;
      out.cancel(); setCal();
      cAn = [g.animate([{ transform: `translateX(${d * 28}px)` }, { transform: 'none' }], { duration: 380, easing: EASE })];
      g.querySelectorAll('.an-d').forEach((c, i) => cAn.push(c.animate([{ opacity: 0, transform: 'scale(.88)' }, { opacity: 1, transform: 'none' }], { duration: 320, delay: Math.min(i, 34) * 7, easing: EASE, fill: 'backwards' })));
      [q('.an-mo'), q('.an-ms')].forEach(e => cAn.push(e.animate([{ opacity: 0, transform: `translateX(${d * 12}px)` }, { opacity: 1, transform: 'none' }], { duration: 320, easing: EASE })));
    }, () => {});
  }

  const SET = { win: setWin, equity: setEq, cal: setCal };
  function render() {
    closeDay(true);
    if (!trades.length) { ct.innerHTML = `<div class="an-em">${ic('folder')}<div>No trades${sel === null ? '' : ' in ' + esc(albums.find(x => x.id === sel).name)} yet</div></div>`; return; }
    ct.innerHTML = V[tab](); SET[tab]();
  }
  // album picker: chips scroll under a fixed frame in the centre and loop both ways. The set is repeated (cp copies); once a scroll settles
  // it is moved back to the middle copy, which looks identical, so there is always a chip on both sides. The chip inside the frame is the pick,
  // the rest dim with distance. The pick commits when the scroll settles (or on tap), so the data is not re-drawn on every pixel.
  const G = 4, chips = () => [...sc.querySelectorAll('.an-ch')], idxSel = () => sel === null ? 0 : 1 + albums.findIndex(x => x.id === sel);
  let cp = 1, mc = 0;
  function paint() {
    const cs = chips(), mid = sc.scrollLeft + sc.clientWidth / 2; let best = 0, bd = 1e9;
    cs.forEach((c, i) => {
      const d = Math.abs(c.offsetLeft + c.offsetWidth / 2 - mid);
      c.style.opacity = (1 - Math.min(1, d / 90) * .68).toFixed(2);
      if (d < bd) { bd = d; best = i; }
    });
    near = best % (cs.length / cp);   // item (0 = All), not the copy
    win.style.width = (cs[best].offsetWidth + 8) + 'px';
  }
