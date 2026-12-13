"""Kontaktbogen: python3.13 -I scripts/pilot-welten-bogen.py <ausgabe.png> <faktor> <bild> [<bild> ...]"""
import sys
from PIL import Image, ImageDraw
out, f = sys.argv[1], int(sys.argv[2])
bs = [(p.split('/')[-1], Image.open(p).convert('RGBA')) for p in sys.argv[3:]]
sp = 5
zw = max(1, min(len(bs), 1600 // (max(b.width for _, b in bs) * f + 10)))
x = y = 0; zeilen = []
rows = [bs[i:i+zw] for i in range(0, len(bs), zw)]
W = max(sum(b.width*f+10 for _, b in r) for r in rows)
H = sum(max(b.height*f for _, b in r)+22 for r in rows)
im = Image.new('RGBA', (W, H), (70, 74, 82, 255)); d = ImageDraw.Draw(im); y = 0
for r in rows:
    x = 5; h = max(b.height*f for _, b in r)
    for n, b in r:
        im.alpha_composite(b.resize((b.width*f, b.height*f), Image.NEAREST), (x, y+14))
        d.text((x, y), n[:28], fill=(255, 255, 255, 255)); x += b.width*f+10
    y += h+22
im.convert('RGB').save(out)
