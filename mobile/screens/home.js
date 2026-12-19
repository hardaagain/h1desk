/* mobile/screens/home.js — Screens.home: the first screen (primary nav = pages, secondary nav = sub-pages of the active page). The active nav icon fills from the bottom up (solid) with a spring. Glass shell with placeholder icons: top tabs, settings button, nav bar with 4 pages, and the page-name toast that grows out of the nav like liquid (neck snaps at gap 22, joins again under 18). Mounts into #app. Geometry is in design px (1449 x 2576), see AGENTS.md. */
window.Screens = window.Screens || {};
Screens.home = (() => {
  const R = (x, y, w, h, r = 1) => `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${-(w - 2 * r)}a${r} ${r} 0 0 1 ${-r} ${-r}v${-(h - 2 * r)}a${r} ${r} 0 0 1 ${r} ${-r}z`;
  const SVG = 'viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';
  const NAV = [                                    // primary nav, in order: [name, strands]. Icons: Lucide (ISC), 24 grid. Strand = [path, kind, optional stroke width]: f = filled when the page is active, d = detail line that shows dark on the fill, '' = line that turns heavier. The fill rises from the bottom (a clip rect, see icon())
    ['Overview', [[R(3, 3, 7, 9), 'f'], [R(14, 3, 7, 5), 'f'], [R(14, 12, 7, 9), 'f'], [R(3, 16, 7, 5), 'f']]],
    ['Gallery', [[R(2, 3, 20, 5), 'f'], ['M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8', 'f'], ['M10 12h4', 'd']]],
    ['Playbook', [['M8 3H18a1 1 0 0 1 1 1V19.8a1.2 1.2 0 0 1-1.2 1.2H7.5A2.5 2.5 0 0 1 5 18.5V6a3 3 0 0 1 3-3Z', 'f'], ['M5 17H19', 'd'], ['M8.8 3.5V12.5', 'd', 2.9]]],
    ['Stats', [['m22 3-8.646 8.646a.5.5 0 0 1-.708 0L9.354 8.354a.5.5 0 0 0-.707 0L2 15', ''], ['M12 16v5', ''], ['M16 14v7', ''], ['M20 10v11', ''], ['M4 18v3', ''], ['M8 14v7', '']]]
  ], PAGES = NAV.map(n => n[0]);
  const DOT = 'M12 2.5a9.5 9.5 0 1 0 0 19 9.5 9.5 0 1 0 0-19Z';   // placeholder icon until a page gets its sub-pages
  const SUB = {                                    // secondary nav = sub-pages of the active primary page: [name, strands], same strand format and the same fill language as NAV
    Overview: [
      ['Pulse', [[R(3, 3, 18, 18, 4.5), 'f'], ['M3 11.5h3.3l2.4 3.6 5.2-7.2 1.9 3.6H21', 'd']]],
      ['Dreams', [['m10.065 12.493-6.18 1.318a.934.934 0 0 1-1.108-.702l-.537-2.15a1.07 1.07 0 0 1 .691-1.265l13.504-4.44', 'f'], ['m13.56 11.747 4.332-.924', 'd'], ['m16 21-3.105-6.21', ''], ['M16.485 5.94a2 2 0 0 1 1.455-2.425l1.09-.272a1 1 0 0 1 1.212.727l1.515 6.06a1 1 0 0 1-.727 1.213l-1.09.272a2 2 0 0 1-2.425-1.455z', 'f'], ['m6.158 8.633 1.114 4.456', 'd'], ['m8 21 3.105-6.21', ''], ['M14 13a2 2 0 1 0-4 0 2 2 0 1 0 4 0Z', 'f']]]
    ],
    Gallery: [
      ['Entries', [[R(4, 9, 11, 11, 2.5), 'f', 0, 'rotate(-10 9.5 14.5)'], ['M11.3 12.6a.9.9 0 1 0 1.8 0 .9.9 0 1 0-1.8 0Z', 'd', 0, 'rotate(-10 9.5 14.5)'], ['M5.3 18.4l3-3 3.2 3.2', 'd', 0, 'rotate(-10 9.5 14.5)'], ['M12.3 4.4H17.2A2.5 2.5 0 0 1 19.7 6.9V12.8', '', 0, 'rotate(-6 14.5 9.5)']]],
      ['Albums', [['m6 14 1.5-2.9A2 2 0 0 1 9.24 10H20a2 2 0 0 1 1.94 2.5l-1.54 6a2 2 0 0 1-1.95 1.5H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H18a2 2 0 0 1 2 2v2', 'f'], ['m6 14 1.5-2.9A2 2 0 0 1 9.24 10H20', 'd']]]
    ]
  };
  const subs = page => SUB[PAGES[page]] || [['Empty', [[DOT, 'f']]], ['Empty', [[DOT, 'f']]]];
  const sw = x => x[2] ? ` stroke-width="${x[2]}"` : '', tf = x => x[3] ? ` transform="${x[3]}"` : '', of = (d, k) => d.filter(x => x[1] === k);
  const icon = (d, i, cls = 'hm-ic') => `<svg class="${cls}" ${SVG}><defs><clipPath id="cp${i}"><rect x="-2" y="24" width="28" height="30"/></clipPath></defs>${d.map(x => `<path d="${x[0]}"${sw(x)}${tf(x)}/>`).join('')}<g clip-path="url(#cp${i})">${of(d, 'f').map(x => `<path d="${x[0]}" fill="currentColor"${tf(x)}/>`).join('')}${of(d, 'd').map(x => `<path d="${x[0]}"${sw(x)}${tf(x)} style="stroke:var(--c-slate)"/>`).join('')}${of(d, '').map(x => `<path d="${x[0]}" stroke-width="2.8"${tf(x)}/>`).join('')}</g></svg>`;   // outline always; the clipped group on top is the "active" look (fill rises from the bottom)
  const app = document.getElementById('app'), clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  app.innerHTML = `<div class="stage hm">
  <div class="hm-bar" id="hm-top" role="group" aria-label="Tabs"><button type="button"></button><button type="button"></button></div>
  <button type="button" class="hm-set" id="hm-set" aria-label="Settings"><i class="hm-dot"></i></button>
  <nav class="hm-bar" id="hm-nav" aria-label="Pages">${NAV.map(([n, d], i) => `<button type="button" aria-label="${n}">${icon(d, i)}</button>`).join('')}</nav>
  <div id="hm-toast" role="status"></div></div>`;
  const $ = id => document.getElementById(id), topEl = $('hm-top'), navEl = $('hm-nav'), setEl = $('hm-set'), toast = $('hm-toast');
  const panes = [
    { x: 724.5, y: 1288, w: 657.5, h: 1220, r: 123, t: .0314, o: 1 },        // 0 panel (corner = button r 83 + gap 40)
    { x: 724.5, y: 191, w: 355.5, h: 83, r: 83, t: .0627 },                  // 1 top tabs
    { x: 1259, y: 191, w: 83, h: 83, r: 83, t: .0627 },                      // 2 settings
    { x: 724.5, y: 2334.5, w: 516.5, h: 133.5, r: 88, t: .0627 },            // 3 nav
    { x: 342, y: 2250, w: 60, h: 20, r: 20, t: .0627 }                       // 4 toast (merged with 3)
  ];
  const lenses = [{ x: 0, y: 191, w: 167, h: 70, r: 70 }, { x: 0, y: 2334.5, w: 120.5, h: 120.5, r: 75 }, { x: 1259, y: 191, w: 83, h: 83, r: 83, a: 0 }];
  const goo = { a: 3, b: 4, k: 0 };
  let full = 120, pending = null, until = 0, connected = true, prevGap = null;
  const SNAP = 22, CONN = 18, REST_Y = 2250;
  const E = Spring.make('open'), blend = Spring.make('merge', 1), wob = Spring.make('wob'), tx = Spring.make('slide', 342);

  const nav = Slider({ el: navEl, n: PAGES.length, left: 214.5, x0: 342, step: 255, pick: (i, changed) => { if (changed) { pending = i; setPage(i); } } });
  const top = Slider({ el: topEl, n: 2, left: 369, x0: 550, step: 349, pick: i => { subAt[page] = i; } });
  const subAt = [0, 0, 0, 0], swap = Spring.make('ui', 1); let page = 0, subEls = [], subIcons = [], subRects = [], subFill = [];   // subAt[page] = remembered sub-page; swap = fade-in of the labels after a page change
  function setPage(i, instant) {                            // primary page changed: the secondary nav follows
    page = i; const list = subs(i);
    [...topEl.children].forEach((b, k) => { b.innerHTML = `<span class="hm-sub">${icon(list[k][1], 's' + k, 'hm-ic2')}${list[k][0]}</span>`; });
    subEls = [...topEl.querySelectorAll('.hm-sub')]; subIcons = [...topEl.querySelectorAll('svg')]; subRects = subIcons.map(v => v.querySelector('rect'));
    subFill = list.map((_, k) => Spring.make('fill', instant && k === subAt[i] ? 1 : 0));   // the active sub-page icon fills as its page appears
    top.set(subAt[i]); top.pos.x = subAt[i]; top.pos.v = 0; swap.x = 0; swap.v = 0; swap.t = 1; Glass.wake();
  }
  setPage(0, true);
  const set = Press(setEl), icons = [...navEl.querySelectorAll('svg')], rects = icons.map(v => v.querySelector('rect')), fill = NAV.map((_, i) => Spring.make('fill', i ? 0 : 1));   // fill[i]: 0 outline .. 1 solid, springs

  const tone = (els, sl, b) => els.forEach((el, i) => el.style.opacity = b + (1 - .5 * sl.lift.x - b) * Math.max(0, 1 - Math.abs(i - sl.pos.x)));   // b = opacity of an inactive item
  function geo() {                                   // toast box while it rises out of the nav
    const e = Math.max(0, E.x), s = Math.min(e, 1.1), m = clamp(E.v * .03, -.1, .16);
    const w = (60 + (full - 60) * s) * (1 - m), h = (20 + 13 * s) * (1 + m), y = REST_Y - 110 * e;
    return { e, y, w, h, gap: 2201 - (y + h) };
  }
  function tick(dt, now) {
    let busy = nav.tick(dt) | top.tick(dt);
    busy = set.tick(dt, now) | busy;
    busy = Spring.step(swap, dt) | busy; const sw2 = clamp(swap.x, 0, 1); subEls.forEach(e => { e.style.opacity = sw2; e.style.transform = `translateY(${(1 - sw2) * 18}px)`; });
    if (pending !== null) {                          // wait until the nav indicator has settled so the neck stays visible
      busy = true;
      if (!nav.held && nav.lift.x < .2) {
        const x = 342 + 255 * pending; if (E.x < .05) { tx.x = x; tx.v = 0; } tx.t = x;
        toast.textContent = PAGES[pending]; full = Math.max(120, toast.offsetWidth / 2 + 44);   // pill grows to fit the name
        Object.assign(E, Spring.PRESET.open, { t: 1 }); until = now + 1400; pending = null;
      }
    } else if (E.t && now >= until) Object.assign(E, Spring.PRESET.close, { t: 0 });
    if (E.t && pending === null) busy = true;        // keep frames coming until the toast closes
    busy = Spring.step(E, dt) | Spring.step(tx, dt) | busy;
    const g = geo();
    if (prevGap !== null) wob.t = clamp(-(g.gap - prevGap) / Math.max(dt, .001) * .0002, -.35, .35);
    prevGap = g.gap; busy = Spring.step(wob, dt) | (Math.abs(wob.t) > .001) | busy;
    if (connected ? g.gap > SNAP : g.gap < CONN) { connected = !connected; Object.assign(blend, Spring.PRESET[connected ? 'merge' : 'split']); }
    blend.t = connected ? 1 : 0; busy = Spring.step(blend, dt) | busy;
    const near = clamp((SNAP - g.gap) / SNAP, 0, 1);
    goo.k = clamp(blend.x, 0, 1.1) * (3 * Math.max(g.gap, 0) + 6 * 36 * near * near * (1 + wob.x)) * Math.min(1, g.e * 4);
    const t = panes[4]; t.x = tx.x; t.y = g.y; t.w = g.w; t.h = g.h; t.r = g.h;
    for (const [l, sl, y, w, h, r, id] of [[lenses[0], top, 191, 167, 70, 70, 0], [lenses[1], nav, 2334.5, 120.5, 120.5, 75, 1]]) {
      const k = sl.lift.x, x0 = id ? 342 : 550, st = id ? 255 : 349;
      Object.assign(l, { x: x0 + sl.pos.x * st, y, w: w + (id ? 40 : 43) * k, h: h + (id ? 40 : 18) * k, r: id ? r + 30 * k : h + 18 * k, l: k, t: .039 + .055 * k });
    }
    const P = set.lens(lenses[2], 1259, 191, 83);
    tone([...topEl.children], top, .3); tone([...navEl.children], nav, .3);
    subFill.forEach((sp, k) => { sp.t = k === top.cur ? 1 : 0; busy = Spring.step(sp, dt) | busy; subRects[k].setAttribute('y', 24 - 26 * clamp(sp.x, 0, 1)); subIcons[k].style.transform = `scale(${.88 + .12 * sp.x})`; });
    fill.forEach((sp, i) => { sp.t = i === nav.cur ? 1 : 0; busy = Spring.step(sp, dt) | busy; rects[i].setAttribute('y', 24 - 26 * clamp(sp.x, 0, 1)); icons[i].style.transform = `scale(${.88 + .12 * sp.x})`; }); setEl.style.opacity = 1 - .5 * P;
    toast.style.opacity = clamp((g.e - .65) * 3, 0, 1); toast.style.left = tx.x + 'px'; toast.style.top = g.y + 'px';
    return !!busy;
  }
  return { panes, lenses, goo, tick };
})();
