/* mobile/main.js — boot: start the glass engine, pick the screen (login overlay open = Screens.auth, else Screens.home). Dev: ?screen=auth shows the login screen without Supabase; ?glass=off turns WebGL off. */
(() => {
  const ov = document.getElementById('auth'), app = document.getElementById('app');
  try { Glass.init(); } catch (e) { console.error(e); document.documentElement.dataset.glass = 'off'; }
  const sync = () => { Screens.auth.sync(); Glass.use(ov.hidden ? Screens.home : Screens.auth); };
  new MutationObserver(sync).observe(ov, { attributes: true });
  if (!Data.on && /[?&]screen=auth/.test(location.search)) { ov.hidden = false; app.inert = true; }
  addEventListener('resize', Glass.fit); Glass.fit(); sync();
})();
