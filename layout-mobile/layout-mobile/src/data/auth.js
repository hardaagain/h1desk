/* src/data/auth.js — login gate (Supabase Auth, email + password), session restore, "Keluar" row in Settings. Does nothing when Data.on is false. */
(function () {
  if (!Data.on) return;
  const $ = id => document.getElementById(id), ov = $('auth'), pass = $('au-p'), err = $('au-err'), go = $('au-go'), sw = $('au-sw'), title = $('au-t');
  const lock = on => document.querySelectorAll('.panel,.nav-host').forEach(x => x.inert = on);
  let mode = 'in', busy = false;
  const say = (m, good) => { err.textContent = m || ''; err.classList.toggle('ok', !!good); };
  const set = m => { mode = m; title.textContent = go.textContent = m === 'in' ? 'Masuk' : 'Daftar'; sw.textContent = m === 'in' ? 'Belum punya akun? Daftar' : 'Sudah punya akun? Masuk'; pass.autocomplete = m === 'in' ? 'current-password' : 'new-password'; say(''); };
  const show = () => { ov.hidden = false; lock(true); };

  async function enter(user) {
    busy = true; go.disabled = true; ov.classList.add('au-load'); say('Memuat data…', true);
    try { await Data.load(user); ov.hidden = true; lock(false); say(''); addSignOut(user.email); }
    catch (e) { console.error(e); ov.classList.remove('au-load'); say('Gagal memuat data: ' + (e.message || e)); show(); }
    busy = false; go.disabled = false;
  }

  function addSignOut(email) {
    const grp = document.querySelector('#st .grp'); if (!grp) return;
    if (!$('st-out')) {
      grp.insertAdjacentHTML('beforeend', '<button class="row" type="button" id="st-out"><span class="ti"><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/></svg></span><span class="tx"><span class="nm">Keluar</span><span class="sb"></span></span></button>');
      const b = $('st-out'); Press(b, { scale: .98 });
      b.addEventListener('click', async () => {
        try { await Data.flush(); } catch (e) { /* offline: handled by the confirm below */ }
        if (Data.pending() && !confirm('Ada perubahan yang belum tersimpan. Keluar tetap?')) return;
        await Db.auth.signOut();                                              // SIGNED_OUT below reloads the page (clears the in-memory data)
      });
    }
    $('st-out').querySelector('.sb').textContent = email;
  }

  $('au-f').addEventListener('submit', async e => {
    e.preventDefault(); if (busy) return;
    const cur = (await Db.auth.getSession()).data.session; if (cur) return enter(cur.user);   // session already there (e.g. data load failed before): just retry
    const email = $('au-e').value.trim(), password = pass.value;
    if (!email || password.length < 6) return say('Isi email dan password (min. 6 karakter).');
    busy = true; go.disabled = true; say('');
    const r = mode === 'in' ? await Db.auth.signInWithPassword({ email, password }) : await Db.auth.signUp({ email, password });
    busy = false; go.disabled = false;
    if (r.error) return say(r.error.message);
    if (r.data.session) return enter(r.data.session.user);
    set('in'); say('Cek email untuk konfirmasi, lalu masuk.', true);
  });
  sw.addEventListener('click', () => set(mode === 'in' ? 'up' : 'in'));
  Db.auth.onAuthStateChange(ev => { if (ev === 'SIGNED_OUT') location.reload(); });

  set('in'); show(); ov.classList.add('au-load');                           // covered from the first paint; the form only appears when there is no session
  Db.auth.getSession().then(({ data }) => data.session ? enter(data.session.user) : ov.classList.remove('au-load'));
})();
