#!/usr/bin/env python3
"""QS-Blatt der Grundfiguren: Originalbild neben Sued, Suedost, Ost, Nordost, Nord (x3) und Arena-Groesse. Aufruf aus der Repo-Wurzel:
python3 -I docs/design/figuren-nachbestellung-07-12/baue-qs-blatt.py <ausgabe.png> <slug> [...]"""
import os, sys
from PIL import Image, ImageDraw
HIER = os.path.dirname(os.path.abspath(__file__)); W = os.path.abspath(os.path.join(HIER, "..", "..", ".."))
R = ["south", "south-east", "east", "north-east", "north"]
def zelle(slug):
    c = Image.new("RGB", (260 + 5 * 250, 260), (40, 40, 48))
    c.paste(Image.open(f"{W}/public/portraits/{slug}.jpg").convert("RGB").resize((256, 256)), (2, 2))
    for i, r in enumerate(R):
        im = Image.open(os.path.join(HIER, slug, r + ".png")).convert("RGBA")
        bg = Image.new("RGBA", (250, 260), (58, 60, 70, 255)); im = im.resize((240, 240), Image.NEAREST)
        bg.alpha_composite(im, (5, 10)); c.paste(bg.convert("RGB"), (260 + i * 250, 0))
    ImageDraw.Draw(c).text((6, 6), slug, fill=(255, 255, 0)); return c
sl = sys.argv[2:]; cs = [zelle(s) for s in sl]
out = Image.new("RGB", (cs[0].width, 260 * len(cs)))
for i, c in enumerate(cs): out.paste(c, (0, 260 * i))
out.save(sys.argv[1]); print(out.size)
