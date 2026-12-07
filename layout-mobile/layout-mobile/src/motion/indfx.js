/* src/motion/indfx.js — IndFx(el): nav indicator feedback layers */
/* INDFX: the nav indicator has two feedback layers: press (pressed) + kick (elastic jolt when the toast leaves/snaps/returns). */
window.IndFx = function (el) {
  const st = { p: 1, kx: 1, ky: 1 };
  const ap = () => { el.style.scale = (st.p * st.kx).toFixed(4) + ' ' + (st.p * st.ky).toFixed(4); };
  const mk = k => new Spr.Spring(1, { eps: .0005, on: x => { st[k] = x; ap(); } });
  const sp = mk('p'), sx = mk('kx'), sy = mk('ky');
  return {
    press: d => d ? sp.to(.92, { damping: .9, response: .16 }) : sp.to(1, { damping: .45, response: .32 }),
    kick: (vx, vy) => { sx.to(1, { damping: .5, response: .34 }).kick(vx); sy.to(1, { damping: .5, response: .34 }).kick(vy); }
  };
};
