#!/usr/bin/env python3
"""python3 build.py [layout]  ->  dist/index.html (single static file, deploy anywhere). No dependencies. layout = a folder next to this file (default: mobile).
It holds index.template.html and manifest.json; the order of files = that manifest.json. Shared code lives outside the layouts: data/ (backend client, sync, login), shared/ (tokens, fonts, PWA icons + manifest). A js entry {"iife": name, "parts": [...]} = fragments that share ONE closure (wrapped here).
Supabase: set SUPABASE_URL + SUPABASE_ANON_KEY (env var or .env file). With them dist/ also gets vendor/supabase.js and the app asks for login.
Without them the app runs on in-memory demo data. DIST_DIR=other-folder changes the output folder (tests use it)."""
import base64, json, os, pathlib, re, shutil, sys
R = pathlib.Path(__file__).parent
LAYOUT = sys.argv[1] if len(sys.argv) > 1 else os.environ.get('LAYOUT', 'mobile')
M = json.loads((R / LAYOUT / 'manifest.json').read_text(encoding='utf8'))
rd = lambda p: (R / p).read_text(encoding='utf8').strip('\n')

def env(k):
    if k in os.environ: return os.environ[k].strip()                # an empty value = "off", on purpose (tests)
    f = R / '.env'
    if f.exists():
        for line in f.read_text(encoding='utf8').splitlines():
            m = re.match(r'\s*' + k + r'\s*=\s*(.*)', line)
            if m: return m.group(1).strip().strip('"\'')
    return ''
URL, KEY = env('SUPABASE_URL'), env('SUPABASE_ANON_KEY')
ON = bool(URL and KEY)
if ON:                                                              # the key is shipped to every browser: refuse a secret one
    role = ''
    try: role = json.loads(base64.urlsafe_b64decode(KEY.split('.')[1] + '=' * 3)).get('role', '')
    except Exception: pass
    if role == 'service_role' or KEY.startswith('sb_secret_'): raise SystemExit('refusing to build: that is a secret key. Use the anon / publishable key (it is public by design).')
    if not URL.startswith('https://') and not URL.startswith('http://localhost'): raise SystemExit('SUPABASE_URL must start with https://')

css = '\n\n'.join(rd(p) for p in M['css'])
js = '\n\n'.join(rd(x) if isinstance(x, str) else '(function () {\n' + '\n'.join(rd(p) for p in x['parts']) + '\n})();' for x in M['js'])
css = re.sub(r'@font:([\w.-]+)', lambda m: 'data:font/woff2;base64,' + base64.b64encode((R / 'shared/fonts' / m.group(1)).read_bytes()).decode(), css)   # fonts are inlined: one file, works from file:// too
html = re.sub(r'<!--@include (\S+)-->', lambda m: rd(m.group(1)), rd(M['template']))
env_js = ('window.__ENV = ' + json.dumps({'url': URL, 'key': KEY}).replace('</', '<\\/') + ';') if ON else ''
html = html.replace('/*@css*/', css).replace('/*@env*/', env_js).replace('/*@js*/', js)
html = html.replace('<!--@vendor-->', '<script src="vendor/supabase.js"></script>' if ON else '')
out = R / os.environ.get('DIST_DIR', 'dist')
shutil.rmtree(out, ignore_errors=True)
(out / 'vendor').mkdir(parents=True)
(out / 'index.html').write_text(html, encoding='utf8')
shutil.copytree(R / 'shared/pwa', out, dirs_exist_ok=True)                     # manifest.webmanifest + icons/ (install to home screen)
if ON: shutil.copy(R / 'data/vendor/supabase.js', out / 'vendor' / 'supabase.js')
else: (out / 'vendor').rmdir()
print(f'{out.name}/index.html  {len(html) / 1024:.0f} kB  ({len(M["css"])} css, {len(M["js"])} js entries)  supabase: {"ON" if ON else "off (demo data)"}')
