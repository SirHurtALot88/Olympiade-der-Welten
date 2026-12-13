#!/usr/bin/env python3
"""Baut aus public/mockups/hoellenschlund-iso-13-12.html eine eigenstaendige Fassung (alle Bilder als data-URI, kein Nachladen).

    python3 -I scripts/baue-hoellenschlund-standalone.py <ziel/index.html>

Gemalte Bloecke und Boden werden als WebP (verlustbehaftet, Qualitaet 82) eingebettet, Figuren und Kacheln bleiben PNG (Pixelgrafik).
Die Datei darf hoechstens 5 MB gross sein; sonst bricht das Skript ab.
"""
import base64, io, json, os, re, sys
from PIL import Image

WURZEL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
QUELLE = os.path.join(WURZEL, "public", "mockups", "hoellenschlund-iso-13-12.html")
ZIEL = sys.argv[1] if len(sys.argv) > 1 else "/tmp/hoellenschlund-iso/index.html"


def daten(rel):
    p = os.path.normpath(os.path.join(WURZEL, "public", "mockups", rel))
    if "hoellenschlund-iso/" in rel and not os.path.basename(rel).startswith("w_vulkan"):
        im = Image.open(p).convert("RGBA")
        b = io.BytesIO()
        if os.path.basename(rel).startswith("w_"):
            im.save(b, "WEBP", quality=88)
        else:
            im.convert("RGB").save(b, "WEBP", quality=82)
        return "data:image/webp;base64," + base64.b64encode(b.getvalue()).decode()
    return "data:image/png;base64," + base64.b64encode(open(p, "rb").read()).decode()


html = open(QUELLE, encoding="utf-8").read()
m = re.search(r"const MANIFEST=(\{.*?\});", html, re.S)
man = json.loads(m.group(1))
neu = {k: daten(v) for k, v in man.items()}
html = html[:m.start(1)] + json.dumps(neu) + html[m.end(1):]
os.makedirs(os.path.dirname(ZIEL), exist_ok=True)
open(ZIEL, "w", encoding="utf-8").write(html)
mb = os.path.getsize(ZIEL) / 1e6
print(f"{ZIEL}: {mb:.2f} MB, {len(neu)} Bilder")
if mb > 5:
    sys.exit("zu gross (> 5 MB)")
