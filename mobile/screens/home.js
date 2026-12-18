/* mobile/screens/home.js — Screens.home: the first screen. Glass shell with placeholder icons: top tabs, settings button, nav bar with 4 pages, and the page-name toast that grows out of the nav like liquid (neck snaps at gap 22, joins again under 18). Mounts into #app. Geometry is in design px (1449 x 2576), see AGENTS.md. */
window.Screens = window.Screens || {};
Screens.home = (() => {
  const PAGES = ['Overview', 'Gallery', 'Playbook', 'Stats'];     // primary nav, in order
  const app = document.getElementById('app'), clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  app.innerHTML = `<div class="stage hm">
  <div class="hm-bar" id="hm-top" role="group" aria-label="Tabs"><button type="button"><i class="hm-dot"></i>Empty</button><button type="button"><i class="hm-dot"></i>Empty</button></div>
  <button type="button" class="hm-set" id="hm-set" aria-label="Settings"><i class="hm-dot"></i></button>
  <nav class="hm-bar" id="hm-nav" aria-label="Pages">${PAGES.map(n => `<button type="button" aria-label="${n}"><i class="hm-sq"></i></button>`).join('')}</nav>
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

  const nav = Slider({ el: navEl, n: PAGES.length, left: 214.5, x0: 342, step: 255, pick: (i, changed) => { if (changed) pending = i; } });
  const top = Slider({ el: topEl, n: 2, left: 369, x0: 550, step: 349 });
  const set = Press(setEl);

  const tone = (els, sl) => els.forEach((el, i) => el.style.opacity = .3 + (1 - .5 * sl.lift.x - .3) * Math.max(0, 1 - Math.abs(i - sl.pos.x)));
  function geo() {                                   // toast box while it rises out of the nav
    const e = Math.max(0, E.x), s = Math.min(e, 1.1), m = clamp(E.v * .03, -.1, .16);
    const w = (60 + (full - 60) * s) * (1 - m), h = (20 + 13 * s) * (1 + m), y = REST_Y - 110 * e;
    return { e, y, w, h, gap: 2201 - (y + h) };
  }
  function tick(dt, now) {
    let busy = nav.tick(dt) | top.tick(dt);
    busy = set.tick(dt, now) | busy;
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
    tone([...topEl.children], top); tone([...navEl.children], nav); setEl.style.opacity = 1 - .5 * P;
    toast.style.opacity = clamp((g.e - .65) * 3, 0, 1); toast.style.left = tx.x + 'px'; toast.style.top = g.y + 'px';
    return !!busy;
  }
  return { panes, lenses, goo, tick };
})();
