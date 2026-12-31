#!/usr/bin/env python3
"""Legt die ausgewaehlten Effekt-Paket-Rohblaetter (15.12.) als waagerechte Streifen nach public/sprites/arena/vfx/ ab.

    python3 -I scripts/baue-fx-elemente.py

Geschosse fliegen im Bild nach rechts (die Engine dreht sie, wie fx_pfeil). Einschlaege laufen einmal (loop=false).
Tabelle (n, w, h, ax, ay, fps, loop) -> public/sprites/arena/vfx/info.json, Herkunft -> quellen.json.
Auswahl = die nach PM-Sichtung gueltigen Bestellungen; die uebrigen Rohblaetter bleiben als Ausschuss in data/generated/pixellab-vfx/roh/.
"""
import json, os
from PIL import Image

W = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ROH = os.path.join(W, "data", "generated", "pixellab-vfx", "roh")
ZIEL = os.path.join(W, "public", "sprites", "arena", "vfx")

AUSWAHL = {
    "fx_feuer_geschoss": "fx-feuerblitz-geschoss", "fx_feuer_einschlag": "fx-feuerblitz-einschlag-b",
    "fx_eis_geschoss": "fx-eis-geschoss-b", "fx_eis_einschlag": "fx-eis-einschlag-b",
    "fx_blitz_geschoss": "fx-blitz-geschoss-b", "fx_blitz_einschlag": "fx-blitz-einschlag",
    "fx_gift_geschoss": "fx-gift-geschoss-b", "fx_gift_einschlag": "fx-gift-einschlag",
    "fx_schatten_geschoss": "fx-schatten-geschoss", "fx_schatten_einschlag": "fx-schatten-einschlag-b",
    "fx_licht_geschoss": "fx-licht-geschoss", "fx_licht_einschlag": "fx-licht-einschlag",
    "fx_arkan_geschoss": "fx-arkan-geschoss-b", "fx_arkan_einschlag": "fx-arkan-einschlag-c",
    "fx_natur_geschoss": "fx-natur-geschoss-b", "fx_natur_einschlag": "fx-natur-einschlag",
    "fx_bolzen": "fx-bolzen-geschoss", "fx_kugel": "fx-kugel-geschoss-b", "fx_kanonenkugel": "fx-kanonenkugel-geschoss-b",
    "fx_aufprall": "fx-geschoss-einschlag",
}

# Natur (31.12.): Dornpfeil (-b) mit dem Blatt-und-Blueten-Schweif des ersten Versuchs; beide Rohblaetter bleiben unveraendert.
SCHWEIF = {"fx_natur_geschoss": ("fx-natur-geschoss", 34)}   # (Rohblatt, nur Spalten links davon)

def main():
    os.makedirs(ZIEL, exist_ok=True)
    info, quellen = {}, {}
    for ziel, q in AUSWAHL.items():
        blatt = Image.open(os.path.join(ROH, q + ".png")).convert("RGBA")
        meta = json.load(open(os.path.join(ROH, q + ".json")))
        a = json.load(open(os.path.join(ROH, q + ".auftrag.json")))
        fr = meta["frames"]; fr = list(fr.values()) if isinstance(fr, dict) else fr
        w, h = a["canvas"]["w"], a["canvas"]["h"]
        s = Image.new("RGBA", (w * len(fr), h), (0, 0, 0, 0))
        for i, f in enumerate(fr):
            r = f["frame"]; bild = blatt.crop((r["x"], r["y"], r["x"] + r["w"], r["y"] + r["h"]))
            if ziel in SCHWEIF:
                sq, bis = SCHWEIF[ziel]
                sm = json.load(open(os.path.join(ROH, sq + ".json")))["frames"]; sm = list(sm.values()) if isinstance(sm, dict) else sm
                g = sm[i % len(sm)]["frame"]
                schweif = Image.open(os.path.join(ROH, sq + ".png")).convert("RGBA").crop((g["x"], g["y"], g["x"] + bis, g["y"] + g["h"]))
                unten = Image.new("RGBA", bild.size, (0, 0, 0, 0)); unten.paste(schweif, (0, 0)); unten.alpha_composite(bild); bild = unten
            s.paste(bild, (i * w, 0))
        s.save(os.path.join(ZIEL, ziel + ".png"))
        info[ziel] = {"n": len(fr), "w": w, "h": h, "ax": a["anchor"]["x"], "ay": a["anchor"]["y"], "fps": a["fps"], "loop": bool(a["loop"])}
        quellen[ziel + ".png"] = {"quelle": "PixelLab /v2/vfx (lite)", "datum": "2026-12-31" if "natur" in ziel else "2026-12-15", "rohblatt": q, "effect_id": a.get("effect_id"),
                                  "prompt": a["prompt"], "generationen": (a.get("usage") or {}).get("generations"),
                                  "skript": "scripts/pixellab-vfx-elemente-15-12.py"}
        if ziel in SCHWEIF:
            quellen[ziel + ".png"]["schweif_aus_rohblatt"] = SCHWEIF[ziel][0]
    json.dump(info, open(os.path.join(ZIEL, "info.json"), "w"), indent=1, ensure_ascii=False)
    json.dump(quellen, open(os.path.join(ZIEL, "quellen.json"), "w"), indent=1, ensure_ascii=False)
    print(len(info), "Streifen")

main()
