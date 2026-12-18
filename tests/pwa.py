#!/usr/bin/env python3
"""Install + font test: the manifest and every icon load with the right type and size, Chrome parses the manifest without errors, and the self-hosted font really loads and is used (tabular digits on).
Not covered: the real install prompt (headless Chrome does not compute it; Page.getInstallabilityErrors returns [] even for a broken manifest). Check on a phone. Needs: pip install playwright pillow && playwright install chromium."""
import asyncio, functools, http.server, json, os, pathlib, subprocess, sys, threading
from playwright.async_api import async_playwright
R = pathlib.Path(__file__).resolve().parent.parent
subprocess.run([sys.executable, str(R / 'build.py')], check=True, env={**os.environ, 'SUPABASE_URL': '', 'SUPABASE_ANON_KEY': '', 'DIST_DIR': 'dist-test'})
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.webmanifest': 'application/manifest+json'}
    def log_message(self, *a): pass
async def main():
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(R / 'dist-test'))); threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f'http://127.0.0.1:{srv.server_address[1]}/'
    async with async_playwright() as p:
        b = await p.chromium.launch(); ctx = await b.new_context(viewport={'width': 390, 'height': 844}); pg = await ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(url); await pg.wait_for_timeout(800)
        head = await pg.evaluate("""()=>({manifest:document.querySelector('link[rel=manifest]')?.href, apple:document.querySelector('link[rel=apple-touch-icon]')?.href,
          theme:document.querySelector('meta[name=theme-color]')?.content, cap:document.querySelector('meta[name=apple-mobile-web-app-capable]')?.content})""")
        assert all(head.values()), head
        m = json.loads(await (await ctx.request.get(head['manifest'])).text())
        assert m['display'] == 'standalone' and m['start_url'] and m['name'] and m['short_name'], m
        sizes = {i['sizes']: i for i in m['icons']}; assert '192x192' in sizes and '512x512' in sizes and any(i['purpose'] == 'maskable' for i in m['icons']), m['icons']
        for i in m['icons'] + [{'src': 'icons/apple-touch-icon.png', 'sizes': '180x180'}, {'src': 'icons/favicon-32.png', 'sizes': '32x32'}]:
            r = await ctx.request.get(url + i['src']); assert r.status == 200 and r.headers['content-type'] == 'image/png', i
            from PIL import Image; import io; im = Image.open(io.BytesIO(await r.body())); assert f'{im.width}x{im.height}' == i['sizes'], (i, im.size)
        cdp = await ctx.new_cdp_session(pg); await cdp.send('Page.enable'); am = await cdp.send('Page.getAppManifest')
        assert not am.get('errors') and am['url'].endswith('manifest.webmanifest') and len(json.loads(am['data'])['icons']) == 4, am
        f = await pg.evaluate("""async()=>{await document.fonts.load('700 16px Space Grotesk'); await document.fonts.ready;   // the empty page has no text, so ask for the font explicitly
          const w=t=>{const s=document.createElement('span');s.textContent=t;s.style.cssText='position:absolute;visibility:hidden;font-size:20px';document.body.append(s);const r=s.getBoundingClientRect().width;s.remove();return r};
          return {check:document.fonts.check('700 16px Space Grotesk'), faces:[...document.fonts].filter(x=>x.family.includes('Space Grotesk')).map(x=>x.status),
                  used:getComputedStyle(document.body).fontFamily, tab:[w('1111'),w('0000'),w('8888')]}}""")
        assert f['check'] and 'loaded' in f['faces'] and 'Space Grotesk' in f['used'], f
        assert abs(f['tab'][0] - f['tab'][1]) < .01 and abs(f['tab'][1] - f['tab'][2]) < .01, ('digits are not tabular', f['tab'])
        await b.close()
    srv.shutdown(); assert not errs, errs; print('OK  (manifest + icons verified; install itself: test on a phone)')
asyncio.run(main())
