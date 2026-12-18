/* mobile/main.js — boot: start the glass engine after the first paint, pick the screen (login overlay open = Screens.auth, session check / data load = Screens.skeleton, else Screens.home). Dev: ?screen=auth shows the login screen without Supabase; ?glass=off turns WebGL off. */
(() => {
  const ov = document.getElementById('auth'), app = document.getElementById('app');
  const H = Screens.home.panes;                      // loading: empty glass (panel + top tabs + nav), no icons, no indicators
  Screens.skeleton = { panes: [H[0], H[1], H[3]], lenses: [], goo: null, tick: () => false };
  const sync = () => { Screens.auth.sync(); Glass.use(ov.hidden ? Screens.home : ov.classList.contains('au-load') ? Screens.skeleton : Screens.auth); };
  new MutationObserver(sync).observe(ov, { attributes: true });
  if (!Data.on && /[?&]screen=auth/.test(location.search)) { ov.hidden = false; app.inert = true; }
  addEventListener('resize', Glass.fit); Glass.fit(); sync();
  requestAnimationFrame(() => setTimeout(() => {     // after the first paint: shader compile can take a while on a phone
    try { Glass.init(); } catch (e) { console.error(e); document.documentElement.dataset.glass = 'off'; }
    Glass.fit(); Glass.wake();
  }, 0));
})();
