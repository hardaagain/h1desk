/* mobile/glass/slider.js — Slider({el, n, left, x0, step, pick, tap}): the glass indicator of a segmented control / nav bar. Press = it lifts and jumps to the finger, drag = it follows 1:1, release = it snaps to the nearest item with a spring. Returns {pos, lift (Springs), cur, held, set(i), tick(dt)}. el = hit area (its children are the buttons); left = el's left edge and x0 = centre of item 0, both in design px; step = distance between item centres. pick(i, changed) fires on a new choice; tap(i, wasSame) on a press without drag. */
window.Slider = o => {
  const s = { pos: Spring.make('ui'), lift: Spring.make('ui'), cur: 0, held: false, moved: false }, btn = [...o.el.children];
  let grab = 0, was = 0;
  const near = p => Math.max(0, Math.min(o.n - 1, Math.round(p)));
  const at = e => { const r = o.el.getBoundingClientRect(); return Math.max(-.1, Math.min(o.n - .9, ((e.clientX - r.left) / r.width * o.el.offsetWidth + o.left - o.x0) / o.step)); };
  const set = i => { s.cur = s.pos.t = i; btn.forEach((b, n) => b.setAttribute('aria-pressed', n === i)); Glass.wake(); };
  const go = i => { const changed = i !== s.cur; set(i); o.pick && o.pick(i, changed); };
  o.el.addEventListener('pointerdown', e => {
    if (!e.isPrimary) return;
    o.el.setPointerCapture(e.pointerId); s.held = true; s.moved = false; was = s.cur; grab = at(e); s.pos.v = 0; go(near(grab));
  });
  o.el.addEventListener('pointermove', e => {
    if (!s.held) return; const p = at(e);
    if (s.moved || Math.abs(p - grab) > .1) { s.moved = true; s.pos.x = s.pos.t = p; s.pos.v = 0; Glass.wake(); }
  });
  const end = () => {
    if (!s.held) return; s.held = false;
    if (s.moved) go(near(s.pos.x)); else { s.pos.t = s.cur; o.tap && o.tap(s.cur, s.cur === was); }
    Glass.wake();
  };
  o.el.addEventListener('pointerup', end);
  o.el.addEventListener('pointercancel', () => { s.held = false; set(s.cur); });
  btn.forEach((b, i) => b.addEventListener('click', e => { if (!e.detail) go(i); }));   // keyboard / screen reader
  s.set = set;
  s.tick = dt => {
    let busy = false;
    if (!(s.held && s.moved)) busy = Spring.step(s.pos, dt);
    s.lift.t = s.held || Math.abs(s.pos.t - s.pos.x) > .08 ? 1 : 0;
    return Spring.step(s.lift, dt) || busy;
  };
  set(0); return s;
};

/* Press(el): press feedback for a single glass button — the glass lifts and grows while held (at least 140 ms, so a quick tap still shows). Press.s = spring 0..1; Press.tick(dt, now) -> busy; Press.lens(l, x, y, r0) fills a lens entry of the scene. */
window.Press = el => {
  const s = Spring.make('ui'); let held = false, hold = 0;
  el.addEventListener('pointerdown', e => { el.setPointerCapture(e.pointerId); held = true; hold = performance.now() + 140; Glass.wake(); });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, () => { held = false; Glass.wake(); });
  return {
    s,
    tick: (dt, now) => { s.t = held || now < hold ? 1 : 0; return Spring.step(s, dt) || now < hold; },
    lens: (l, x, y, r0) => { const p = Math.max(0, Math.min(1.2, s.x)); Object.assign(l, { x, y, w: r0 + 18 * p, h: r0 + 18 * p, r: r0 + 18 * p, l: p, t: .039 + .055 * p, a: Math.min(p * 4, 1) }); return p; }
  };
};
