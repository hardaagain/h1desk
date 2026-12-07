/* In-memory stand-in for supabase-js (only what the app uses), persisted in localStorage so a page reload keeps the "server".
   It enforces the two things the real database enforces: rows are per user (RLS) and trades need an album of the same user (FK).
   window.__mockFail = n makes the next n writes fail. window.__mockDb() = the whole server state. */
(() => {
  const K = 'mock-supabase';
  const get = () => JSON.parse(localStorage.getItem(K) || '{"t":{},"f":{},"users":{},"s":null,"n":{"upsert":0,"delete":0,"upload":0}}');
  const put = d => localStorage.setItem(K, JSON.stringify(d));
  const subs = [], clone = x => JSON.parse(JSON.stringify(x));
  const fail = () => { if (window.__mockFail > 0) { window.__mockFail--; return { message: 'mock network error' }; } };
  const later = fn => ({ then: (ok, no) => Promise.resolve().then(fn).then(ok, no) });
  const me = d => d.s && d.s.user;
  const from = name => ({
    select() {
      let col = null, asc = true;
      const q = { order(c, o) { col = c; asc = !(o && o.ascending === false); return q; },
        then: (ok, no) => Promise.resolve().then(() => {
          const d = get(), u = me(d); if (!u) return { data: null, error: { message: 'JWT expired' } };
          let rows = (d.t[name] || []).filter(r => r.user_id === u.id);
          if (col) rows = [...rows].sort((a, b) => (a[col] > b[col] ? 1 : a[col] < b[col] ? -1 : 0) * (asc ? 1 : -1));
          return { data: clone(rows), error: null };
        }).then(ok, no) };
      return q;
    },
    upsert(rows) {
      return later(() => {
        const e = fail(); if (e) return { error: e };
        const d = get(), u = me(d); if (!u) return { error: { message: 'not signed in' } };
        const list = d.t[name] || (d.t[name] = []); d.n.upsert++;
        for (const r of rows) {
          if (name === 'trades' && !(d.t.albums || []).some(a => a.id === r.album_id && a.user_id === u.id)) return { error: { message: 'FK/RLS: album ' + r.album_id + ' not found' } };
          const i = list.findIndex(x => x.id === r.id);
          if (i >= 0) { if (list[i].user_id !== u.id) return { error: { message: 'RLS' } }; list[i] = { ...list[i], ...clone(r) }; }
          else list.push({ ...clone(r), user_id: u.id, created_at: new Date().toISOString() });
        }
        put(d); return { error: null };
      });
    },
    delete() {
      return { in: (col, ids) => later(() => {
        const e = fail(); if (e) return { error: e };
        const d = get(), u = me(d); d.n.delete++;
        d.t[name] = (d.t[name] || []).filter(r => !(r.user_id === u.id && ids.includes(r[col])));
        if (name === 'albums') d.t.trades = (d.t.trades || []).filter(r => d.t.albums.some(a => a.id === r.album_id));   // on delete cascade
        put(d); return { error: null };
      }) };
    }
  });
  const storage = { from: () => ({
    upload: (path, blob) => new Promise(res => {
      const e = fail(), d = get(), u = me(d);
      if (e) return res({ error: e });
      if (!u || path.split('/')[0] !== u.id) return res({ error: { message: 'RLS: folder must be the user id' } });
      const fr = new FileReader(); fr.onload = () => { const d2 = get(); d2.f[path] = fr.result; d2.n.upload++; put(d2); res({ data: { path }, error: null }); }; fr.readAsDataURL(blob);
    }),
    createSignedUrls: async paths => { const d = get(); return { data: paths.map(p => d.f[p] ? { path: p, signedUrl: d.f[p], error: null } : { path: p, signedUrl: null, error: 'Object not found' }), error: null }; },
    remove: async paths => { const d = get(); paths.forEach(p => delete d.f[p]); put(d); return { data: [], error: null }; }
  }) };
  const login = (d, user) => { d.s = { user: { id: user.id, email: user.email } }; put(d); return { data: { user: d.s.user, session: d.s }, error: null }; };
  const auth = {
    getSession: async () => ({ data: { session: get().s }, error: null }),
    signUp: async ({ email, password }) => { const d = get(); if (d.users[email]) return { data: {}, error: { message: 'User already registered' } }; d.users[email] = { id: crypto.randomUUID(), email, password }; return login(d, d.users[email]); },
    signInWithPassword: async ({ email, password }) => { const d = get(), u = d.users[email]; return u && u.password === password ? login(d, u) : { data: {}, error: { message: 'Invalid login credentials' } }; },
    signOut: async () => { const d = get(); d.s = null; put(d); subs.forEach(f => f('SIGNED_OUT', null)); return { error: null }; },
    onAuthStateChange: cb => { subs.push(cb); return { data: { subscription: { unsubscribe() {} } } }; }
  };
  window.supabase = { createClient: () => ({ auth, from, storage }) };
  window.__mockDb = get;
})();
