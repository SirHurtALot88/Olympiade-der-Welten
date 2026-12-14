#!/usr/bin/env python3
"""Zeitfahren-Berge (14.12.): aus den PixelLab-Rohbildern (data/generated/zeitfahren-berge-roh/) die Spielbilder unter
public/sprites/welten/zf-berge/<kuerzel>_<art>.png bauen (Bergwertungs-Bogen, Gipfelmarke, Felsnadeln je Gebiet). Deterministisch, ohne Netz.

    python3 -I scripts/baue-zeitfahren-berge.py

Zuschnitt wie bei den Gebiets-Requisiten (scripts/baue-zeitfahren-gebiete.py): nur die grossen zusammenhaengenden Teile, dann auf die sichtbare Flaeche.
"""
import importlib.util, json, os

WURZEL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ROH = os.path.join(WURZEL, "data", "generated", "zeitfahren-berge-roh")
AUS = os.path.join(WURZEL, "public", "sprites", "welten", "zf-berge")
spec = importlib.util.spec_from_file_location("gebiete", os.path.join(WURZEL, "scripts", "baue-zeitfahren-gebiete.py"))
G = importlib.util.module_from_spec(spec); spec.loader.exec_module(G)
from PIL import Image

# Kuerzel -> Gebiet; Rohname je Art (die zweiten Fassungen gelten, wenn bestellt)
GEBIETE = {"h": "hoellenschlund", "f": "frostpass", "w": "wuestenpfad", "m": "moorwald"}
ROHNAME = {("f", "fels"): "f_fels2", ("h", "fels"): "h_fels2", ("w", "fels"): "w_fels2", ("m", "fels"): "m_fels2", ("w", "gipfel"): "w_gipfel2"}
ARTEN = ("bergwertung", "gipfel", "fels")


def baue():
    os.makedirs(AUS, exist_ok=True)
    quellen = {}
    for k, name in GEBIETE.items():
        for art in ARTEN:
            roh = ROHNAME.get((k, art), f"{k}_{art}")
            im = Image.open(os.path.join(ROH, roh + ".png")).convert("RGBA")
            z = G.zuschnitt(im)
            datei = f"{k}_{art}.png"
            z.save(os.path.join(AUS, datei), "PNG")
            quellen[datei] = roh
    json.dump({"quelle": "PixelLab pixen (v2/create-image-pixen), bestellt mit scripts/pixellab-zeitfahren-berge-14-12.py, Protokoll data/generated/zeitfahren-berge-bestellung.json",
               "datum": "2026-12-14", "bau": "python3 -I scripts/baue-zeitfahren-berge.py", "dateien": quellen,
               "hinweis": "Requisiten fuer Berge der Rundfahrt (Bergwertungs-Bogen am Gipfel, Gipfelmarke, Felsnadeln am Hang); keine Figuren, keine Animationen; Kuerzel h=Hoellenschlund, f=Frostpass, w=Wuestenpfad, m=Moorwald"},
              open(os.path.join(AUS, "quellen.json"), "w"), indent=1, ensure_ascii=False)
    print("->", AUS, sorted(quellen))


if __name__ == "__main__":
    baue()
