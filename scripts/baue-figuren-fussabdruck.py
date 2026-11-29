#!/usr/bin/env python3
"""Schreibt data/generated/figuren-fussabdruck.json: je Figur der sichtbare Bereich der Standpose (south.png).

Aufruf:  python3 -I scripts/baue-figuren-fussabdruck.py
Format:  { "<slug>": [Canvas, links, oben, rechts, unten] } in Quellpixeln. Die Saisonende-Feier (lib/feier/) braucht das, um jede Figur
         auf der Buehne mit der Fusslinie auf die Linie zu stellen und grosse Figuren (Canvas ab 128) kleiner zu zeichnen.
Neu laufen lassen, wenn neue Figuren dazukommen. Keine Bestellung bei PixelLab, nur Lesen vorhandener Dateien.
"""
import importlib.util
import json
from pathlib import Path

W = Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location("feierdaten", W / "scripts/mockup-saisonende-feier-daten.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
index = json.loads((W / "data/generated/figuren-sprites.json").read_text())
aus = {}
for slug in sorted(index):
    if slug.startswith("__"):
        continue
    p = W / "public/sprites/figuren" / slug / "south.png"
    if p.exists():
        aus[slug] = m.png_rahmen(p)
(W / "data/generated/figuren-fussabdruck.json").write_text(json.dumps(aus, separators=(",", ":")) + "\n")
print(len(aus), "Figuren")
