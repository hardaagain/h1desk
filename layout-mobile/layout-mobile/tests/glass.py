#!/usr/bin/env python3
"""Real-glass test (HTML-in-Canvas, Chrome 157+): panel inside <canvas>, taps + scroll reach the real DOM, fallback works. Needs Chromium >= 157 (skips otherwise)."""
import asyncio, pathlib, subprocess, sys, os
from playwright.async_api import async_playwright
R = pathlib.Path(__file__).resolve().parent.parent
subprocess.run([sys.executable, str(R / 'build.py')], check=True, env={**os.environ, 'SUPABASE_URL': '', 'SUPABASE_ANON_KEY': '', 'DIST_DIR': 'dist-test'})
URL = 'file://' + str(R / 'dist-test' / 'index.html')
SLOW = 6000    # software GL renders a few frames per second: generous waits
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        ctx = await b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, has_touch=True, is_mobile=True)
        pg = await ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        if not await pg.evaluate("'content' in HTMLCanvasElement.prototype && 'updateElementGeometry' in HTMLCanvasElement.prototype"):
            print('SKIP: this Chromium has no HTML-in-Canvas'); await b.close(); return
        await pg.goto(URL); await pg.wait_for_timeout(SLOW)
        st = await pg.evaluate("({gr: document.documentElement.classList.contains('gr-on'), parent: document.querySelector('.panel').parentElement.id, r: document.querySelector('.panel').getBoundingClientRect().toJSON()})")
        assert st['gr'] and st['parent'] == 'gr', st
        assert await pg.evaluate("document.documentElement.classList.contains('gt-on') && !!document.getElementById('gt')"), 'dialog glass canvas'
        assert (st['r']['x'], st['r']['y'], st['r']['width'], st['r']['height']) == (6, 6, 378, 832), st['r']   # DOM geometry == where the shader draws it
        tiles = pg.locator('#nav .nb-tile')
        await tiles.nth(1).click(); await pg.wait_for_timeout(SLOW)                      # tap on a nav tile (DOM above the canvas)
        assert await pg.locator('.panel > .pg:not([hidden])').get_attribute('data-page') == '1', 'nav tap'
        await pg.mouse.move(200, 400); await pg.mouse.wheel(0, 300); await pg.wait_for_timeout(SLOW)   # wheel scroll inside the canvas-hosted panel
        assert await pg.evaluate("document.querySelector('.panel').scrollTop") > 100, 'scroll'
        card = pg.locator('#pg-journal button, #pg-journal [data-id]').first                 # a tap on content inside the canvas reaches its handler
        await pg.evaluate("window.__hit = 0; document.querySelector('.panel').addEventListener('click', () => window.__hit++, true)")
        bb = await pg.locator('.panel > .pg:not([hidden])').bounding_box(); await pg.mouse.click(bb['x'] + 40, 120); await pg.wait_for_timeout(500)
        assert await pg.evaluate('window.__hit') >= 1, 'tap inside panel'
        await pg.evaluate('GlassReal.undo()'); await pg.wait_for_timeout(2000)            # fallback: panel back in <body>, overlay glass takes over
        st = await pg.evaluate("({gr: document.documentElement.classList.contains('gr-on'), parent: document.querySelector('.panel').parentElement.tagName, ov: !!document.getElementById('ng-gl'), r: document.querySelector('.panel').getBoundingClientRect().toJSON()})")
        assert not st['gr'] and st['parent'] == 'BODY' and st['ov'] and (st['r']['x'], st['r']['y']) == (6, 6), st
        pg2 = await ctx.new_page(); await pg2.goto(URL + '?gl=0'); await pg2.wait_for_timeout(1500)   # opt-out
        assert await pg2.evaluate("document.querySelector('.panel').parentElement.tagName") == 'BODY'
        assert not errs, errs
        await b.close()
asyncio.run(main()); print('OK')
