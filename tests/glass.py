#!/usr/bin/env python3
"""Glass screens: the WebGL engine starts without errors, the home screen answers a tap on the nav (indicator moves, toast says PAGE #n, aria-pressed follows), the login screen shows with ?screen=auth, and ?glass=off falls back to flat DOM with the same controls. Needs: pip install playwright && playwright install chromium. Waits are generous: software GL is slow."""
import asyncio, os, pathlib, subprocess, sys
from playwright.async_api import async_playwright
R = pathlib.Path(__file__).resolve().parent.parent
subprocess.run([sys.executable, str(R / 'build.py')], check=True, env={**os.environ, 'SUPABASE_URL': '', 'SUPABASE_ANON_KEY': '', 'DIST_DIR': 'dist-test'})
URL = 'file://' + str(R / 'dist-test' / 'index.html')
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); errs = []
        async def page(q=''):
            pg = await b.new_page(viewport={'width': 390, 'height': 844}, has_touch=True)
            pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
            await pg.goto(URL + q); await pg.wait_for_timeout(800); return pg
        pg = await page()
        assert await pg.evaluate('Glass.on()'), 'WebGL engine is running'
        await pg.wait_for_function("!document.documentElement.dataset.glass", timeout=15000)   # flat skeleton is dropped after the first glass frame
        assert (await pg.inner_text('#hm-top')).split() == ['PULSE', 'DREAMS'], 'Overview has Pulse + Dreams'
        bb = await pg.locator('#hm-nav').bounding_box()
        await pg.touchscreen.tap(bb['x'] + bb['width'] * .375, bb['y'] + bb['height'] / 2); await pg.wait_for_function("document.getElementById('hm-top').innerText.includes('ENTRIES')", timeout=5000)
        assert await pg.evaluate("[...document.querySelectorAll('.hm-sub')].every(e => e.scrollWidth <= 330)"), 'sub-page labels fit the indicator'
        await pg.touchscreen.tap(bb['x'] + bb['width'] * .625, bb['y'] + bb['height'] / 2); 
        assert await pg.get_attribute('#hm-nav button:nth-child(3)', 'aria-pressed') == 'true', 'nav tap picks page 3'
        await pg.wait_for_function("document.getElementById('hm-toast').textContent === 'Playbook'", timeout=10000)   # the toast starts once the indicator has settled
        await pg.wait_for_function("parseFloat(document.querySelector('#hm-nav button:nth-child(3) rect').getAttribute('y')) < 0", timeout=10000)   # the active icon is filled
        await pg.close()
        pg = await page('?screen=auth')
        assert await pg.locator('#auth').is_visible() and await pg.evaluate("document.getElementById('app').inert"), 'login screen shows, home locked'
        await pg.fill('#au-e', 'a@test.dev'); assert await pg.input_value('#au-e') == 'a@test.dev'
        await pg.close()
        pg = await page('?glass=off')
        assert not await pg.evaluate('Glass.on()') and await pg.evaluate("document.documentElement.dataset.glass") == 'off', 'fallback on'
        bb = await pg.locator('#hm-nav').bounding_box()
        await pg.touchscreen.tap(bb['x'] + bb['width'] * .875, bb['y'] + bb['height'] / 2); await pg.wait_for_timeout(500)
        assert await pg.get_attribute('#hm-nav button:nth-child(4)', 'aria-pressed') == 'true', 'nav works without WebGL'
        await b.close()
    assert not errs, errs
    print('OK')
asyncio.run(main())
