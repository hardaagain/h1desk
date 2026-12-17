#!/usr/bin/env python3
"""python3 tools/make_icons.py [icon.png]   ->   shared/pwa/icons/*   (needs Pillow, run on your machine, then commit the output)
icon.png: square, at least 512 px (1024 is best). --placeholder = draws a 2x2 grid instead. Overwrites shared/pwa/icons/*.
Makes: icon-192, icon-512 (Android), icon-maskable-192/512 (Android adaptive shape), apple-touch-icon (iPhone, 180), favicon-32."""
import pathlib, sys
from PIL import Image, ImageDraw

OUT = pathlib.Path(__file__).resolve().parent.parent / 'shared' / 'pwa' / 'icons'

def placeholder():
    S, g, m, r = 1024, 300, 112, 70
    im = Image.new('RGBA', (S, S), (17, 17, 17, 255)); d = ImageDraw.Draw(im); x0 = (S - (2 * g + m)) // 2
    for i in range(2):
        for j in range(2):
            x, y = x0 + i * (g + m), x0 + j * (g + m)
            d.rounded_rectangle([x, y, x + g, y + g], r, fill=(242, 242, 242, 255) if (i, j) == (0, 0) else (140, 140, 140, 255))
    return im

if not sys.argv[1:]: sys.exit('usage: make_icons.py my-icon.png   (or --placeholder; it would overwrite the current icons)')
src = Image.open(sys.argv[1]).convert('RGBA') if sys.argv[1:] and sys.argv[1] != '--placeholder' else placeholder()
if src.width != src.height: sys.exit(f'the icon must be square (yours is {src.width}x{src.height})')
if src.width < 512: sys.exit('the icon must be at least 512 px')
corner = src.getpixel((0, 0))
bg = corner[:3] + (255,) if corner[3] > 250 else (0, 0, 0, 255)      # full-bleed art: reuse its own corner color as the background

def render(size, scale=1.0, flat=False):
    art = src.resize((round(size * scale),) * 2, Image.LANCZOS)
    if scale == 1 and not flat: return art
    canvas = Image.new('RGBA', (size, size), bg); canvas.alpha_composite(art, ((size - art.width) // 2,) * 2); return canvas

OUT.mkdir(parents=True, exist_ok=True)
for name, im in [('icon-192', render(192)), ('icon-512', render(512)), ('icon-maskable-192', render(192, .7, True)), ('icon-maskable-512', render(512, .7, True)),
                 ('apple-touch-icon', render(180, 1, True)), ('favicon-32', render(32))]:
    im.save(OUT / (name + '.png'), optimize=True); print('wrote', (OUT / (name + '.png')).relative_to(OUT.parent.parent.parent))
