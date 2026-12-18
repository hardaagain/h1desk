/* mobile/glass/spring.js — Spring: analytic damped spring, velocity carries over when the target changes. Spring.make(preset, x) -> {x, v, t, k, c, m}; Spring.step(s, dt) -> true while still moving. With prefers-reduced-motion it jumps to the target. */
window.Spring = (() => {
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const PRESET = {                                   // k = stiffness, c = damping, m = mass (from the liquid-engine study)
    ui:    { k: 340, c: 30, m: 1 },                  // indicators, lift, press
    open:  { k: 230, c: 18, m: 1 },                  // toast out of the nav
    close: { k: 140, c: 26, m: 1.2 },                // toast back in
    merge: { k: 120, c: 14, m: 1.2 },                // neck grows
    split: { k: 200, c: 16, m: 1 },                  // neck snaps
    wob:   { k: 170, c: 9,  m: 1 },                  // neck wobble
    slide: { k: 260, c: 30, m: 1 },                  // toast moves to another item
    pop:   { k: 380, c: 16, m: 1 }                   // icon fill: small bounce
  };
  const make = (preset, x = 0) => ({ x, v: 0, t: x, ...PRESET[preset] });
  const step = (s, dt) => {
    if (calm.matches) { s.x = s.t; s.v = 0; return false; }
    const w = Math.sqrt(s.k / s.m), z = Math.min(.999, s.c / (2 * Math.sqrt(s.k * s.m))), wd = w * Math.sqrt(1 - z * z);
    const a = s.x - s.t, b = (s.v + z * w * a) / wd, e = Math.exp(-z * w * dt), cs = Math.cos(wd * dt), sn = Math.sin(wd * dt);
    s.x = s.t + e * (a * cs + b * sn); s.v = e * ((b * wd - z * w * a) * cs - (a * wd + z * w * b) * sn);
    if (Math.abs(s.t - s.x) < .001 && Math.abs(s.v) < .01) { s.x = s.t; s.v = 0; return false; }
    return true;
  };
  return { PRESET, make, step };
})();
