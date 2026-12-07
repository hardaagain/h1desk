/* src/motion/spr.js — Spr: spring engine (damping ratio + response), Spr.calm = reduced motion */
/* SPR: Apple-style spring engine (damping ratio + response in seconds, not duration). Always starts from the CURRENT value & velocity,
   so it can be interrupted at any time without jumping. damping 1 = no bounce; < 1 = bouncy. */
window.Spr = (function () {
  const act = new Set(), fr = new Set(), calm = matchMedia('(prefers-reduced-motion: reduce)');
  let raf = 0, last = 0;
  const loop = t => {
    raf = 0;
    const dt = Math.min(.05, (t - last) / 1000 || .016); last = t;
    act.forEach(s => s.step(dt));
    fr.forEach(f => f(dt));
    if (act.size || fr.size) raf = requestAnimationFrame(loop);
  };
  const wake = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(loop); } };
  class Spring {
    constructor(x = 0, o = {}) { this.x = x; this.t = x; this.v = 0; this.d = o.damping ?? 1; this.r = o.response ?? .4; this.eps = o.eps ?? .001; this.on = o.on || null; this.done = null; }
    to(t, o = {}) {
      if (o.velocity != null) this.v = o.velocity;
      if (o.damping != null) this.d = o.damping;
      if (o.response != null) this.r = o.response;
      this.t = t; this.done = o.done || null;
      if (calm.matches) { act.delete(this); this.x = t; this.v = 0; this.on && this.on(t, 0); const f = this.done; this.done = null; f && f(); return this; }
      act.add(this); wake(); return this;
    }
    set(x) { act.delete(this); this.x = this.t = x; this.v = 0; this.on && this.on(x, 0); return this; }
    kick(v) { if (calm.matches) return this; this.v += v; act.add(this); wake(); return this; }
    step(dt) {
      const w = 2 * Math.PI / this.r, k = w * w, c = 2 * this.d * w, n = Math.ceil(dt * 240), h = dt / n;
      for (let i = 0; i < n; i++) { this.v += (k * (this.t - this.x) - c * this.v) * h; this.x += this.v * h; }
      if (Math.abs(this.t - this.x) < this.eps && Math.abs(this.v) < this.eps * 8) {
        this.x = this.t; this.v = 0; act.delete(this); this.on && this.on(this.x, 0);
        const f = this.done; this.done = null; f && f();
      } else this.on && this.on(this.x, this.v);
    }
  }
  return { Spring, calm, frame: f => { fr.add(f); wake(); }, unframe: f => fr.delete(f) };
})();
