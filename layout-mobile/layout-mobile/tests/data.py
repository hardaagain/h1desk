#!/usr/bin/env python3
"""Data layer test: builds with Supabase ON against tests/mock-supabase.js (no network), then signs up, writes, reloads, deletes, fails, signs out.
Also checks that the REAL vendored supabase-js has every method the app calls. Needs: pip install playwright pillow && playwright install chromium."""
import asyncio, functools, http.server, os, pathlib, subprocess, sys, threading
from playwright.async_api import async_playwright
R = pathlib.Path(__file__).resolve().parent.parent
env = {**os.environ, 'SUPABASE_URL': 'https://mock.supabase.co', 'SUPABASE_ANON_KEY': 'mock-key', 'DIST_DIR': 'dist-test'}
subprocess.run([sys.executable, str(R / 'build.py')], check=True, env=env)
MOCK = (R / 'tests' / 'mock-supabase.js').read_text()
PNG = R / 'tests' / '_t.png'

def serve():
    class Q(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    h = functools.partial(Q, directory=str(R / 'dist-test'))
    s = http.server.ThreadingHTTPServer(('127.0.0.1', 0), h); threading.Thread(target=s.serve_forever, daemon=True).start(); return s

async def main():
    from PIL import Image; Image.new('RGB', (200, 300), (200, 60, 60)).save(PNG)
    srv = serve(); url = f'http://127.0.0.1:{srv.server_address[1]}/'
    async with async_playwright() as p:
        b = await p.chromium.launch(); ctx = await b.new_context(viewport={'width': 390, 'height': 844})
        await ctx.route('**/vendor/supabase.js', lambda r: r.fulfill(body=MOCK, content_type='application/javascript'))
        # 0. the real library has every method the app calls
        pg0 = await ctx.new_page(); await pg0.goto('about:blank'); await pg0.add_script_tag(path=str(R / 'src/data/vendor/supabase.js'))
        api = await pg0.evaluate("""()=>{const c=supabase.createClient('https://x.supabase.co','k'),q=c.from('t'),s=c.storage.from('media');
          return {auth:['signUp','signInWithPassword','signOut','getSession','onAuthStateChange'].every(k=>typeof c.auth[k]==='function'),
                  query:typeof q.select().order==='function'&&typeof q.upsert==='function'&&typeof q.delete().in==='function',
                  storage:['upload','createSignedUrls','remove'].every(k=>typeof s[k]==='function')}}""")
        assert all(api.values()), api; await pg0.close(); print('real supabase-js API:', api)
        # 1. app against the mock
        pg = await ctx.new_page(); errs = []; quiet = [False]
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and not quiet[0] else None)
        db = lambda: pg.evaluate('__mockDb()')
        await pg.goto(url + '?glass=0'); await pg.wait_for_timeout(500)   # no real-glass mode: app logic test, fixed waits
        assert await pg.locator('#auth').is_visible() and await pg.evaluate("document.querySelector('.panel').inert"), 'login gate'
        # form checks: friendly inline errors, focus goes to the field, password toggle
        await pg.click('#au-go'); assert await pg.locator('#au-err').inner_text() == 'Enter your email.' and await pg.get_attribute('#au-e', 'aria-invalid') == 'true'
        await pg.fill('#au-e', 'not-an-email'); await pg.click('#au-go'); assert await pg.locator('#au-err').inner_text() == "That email doesn't look right."
        await pg.click('#au-up'); assert await pg.get_attribute('#au-up', 'aria-pressed') == 'true' and await pg.get_attribute('#auth', 'data-mode') == 'up'
        await pg.fill('#au-e', 'a@test.dev'); await pg.fill('#au-p', '123'); await pg.click('#au-go'); assert await pg.locator('#au-err').inner_text() == 'Password must be at least 6 characters.'
        await pg.fill('#au-p', 'secret123'); await pg.click('#au-eye'); assert await pg.get_attribute('#au-p', 'type') == 'text' and await pg.get_attribute('#au-eye', 'aria-pressed') == 'true'
        await pg.click('#au-eye'); assert await pg.get_attribute('#au-p', 'type') == 'password'
        await pg.click('#au-go'); await pg.wait_for_timeout(1800)
        assert not await pg.locator('#auth').is_visible(), 'signed in'
        assert [a['name'] for a in await pg.evaluate('Journal.albums()')] == ['Cent', 'Real', 'Demo'] and await pg.evaluate('Journal.trades().length') == 0
        d = await db(); assert len(d['t']['albums']) == 3 and all(a['user_id'] == d['s']['user']['id'] for a in d['t']['albums']), 'default albums written once'
        uidv = d['s']['user']['id']
        tiles = pg.locator('#nav .nb-tile')
        async def add_trade(img, res='profit', sym='NQ'):
            await pg.locator('.tg[data-page=pg-journal] .tg-add .nb-tile').click(); await pg.wait_for_timeout(800)
            if img: await pg.set_input_files('#jm-f', [str(PNG)])
            await pg.locator(f'button[data-sy="{sym}"]').click(); await pg.locator(f'button[data-r="{res}"]').click()
            await pg.locator('#jm-rr').fill('2'); await pg.locator('button[data-s]').click(); await pg.wait_for_timeout(300)
        await tiles.nth(1).click(); await pg.wait_for_timeout(900)
        await add_trade(True); await pg.wait_for_timeout(2200)
        d = await db(); tr = d['t']['trades']
        assert len(tr) == 1 and tr[0]['sym'] == 'NQ' and tr[0]['result'] == 'profit' and tr[0]['rr'] == 2, tr
        assert len(tr[0]['imgs']) == 1 and tr[0]['imgs'][0]['path'].startswith(uidv + '/') and tr[0]['imgs'][0]['path'] in d['f'], 'image uploaded under the user folder'
        await tiles.nth(2).click(); await pg.wait_for_timeout(900)
        await pg.click('.tg[data-page=pg-playbook] .tg-add .nb-tile'); await pg.wait_for_timeout(700); await pg.fill('#pm-n', 'My model'); await pg.fill('#pm-d', 'desc'); await pg.click('.pm-root .pri'); await pg.wait_for_timeout(2200)
        items = (await db())['t']['playbook_items']; assert len(items) == 1 and items[0]['name'] == 'My model' and items[0]['type'] == 'model', items
        # 2. reload: session restored, data comes back, nothing is re-written
        n0 = (await db())['n']['upsert']
        await pg.reload(); await pg.wait_for_timeout(2500)
        assert not await pg.locator('#auth').is_visible(), 'session restored'
        assert await pg.evaluate('Journal.trades().length') == 1 and await pg.evaluate('Playbook.reasons().map(x=>x.name)') == ['My model']
        await tiles.nth(1).click(); await pg.wait_for_timeout(900)
        assert (await pg.locator('#j-ct .item img').first.get_attribute('src')).startswith('data:'), 'image shown from the signed url'
        assert (await db())['n']['upsert'] == n0, 'reload must not write anything'
        # 3. delete a trade (hold the card, then hold the delete button): row and file go away
        box = await pg.locator('#j-ct .item').first.bounding_box(); await pg.mouse.move(box['x'] + 40, box['y'] + 40); await pg.mouse.down(); await pg.wait_for_timeout(700); await pg.mouse.up(); await pg.wait_for_timeout(500)
        db_ = await pg.locator('#j-dl').bounding_box(); await pg.mouse.move(db_['x'] + db_['width'] / 2, db_['y'] + db_['height'] / 2); await pg.mouse.down(); await pg.wait_for_timeout(1000); await pg.mouse.up()
        await pg.wait_for_timeout(3500); d = await db()
        assert d['t']['trades'] == [] and d['f'] == {}, ('delete', d['t']['trades'], list(d['f']))
        assert len(d['t']['albums']) == 3 and len(d['t']['playbook_items']) == 1, 'only the trade was deleted'
        # 4. a failed write shows the banner and is retried by itself
        quiet[0] = True; await pg.evaluate('window.__mockFail = 1'); await add_trade(False, 'loss', 'GC'); await pg.wait_for_timeout(1500)
        assert await pg.locator('#data-banner').is_visible(), 'banner on failure'
        await pg.wait_for_timeout(5500); quiet[0] = False
        assert not await pg.locator('#data-banner').is_visible() and len((await db())['t']['trades']) == 1, 'retry succeeded'
        # 4b. dreams: create one, allocate a profit trade to it (dream is written before the trade that points to it), delete the dream -> the link is cleared
        await tiles.nth(0).click(); await pg.wait_for_timeout(800); await pg.locator('.tg[data-page=pg-overview] .tg-tabs .nb-tile').nth(1).click(); await pg.wait_for_timeout(500)
        await pg.locator('.tg[data-page=pg-overview] .tg-add .nb-tile').click(); await pg.wait_for_timeout(700); await pg.fill('#dr-n', 'Car'); await pg.fill('#dr-t', '1000')
        await pg.locator('.jm-root.open [data-s]').click(); await pg.wait_for_timeout(2200)
        d = await db(); dr = d['t']['dreams']
        assert len(dr) == 1 and dr[0]['name'] == 'Car' and dr[0]['target'] == 1000 and dr[0]['currency'] == 'usd' and dr[0]['user_id'] == uidv, dr
        await tiles.nth(1).click(); await pg.wait_for_timeout(900)
        await pg.locator('.tg[data-page=pg-journal] .tg-add .nb-tile').click(); await pg.wait_for_timeout(800)
        await pg.locator('button[data-sy="GC"]').click(); await pg.locator('button[data-r="profit"]').click(); await pg.locator('#jm-pl').fill('250')
        await pg.locator('button[data-gl]:not([data-gl=""])').click(); await pg.locator('.jm-root.open [data-s]').click(); await pg.wait_for_timeout(2200)
        tr = (await db())['t']['trades']; gc = [t for t in tr if t['pnl'] == 250]
        assert len(gc) == 1 and gc[0]['dream_id'] == dr[0]['id'], ('allocated', tr)
        await tiles.nth(0).click(); await pg.wait_for_timeout(800)
        assert (await pg.locator('.dr-r2').first.inner_text()).startswith('$250'), 'bar counts the allocated profit'
        cb = await pg.locator('.dr-cd').bounding_box(); await pg.mouse.move(cb['x'] + cb['width'] / 2, cb['y'] + cb['height'] / 2); await pg.mouse.down(); await pg.wait_for_timeout(700); await pg.mouse.up(); await pg.wait_for_timeout(500)
        assert await pg.evaluate("document.body.classList.contains('dract')"), 'hold opens the action bar'
        dbb = await pg.locator('#drj-dl').bounding_box(); await pg.mouse.move(dbb['x'] + dbb['width'] / 2, dbb['y'] + dbb['height'] / 2); await pg.mouse.down(); await pg.wait_for_timeout(1500); await pg.mouse.up(); await pg.wait_for_timeout(2200)
        d = await db(); assert d['t']['dreams'] == [] and all(t['dream_id'] is None for t in d['t']['trades']), ('dream deleted, link cleared', d['t']['trades'])
        # 5. sign out: page reloads behind the login gate
        await pg.locator('#settings .nb-tile').click(); await pg.wait_for_timeout(1200)
        assert 'a@test.dev' in await pg.locator('#st-out').inner_text()
        await pg.evaluate("document.getElementById('st-out').click()"); await pg.wait_for_timeout(2000)   # it sits at the bottom of the sheet (below the half stop), so click it directly
        assert await pg.locator('#auth').is_visible() and (await db())['s'] is None, 'signed out'
        await pg.fill('#au-e', 'a@test.dev'); await pg.fill('#au-p', 'wrong-password'); await pg.click('#au-go'); await pg.wait_for_timeout(500)   # wrong password: friendly message, field marked
        assert await pg.locator('#au-err').inner_text() == 'Email or password is incorrect.' and await pg.get_attribute('#au-p', 'aria-invalid') == 'true', 'wrong password message'
        await b.close()
    srv.shutdown(); PNG.unlink(missing_ok=True)
    assert not errs, errs
    print('OK')
asyncio.run(main())
