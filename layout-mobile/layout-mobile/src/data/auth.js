/* src/data/auth.js — login gate (Supabase Auth, email + password): validation, friendly errors, show/hide password, session restore, "Sign out" row in Settings. Does nothing when Data.on is false. */
(function () {
  if (!Data.on) return;
  const $ = id => document.getElementById(id);
  const ov = $('auth'), f = $('au-f'), email = $('au-e'), pass = $('au-p'), msg = $('au-err'), go = $('au-go'), lbl = go.querySelector('.au-lbl'), eye = $('au-eye'),
    tin = $('au-in'), tup = $('au-up'), out = $('au-out'), title = $('au-t'), sub = $('au-s'), fields = $('au-fields'), rows = { e: $('au-re'), p: $('au-rp') };           // .au-field wrappers (they get .bad)
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const lock = on => document.querySelectorAll('.panel,.nav-host').forEach(x => x.inert = on);
  const HINT = { in: '', up: 'At least 6 characters.' }, EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  let mode = 'in', busy = false;

  const say = (text, kind) => { msg.textContent = text || ''; msg.className = 'au-msg' + (kind ? ' ' + kind : ''); };
  const mark = which => ['e', 'p'].forEach(k => { const bad = which.includes(k); rows[k].classList.toggle('bad', bad); (k === 'e' ? email : pass).setAttribute('aria-invalid', bad); });
  const fade = el => calm.matches || el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: 'ease-out' });
  const setBusy = on => { busy = on; ov.classList.toggle('au-busy', on); go.disabled = on; go.setAttribute('aria-busy', on); };
  const show = () => { ov.hidden = false; lock(true); };

  function set(m) {
    mode = m; ov.dataset.mode = m;
    tin.setAttribute('aria-pressed', m === 'in'); tup.setAttribute('aria-pressed', m === 'up');
    title.textContent = m === 'in' ? 'Welcome back' : 'Create account';
    sub.textContent = m === 'in' ? 'Sign in to your journal.' : 'Sign up with your email and a password.';
    lbl.textContent = m === 'in' ? 'Sign in' : 'Create account'; pass.placeholder = m === 'in' ? 'Your password' : 'At least 6 characters';
    pass.autocomplete = m === 'in' ? 'current-password' : 'new-password'; email.autocomplete = m === 'in' ? 'username' : 'email';
    mark(''); say(HINT[m]); fade(title); fade(sub);
  }

  function check() {                                                         // [message, field] or null
    const v = email.value.trim();
    if (!v) return ['Enter your email.', 'e'];
    if (!EMAIL.test(v)) return ["That email doesn't look right.", 'e'];
    if (!pass.value) return ['Enter your password.', 'p'];
    if (mode === 'up' && pass.value.length < 6) return ['Password must be at least 6 characters.', 'p'];
    return null;
  }
  function friendly(e) {
    const m = (e.code || '') + ' ' + (e.message || '');
    if (/invalid_credentials|invalid login/i.test(m)) return ['Email or password is incorrect.', 'p'];
    if (/user_already_exists|already registered/i.test(m)) return ['This email is already registered. Try signing in.', 'e'];
    if (/email_not_confirmed|not confirmed/i.test(m)) return ['Please confirm your email first. Check your inbox.', 'e'];
    if (/signup_disabled|not allowed|disabled/i.test(m)) return ['Sign-ups are closed. Ask the admin for an account.', 'e'];
    if (/weak_password|at least/i.test(m)) return ['Password must be at least 6 characters.', 'p'];
    if (/rate|429|too many/i.test(m)) return ['Too many attempts. Wait a moment and try again.', ''];
    if (/fetch|network|failed/i.test(m)) return ["Can't connect. Check your internet.", ''];
    return [e.message || 'Something went wrong. Try again.', ''];
  }
  function fail([text, which]) {
    mark(which); say(text, 'err');
    if (!calm.matches) { fields.classList.remove('shake'); void fields.offsetWidth; fields.classList.add('shake'); }
    const el = which === 'p' ? pass : which === 'e' ? email : null; if (el) el.focus();
  }

  async function enter(user) {
    setBusy(true); ov.classList.add('au-load'); ov.classList.remove('au-retry'); title.textContent = 'Welcome back'; fade(title);
    try { await Data.load(user); ov.hidden = true; lock(false); say(''); addSignOut(user.email); }
    catch (e) {
      console.error(e); ov.classList.remove('au-load'); ov.classList.add('au-retry');
      title.textContent = "Couldn't load"; sub.textContent = 'Your data is safe. Check your connection.'; lbl.textContent = 'Try again'; say(friendly(e || {})[0], 'err'); show();
    }
    setBusy(false);
  }

  function addSignOut(mail) {                                                // its own group at the bottom of Settings (iOS pattern), not squeezed into Account
    const first = document.querySelector('#st .grp'); if (!first) return;
    if (!$('st-out')) {
      first.closest('section').parentElement.insertAdjacentHTML('beforeend', '<section><div class="grp"><button class="row" type="button" id="st-out"><span class="ti"><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/></svg></span><span class="tx"><span class="nm">Sign out</span><span class="sb"></span></span></button></div></section>');
      const b = $('st-out'); Press(b, { scale: .98 });
      b.addEventListener('click', async () => {
        try { await Data.flush(); } catch (e) { /* offline: the confirm below decides */ }
        if (Data.pending() && !confirm('You have unsaved changes. Sign out anyway?')) return;
        await Db.auth.signOut();                                             // SIGNED_OUT below reloads the page (clears the in-memory data)
      });
    }
    $('st-out').querySelector('.sb').textContent = mail;
  }

  f.addEventListener('submit', async e => {
    e.preventDefault(); if (busy) return;
    const cur = (await Db.auth.getSession()).data.session; if (cur) return enter(cur.user);   // session already there (data load failed before): just retry
    const bad = check(); if (bad) return fail(bad);
    mark(''); say(''); setBusy(true);
    const creds = { email: email.value.trim(), password: pass.value };
    let r; try { r = mode === 'in' ? await Db.auth.signInWithPassword(creds) : await Db.auth.signUp(creds); } catch (x) { r = { error: x }; }
    setBusy(false);
    if (r.error) return fail(friendly(r.error));
    if (r.data.session) return enter(r.data.session.user);
    set('in'); say('Check your email to confirm, then sign in.', 'ok');
  });
  tin.addEventListener('click', () => mode !== 'in' && set('in'));
  tup.addEventListener('click', () => mode !== 'up' && set('up'));
  out.addEventListener('click', () => Db.auth.signOut());
  eye.addEventListener('pointerdown', e => e.preventDefault());              // keep the keyboard and the caret where they are
  eye.addEventListener('click', () => { const on = pass.type === 'password'; pass.type = on ? 'text' : 'password'; eye.setAttribute('aria-pressed', on); eye.setAttribute('aria-label', on ? 'Sembunyikan password' : 'Tampilkan password'); });
  email.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); if (EMAIL.test(email.value.trim())) pass.focus(); else f.requestSubmit(); } });
  email.addEventListener('blur', () => { const v = email.value.trim(); if (v && !EMAIL.test(v)) { mark('e'); say("That email doesn't look right.", 'err'); } });
  [email, pass].forEach(i => i.addEventListener('input', () => { if (i.getAttribute('aria-invalid') === 'true') { mark(''); say(HINT[mode]); } }));
  f.addEventListener('focusin', e => { if (e.target.matches('input')) setTimeout(() => e.target.scrollIntoView({ block: 'center', behavior: calm.matches ? 'auto' : 'smooth' }), 280); });
  const vv = window.visualViewport;                                          // keyboard open: the screen shrinks and scrolls instead of hiding the button
  if (vv) { const fit = () => { ov.style.setProperty('--vh', vv.height + 'px'); ov.style.top = vv.offsetTop + 'px'; }; vv.addEventListener('resize', fit); vv.addEventListener('scroll', fit); fit(); }
  Db.auth.onAuthStateChange(ev => { if (ev === 'SIGNED_OUT') location.reload(); });

  set('in'); show(); ov.classList.add('au-load');                            // covered from the first paint; the form only shows when there is no session
  Db.auth.getSession().then(({ data }) => {
    if (data.session) return enter(data.session.user);
    ov.classList.remove('au-load'); if (matchMedia('(pointer: fine)').matches) email.focus();
  });
})();
