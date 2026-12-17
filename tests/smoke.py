#!/usr/bin/env python3
"""Foundation smoke test: the empty app builds (no Supabase) and loads clean: black page, palette tokens, #app root, manifest + theme colour, helpers present. Needs: pip install playwright && playwright install chromium."""
import asyncio, os, pathlib, subprocess, sys
from playwright.async_api import async_playwright
R = pathlib.Path(__file__).resolve().parent.parent
subprocess.run([sys.executable, str(R / 'build.py')], check=True, env={**os.environ, 'SUPABASE_URL': '', 'SUPABASE_ANON_KEY': '', 'DIST_DIR': 'dist-test'})
PAL = {'--c-void': '#000000', '--c-deep': '#080808', '--c-carbon': '#101010', '--c-graphite': '#181818', '--c-slate': '#222222', '--c-iron': '#303030', '--c-silver': '#C8C8C8', '--c-white': '#F2F2F2'}
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width': 390, 'height': 844}); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
        await pg.goto('file://' + str(R / 'dist-test' / 'index.html')); await pg.wait_for_timeout(500)
        v = await pg.evaluate("""(pal) => ({
          pal: Object.fromEntries(Object.keys(pal).map(k => [k, getComputedStyle(document.documentElement).getPropertyValue(k).trim().toUpperCase()])),
          bg: getComputedStyle(document.body).backgroundColor, app: !!document.getElementById('app') && document.getElementById('app').children.length === 0,
          theme: document.querySelector('meta[name=theme-color]').content, on: Data.on, bind: typeof Data.bind, uid: typeof uid === 'function' && uid().length > 8, auth: getComputedStyle(document.getElementById('auth')).display })""", PAL)
        assert v['pal'] == {k: x.upper() for k, x in PAL.items()}, v['pal']
        assert v['bg'] == 'rgb(0, 0, 0)' and v['theme'] == '#000000' and v['app'] and v['uid'] and v['bind'] == 'function' and v['on'] is False, v
        assert v['auth'] == 'none', 'login overlay stays hidden without Supabase'
        await b.close()
    assert not errs, errs
    print('OK')
asyncio.run(main())
