#!/usr/bin/env python3
"""Zauber-Probe (31.12.): legt die Rohblaetter als waagerechte Streifen nach public/sprites/arena/zauber/ ab.

    python3 -I scripts/baue-fx-zauber-probe.py

Beim Flammenstueck wird die flache Unterkante weich ausgeblendet, damit die zusammengesetzte Wand nicht wie
aufgereihte Lagerfeuer wirkt. Die Tabelle der Masse steht in arena-engine/82-13-tdm-zauber-probe.js.
"""
import json, os
from PIL import Image, ImageFilter

W = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ROH = os.path.join(W, "data", "generated", "pixellab-vfx", "roh")
ZIEL = os.path.join(W, "public", "sprites", "arena", "zauber")
AUSWAHL = {"feuerwand": "fx-feuerwand-flamme", "ranken": "fx-ranken-fessel", "eisblock": "fx-eisblock"}
FUSS_AB, FUSS_BIS = 44, 61   # ab Zeile 44 wird die Flamme nach unten durchsichtig und rot statt weiss

def main():
    os.makedirs(ZIEL, exist_ok=True)
    quellen = {}
    for ziel, q in AUSWAHL.items():
        if not os.path.exists(os.path.join(ROH, q + ".png")):
            print("fehlt noch:", q); continue
        blatt = Image.open(os.path.join(ROH, q + ".png")).convert("RGBA")
        meta = json.load(open(os.path.join(ROH, q + ".json")))
        a = json.load(open(os.path.join(ROH, q + ".auftrag.json")))
        fr = meta["frames"]; fr = list(fr.values()) if isinstance(fr, dict) else fr
        w, h = a["canvas"]["w"], a["canvas"]["h"]
        s = Image.new("RGBA", (w * len(fr), h), (0, 0, 0, 0))
        rand = Image.new("RGBA", s.size, (0, 0, 0, 0))
        for i, f in enumerate(fr):
            r = f["frame"]; bild = blatt.crop((r["x"], r["y"], r["x"] + r["w"], r["y"] + r["h"]))
            if ziel == "feuerwand":
                px = bild.load()
                for y in range(FUSS_AB, bild.height):
                    k = max(0.0, (FUSS_BIS - y) / (FUSS_BIS - FUSS_AB))
                    for x in range(bild.width):
                        c = px[x, y]; px[x, y] = (c[0], int(c[1] * (0.35 + 0.65 * k)), int(c[2] * k * k), int(c[3] * k))
            if ziel == "eisblock":   # heller Rand als eigenes Blatt, damit der Block nicht wie eine der Eissaeulen aussieht
                deck = bild.getchannel("A").point(lambda v: 255 if v > 0 else 0)
                ring = Image.composite(Image.new("L", bild.size, 0), deck.filter(ImageFilter.MaxFilter(3)), deck.filter(ImageFilter.MinFilter(3)))
                kante = Image.new("RGBA", bild.size, (235, 252, 255, 255)); kante.putalpha(ring)
                rand.paste(kante, (i * w, 0))
            s.paste(bild, (i * w, 0))
        s.save(os.path.join(ZIEL, ziel + ".png"))
        if ziel == "eisblock":
            rand.save(os.path.join(ZIEL, "eisrand.png"))
        print(ziel, len(fr), w, h, a["anchor"], a["fps"])
        quellen[ziel + ".png"] = {"quelle": "PixelLab /v2/vfx (lite)", "datum": "2026-12-31", "rohblatt": q, "effect_id": a.get("effect_id"),
                                  "prompt": a["prompt"], "generationen": (a.get("usage") or {}).get("generations"),
                                  "skript": "scripts/baue-fx-zauber-probe.py"}
    json.dump(quellen, open(os.path.join(ZIEL, "quellen.json"), "w"), indent=1, ensure_ascii=False)

main()
