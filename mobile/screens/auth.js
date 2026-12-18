/* mobile/screens/auth.js — Screens.auth: glass for the login overlay (markup mobile/auth.html, logic data/auth.js). Panel + back button + two fields + the Sign in / Sign up pill. Tap the active segment (or Enter) = submit, tap the other = switch mode. Shown while #auth is not hidden. */
window.Screens = window.Screens || {};
Screens.auth = (() => {
  const $ = id => document.getElementById(id), ov = $('auth'), f = $('au-f'), tin = $('au-in'), tup = $('au-up');
  const PANEL = { x: 724.5, y: 1288, w: 657.5, h: 1220, r: 123, t: .0314, o: 1 }, BACK = { x: 190, y: 191, w: 83, h: 83, r: 83, t: .0627 };
  const EMAIL = { x: 724.5, y: 1039.5, w: 388.5, h: 93.5, r: 66, t: .0627 }, PASS = { x: 724.5, y: 1260.5, w: 388.5, h: 93.5, r: 66, t: .0627 }, SEG = { x: 724.5, y: 1539.5, w: 355.5, h: 83.5, r: 83.5, t: .0627 };
  const FULL = [PANEL, BACK, EMAIL, PASS, SEG], lenses = [{}, {}];
  const seg = Slider({ el: $('au-seg'), n: 2, left: 369, x0: 550, step: 349, pick: (i, changed) => changed && (i ? tup : tin).click(), tap: (i, same) => same && f.requestSubmit() });
  const back = Press($('au-back'));
  const screen = { panes: FULL, lenses, goo: null, tick, sync };
  $('au-e').addEventListener('focus', () => { EMAIL.g = .25; Glass.wake(); }); $('au-e').addEventListener('blur', () => { EMAIL.g = 0; Glass.wake(); });
  $('au-p').addEventListener('focus', () => { PASS.g = .25; Glass.wake(); }); $('au-p').addEventListener('blur', () => { PASS.g = 0; Glass.wake(); });
  function sync() {                                  // called when #auth changes (hidden, data-mode, classes)
    seg.set(ov.dataset.mode === 'up' ? 1 : 0);
    screen.panes = ov.classList.contains('au-load') ? [] : ov.classList.contains('au-retry') ? [PANEL, SEG] : FULL;
    Glass.wake();
  }
  function tick(dt, now) {
    const busy = seg.tick(dt) | back.tick(dt, now), k = seg.lift.x, a = screen.panes === FULL ? 1 : 0;   // lenses only with the full form
    Object.assign(lenses[0], { x: 550 + seg.pos.x * 349, y: 1539.5, w: 167 + 43 * k, h: 69.5 + 18 * k, r: 69.5 + 18 * k, l: k, t: .039 + .055 * k, a });
    back.lens(lenses[1], 190, 191, 83); lenses[1].a *= a;
    document.querySelectorAll('.au-seg button').forEach((b, i) => b.style.opacity = .3 + (1 - .5 * k - .3) * Math.max(0, 1 - Math.abs(i - seg.pos.x)));
    return !!busy;
  }
  return screen;
})();
