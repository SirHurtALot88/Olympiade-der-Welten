#!/usr/bin/env python3
"""Kontaktbogen neu gegen alt: je Streifen eine Zeile, links zwei Bilder des alten Streifens (Mitte, Ende), rechts jedes zweite Bild des neuen.
    python3 -I docs/design/figuren-nachbestellung-07-12/baue-bogen.py <ausgabe.png> <neu-ordner> <slug>/<datei.png> ..."""
import os, sys
from PIL import Image, ImageDraw
HIER = os.path.dirname(os.path.abspath(__file__)); W = os.path.abspath(os.path.join(HIER, "..", "..", ".."))
out, neu, eintr = sys.argv[1], sys.argv[2], sys.argv[3:]
def frames(p):
    im = Image.open(p).convert("RGBA"); n = max(1, round(im.width / im.height)); fw = im.width // n
    return [im.crop((i * fw, 0, (i + 1) * fw, im.height)) for i in range(n)]
rows = []
for e in eintr:
    nf = frames(os.path.join(neu, e)); af = frames(os.path.join(W, "public/sprites/figuren", e))
    sel = list(range(0, len(nf), 2)) if len(nf) > 9 else list(range(len(nf)))
    if len(nf) > 9 and (len(nf) - 1) not in sel: sel.append(len(nf) - 1)
    rows.append((e, [af[len(af) // 2], af[-1]], [nf[i] for i in sel]))
c = max(max(f.height for f in r[1] + r[2]) for r in rows) + 2
img = Image.new("RGB", (150 + 2 * c + 20 + 10 * c, len(rows) * (c + 2)), (60, 60, 68)); d = ImageDraw.Draw(img)
for i, (e, alt, nw) in enumerate(rows):
    y = i * (c + 2); d.text((3, y + 3), e.replace(".png", ""), fill=(255, 255, 0))
    for k, f in enumerate(alt):
        cell = Image.new("RGBA", (c, c), (110, 90, 90, 255)); cell.alpha_composite(f, ((c - f.width) // 2, (c - f.height) // 2)); img.paste(cell.convert("RGB"), (150 + k * c, y))
    for k, f in enumerate(nw):
        cell = Image.new("RGBA", (c, c), (80, 84, 96, 255) if k % 2 else (74, 78, 90, 255)); cell.alpha_composite(f, ((c - f.width) // 2, (c - f.height) // 2)); img.paste(cell.convert("RGB"), (150 + 2 * c + 20 + k * c, y))
img.save(out, optimize=True); print(out, img.size)
