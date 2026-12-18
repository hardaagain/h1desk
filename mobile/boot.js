/* mobile/boot.js — first script. (1) html[data-glass="pending"] = flat skeleton until WebGL has drawn its first frame, so the first paint never waits for the GPU (the engine removes it; "off" = no WebGL). (2) Any uncaught error is shown in the banner at the top, because a phone has no console. */
document.documentElement.dataset.glass = 'pending';
(() => {
  const say = m => { const b = document.getElementById('data-banner'); if (b) { b.textContent = 'Error: ' + String(m).slice(0, 160); b.hidden = false; } };
  addEventListener('error', e => say(e.message + (e.filename ? ' @' + e.filename.split('/').pop() + ':' + e.lineno : '')));
  addEventListener('unhandledrejection', e => say(e.reason && e.reason.message || e.reason));
})();
