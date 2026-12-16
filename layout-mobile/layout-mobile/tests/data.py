#!/usr/bin/env python3
"""Data layer test, no UI: builds with Supabase ON against tests/mock-supabase.js (no network). The sync engine is driven through a fake domain adapter (Data.bind), the login overlay is the only screen.
Covers: login gate + form errors, default albums written once, a trade with an image (dream written before the trade, file under the user's folder), failed write -> banner -> retry, delete (row + file),
sign out, wrong password, sign in again -> the adapter is hydrated from the database and NOTHING is re-written. Also checks the REAL vendored supabase-js has every method the app calls.
Needs: pip install playwright && playwright install chromium."""
import asyncio, functools, http.server, os, pathlib, subprocess, sys, threading
from playwright.async_api import async_playwright
R = pathlib.Path(__file__).resolve().parent.parent
env = {**os.environ, 'SUPABASE_URL': 'https://mock.supabase.co', 'SUPABASE_ANON_KEY': 'mock-key', 'DIST_DIR': 'dist-test'}
subprocess.run([sys.executable, str(R / 'build.py')], check=True, env=env)
MOCK = (R / 'tests' / 'mock-supabase.js').read_text()
# a stand-in for the UI's state: what the real UI will implement and pass to Data.bind
DOMAIN = """() => { const S = { albums: [], trades: [], items: [], dreams: [] }, cb = [];
  window.__S = S; window.__hyd = 0; window.__touch = () => cb.forEach(f => f());
  Data.bind({ snapshot: () => S, hydrate: d => { Object.assign(S, d); window.__hyd++ }, onChange: f => cb.push(f), loaded: () => { window.__loaded = true } }); }"""

def serve():
    class Q(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    s = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(R / 'dist-test'))); threading.Thread(target=s.serve_forever, daemon=True).start(); return s

async def main():
    srv = serve(); url = f'http://127.0.0.1:{srv.server_address[1]}/'
    async with async_playwright() as p:
        b = await p.chromium.launch(); ctx = await b.new_context(viewport={'width': 390, 'height': 844})
        await ctx.route('**/vendor/supabase.js', lambda r: r.fulfill(body=MOCK, content_type='application/javascript'))
        pg0 = await ctx.new_page(); await pg0.goto('about:blank'); await pg0.add_script_tag(path=str(R / 'src/data/vendor/supabase.js'))
        api = await pg0.evaluate("""()=>{const c=supabase.createClient('https://x.supabase.co','k'),q=c.from('t'),s=c.storage.from('media');
          return {auth:['signUp','signInWithPassword','signOut','getSession','onAuthStateChange'].every(k=>typeof c.auth[k]==='function'),
                  query:typeof q.select().order==='function'&&typeof q.upsert==='function'&&typeof q.delete().in==='function',
                  storage:['upload','createSignedUrls','remove'].every(k=>typeof s[k]==='function')}}""")
        assert all(api.values()), api; await pg0.close(); print('real supabase-js API:', api)
        pg = await ctx.new_page(); errs = []; quiet = [False]
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and not quiet[0] else None)
        db = lambda: pg.evaluate('__mockDb()')
        await pg.goto(url); await pg.wait_for_timeout(500); await pg.evaluate(DOMAIN)
        assert await pg.locator('#auth').is_visible() and await pg.evaluate("document.getElementById('app').inert"), 'login gate'
        await pg.click('#au-go'); assert await pg.locator('#au-err').inner_text() == 'Enter your email.' and await pg.get_attribute('#au-e', 'aria-invalid') == 'true'
        await pg.fill('#au-e', 'not-an-email'); await pg.click('#au-go'); assert await pg.locator('#au-err').inner_text() == "That email doesn't look right."
        await pg.click('#au-up'); assert await pg.get_attribute('#au-up', 'aria-pressed') == 'true' and await pg.get_attribute('#auth', 'data-mode') == 'up'
        await pg.fill('#au-e', 'a@test.dev'); await pg.fill('#au-p', '123'); await pg.click('#au-go'); assert await pg.locator('#au-err').inner_text() == 'Password must be at least 6 characters.'
        await pg.fill('#au-p', 'secret123'); await pg.click('#au-eye'); assert await pg.get_attribute('#au-p', 'type') == 'text'
        await pg.click('#au-eye'); assert await pg.get_attribute('#au-p', 'type') == 'password'
        await pg.click('#au-go'); await pg.wait_for_timeout(1800)
        assert not await pg.locator('#auth').is_visible() and await pg.evaluate('window.__loaded'), 'signed in, adapter told the load finished'
        assert [a['name'] for a in await pg.evaluate('__S.albums')] == ['Cent', 'Real', 'Demo'] and await pg.evaluate('__S.trades.length') == 0
        d = await db(); uidv = d['s']['user']['id']
        assert len(d['t']['albums']) == 3 and all(a['user_id'] == uidv for a in d['t']['albums']), 'default albums written once'
        # a dream, then a trade that points to it and carries an image
        await pg.evaluate("""async () => { const blob = await (await fetch('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==')).blob();
          __S.dreams.push({ id: uid(), name: 'Car', target: 1000, currency: 'usd', pos: 0, imgs: [] });
          __S.trades.push({ id: uid(), album_id: __S.albums[0].id, dream_id: __S.dreams[0].id, sym: 'NQ', result: 'profit', rr: 2, pnl: 250, imgs: [{ src: URL.createObjectURL(blob) }] }); __touch(); }""")
        await pg.wait_for_timeout(2200); d = await db(); tr, dr = d['t']['trades'], d['t']['dreams']
        assert len(dr) == 1 and dr[0]['name'] == 'Car' and dr[0]['user_id'] == uidv, dr
        assert len(tr) == 1 and tr[0]['dream_id'] == dr[0]['id'] and tr[0]['pnl'] == 250, tr
        assert len(tr[0]['imgs']) == 1 and tr[0]['imgs'][0]['path'].startswith(uidv + '/') and tr[0]['imgs'][0]['path'] in d['f'], 'image uploaded under the user folder'
        assert (await db())['n']['upload'] == 1
        # a failed write shows the banner and is retried by itself
        quiet[0] = True; await pg.evaluate("window.__mockFail = 1; __S.items.push({ id: uid(), type: 'model', name: 'My model', imgs: [] }); __touch()"); await pg.wait_for_timeout(1500)
        assert await pg.locator('#data-banner').is_visible(), 'banner on failure'
        await pg.wait_for_timeout(5500); quiet[0] = False
        assert not await pg.locator('#data-banner').is_visible() and len((await db())['t']['playbook_items']) == 1, 'retry succeeded'
        # delete: the row and its file go away, the rest stays
        await pg.evaluate("__S.trades.length = 0; __touch()"); await pg.wait_for_timeout(2500); d = await db()
        assert d['t']['trades'] == [] and d['f'] == {} and len(d['t']['albums']) == 3 and len(d['t']['dreams']) == 1, ('delete', d['t'], list(d['f']))
        # sign out (the page reloads behind the gate), wrong password, then sign in again: the adapter is filled from the database and nothing is re-written
        assert await pg.evaluate("typeof Data.signOut") == 'function'
        await pg.evaluate("Data.signOut()"); await pg.wait_for_timeout(2000)
        assert await pg.locator('#auth').is_visible() and (await db())['s'] is None, 'signed out'
        await pg.evaluate(DOMAIN)
        await pg.fill('#au-e', 'a@test.dev'); await pg.fill('#au-p', 'wrong-password'); await pg.click('#au-go'); await pg.wait_for_timeout(500)
        assert await pg.locator('#au-err').inner_text() == 'Email or password is incorrect.' and await pg.get_attribute('#au-p', 'aria-invalid') == 'true'
        n0 = (await db())['n']['upsert']
        await pg.fill('#au-p', 'secret123'); await pg.click('#au-go'); await pg.wait_for_timeout(2500)
        assert [x['name'] for x in await pg.evaluate('__S.dreams')] == ['Car'] and [x['name'] for x in await pg.evaluate('__S.items')] == ['My model'] and await pg.evaluate('__hyd') == 1, 'adapter hydrated from the database'
        assert (await db())['n']['upsert'] == n0, 'loading must not write anything'
        await b.close()
    srv.shutdown()
    assert not errs, errs
    print('OK')
asyncio.run(main())
