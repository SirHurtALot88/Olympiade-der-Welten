#!/usr/bin/env python3
"""Zuschnitt und Ablage der PixelLab-Kulissen vom 07.12. (ohne Netz, deterministisch).

    python3 scripts/baue-kulissen-07-12.py

Liest die Rohbilder aus data/generated/pixellab-kulissen-07-12/roh/ (bestellt mit scripts/pixellab-kulissen-07-12.py) und schreibt
  public/sprites/kulissen/climbing-eisfall/  wand_oben, wand_unten, wand, reihe_e3   (eigenes Gelaende des Eisfalls)
  public/sprites/kulissen/climbing-halle/    wand_oben, wand_unten, wand, reihe_e3   (eigenes Gelaende der Halle)
  public/sprites/arena/climbing/             uebergang_*.png                          (Seilbruecken, Abseilstaende, Seil, Seilende)
  public/sprites/arena/takeshi-hof/          hof_*.png                                (Burghof)
und traegt die Herkunft in public/sprites/kulissen/quellen.json bzw. public/sprites/arena/quellen.json ein.
"""
import json
import os
from collections import deque

from PIL import Image, ImageEnhance

WURZEL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ORDNER = os.path.join(WURZEL, "data", "generated", "pixellab-kulissen-07-12")
ROH = os.path.join(ORDNER, "roh")
SPR = os.path.join(WURZEL, "public", "sprites")
P = json.load(open(os.path.join(ORDNER, "protokoll.json")))
HEUTE = "2026-12-07"
DOKU = "docs/design/pixellab-kulissen-07-12.md"


def roh(name):
    return Image.open(os.path.join(ROH, name + ".png")).convert("RGBA")


def hart(im):
    """Halbtransparenz haerten (Kante der Freistellung)."""
    px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            px[x, y] = (r, g, b, 255) if a >= 128 else (0, 0, 0, 0)
    return im


def zuschnitt(im):
    im = hart(im.copy())
    return im.crop(im.getbbox())


def himmel_weg(im, ist_himmel, bis_y):
    """Flutfuellung von der Oberkante: zusammenhaengende Himmels-/Deckenpixel (bis Zeile bis_y) werden transparent."""
    im = im.copy()
    px = im.load()
    w, h = im.size
    gesehen = set()
    q = deque((x, 0) for x in range(w))
    while q:
        x, y = q.popleft()
        if (x, y) in gesehen or not (0 <= x < w and 0 <= y < min(h, bis_y)):
            continue
        gesehen.add((x, y))
        if not ist_himmel(px[x, y]):
            continue
        px[x, y] = (0, 0, 0, 0)
        q.extend(((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)))
    return im


def oberkante(im, ist_wand, bis_y, lauf=4):
    """Spaltenweise von oben: alles ueber dem ersten Stueck Wand (lauf Pixel am Stueck) wird transparent. Fuer die Halle, deren dunkle
    Decke mit Dachbindern eine Flutfuellung nicht sauber trennt; danach die Kante ueber 41 Spalten glaetten (Median)."""
    im = im.copy()
    px = im.load()
    w, h = im.size
    kante = []
    for x in range(w):
        y0 = bis_y
        for y in range(bis_y):
            if all(ist_wand(px[x, yy]) for yy in range(y, min(h, y + lauf))):
                y0 = y
                break
        kante.append(y0)
    glatt = [sorted(kante[max(0, x - 20):x + 21])[len(kante[max(0, x - 20):x + 21]) // 2] for x in range(w)]
    for x in range(w):
        for y in range(glatt[x]):
            px[x, y] = (0, 0, 0, 0)
    return im


def reihe_e3(oben, dunst):
    """Zweite Reihe hinter dem Grat: obere Haelfte gespiegelt, zu 55 % in Dunstfarbe getoent, Kontrast 0,7 (wie 18.11.)."""
    im = oben.transpose(Image.FLIP_LEFT_RIGHT)
    a = im.getchannel("A")
    rgb = ImageEnhance.Contrast(im.convert("RGB")).enhance(0.7)
    rgb = Image.blend(rgb, Image.new("RGB", im.size, dunst), 0.55)
    rgb.putalpha(a)
    return rgb


def auftrag(name):
    e = P[name]
    return {k: e[k] for k in ("prompt", "saat", "endpunkt", "gen", "generationen", "gen_vorher", "gen_nachher", "datum", "job", "stilbild", "tile_id") if k in e}


QUELLEN = {"kulissen": {}, "arena": {}}


def ablegen(im, ordner, datei, aus, bearbeitung, verwendung):
    """ordner relativ zu public/sprites; aus = Name oder Liste von Namen im Protokoll."""
    ziel = os.path.join(SPR, ordner, datei)
    os.makedirs(os.path.dirname(ziel), exist_ok=True)
    im.save(ziel, "PNG", optimize=True)
    wurzel, rest = ordner.split("/", 1)
    namen = aus if isinstance(aus, list) else [aus]
    QUELLEN[wurzel][f"{rest}/{datei}"] = {
        "paket": "PixelLab", "datei": f"public/sprites/{ordner}/{datei}", "groesse": list(im.size), "bearbeitung": bearbeitung,
        "lizenz": "PixelLab-Abonnement (Tier 2), eigene Erzeugung fuer dieses Projekt", "erzeugt": HEUTE, "verwendung": verwendung,
        "status": f"bestellt und eingebaut 07.12. (Freigabe Chris 07.12.). Doku: {DOKU}",
        "quelle": "api.pixellab.ai " + ", ".join(sorted({P[n]["endpunkt"] for n in namen})),
        "auftrag": auftrag(namen[0]) if len(namen) == 1 else [auftrag(n) for n in namen],
        "roh": [f"data/generated/pixellab-kulissen-07-12/roh/{d}" for n in namen for d in P[n]["dateien"]],
    }


# ------------------------------------------------------------------ Climbing: Waende
def wand(gebiet, oben_name, unten_name, ist_himmel, bis_y, dunst, text, kante=False):
    oben = (oberkante if kante else himmel_weg)(roh(oben_name), ist_himmel, bis_y)
    unten = roh(unten_name)
    ganz = Image.new("RGBA", (792, 600), (0, 0, 0, 0))
    ganz.alpha_composite(oben, (0, 0))
    ganz.alpha_composite(unten, (0, 300))
    k = f"kulissen/climbing-{gebiet}"
    ablegen(oben, k, "wand_oben.png", oben_name, ("Hallendecke ueber der Wandoberkante spaltenweise entfernt (Kante geglaettet)" if kante else "Himmel per Flutfuellung von der Oberkante entfernt") + "; Masse unveraendert 792x300",
            f"Climbing lange Route, Gebiet {text}: Wandebene E4, obere Haelfte (y 0-299), eigenes Gelaende (07.12.)")
    ablegen(unten, k, "wand_unten.png", unten_name, "unveraendert 792x300, deckend",
            f"Climbing lange Route, Gebiet {text}: Wandebene E4, untere Haelfte (y 300-599)")
    ablegen(ganz, k, "wand.png", [oben_name, unten_name], "obere Haelfte ueber unterer Haelfte zusammengesetzt, Naht = Band; 0 Gen.",
            f"Climbing lange Route, Gebiet {text}: Wandebene E4 komplett 792x600, eigene Ankertabelle im Motor (CANYON_GELAENDE)")
    ablegen(reihe_e3(oben, dunst), k, "reihe_e3.png", oben_name, f"aus wand_oben.png: gespiegelt, zu 55 % in Dunstfarbe {dunst} getoent, Kontrast 0,7; 0 Gen.",
            f"Climbing lange Route, Gebiet {text}: Ebene E3, zweite Reihe hinter dem Grat (Parallax 0,45)")


wand("eisfall", "eisfall_wand_oben", "eisfall_wand_unten",
     lambda p: p[0] < 40 and p[1] < 50 and p[2] < 90, 120, (120, 140, 200), "Eisfall")
wand("halle", "halle_wand_oben_b", "halle_wand_unten_b",
     lambda p: max(p[0], p[1], p[2]) >= 118, 80, (40, 45, 80), "Halle", kante=True)

# ------------------------------------------------------------------ Climbing: Uebergaenge
C = "arena/climbing"
for n, text in (("uebergang_seilbruecke_canyon", "Seilbruecke Canyon -> Eisfall (oben ueber die Luecke)"),
                ("uebergang_seilbruecke_eis", "Seilbruecke Eisfall -> Halle (oben ueber die Luecke)"),
                ("uebergang_abseilstand_eis", "Abseilstand am Kopf des Eisfalls"),
                ("uebergang_abseilstand_halle", "Abseilstand am Kopf der Halle"),
                ("uebergang_seilende", "Seilende am Wandfuss unter der Abseilstelle")):
    ablegen(zuschnitt(roh(n)), C, n + ".png", n, "Alpha gehaertet, auf die Alpha-Begrenzung beschnitten", "Climbing lange Route: " + text)
seil = zuschnitt(roh("uebergang_seil"))
# senkrecht kachelbar: nur der gerade Strang ohne die Oese am unteren Ende
ablegen(seil.crop((0, 0, seil.width, 96)), C, "uebergang_seil.png", "uebergang_seil", "beschnitten; der gerade Strang (obere 96 px) als senkrechte Kachel, Oese abgeschnitten",
        "Climbing lange Route: Abseil-Seil vom Abseilstand zum Wandfuss (senkrecht gekachelt)")

# Uebergangsstuecke in den Luecken (160x600, liegen je 30 px ueber den Raendern der beiden Waende): Seitenraender weich ausgeblendet,
# Oberkante auf die Hoehe der Nachbarwaende geschnitten (links die Oberkante der linken Wand, rechts die der rechten, dazwischen gerade).
def wandoben(gebiet, x0, x1):
    a = Image.open(os.path.join(SPR, "kulissen", f"climbing-{gebiet}", "wand.png")).convert("RGBA").getchannel("A").load()
    ys = [next((y for y in range(300) if a[x, y] > 0), 0) for x in range(x0, x1)]
    return sorted(ys)[len(ys) // 2]


def portal(name, links, rechts, text, rand=22):
    im = roh(name)
    px = im.load()
    w, h = im.size
    yl, yr = wandoben(links, 762, 792), wandoben(rechts, 0, 30)
    for x in range(w):
        oben = round(yl + (yr - yl) * x / (w - 1)) + (x * 7 % 5) - 2
        f = min(1.0, (x + 1) / rand, (w - x) / rand)
        for y in range(h):
            r, g, b, _ = px[x, y]
            px[x, y] = (r, g, b, 0 if y < oben else round(255 * f))
    ablegen(im, C, name + ".png", name, f"Seitenraender ueber {rand} px weich ausgeblendet, Oberkante auf die Hoehe der Nachbarwaende geschnitten ({yl} px links, {yr} px rechts); 160x600",
            "Climbing lange Route: " + text)


portal("uebergang_portal_eis", "canyon", "eisfall", "Uebergangsstueck in der Luecke Canyon -> Eisfall (statt der gestreckten Randstreifen)")
portal("uebergang_portal_halle", "eisfall", "halle", "Uebergangsstueck in der Luecke Eisfall -> Halle (Eiskante trifft die Hallen-Aussenwand)")

# ------------------------------------------------------------------ Takeshi: Burghof
T = "arena/takeshi-hof"
for n, text in (("hof_brunnen", "Brunnen im Vorhof"), ("hof_fackel", "Feuerkorb an Mauer, Toren und zwischen den Bahnen (Lichtschein zeichnet der Motor)"),
                ("hof_galerie", "Zuschauergalerie in der Zinnenmauer"), ("hof_wappen", "Wappen-Medaillon im Hof-Boden"),
                ("hof_standarte", "Standarte im Hof"), ("hof_treppe", "Treppenturm zum Zinnengang"), ("hof_karren", "Marktstand im Vorhof"),
                ("hof_tor", "Haupttor der Burg am Routenende: echtes Doppelfluegel-Tor mit Wachtuermen")):
    im = zuschnitt(roh(n))
    bearb = "Alpha gehaertet, auf die Alpha-Begrenzung beschnitten"
    if n == "hof_treppe":  # der Treppenturm kam blaustichig; zur Haelfte entsaettigt und leicht erwaermt, damit er zur grauen Zinnenmauer passt
        a_kanal = im.getchannel("A")
        rgb = Image.blend(im.convert("RGB"), im.convert("L").convert("RGB"), 0.6)
        rgb = Image.blend(rgb, Image.new("RGB", im.size, (150, 140, 128)), 0.12)
        rgb.putalpha(a_kanal)
        im = rgb
        bearb += "; Farbe zu 60 % entsaettigt und leicht erwaermt (passt zur Zinnenmauer)"
    ablegen(im, T, n + ".png", n, bearb, "Takeshi, Kurs weit, Burghof: " + text)
tor = hart(roh("hof_tor"))
ablegen(zuschnitt(tor.crop((51, 95, 80, 164))), T, "hof_torfluegel_l.png", "hof_tor", "linker Torfluegel aus hof_tor ausgeschnitten (x 51-80, y 95-164)",
        "Takeshi, Kurs weit, Aussentor: offener Torfluegel (Nordseite des Wegs)")
ablegen(zuschnitt(tor.crop((107, 95, 131, 164))), T, "hof_torfluegel_r.png", "hof_tor", "rechter Torfluegel aus hof_tor ausgeschnitten (x 107-131, y 95-164)",
        "Takeshi, Kurs weit, Aussentor: offener Torfluegel (Suedseite des Wegs)")
for nr, datei, text in ((4, "hof_boden.png", "Hof-Boden (graue Platten mit Moosfugen), als Muster gekachelt"),
                        (13, "hof_boden_ziegel.png", "Ziegelband (Fischgraet) am Mauerfuss und als Ring um das Wappen"),
                        (10, "hof_boden_dunkel.png", "dunkles Pflaster: Schwelle der Tore und Sockel der Bauten")):
    im = Image.open(os.path.join(ROH, f"hof_boden_kacheln_{nr:02d}.png")).convert("RGBA")
    ablegen(im, T, datei, "hof_boden_kacheln", f"Kachel {nr} des Satzes (16 Kacheln), unveraendert 32x32, nahtlos", "Takeshi, Kurs weit, Burghof: " + text)

# ------------------------------------------------------------------ quellen.json
for wurzel, neu in QUELLEN.items():
    p = os.path.join(SPR, wurzel, "quellen.json")
    q = json.load(open(p))
    for k, v in neu.items():
        if k in q and q[k].get("erzeugt") != HEUTE:
            v["vorher"] = {kk: q[k][kk] for kk in ("erzeugt", "quelle", "auftrag", "bearbeitung") if kk in q[k]}
        elif k in q and "vorher" in q[k]:
            v["vorher"] = q[k]["vorher"]
        q[k] = v
    open(p, "w").write(json.dumps(q, indent=2, ensure_ascii=False) + "\n")
    print(wurzel, len(neu), "Eintraege")
