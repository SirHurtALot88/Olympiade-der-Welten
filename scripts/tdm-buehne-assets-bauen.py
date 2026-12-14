#!/usr/bin/env python3
"""TDM-Benchmark P4 (13.12.): macht aus den PixelLab-Rohbildern (data/generated/tdm-buehne-roh/) die Spiel-Assets unter public/sprites/arena/tdm/.

    python3 -I scripts/tdm-buehne-assets-bauen.py

Kein Netzwerk, keine Bestellung. Kopiert die ausgewaehlten Bilder unter ihren Spielnamen (Auswahl in AUSWAHL), schneidet bei Props die
transparenten Raender ab, schreibt info.json (Fusspunkt je Prop, Rahmentabelle je Effekt-Blatt) und quellen.json (Herkunft je Datei).
"""
import json, os, shutil
from PIL import Image

W = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ROH = os.path.join(W, "data", "generated", "tdm-buehne-roh")
AUS = os.path.join(W, "public", "sprites", "arena", "tdm")
PROT = json.load(open(os.path.join(W, "data", "generated", "tdm-buehne-bestellung.json")))

# Spielname -> (Rohname, Art)   Art: tex = Textur unveraendert, prop = Raender abschneiden + Fusspunkt, fx = Effekt-Blatt
AUSWAHL = {
    "boden_sand_ocker": ("boden_sand_a3", "tex"), "boden_sand_verweht": ("boden_sand_b3", "tex"), "boden_dreck_dunkel": ("boden_sand_c3", "tex"),
    "mauer_front": ("mauer_front_a", "tex"), "stein_oben": ("stein_oben_a", "tex"),
    "saeule_heil_a": ("saeule_heil_a", "prop"), "saeule_heil_b": ("saeule_heil_b", "prop"), "saeule_bruch_a": ("saeule_bruch_a", "prop"), "saeule_bruch_b": ("saeule_bruch_b", "prop"),
    "barrikade_a": ("barrikade_a", "prop"), "barrikade_b": ("barrikade_b", "prop"), "kabine": ("kabine_a", "prop"),
    "tor_heim_zu": ("tor_heim_zu_b", "prop"), "tor_heim_offen": ("tor_heim_offen_b", "prop"), "tor_gast_zu": ("tor_gast_zu_a", "prop"), "tor_gast_offen": ("tor_gast_offen_b", "prop"),
    "publikum_jubel_a": ("publikum_jubel_a", "prop"), "publikum_jubel_b": ("publikum_jubel_b", "prop"), "publikum_sitz_a": ("publikum_sitz_a", "prop"), "publikum_sitz_b": ("publikum_sitz_b", "prop"),
}
FX = ["fx_zauberkreis", "fx_heilstrahl", "fx_heilpuls", "fx_schutzbogen", "fx_respawn_licht", "fx_pfeil", "fx_lavakugel", "fx_zauberkugel"]

os.makedirs(AUS, exist_ok=True)
info = {"fuss": {}, "fx": {}}
quellen = {}


def herkunft(roh):
    e = PROT[roh]
    return {"quelle": "PixelLab " + e["endpunkt"], "datum": e["datum"][:10], "saat": e.get("saat"), "prompt": e["prompt"], "parameter": e.get("parameter"),
            "generationen": e.get("generationen"), "zweck": e["zweck"], "protokoll": f"data/generated/tdm-buehne-bestellung.json#{roh}", "skript": "scripts/pixellab-tdm-buehne-13-12.py"}


for name, (roh, art) in AUSWAHL.items():
    im = Image.open(os.path.join(ROH, roh + ".png")).convert("RGBA")
    if art == "prop":
        bb = im.getchannel("A").point(lambda v: 255 if v > 24 else 0).getbbox()
        if bb:
            im = im.crop(bb)
        a = im.getchannel("A")
        w, h = im.size
        # Fusspunkt: Mitte der Unterkante, 8 Bildpunkte darueber (Mitte des Sockels bzw. der Standflaeche)
        info["fuss"][name] = [w // 2, max(0, h - 8)]
    im.save(os.path.join(AUS, name + ".png"), "PNG", optimize=True)
    quellen[name + ".png"] = herkunft(roh)

for n in FX:
    sheet = os.path.join(ROH, f"{n}__{n.replace('_', '-')}.png")
    meta = json.load(open(os.path.join(ROH, f"{n}__{n.replace('_', '-')}.json")))
    fr = meta["frames"]
    f0 = fr[0]["frame"]
    cols = max(1, round(Image.open(sheet).size[0] / f0["w"]))
    ant = PROT[n]["antwort"]
    shutil.copy(sheet, os.path.join(AUS, n + ".png"))
    info["fx"][n] = {"w": f0["w"], "h": f0["h"], "n": len(fr), "sp": cols, "fps": ant.get("fps") or 12, "ax": ant["anchor"]["x"], "ay": ant["anchor"]["y"]}
    e = herkunft(n)
    e["effekt"] = {"canvas": ant.get("canvas"), "frames": ant.get("frames"), "fps": ant.get("fps"), "anker": ant.get("anchor")}
    quellen[n + ".png"] = e

json.dump(info, open(os.path.join(AUS, "info.json"), "w"), indent=1)
quellen["_hinweis"] = ("Alle Bilder in diesem Ordner stammen aus PixelLab (TDM-Benchmark P4, 13.12.): Props/Texturen mit /v2/create-image-pixen, Effekte mit /v2/vfx (lite). "
                       "Props wurden nur an den transparenten Raendern beschnitten. Fusspunkte und Effekt-Rahmen: info.json. Bestellskript scripts/pixellab-tdm-buehne-13-12.py, Bau scripts/tdm-buehne-assets-bauen.py.")
json.dump(quellen, open(os.path.join(AUS, "quellen.json"), "w"), indent=1, ensure_ascii=False)
print("ok", len(AUSWAHL) + len(FX), "Dateien")
