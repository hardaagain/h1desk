/* src/motion/press.js — Press(el): press feedback on pointer-down */
/* PRESS: press feedback. Reacts on pointer-DOWN (not on release): shrinks fast with no bounce; release = elastic bounce. */
window.Press = function (el, o = {}) {
  const tgt = o.target || el;
  const s = new Spr.Spring(1, { eps: .0005, on: x => { tgt.style.scale = x.toFixed(4); } });
  el.addEventListener('pointerdown', () => {
    s.to(o.scale || .88, { damping: .9, response: .16 });
    o.down && o.down();
    const rel = () => {
      s.to(1, { damping: .45, response: .32 });
      o.up && o.up();
      removeEventListener('pointerup', rel); removeEventListener('pointercancel', rel);
    };
    addEventListener('pointerup', rel); addEventListener('pointercancel', rel);
  });
  return s;
};
