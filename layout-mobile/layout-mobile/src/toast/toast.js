/* src/toast/toast.js — Toast.show(item,dir,i): liquid glass toast. Defines: Toast, ToastLiquid */
/* Motion ported from "Nav bar liquid glass" (Nav_bar_liquid_glass.html): analytic springs; a glass body comes out of the nav bar through a liquid neck, snaps off when it is far enough (hysteresis),
   and merges back into the bar when it leaves. This file only owns the PHYSICS and the text label. The glass (body + neck, one smooth-min shape with the nav bar) is drawn by the glass engine
   (glass-real.js or nav-glass.js) from window.ToastLiquid; without a glass engine (no WebGL) the same motion moves a plain DOM capsule (class .plain), just without the neck.
   Interruptible: tap again = pulse, tap another tab = the body slides there and resizes, tap while returning = comes out again from where it is. Reduced motion = no movement, just show/hide. */
window.ToastLiquid = window.ToastLiquid || { kicks: [] };          // L: { on, x, y, hx, hy, lem } in client px: body centre, half size, neck smoothing. The engines read it every frame and register their kick() in L.kicks
window.Toast = (function () {
  const L = ToastLiquid, calm = Spr.calm, root = document.documentElement;
  const el = document.createElement('div');
  el.className = 'toast'; el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite');
  document.body.append(el);

  // analytic spring (closed form: stable at any dt; velocity carries over when the target changes)
  const S = (k, c, m = 1) => ({ x: 0, v: 0, t: 0, k, c, m });
  const adv = (s, dt) => {
    const w = Math.sqrt(s.k / s.m), z = Math.min(.999, s.c / (2 * Math.sqrt(s.k * s.m))), wd = w * Math.sqrt(1 - z * z);
    const a = s.x - s.t, b = (s.v + z * w * a) / wd, e = Math.exp(-z * w * dt), cs = Math.cos(wd * dt), sn = Math.sin(wd * dt);
    s.x = s.t + e * (a * cs + b * sn); s.v = e * ((b * wd - z * w * a) * cs - (a * wd + z * w * b) * sn);
  };
  const step = (s, dt) => { if (calm.matches) { s.x = s.t; s.v = 0 } else adv(s, dt) };
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const sm = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x) };
  const prox = (g, s) => { const x = clamp((s - g) / s, 0, 1); return x * x };   // neck thickness: 0 at the snap distance, grows slowly, full when touching
  const OPEN = { k: 200, c: 16, m: 1 }, CLOSE = { k: 140, c: 26, m: 1.2 }, MERGE = { k: 120, c: 14, m: 1.2 }, SPLIT = { k: 200, c: 16, m: 1 };
  const tE = S(200, 16), tX = S(200, 20), tW = S(260, 22), tP = S(500, 22), blendT = S(120, 14, 1.2), wobT = S(170, 9);   // e: out 0..1, x/w: position/width, pulse, neck blend, neck wobble
  blendT.x = blendT.t = 1; Object.assign(tE, CLOSE);
  const all = [tE, tX, tW, tP, blendT, wobT], HOLD = 1800;

  let raf = 0, last = 0, connT = true, prevGap = null, hideT = 0, out = false, plain = false;
  let w = 42, h = 24, k = 1, barCy = 0, barHalf = 28, dir = -1;      // cached at show(): no layout reads per frame
  const api = { fx: null };
  const tile = i => document.querySelectorAll('#nav .nb-tile')[i];
  const body = item => { const b = document.createElement('div'); b.className = 't-body'; b.innerHTML = '<span>' + item.label + '</span>'; return b };

  function geo() {
    const e = Math.max(0, tE.x), sz = sm(0, .35, e), pu = 1 + .12 * tP.x, mel = clamp(tE.v * .03, -.1, .16);
    const thx = tW.x / 2 * sz / pu, thy = h / 2 * sz * pu * (1 + mel);
    const ty = barCy + dir * (6 * k + (barHalf + 10.5 * k + h / 2 - 6 * k) * e);   // starts inside the bar, ends 10.5k clear of its edge
    return { e, sz, thx, thy, ty, gap: dir * (ty - barCy) - thy - barHalf };
  }
  function publish(g) {
    const wT = 10 * k * prox(g.gap, 9 * k) * (1 + wobT.x);
    L.x = tX.x; L.y = g.ty; L.hx = g.thx; L.hy = g.thy;
    L.lem = clamp(blendT.x, 0, 1.1) * (3 * Math.max(g.gap, 0) + 6 * wT) * Math.min(1, g.e * 4);
    L.on = g.e > .002 && !plain;
    el.style.opacity = plain ? clamp(g.e * 5, 0, 1) : clamp((g.e - .7) * 3, 0, 1);   // the text appears once the body is nearly full size
    el.style.transform = 'translate(' + (tX.x - w / 2).toFixed(1) + 'px,' + (g.ty - h / 2).toFixed(1) + 'px)' + (plain ? ' scale(' + g.sz.toFixed(3) + ')' : '');
    L.kicks.forEach(f => f());
  }
  function frame(t) {
    const dt = Math.max(0, Math.min((t - last) / 1000, .05)); last = t; raf = 0;
    for (const s of [tE, tX, tW, tP]) step(s, dt);
    const g = geo();
    // neck wobble from the speed the gap changes; hysteresis connect/snap; the blend spring is asymmetric (merges slowly, snaps fast)
    if (prevGap !== null && dt > 0) wobT.t = clamp(-(g.gap - prevGap) / dt * .0007 / k, -.35, .35);
    prevGap = g.gap; step(wobT, dt);
    if (connT) { if (g.gap > 9 * k) { connT = false; Object.assign(blendT, SPLIT); api.fx && api.fx.kick(-.6, 1.2) } }
    else if (g.gap < 7 * k) { connT = true; Object.assign(blendT, MERGE) }
    blendT.t = connT ? 1 : 0; step(blendT, dt);
    publish(geo());
    let go = false;
    for (const s of all) { if (Math.abs(s.t - s.x) > .001 || Math.abs(s.v) > .01) go = true; else { s.x = s.t; s.v = 0 } }
    if (go) raf = requestAnimationFrame(frame); else settle();
  }
  const kick = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame) } };
  function settle() {
    if (tE.t !== 0 || !out) return;
    out = false; L.on = false; el.style.opacity = 0; prevGap = null;
    L.kicks.forEach(f => f());
    api.fx && api.fx.kick(-1.4, 2.8);                              // absorbed: the indicator gives a small bounce
  }
  const retract = () => { clearTimeout(hideT); Object.assign(tE, CLOSE); tE.t = 0; kick() };

  api.dismiss = () => { if (out) retract() };
  api.show = (item, _dir, i = 0) => {
    const t = tile(i), nb = document.querySelector('#nav .nb');
    if (!t || !nb) return;
    plain = !root.classList.contains('ng-on');                      // no glass engine: plain DOM capsule
    el.classList.toggle('plain', plain);
    el.replaceChildren(body(item));
    w = el.offsetWidth; h = el.offsetHeight;
    const nr = nb.getBoundingClientRect(), tr = t.getBoundingClientRect();
    barHalf = nr.height / 2; barCy = nr.top + barHalf; k = barHalf / 33;   // the reference bar is 66 tall
    dir = -(parseFloat(getComputedStyle(el).getPropertyValue('--sgn')) || 1);   // --sgn 1 = toast above the bar
    const x = Math.max(w / 2 + 6, Math.min(innerWidth - w / 2 - 6, tr.left + tr.width / 2));
    clearTimeout(hideT); hideT = setTimeout(retract, HOLD);
    tW.t = w; tX.t = x;
    if (tE.t > .5) tP.x = .35;                                      // already out: small pulse; the body slides to the new tab and resizes
    else {                                                          // comes out of the bar above the pressed tab
      if (tE.x < .05) { tX.x = x; tW.x = w }
      connT = true; blendT.x = blendT.t = 1; Object.assign(blendT, MERGE); Object.assign(tE, OPEN); tE.t = 1; prevGap = null;
      out = true; api.fx && api.fx.kick(1.2, -2.6);                 // indicator presses in slightly as the body comes out
    }
    kick();
  };
  return api;
})();
