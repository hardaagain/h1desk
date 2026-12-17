#!/usr/bin/env python3
"""python3 tools/darken_icons.py [strength]   (default 0.765 = icon background lands on Deep #080808, range 0..1)   needs Pillow
Reads the original icons in tools/icons-original/, darkens the dark tones (background, rim, shading) and keeps the highlights
(the white bars) untouched, writes the result to shared/pwa/icons/. 0 = original, 1 = darkest. Re-run with another number to tune."""
import pathlib, sys
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC, OUT = ROOT / 'tools' / 'icons-original', ROOT / 'shared' / 'pwa' / 'icons'
s = float(sys.argv[1]) if sys.argv[1:] else 0.765
assert 0 <= s <= 1, 'strength must be between 0 and 1'

def smooth(x, a, b):
    t = min(1.0, max(0.0, (x - a) / (b - a))); return t * t * (3 - 2 * t)
LUT = [round(x * (1 - s * (1 - smooth(x, 90, 190)))) for x in range(256)]     # dark tones x(1-s), highlights stay

def darken(path):
    im = Image.open(path); mode = im.mode
    if mode in ('L', 'LA'):
        bands = im.split(); lum = bands[0].point(LUT)
        return Image.merge(mode, (lum,) + tuple(bands[1:]))
    rgba = im.convert('RGBA'); r, g, b, a = rgba.split()
    return Image.merge('RGBA', (r.point(LUT), g.point(LUT), b.point(LUT), a))

OUT.mkdir(parents=True, exist_ok=True)
for f in sorted(SRC.glob('*.png')):
    darken(f).save(OUT / f.name, optimize=True); print('wrote', (OUT / f.name).relative_to(ROOT))
