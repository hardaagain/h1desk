/* src/sheet/sheet.js — Sheet.open()/close(): bottom sheet, stops closed/half/full */
/* SHEET: Sheet.open() / Sheet.close(). Stops: closed · half · full. Driven by SPRING (not CSS transition):
   - finger down: sheet = finger (1:1), past the top limit it is held by a rubber-band (resistance keeps growing)
   - finger up: momentum projection (decel .99) -> nearest stop -> spring that inherits finger velocity (flick = damping .8, slow = 1)
   - can be caught again mid-animation from the live position; tapping the handle/X button gives instant feedback on press */
window.Sheet = (function () {
  const root = document.createElement('div');
  root.className = 'sh-root';
  root.innerHTML = '<div class="sh-back"></div><section class="sheet" role="dialog" aria-modal="true" aria-label="Settings"><div class="sh-head"><span class="sh-grab"></span><div class="sh-tag" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' + NAV_SETTINGS.icon + '</svg><span>Settings</span></div><button class="sh-close" type="button" aria-label="Close"><svg viewBox="4.5 4.5 15 15" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg></button></div><div class="sh-body"></div></section>';
  document.body.append(root);
  const sheet = root.querySelector('.sheet'), back = root.querySelector('.sh-back'), closeBtn = root.querySelector('.sh-close');
  const grab = root.querySelector('.sh-grab'), tag = root.querySelector('.sh-tag'), kids = [...tag.children];
  const S = Spr.Spring, clamp01 = x => Math.max(0, Math.min(1, x));
  let H = 0, halfY = 0, opener = null, drag = null, hideT, tagPending = false;

  const Y = new S(0, { eps: .3, on: x => {
    sheet.style.transform = 'translateY(' + x.toFixed(2) + 'px)';
    back.style.opacity = clamp01(1 - (Math.max(x, halfY) - halfY) / (H - halfY || 1));
  } });

  // "Settings" tag: comes out of the handle (bouncy spring + squash & stretch from velocity), holds briefly, goes back in. Once per open.
  const OFF = 19;
  const G = new S(0, { eps: .002, on: () => paintTag() }), gk = new S(1, { eps: .001, on: () => paintTag() });
  const paintTag = () => {
    const g = G.x, e = clamp01(g), grow = e * e * (3 - 2 * e), st = Math.min(.42, Math.abs(G.v) * .075);
    const sx = (.36 + .64 * grow) * (1 - st * .55), sy = (.14 + .86 * grow) * (1 + st);
    tag.style.transform = 'translate(-50%,' + (OFF * (1 - g)).toFixed(2) + 'px) scale(' + sx.toFixed(3) + ',' + sy.toFixed(3) + ')';
    tag.style.opacity = clamp01(g * 5);
    const c = clamp01((g - .45) / .4);
    kids.forEach(k => { k.style.opacity = c; k.style.filter = c < 1 ? 'blur(' + ((1 - c) * 4).toFixed(1) + 'px)' : ''; });
    grab.style.scale = ((1 - .55 * e) * (1 + (gk.x - 1) * .35)).toFixed(3) + ' ' + gk.x.toFixed(3);   // handle shrinks when the toast comes out, bounces on return / press
    grab.style.opacity = 1 - .7 * e;
  };
  const retractTag = () => G.to(0, { damping: 1, response: .3, done: () => gk.to(1, { damping: .45, response: .32 }).kick(3) });
  const emitTag = () => { G.set(0); G.to(1, { damping: .6, response: .5 }); clearTimeout(hideT); hideT = setTimeout(retractTag, 1500); };
  const tagReset = () => { clearTimeout(hideT); G.set(0); gk.set(1); };

  const measure = () => { H = sheet.offsetHeight; halfY = Math.max(0, H - Math.round(innerHeight * .5)); };
  const rub = (o, d = H, c = .55) => (o * d * c) / (d + c * o);       // Apple rubber-band
  const go = (t, anim = true, vel = 0) => {
    sheet.classList.toggle('is-full', t === 0);
    const done = () => {
      if (t >= H) { root.classList.remove('open'); if (opener) opener.focus({ preventScroll: true }); tagReset(); }
      else if (tagPending) { tagPending = false; emitTag(); }
    };
    if (!anim) { Y.set(t); done(); return; }
    const flick = Math.abs(vel) > 300;
    Y.to(t, { velocity: vel, damping: flick ? .8 : 1, response: flick ? .32 : .38, done });
  };

  const open = () => {
    if (root.classList.contains('open')) return;
    measure();
    opener = document.activeElement;
    Y.set(H);
    root.classList.add('open');
    if (window.Toast) Toast.dismiss();
    tagReset();
    tagPending = true;
    go(halfY);                                                         // the tag only comes out after this sheet spring settles (that is the only thing awaited)
    closeBtn.focus({ preventScroll: true });
  };
  const close = () => { tagPending = false; tagReset(); go(H); };

  Press(closeBtn, { scale: .78 });

  // drag: the header always works; the content only when the sheet is not full (when full, the content scrolls freely)
  sheet.addEventListener('pointerdown', e => {
    if (e.button || e.target.closest('.sh-close')) return;
    if (e.target.closest('.sh-body') && sheet.classList.contains('is-full')) return;
    Y.set(Y.x);                                                        // catch at the live position (presentation value)
    drag = { id: e.pointerId, y0: e.clientY, s: Y.x, on: false, pts: [[e.timeStamp, e.clientY]] };
    if (e.target.closest('.sh-head')) gk.to(1.7, { damping: .9, response: .16 });   // handle widens instantly on touch
  });
  sheet.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const dy = e.clientY - drag.y0;
    if (!drag.on) { if (Math.abs(dy) < 4) return; drag.on = true; sheet.setPointerCapture(e.pointerId); }
    let v = drag.s + dy;
    if (v < 0) v = -rub(-v);
    drag.pts.push([e.timeStamp, e.clientY]);
    if (drag.pts.length > 6) drag.pts.shift();
    Y.set(Math.min(v, H));
  });
  const release = e => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag; drag = null;
    gk.to(1, { damping: .45, response: .32 });
    const a = d.pts[0], b = d.pts[d.pts.length - 1];
    const vel = d.on && b[0] > a[0] ? (b[1] - a[1]) / (b[0] - a[0]) * 1000 : 0;   // px/s
    const proj = Y.x + (vel / 1000) * .99 / (1 - .99);                 // momentum projection
    const t = [0, halfY, H].reduce((p, c) => Math.abs(c - proj) < Math.abs(p - proj) ? c : p);
    go(t, true, vel);
  };
  sheet.addEventListener('pointerup', release);
  sheet.addEventListener('pointercancel', release);

  back.addEventListener('click', close);
  closeBtn.addEventListener('click', close);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && root.classList.contains('open')) close(); });
  addEventListener('resize', () => { if (root.classList.contains('open')) { measure(); go(sheet.classList.contains('is-full') ? 0 : halfY, false); } });

  return { open, close };
})();
