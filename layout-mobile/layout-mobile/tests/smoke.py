#!/usr/bin/env python3
"""Smoke test on dist/index.html. Needs: pip install playwright && playwright install chromium. Prints OK or fails."""
import asyncio, pathlib, subprocess, sys
from playwright.async_api import async_playwright
R = pathlib.Path(__file__).resolve().parent.parent
import os
subprocess.run([sys.executable, str(R / 'build.py')], check=True, env={**os.environ, 'SUPABASE_URL': '', 'SUPABASE_ANON_KEY': '', 'DIST_DIR': 'dist-test'})   # demo mode, never touches a real project
PNG = R / 'tests' / '_t.png'
async def main():
    from PIL import Image; Image.new('RGB', (200, 300), (200, 60, 60)).save(PNG)
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width': 390, 'height': 844})
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
        await pg.goto('file://' + str(R / 'dist-test' / 'index.html') + '?glass=0');   # ?glass=0 = no glass engines: this test is about app logic, fixed waits assume fast frames (tests/glass.py covers real glass)
        await pg.wait_for_timeout(800)
        tiles = pg.locator('#nav .nb-tile')
        for i in (1, 2, 3, 0):                                   # every page opens, old page's ghost is cleaned up
            await tiles.nth(i).click(); await pg.wait_for_timeout(700)
            assert await pg.locator('.panel > .pg:not([hidden])').count() == 1 and await pg.locator('.pg-ghost').count() == 0, f'page {i}'
        await tiles.nth(1).click(); await pg.wait_for_timeout(900)
        for res, rr, sym in [('profit', '2', 'NQ'), ('loss', '2', 'GC')]:   # journal -> add trade (with an image) -> ports
            await pg.locator('.tg[data-page=pg-journal] .tg-add .nb-tile').click(); await pg.wait_for_timeout(800)
            if res == 'profit': await pg.set_input_files('#jm-f', [str(PNG)]); assert await pg.locator('#jm-ig img').count() == 1
            await pg.locator(f'button[data-sy="{sym}"]').click(); await pg.locator(f'button[data-r="{res}"]').click()
            await pg.locator('#jm-rr').fill(rr); await pg.locator('button[data-s]').click(); await pg.wait_for_timeout(1200)
        t = await pg.evaluate('Journal.trades()'); assert [x['pnl'] for x in t] == [200, -100] or sorted(x['pnl'] for x in t) == [-100, 200], t
        await tiles.nth(0).click(); await pg.wait_for_timeout(900); assert await pg.locator('#pg-overview .ov-rw').count() >= 2 or 'NQ' in await pg.locator('#pg-overview').inner_text()
        await tiles.nth(3).click(); await pg.wait_for_timeout(1200); assert '50%' in await pg.locator('#pg-analytics').inner_text()
        await pg.locator('#settings .nb-tile').click(); await pg.wait_for_timeout(1200); assert await pg.locator('#st').count() == 1
        await b.close()
    PNG.unlink(missing_ok=True)
    assert not errs, errs
    print('OK')
asyncio.run(main())
