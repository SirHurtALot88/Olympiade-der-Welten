#!/usr/bin/env python3
"""Zuschnitt und Ablage der PixelLab-Kulissen vom 07.12., zweite Runde (ohne Netz, deterministisch).

    python3 scripts/baue-kulissen-ispy-breaking-07-12.py

Liest die Rohbilder aus data/generated/pixellab-kulissen-ispy-breaking-07-12/roh/ (bestellt mit
scripts/pixellab-kulissen-ispy-breaking-07-12.py) und schreibt
  data/generated/pixellab-requisiten/roh/ispy_halle_{archiv,museum}.png, kulisse_breaking_keller.png
      (dort sucht scripts/baue-kulisse-buehnen.py die PixelLab-Breitformate; ein spaeterer Lauf der alten Kette baut dasselbe)
  data/generated/kulissen-quellen/{i-spy,breaking}/<variante>.png     (1240x470, Quelle von scripts/baue-arena-kulissen.py)
  public/sprites/kulissen/i-spy/{archiv,museum}.jpg                   (zwei weitere Hallen)
  public/sprites/kulissen/breaking/keller.jpg, keller-runde2.jpg      (Folterkeller; Runde 2 schaltet der Motor um)
  public/sprites/arena/breaking/folter2-*.png, ring-*.png             (haertere Geraete, Ring-Requisiten)
und traegt die Varianten in public/mockups/battle-mode.kulissen.js und data/generated/arena-kulissen-namen.json ein
(dieselben Eintraege, die scripts/baue-arena-kulissen.py aus lib/foundation/discipline-scenes.ts schreibt) sowie die Herkunft in
public/sprites/kulissen/quellen.json und public/sprites/arena/breaking/quellen.json.
"""
import json
import os

from PIL import Image

WURZEL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ORDNER = os.path.join(WURZEL, "data", "generated", "pixellab-kulissen-ispy-breaking-07-12")
ROH = os.path.join(ORDNER, "roh")
PL_ROH = os.path.join(WURZEL, "data", "generated", "pixellab-requisiten", "roh")
QUELLEN = os.path.join(WURZEL, "data", "generated", "kulissen-quellen")
KUL = os.path.join(WURZEL, "public", "sprites", "kulissen")
RING = os.path.join(WURZEL, "public", "sprites", "arena", "breaking")
P = json.load(open(os.path.join(ORDNER, "protokoll.json")))
HEUTE = "2026-12-07"
DOKU = "docs/design/kulissen-ispy-breaking-07-12.md"
LW, LH = 1240, 470
LEER = (176, 175, 177)  # PixelLab-Leerfarbe am Rand mancher Breitformate (s. _weisse_raender_fuellen in baue-kulisse-buehnen.py)


def roh(name):
    return Image.open(os.path.join(ROH, name + ".png")).convert("RGBA")


def ohne_leerrand(im):
    """Schneidet Randspalten/-zeilen weg, die ueberwiegend die Leerfarbe tragen, und zieht den Inhalt wieder auf die volle Groesse."""
    rgb = im.convert("RGB")
    w, h = rgb.size
    px = rgb.load()
    nah = lambda c: all(abs(c[i] - LEER[i]) <= 6 for i in range(3))
    spalte = lambda x: sum(nah(px[x, y]) for y in range(h)) > h * 0.6
    zeile = lambda y: sum(nah(px[x, y]) for x in range(w)) > w * 0.6
    x0, x1, y0, y1 = 0, w, 0, h
    while x0 < w // 4 and spalte(x0):
        x0 += 1
    while x1 > w - w // 4 and spalte(x1 - 1):
        x1 -= 1
    while y0 < h // 4 and zeile(y0):
        y0 += 1
    while y1 > h - h // 4 and zeile(y1 - 1):
        y1 -= 1
    if (x0, y0, x1, y1) == (0, 0, w, h):
        return rgb, None
    return rgb.crop((x0, y0, x1, y1)).resize((w, h), Image.NEAREST), [x0, y0, x1, y1]


def leinwand(rgb):
    g = int(LW / rgb.width) + 1  # erst ganzzahlig hoch (Pixelraster bleibt scharf), dann weich auf die Leinwand (wie baue_ispy)
    return rgb.resize((rgb.width * g, rgb.height * g), Image.NEAREST).resize((LW, LH), Image.LANCZOS)


def dunkel_von(fertig, plus):
    hell = sum(fertig.convert("L").resize((62, 24)).tobytes()) / (62 * 24 * 255)
    return round(min(0.3, max(0.06, (hell - 0.25) * 0.55)) + plus, 2)


def auftrag(name):
    e = P[name]
    return {"prompt": e["prompt"], "seed": e["saat"], "gen": e["gen"], "job": e.get("job"), "generationen": e.get("generationen")}


kq = json.load(open(os.path.join(KUL, "quellen.json")))
JS = os.path.join(WURZEL, "public", "mockups", "battle-mode.kulissen.js")
js_text = open(JS, encoding="utf-8").read()
kopf, rest = js_text.split("window.__ARENA_KULISSEN=", 1)
tabelle = json.loads(rest.rstrip().rstrip(";"))
NAMEN = os.path.join(WURZEL, "data", "generated", "arena-kulissen-namen.json")
namen = json.load(open(NAMEN))

# ---------------------------------------------------------------- I-Spy: zwei weitere Hallen
# Das Schachbrett des Museums ist kontrastreich: staerker abdunkeln, damit Fundort-Schilder und Namen darauf lesbar bleiben (Sichtpruefung 07.12.).
for vid, label, plus in (("archiv", "Geheimarchiv", 0.0), ("museum", "Nachtmuseum", 0.16)):
    rgb, schnitt = ohne_leerrand(roh("ispy_halle_" + vid))
    rgb.save(os.path.join(PL_ROH, f"ispy_halle_{vid}.png"), "PNG", optimize=True)
    fertig = leinwand(rgb)
    fertig.save(os.path.join(QUELLEN, "i-spy", vid + ".png"), "PNG", optimize=True)
    fertig.save(os.path.join(KUL, "i-spy", vid + ".jpg"), "JPEG", quality=86, optimize=True, progressive=True)
    eintrag = {"id": vid, "label": label, "bild": f"/sprites/kulissen/i-spy/{vid}.jpg", "dunkel": dunkel_von(fertig, 0.04 + plus)}
    tabelle["i-spy"] = [k for k in tabelle["i-spy"] if k["id"] != vid] + [eintrag]
    kq[f"i-spy/{vid}.jpg"] = {
        "paket": "PixelLab", "quelle": "api.pixellab.ai /v2/generate-image-v2, Breitformat-Halle 792x300 (eine grosse Halle, wie die vier Hallen vom 17.11.)",
        "auftrag": auftrag("ispy_halle_" + vid), "roh": f"data/generated/pixellab-requisiten/roh/ispy_halle_{vid}.png",
        "bau": "python3 scripts/baue-kulissen-ispy-breaking-07-12.py (ganzzahlig NEAREST, dann LANCZOS auf 1240x470; deterministisch, ohne Netz)",
        "lizenz": "PixelLab-Abonnement, eigene Erzeugung fuer dieses Projekt", "erzeugt": HEUTE, "verwendung": f"I-Spy, Halle {vid} ({label})", "doku": DOKU,
        **({"hinweis": f"PixelLab liess einen Rand in Leerfarbe stehen; weggeschnitten ({schnitt}) und der Inhalt auf 792x300 aufgezogen."} if schnitt else {}),
    }
    print("i-spy", vid, "dunkel", eintrag["dunkel"], "Leerrand", schnitt)

# ---------------------------------------------------------------- Breaking: Folterkeller (Runde 1 = Variante, Runde 2 = Umschaltbild)
alt = {k: kq.pop(k) for k in ("breaking/standard.jpg", "breaking/brutal.jpg") if k in kq}
for datei, name, zweck in (("keller", "breaking_keller_r1", "Folterkeller, Runde 1"), ("keller-runde2", "breaking_keller_r2", "Folterkeller, Runde 2 (Eskalation)")):
    rgb, schnitt = ohne_leerrand(roh(name))
    fertig = leinwand(rgb)
    if datei == "keller":
        rgb.save(os.path.join(PL_ROH, "kulisse_breaking_keller.png"), "PNG", optimize=True)
        fertig.save(os.path.join(QUELLEN, "breaking", "keller.png"), "PNG", optimize=True)
    fertig.save(os.path.join(KUL, "breaking", datei + ".jpg"), "JPEG", quality=86, optimize=True, progressive=True)
    kq[f"breaking/{datei}.jpg"] = {
        "paket": "PixelLab", "quelle": "api.pixellab.ai /v2/generate-image-v2, Breitformat-Kulisse 792x300 (Seitenansicht, Boden im unteren Drittel)",
        "auftrag": auftrag(name), "roh": f"data/generated/pixellab-kulissen-ispy-breaking-07-12/roh/{name}.png",
        "bau": "python3 scripts/baue-kulissen-ispy-breaking-07-12.py (ganzzahlig NEAREST, dann LANCZOS auf 1240x470; deterministisch, ohne Netz)",
        "lizenz": "PixelLab-Abonnement, eigene Erzeugung fuer dieses Projekt", "erzeugt": HEUTE, "verwendung": "Breaking (Folter), " + zweck, "doku": DOKU,
    }
    if datei == "keller" and alt:
        kq["breaking/keller.jpg"]["vorher"] = {"hinweis": "ersetzt die zwei Hintergruende aus den alten Szenen (kein PixelLab), Dateien entfernt", "eintraege": alt}
    if datei == "keller-runde2":
        kq["breaking/keller-runde2.jpg"]["stilbild"] = P[name].get("stilbild")
    print("breaking", datei, "Leerrand", schnitt)
tabelle["breaking"] = [{"id": "keller", "label": "Folterkeller", "bild": "/sprites/kulissen/breaking/keller.jpg", "dunkel": 0.04, "rand": 0.35}]
for alte in ("standard", "brutal"):
    for pfad in (os.path.join(KUL, "breaking", alte + ".jpg"), os.path.join(QUELLEN, "breaking", alte + ".png")):
        if os.path.exists(pfad):
            os.remove(pfad)

for d in ("i-spy", "breaking"):
    namen[d] = [{"id": k["id"], "label": k["label"]} for k in tabelle[d]]
open(JS, "w", encoding="utf-8").write(kopf + "window.__ARENA_KULISSEN=" + json.dumps(tabelle, ensure_ascii=False, indent=1) + ";\n")
json.dump(namen, open(NAMEN, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
open(NAMEN, "a").write("\n")
json.dump(kq, open(os.path.join(KUL, "quellen.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=2)
open(os.path.join(KUL, "quellen.json"), "a").write("\n")

# ---------------------------------------------------------------- Breaking: Geraete Runde 2 und Ring-Requisiten
rq_pfad = os.path.join(RING, "quellen.json")
rq = json.load(open(rq_pfad))


def gruen_zu_sand(im):
    """Der Moosfleck unter der Holzbank passt nicht in den Keller: gruene Pixel auf einen Sandton derselben Helligkeit."""
    px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            if a and g > r + 8 and g > b + 8:
                l = (r + g + b) / 3
                px[x, y] = (int(min(255, l * 1.25)), int(l * 1.0), int(l * 0.72), a)
    return im


def ablegen(name, ziel, nachbessern=None):
    im = roh(name)
    if nachbessern:
        im = nachbessern(im)
    im = im.crop(im.getbbox())
    im.save(os.path.join(RING, ziel), "PNG", optimize=True)
    e = P[name]
    rq[ziel] = {"paket": "PixelLab", "endpunkt": e["endpunkt"], "groesse": f"{e['gen'][0]}x{e['gen'][1]}", "zuschnitt": f"{im.width}x{im.height}", "zweck": e["zweck"], "saat": e["saat"],
                "datum": HEUTE, "generationen": e.get("generationen"), "guthaben_vorher": e.get("gen_vorher"), "guthaben_nachher": e.get("gen_nachher"), "prompt": e["prompt"], "doku": DOKU}
    print(ziel, im.size)


for g in ("strick", "rute", "peitsche", "daumenschraube", "zange", "brandeisen", "keil", "nagelkeule", "saege", "vorschlaghammer"):
    ablegen("folter2_" + g, f"folter2-{g}.png")
for r in ("eimer", "bock", "glutbecken", "streckbank", "jungfrau", "stachelstuhl", "kaefig", "ketten"):
    ablegen("ring_" + r, f"ring-{r}.png", gruen_zu_sand if r == "bock" else None)
# ring_blutlache: verworfen (kam als dunkel gerahmte Grube); ring_richtblock: Treffer, aber im Ring kein Platz -- beide bleiben nur als Rohbild liegen
json.dump(rq, open(rq_pfad, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
open(rq_pfad, "a").write("\n")
