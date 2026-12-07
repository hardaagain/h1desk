/* src/toast/toast.js — Toast.show(item,dir,i): liquid toast (geometry cached per show, no layout reads per frame) */
/* TOAST: Toast.show(item, dir, i). The liquid comes out of the active page's icon tile (not the indicator).
   Physics, not keyframes: appearance = bouncy spring (damping .6) -> stretch/squash computed from spring VELOCITY (squash & stretch);
   thread thins then snaps -> two ends pull back with a spring; return = no-bounce spring that inherits velocity.
   Interruptible: tap again = jolt, page change = quick return then comes out again at the new tile, tap the same tile while returning = comes out again from the current position. */
window.Toast = (function () {
  const el = document.createElement('div');
  el.className = 'toast';
  el.setAttribute('role', 'status');
  el.setAttribute('aria-live', 'polite');
  document.body.append(el);

  const calm = Spr.calm, S = Spr.Spring;
  const clamp01 = x => Math.max(0, Math.min(1, x));
  const body = item => {
    const b = document.createElement('div');
    b.className = 't-body';
    b.innerHTML = '<span>' + item.label + '</span>';
    return b;
  };

  const H = new S(0, { eps: .002 }), fl = new S(.4, { eps: .002 }), fu = new S(1, { eps: .002 }), sws = new S(.15, { eps: .002 });
  let dx = 0, sgn = 1, OFF = 20, idx = 0, out = false, leaving = false, broken = false, curLabel, queue = null, emitT = 0, leaveAge = 1e9, hideT;
  const NUB = 4, TB = 650, TP = 200, HOLD = 1600;
  const api = { fx: null };
  const T = (ty, sx, sy, f) => 'translate(calc(-50% + ' + (dx * f) + 'px),' + (sgn * ty) + 'px) scale(' + sx + ',' + sy + ')';
  const tile = i => document.querySelectorAll('#nav .nb-tile')[i];
  const indEl = () => document.querySelector('#nav .nb-ind');
  const navEl = () => document.querySelector('#nav .nb');

  // place the toast above/below the target tile; compute the droplet's start distance (OFF) and horizontal shift (dx)
  const place = i => {
    const r = tile(i).getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    sgn = parseFloat(getComputedStyle(el).getPropertyValue('--sgn')) || 1;
    const w = el.offsetWidth, left = Math.max(w / 2 + 10, Math.min(innerWidth - w / 2 - 10, cx));
    el.style.left = left + 'px';
    const cs = getComputedStyle(el), edge = sgn > 0 ? innerHeight - parseFloat(cs.bottom) : parseFloat(cs.top);
    OFF = Math.max(8, (cy - edge) * sgn);
    dx = cx - left;
    idx = i;
    // cache geometry once (no layout reads in the per-frame render)
    const prevT = el.style.transform; el.style.transform = 'none';
    const b0 = el.getBoundingClientRect(), org = getComputedStyle(el).transformOrigin.split(' ').map(parseFloat);
    el.style.transform = prevT;
    const nv = navEl(), nr0 = nv.getBoundingClientRect(), tl = tile(i), gx = nr0.left + nv.clientLeft, gy = nr0.top + nv.clientTop;
    const tl0 = gx + tl.offsetLeft, tt0 = gy + tl.offsetTop;
    geo = { l0: b0.left, t0: b0.top, w: b0.width, h: b0.height, Ox: b0.left + org[0], Oy: b0.top + org[1], ox: gx, oy: gy,
            t: { left: tl0, top: tt0, width: tl.offsetWidth, height: tl.offsetHeight, right: tl0 + tl.offsetWidth, bottom: tt0 + tl.offsetHeight } };
    return left;
  };
  let geo = null, cur = [0, 1, 1, 0];
  const rectNow = () => {                                            // = el.getBoundingClientRect() computed from the transform T(), no layout read
    const g = geo, ty = cur[0], sx = cur[1], sy = cur[2], f = cur[3], tx = -g.w / 2 + dx * f, tyy = sgn * ty;
    const left = g.Ox + (g.l0 - g.Ox) * sx + tx, right = g.Ox + (g.l0 + g.w - g.Ox) * sx + tx;
    const top = g.Oy + (g.t0 - g.Oy) * sy + tyy, bottom = g.Oy + (g.t0 + g.h - g.Oy) * sy + tyy;
    return { left, right, top, bottom, width: right - left, height: bottom - top };
  };

  // LIQUID: droplet (toast body) + neck + base = ONE SVG shape inside the nav, BELOW the indicator, one color (= icon tile).
  const SVGNS = 'http://www.w3.org/2000/svg';
  const liq = document.createElementNS(SVGNS, 'svg');
  liq.setAttribute('class', 'liq');
  liq.setAttribute('aria-hidden', 'true');
  liq.innerHTML = '<path class="lf"/><path class="ls"/>';
  const lf = liq.querySelector('.lf'), ls = liq.querySelector('.ls');
  const tint = () => {
    const hex = getComputedStyle(document.documentElement).getPropertyValue('--panel').trim().replace('#', '');
    const base = hex.length === 6 ? [0, 2, 4].map(k => parseInt(hex.slice(k, k + 2), 16)) : [17, 17, 17];
    return 'rgb(' + base.map(v => Math.round((v * .38 + 12 * .62) * .95 * .965 + 255 * .05 * .965 + 255 * .035)).join(' ') + ')';
  };
  const clearLiq = () => { lf.setAttribute('d', ''); ls.setAttribute('d', ''); };
  const draw = () => {
    const nav = navEl();
    if (!liq.isConnected) { nav.insertBefore(liq, nav.firstChild); lf.style.fill = tint(); }
    const ox = geo.ox, oy = geo.oy, t = geo.t, r = rectNow();
    const ay = sgn > 0 ? t.top : t.bottom;                           // icon tile side facing the toast
    const M = y => sgn > 0 ? y : 2 * ay - y;                         // canonical frame: toast above the tile (desktop is mirrored)
    const Yb = M(sgn > 0 ? r.bottom : r.top), Yt = M(sgn > 0 ? r.top : r.bottom);
    const L = ay - Yb;                                               // gap length tile -> toast
    const cx = t.left + t.width / 2, bx = r.left + r.width / 2, X0 = r.left, X1 = r.right;
    const R = Math.max(.5, Math.min(r.width, r.height) / 2), cap = r.width / 2 - R, sw = sgn > 0 ? 1 : 0;
    const P = (x, yc) => (x - ox).toFixed(1) + ' ' + (M(yc) - oy).toFixed(1);
    const arc = (x, yc) => 'A' + R.toFixed(1) + ' ' + R.toFixed(1) + ' 0 0 ' + sw + ' ' + P(x, yc);
    const pillFrom = 'L' + P(X0 + R, Yb) + arc(X0, Yb - R) + 'L' + P(X0, Yt + R) + arc(X0 + R, Yt) + 'L' + P(X1 - R, Yt) + arc(X1, Yt + R) + 'L' + P(X1, Yb - R) + arc(X1 - R, Yb);
    const pts = a => a.map(p => P(p[0], p[1])).join('L');
    let d;
    if (L >= 1.5 && cap > 2) {
      const ov = 1, wn = 2.6 + 2.4 * Math.exp(-L / 6);
      const r1 = Math.max(0, Math.min(8, L * .75, cap - wn - .5)), r2 = Math.min(5, L * .4);
      const fil = (e, rr) => rr <= 0 || e >= rr ? 0 : rr - Math.sqrt(rr * rr - (rr - Math.max(e, 0)) ** 2);
      const a = leaving && leaveAge < TB ? leaveAge : performance.now() - emitT;
      const split = broken && L >= NUB + 2;                          // snapped (reconnects when the droplet gets close to the tile)
      const m = !broken && a >= TB ? .88 * Math.pow(Math.min(1, (a - TB) / TP), 1.5) : 0;   // thread thins before snapping
      const sample = (from, to, N, fh) => {
        const l = [], rr = [];
        for (let k = 0; k <= N; k++) {
          const s = k / N, se = .5 - .5 * Math.cos(Math.PI * s), dd = from + se * (to - from), yc = ay - dd;
          const sx = Math.max(0, Math.min(1, dd / L)), x = cx + (bx - cx) * sx * sx * (3 - 2 * sx), h = fh(dd);
          l.push([x - h, yc]); rr.push([x + h, yc]);
        }
        return [l, rr];
      };
      if (!split) {
        const dp = L * .4, sp = Math.max(2, L * .2);
        const [l, rr] = sample(-ov, L, 30, dd => Math.min(cap, wn * (1 - m * Math.exp(-(((dd - dp) / sp) ** 2))) + fil(L - dd, r1) + (dd < 0 ? r2 : fil(dd, r2))));
        d = 'M' + pts(l) + pillFrom + 'L' + pts(rr.slice().reverse());
      } else {
        const ws = wn * .9 * sws.x;                                  // the snapped end bulges into a droplet as it pulls back
        const hu = Math.max(1, NUB + (L * .6 - NUB) * fu.x), hl = L * fl.x, r1s = Math.min(r1, hu * .5);
        const [l, rr] = sample(L - hu, L, 16, dd => { const e = L - dd; return Math.min(cap, fil(e, r1s) + ws * Math.sqrt(Math.max(0, 1 - (e / hu) ** 2))); });
        d = 'M' + pts(l) + pillFrom + 'L' + pts(rr.slice().reverse());
        if (hl >= .8) {
          const r2s = Math.min(r2, hl * .5);
          const [l2, rr2] = sample(-ov, hl, 16, dd => dd < 0 ? Math.min(cap, r2s + ws) : Math.min(cap, fil(dd, r2s) + ws * Math.sqrt(Math.max(0, 1 - (dd / hl) ** 2))));
          d += 'M' + pts(l2) + 'L' + pts(rr2.slice().reverse());
        }
      }
    } else {
      d = 'M' + P(X0 + R, Yt) + 'L' + P(X1 - R, Yt) + arc(X1, Yt + R) + 'L' + P(X1, Yb - R) + arc(X1 - R, Yb) + 'L' + P(X0 + R, Yb) + arc(X0, Yb - R) + 'L' + P(X0, Yt + R) + arc(X0 + R, Yt) + 'Z';
    }
    lf.setAttribute('d', d);
    ls.setAttribute('d', d);
    liq.style.opacity = clamp01(H.x * 5);
  };

  const snap = () => {                                               // thread snaps: two ends pull back, a small droplet stays on the toast
    broken = true;
    fl.set(.4); fu.set(1); sws.set(.15);
    fl.to(0, { damping: .7, response: .3 });
    fu.to(0, { damping: .55, response: .34 });
    sws.to(1, { damping: .8, response: .3 });
    H.kick(.9);                                                      // small jolt on snap
    api.fx && api.fx.kick(-.6, 1.2);
  };

  // called every frame: toast shape is derived from the spring state (position + VELOCITY)
  const render = () => {
    if (calm.matches) return;
    const h = H.x, e = clamp01(h), grow = e * e * (3 - 2 * e), st = Math.min(.42, Math.abs(H.v) * .075);
    const sx = (.36 + .64 * grow) * (1 - st * .55), sy = (.14 + .86 * grow) * (1 + st);   // squash & stretch from velocity
    const ty = OFF * (1 - h), fx = Math.max(0, 1 - h), sxs = sx.toFixed(3), sys = sy.toFixed(3);
    cur = [ty, +sxs, +sys, fx];
    el.style.transform = T(ty, sxs, sys, fx);
    el.style.opacity = clamp01(h * 5);
    const b = el.firstElementChild, c = clamp01((h - .45) / .4);
    if (b) { b.style.opacity = c; b.style.filter = c < 1 ? 'blur(' + ((1 - c) * 4).toFixed(1) + 'px)' : ''; }
    const a = leaving && leaveAge < TB ? leaveAge : performance.now() - emitT;
    if (!broken && a >= TB + TP) snap();
    draw();
  };

  const finish = () => {
    out = leaving = false; broken = false;
    Spr.unframe(render);
    clearTimeout(hideT);
    el.style.opacity = 0; el.style.background = el.style.borderColor = '';
    clearLiq();
    if (queue) { const q = queue; queue = null; api.show(q[0], q[1], q[2]); return; }
    api.fx && api.fx.kick(-1.4, 2.8);                                // droplet absorbed: indicator gives a small bounce
  };
  // back into the nav. fast = used on page change: quick return, then comes out again on the new page
  const retract = fast => {
    if (calm.matches) { finish(); return; }
    leaving = true;
    leaveAge = performance.now() - emitT;
    clearTimeout(hideT);
    place(idx);
    H.to(0, { damping: 1, response: fast === true ? .24 : .34, done: finish });   // no bounce, inherits current velocity
  };

  api.dismiss = () => { queue = null; if (out && !leaving) retract(true); };
  api.show = (item, dir = 1, i = 0) => {
    const live = out && !calm.matches;
    if (live && !leaving && item.label === curLabel) {               // tap the same page: elastic jolt, timer restarts
      H.kick(-2.4);
      api.fx && api.fx.kick(.8, -1.6);
      clearTimeout(hideT); hideT = setTimeout(retract, HOLD);
      return;
    }
    if (live && leaving && i === idx && item.label === curLabel) {   // interrupt: while returning, pressed again -> comes out again from the current position
      leaving = false;
      H.to(1, { damping: .62, response: .45 });
      clearTimeout(hideT); hideT = setTimeout(retract, HOLD);
      return;
    }
    if (live) { queue = [item, dir, i]; if (!leaving) retract(true); return; }

    curLabel = item.label;
    clearTimeout(hideT);
    el.replaceChildren(body(item));
    place(i);
    broken = false; emitT = performance.now(); leaveAge = 1e9; out = true; leaving = false;
    if (calm.matches) {
      el.style.background = tint(); el.style.borderColor = 'rgb(255 255 255/.07)';
      H.set(1); el.style.transform = T(0, 1, 1, 0); el.style.opacity = 1;
      hideT = setTimeout(finish, HOLD);
      return;
    }
    fl.set(.4); fu.set(1); sws.set(.15); H.set(0);
    H.to(1, { damping: .6, response: .5 });                          // bouncy -> feels like liquid, not keyframes
    api.fx && api.fx.kick(1.2, -2.6);                                // indicator presses in slightly as the droplet comes out
    Spr.frame(render);
    hideT = setTimeout(retract, HOLD);
  };
  return api;
})();
