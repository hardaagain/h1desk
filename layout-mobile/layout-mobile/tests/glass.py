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
        assert await pg.evaluate("document.querySelector('.tg.on').dataset.page") == 'pg-journal', 'glass tab bar follows the page'
        top = await pg.evaluate("document.querySelector('.tg.on .tg-tabs .nb').getBoundingClientRect().top")
        assert 20 <= top <= 26, top                                                                      # sits where the page's own segmented control sits at scroll 0
        ft = await pg.evaluate("({on: ToastLiquid.on, txt: document.querySelector('.toast').textContent, plain: document.querySelector('.toast').classList.contains('plain')})")   # liquid toast: glass body is drawn by the engine, label is DOM
        assert ft['txt'] == 'Journal' and not ft['plain'], ft
        await pg.mouse.move(200, 400); await pg.mouse.wheel(0, 300); await pg.wait_for_timeout(SLOW)   # wheel scroll inside the canvas-hosted panel
        assert await pg.evaluate("document.querySelector('.panel').scrollTop") > 100, 'scroll'
        card = pg.locator('#pg-journal button, #pg-journal [data-id]').first                 # a tap on content inside the canvas reaches its handler
        await pg.evaluate("window.__hit = 0; document.querySelector('.panel').addEventListener('click', () => window.__hit++, true)")
        bb = await pg.locator('.panel > .pg:not([hidden])').bounding_box(); await pg.mouse.click(bb['x'] + 40, 120); await pg.wait_for_timeout(500)
        assert await pg.evaluate('window.__hit') >= 1, 'tap inside panel'
        await pg.evaluate('GlassReal.undo()'); await pg.wait_for_timeout(2000)            # fallback: panel back in <body>, overlay glass takes over
        st = await pg.evaluate("({gr: document.documentElement.classList.contains('gr-on'), parent: document.querySelector('.panel').parentElement.tagName, ov: !!document.getElementById('ng-gl'), r: document.querySelector('.panel').getBoundingClientRect().toJSON()})")
        assert not st['gr'] and st['parent'] == 'BODY' and st['ov'] and (st['r']['x'], st['r']['y']) == (6, 6), st
        await pg.close()
        pg2 = await ctx.new_page(); await pg2.goto(URL + '?gl=0'); await pg2.wait_for_timeout(1500)   # opt-out
        assert await pg2.evaluate("document.querySelector('.panel').parentElement.tagName") == 'BODY'
        await pg2.close()                                                                                # software GL in other pages would slow this one down
        pg3 = await ctx.new_page(); await pg3.goto(URL + '?glass=0'); await pg3.wait_for_timeout(1000)
        assert not await pg3.evaluate("document.documentElement.classList.contains('ng-on') || !!document.getElementById('ng-gl') || !!document.getElementById('gt')"), '?glass=0 must switch every glass engine off'
        await pg3.locator('#nav .nb-tile').nth(1).click(); await pg3.wait_for_timeout(800)              # tab bar: a swipe on the glass indicator switches the real tab, a tap switches it back
        tl = pg3.locator('.tg.on .tg-tabs .nb-tile'); a = await tl.nth(0).bounding_box(); z = await tl.nth(1).bounding_box()
        sx, sy, ex = a['x'] + a['width'] / 2, a['y'] + a['height'] / 2, z['x'] + z['width'] / 2
        await pg3.mouse.move(sx, sy); await pg3.mouse.down()
        for i in range(1, 13): await pg3.mouse.move(sx + (ex - sx) * i / 12, sy); await pg3.wait_for_timeout(25)
        assert await pg3.evaluate("document.querySelector('.tg.on .tg-tabs .nb').classList.contains('dragging')"), 'dragging'
        await pg3.mouse.up(); await pg3.wait_for_timeout(700)
        assert await pg3.evaluate("document.querySelector('.tbn[aria-selected=true]').dataset.t") == 'album', 'swipe switches the real tab'
        await tl.nth(0).click(); await pg3.wait_for_timeout(500)
        assert await pg3.evaluate("document.querySelector('.tbn[aria-selected=true]').dataset.t") == 'trade', 'tap switches back'
        await pg3.locator('#nav .nb-tile').nth(2).click()                                               # no glass engine: the toast is a plain DOM capsule with the same motion
        await pg3.wait_for_function("+getComputedStyle(document.querySelector('.toast')).opacity > .5", timeout=10000)
        pl = await pg3.evaluate("({plain: document.querySelector('.toast').classList.contains('plain'), on: ToastLiquid.on, op: +getComputedStyle(document.querySelector('.toast')).opacity, txt: document.querySelector('.toast').textContent})")
        assert pl['plain'] and not pl['on'] and pl['op'] > .5 and pl['txt'] == 'Playbook', pl
        assert not errs, errs
        await b.close()
asyncio.run(main()); print('OK')
