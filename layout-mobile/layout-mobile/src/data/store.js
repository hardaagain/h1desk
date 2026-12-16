/* src/data/store.js — Supabase sync engine. Data.load(user) fills the app through the domain adapter, then every change is written behind the scenes: snapshot vs what was last written, only the difference goes out. Images go to Storage.
   The UI plugs in with Data.bind({ snapshot(), hydrate(d), onChange(fn), loaded() }):
     snapshot() -> { albums, trades, items, dreams }  (trades/items/dreams carry imgs:[{src, tf?}]; src is a blob:/data: URL or a signed URL)
     hydrate({ albums, trades, items, dreams })        fills the app from the database (imgs already turned into signed URLs)
     onChange(fn)                                      call fn whenever anything changes (store debounces 700 ms)
     loaded()                                          optional: the first load finished
   Without a bound adapter the app is simply empty and nothing is written. */
(function () {
  if (!Data.on) return;
  const BUCKET = 'media', TTL = 60 * 60 * 24, MAX = 8 * 1024 * 1024;
  const DEFAULT_ALBUMS = [['Cent', 'coin'], ['Real', 'wallet'], ['Demo', 'flask']];
  let domain = { snapshot: () => ({ albums: [], trades: [], items: [], dreams: [] }), hydrate() {}, onChange() {}, loaded() {} };
  let me = null, ready = false, timer = 0, fails = 0, chain = Promise.resolve(), wired = false;
  const prev = { albums: new Map(), trades: new Map(), items: new Map(), dreams: new Map() };   // id -> JSON of the row as last written
  const pathOf = new Map(), bad = new Set();                                // image src (blob: or signed url) -> storage path
  const banner = msg => { const b = document.getElementById('data-banner'); b.textContent = msg || ''; b.hidden = !msg; };
  const ok = r => { if (r.error) throw r.error; return r; };

  // rows exactly as the database stores them (images become {path, tf}); images without a path yet are left out until uploaded
  function rows() {
    const D = domain.snapshot(), J = { albums: D.albums, trades: D.trades }, P = D.items, R = D.dreams;
    const imgs = l => l.filter(i => pathOf.has(i.src)).map(i => i.tf ? { path: pathOf.get(i.src), tf: i.tf } : { path: pathOf.get(i.src) });
    const strip = r => ({ ...r, imgs: imgs(r.imgs) });
    return { albums: J.albums, trades: J.trades.map(strip), items: P.map(strip), dreams: R.map(strip), srcs: [...J.trades, ...P, ...R].flatMap(r => r.imgs.map(i => i.src)) };
  }
  const diff = (kind, list) => {
    const now = new Map(list.map(r => [r.id, JSON.stringify(r)]));
    return { now, up: list.filter(r => prev[kind].get(r.id) !== now.get(r.id)), del: [...prev[kind].keys()].filter(id => !now.has(id)) };
  };
  const paths = maps => new Set([...maps].flatMap(m => [...m.values()]).flatMap(j => JSON.parse(j).imgs.map(i => i.path)));

  async function upload(src) {
    const blob = await (await fetch(src)).blob();
    if (blob.size > MAX) throw new Error('Image is larger than 8 MB');
    const ext = (blob.type.split('/')[1] || 'jpg').replace('jpeg', 'jpg').replace(/[^a-z0-9]/g, '');
    const path = me + '/' + uid() + '.' + ext;                                // first folder = user id, the Storage policy checks it
    ok(await Db.storage.from(BUCKET).upload(path, blob, { contentType: blob.type, cacheControl: '31536000' }));
    return path;
  }

  async function run() {
    if (!ready) return;
    for (const src of new Set(rows().srcs)) {
      if (!/^(blob|data):/.test(src) || pathOf.has(src) || bad.has(src)) continue;   // blob: from a picker, data: from anywhere else
      try { pathOf.set(src, await upload(src)); } catch (e) { bad.add(src); banner('Image upload failed: ' + (e.message || e)); }
    }
    const s = rows(), a = diff('albums', s.albums), t = diff('trades', s.trades), p = diff('items', s.items), r = diff('dreams', s.dreams);
    if (a.up.length) ok(await Db.from('albums').upsert(a.up, { onConflict: 'id' }));          // albums first (trades point to them)
    if (p.up.length) ok(await Db.from('playbook_items').upsert(p.up, { onConflict: 'id' }));
    if (r.up.length) ok(await Db.from('dreams').upsert(r.up, { onConflict: 'id' }));            // before trades (a trade can point to a dream)
    if (t.up.length) ok(await Db.from('trades').upsert(t.up, { onConflict: 'id' }));
    if (t.del.length) ok(await Db.from('trades').delete().in('id', t.del));
    if (p.del.length) ok(await Db.from('playbook_items').delete().in('id', p.del));
    if (r.del.length) ok(await Db.from('dreams').delete().in('id', r.del));                   // trades were already updated to dream_id null
    if (a.del.length) ok(await Db.from('albums').delete().in('id', a.del));
    const had = paths([prev.trades, prev.items, prev.dreams]);
    prev.albums = a.now; prev.trades = t.now; prev.items = p.now; prev.dreams = r.now;
    const has = paths([t.now, p.now, r.now]), gone = [...had].filter(x => !has.has(x));
    if (gone.length) Db.storage.from(BUCKET).remove(gone).catch(() => {});                    // files no row points to anymore
  }

  const flush = () => {                                   // `chain` never rejects (a failed run must not block the next one); the returned promise does
    clearTimeout(timer);
    const p = chain.then(run);
    chain = p.then(() => { fails = 0; if (!bad.size) banner(''); },
      e => { fails++; console.error(e); banner(/column|schema cache|PGRST20[45]|42703|42P01|does not exist/i.test((e && (e.code + ' ' + e.message)) || '') ? 'Database needs an update: run the SQL files in supabase/migrations (album-currency.sql, dreams.sql)' : 'Sync failed' + (e && e.message ? ': ' + e.message : '') + ', retrying…'); timer = setTimeout(() => flush().catch(() => {}), Math.min(30000, 2000 * 2 ** fails)); });
    return p;
  };
  const sched = () => { clearTimeout(timer); timer = setTimeout(() => flush().catch(() => {}), 700); };
  const pending = () => { if (!ready) return false; const s = rows(); return [['albums', s.albums], ['trades', s.trades], ['items', s.items], ['dreams', s.dreams]].some(([k, l]) => { const d = diff(k, l); return d.up.length || d.del.length; }); };
  addEventListener('beforeunload', e => { if (pending()) { e.preventDefault(); e.returnValue = ''; } });

  async function load(user) {
    me = user.id; ready = false;
    const [a, t, p, dr] = await Promise.all([
      Db.from('albums').select('*').order('pos'),
      Db.from('trades').select('*').order('created_at', { ascending: false }),
      Db.from('playbook_items').select('*').order('pos'),
      Db.from('dreams').select('*').order('pos')]);
    [a, t, p].forEach(ok);
    if (dr.error) { dr.data = []; banner('Database needs an update: run supabase/migrations/dreams.sql'); }   // the app still opens; dreams stay empty until the table exists
    const files = [...new Set([...t.data, ...p.data, ...dr.data].flatMap(r => (r.imgs || []).map(i => i.path)))], url = new Map();
    if (files.length) { const g = ok(await Db.storage.from(BUCKET).createSignedUrls(files, TTL)); g.data.forEach(x => x.signedUrl && url.set(x.path, x.signedUrl)); }
    const src = l => (l || []).filter(i => url.has(i.path)).map(i => { const u = url.get(i.path); pathOf.set(u, i.path); return i.tf ? { src: u, tf: i.tf } : { src: u }; });
    const albums = a.data.length ? a.data : DEFAULT_ALBUMS.map((x, i) => ({ id: uid(), name: x[0], icon: x[1], pos: i, currency: 'usd', start_balance: 0 }));   // new account: default albums, written by the first sync
    domain.hydrate({ albums, trades: t.data.map(r => ({ ...r, imgs: src(r.imgs) })), items: p.data.map(r => ({ ...r, imgs: src(r.imgs) })), dreams: dr.data.map(r => ({ ...r, imgs: src(r.imgs) })) });
    const s = rows(), known = { albums: new Set(a.data.map(r => r.id)), trades: new Set(t.data.map(r => r.id)), items: new Set(p.data.map(r => r.id)), dreams: new Set(dr.data.map(r => r.id)) };
    for (const k of ['albums', 'trades', 'items', 'dreams']) prev[k] = new Map(s[k].filter(r => known[k].has(r.id)).map(r => [r.id, JSON.stringify(r)]));   // baseline = what the database already has
    ready = true;
    if (!wired) { wired = true; domain.onChange(sched); }
    sched(); domain.loaded && domain.loaded();
  }
  Object.assign(Data, { load, flush, pending, bind: d => { domain = { ...domain, ...d }; wired = false; } });
})();
