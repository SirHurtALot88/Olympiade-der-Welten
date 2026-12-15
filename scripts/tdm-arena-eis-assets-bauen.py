#!/usr/bin/env python3
"""TDM-Arena Eis (15.12.): macht aus den PixelLab-Rohbildern (data/generated/tdm-arena-eis-roh/) die Spiel-Assets unter public/sprites/arena/tdm/eis/.

    python3 -I scripts/tdm-arena-eis-assets-bauen.py

Kein Netzwerk, keine Bestellung. Texturen unveraendert, Props an den transparenten Raendern beschnitten (Fusspunkt in info.json), Herkunft in quellen.json.
"""
import json, os
from PIL import Image

W = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ROH = os.path.join(W, "data", "generated", "tdm-arena-eis-roh")
AUS = os.path.join(W, "public", "sprites", "arena", "tdm", "eis")
PROT = json.load(open(os.path.join(W, "data", "generated", "tdm-arena-eis-bestellung.json")))

AUSWAHL = {"boden_eis_a": "tex", "boden_schnee_b": "tex", "boden_matsch_c": "tex", "eis_saeule": "prop", "eis_barrikade": "prop"}

os.makedirs(AUS, exist_ok=True)
info = {"fuss": {}}
quellen = {}
for name, art in AUSWAHL.items():
    pfad = os.path.join(ROH, name + ".png")
    if not os.path.exists(pfad):
        continue
    im = Image.open(pfad).convert("RGBA")
    if art == "prop":
        bb = im.getchannel("A").point(lambda v: 255 if v > 24 else 0).getbbox()
        if bb:
            im = im.crop(bb)
        w, h = im.size
        info["fuss"][name] = [w // 2, max(0, h - 8)]   # Mitte der Unterkante, 8 Bildpunkte darueber
    im.save(os.path.join(AUS, name + ".png"), "PNG")
    e = PROT[name]
    quellen[name + ".png"] = {"quelle": "PixelLab " + e["endpunkt"], "datum": e["datum"][:10], "saat": e.get("saat"), "prompt": e["prompt"], "parameter": e.get("parameter"),
                              "generationen": e.get("generationen"), "zweck": e["zweck"], "protokoll": f"data/generated/tdm-arena-eis-bestellung.json#{name}",
                              "skript": "scripts/pixellab-tdm-arena-eis-15-12.py"}
json.dump(info, open(os.path.join(AUS, "info.json"), "w"), indent=1)
quellen["_hinweis"] = ("Alle Bilder in diesem Ordner stammen aus PixelLab (TDM-Arena Eis, 15.12.), /v2/create-image-pixen, hoechstens 5 Generationen. Mauer, Stein, Tore, Kabine, "
                       "Publikum und Effekte der Frost-Arena sind die Bilder der Sand-Arena (../), zur Laufzeit kalt eingefaerbt (arena-engine/61-10-tdm-buehne-gemalt.js, Thema frost).")
json.dump(quellen, open(os.path.join(AUS, "quellen.json"), "w"), indent=1, ensure_ascii=False)
print("ok", len(quellen) - 1, "Dateien")
