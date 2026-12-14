#!/usr/bin/env python3
"""Zeitfahren: Tor, Tafel, Zentrum ohne Sockel (14.12.): aus den PixelLab-Rohbildern (data/generated/zeitfahren-tor-roh/<k>_<art>.png) die Spielbilder unter
public/sprites/welten/zf-tor/<gebiet>/ bauen. Deterministisch, ohne Netz. Nutzt Schnitt und Fleck-Werkzeuge aus baue-zeitfahren-requisiten.py.

    python3 -I scripts/baue-zeitfahren-tor-tafel-zentrum.py [frostpass|wuestenpfad|moorwald|hoellenschlund ...] [--bogen]
    --bogen: Kontaktbogen auf dem echten Boden nach /mnt/project-files/tor-tafel-zentrum/<gebiet>.jpg

Je Teil entstehen <art>.png (zugeschnitten, Platte/Bodenfleck weggeschnitten bzw. weich ausgeblendet) und <art>_schatten.png (Anker: Mitte = Fusspunkt, wie bei
zf-requisiten); index.json und quellen.json. Der Einbau in die Welt (arena-engine/61-09) ist ein eigener Schritt.
"""
import importlib.util, json, os, sys
import numpy as np
from PIL import Image

WURZEL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ROH = os.path.join(WURZEL, "data", "generated", "zeitfahren-tor-roh")
AUS = os.path.join(WURZEL, "public", "sprites", "welten", "zf-tor")
spec = importlib.util.spec_from_file_location("req", os.path.join(WURZEL, "scripts", "baue-zeitfahren-requisiten.py"))
R = importlib.util.module_from_spec(spec); spec.loader.exec_module(R)
G = R.G

GEBIETE = {"frostpass": "f", "wuestenpfad": "w", "moorwald": "m", "hoellenschlund": "h"}
ARTEN = ["tor", "tafel", "zentrum"]
# welches Rohbild je Gebiet und Teil gilt, wenn es nicht <k>_<art> heisst (Nachbestellungen); die Rohbilder der verworfenen Versuche bleiben zum Vergleich in data/generated
ROHWAHL = {("f", "tor"): "tor2", ("m", "tor"): "tor2", ("m", "zentrum"): "zentrum3", ("h", "zentrum"): "zentrum2"}
R.BODENTON["f"] = "zf-frostpass/boden.png"
# Schneefleck des Frostpass: hell, leicht bläulich
R.FARBEN["gras"] = lambda a: (a[..., 1] > 140) & (a[..., 1] > a[..., 0] + 50) & (a[..., 1] > a[..., 2] + 50)
R.FARBEN["pfuetze"] = lambda a: (a[..., 1] >= 130) & (a[..., 1] > a[..., 0] + 30) & (a[..., 1] > a[..., 2] + 40)   # blasse Schleimpfuetze (Wurzeln sind dunkler und satter)
R.FARBEN["gras2"] = lambda a: (a[..., 1] > 100) & (a[..., 1] < 200) & (a[..., 1] > a[..., 0] + 30) & (a[..., 1] > a[..., 2] + 30)   # Grasplatte, leuchtendes Gift (g >= 200) bleibt
R.FARBEN["leuchtend"] = lambda a: (a[..., 1] > 200) & (a[..., 1] > a[..., 0] + 40)
R.FARBEN["violett_h"] = lambda a: (a[..., 0] > a[..., 1] + 20) & (a[..., 2] > a[..., 1] + 8) & (a[..., :3].max(axis=2) < 170)   # purpurner Bodenfleck unter dem Tor (Banner liegt hoeher)
R.FARBEN["feuer"] = lambda a: (a[..., 0] > 200) & (a[..., 1] > 90) & (a[..., 2] < 100)
R.FARBEN["pfad"] = lambda a: (a[..., 0] > 140) & (a[..., 1] > 95) & (a[..., 2] < 110) & (a[..., 0] > a[..., 1])
R.FARBEN["blau"] = lambda a: (a[..., 2] > a[..., 0] + 50)   # Schnee- und Eisplatte (blau), die grauen Pfeiler und die Flammen bleiben
R.FARBEN["schnee_hell"] = lambda a: (a[..., :3].min(axis=2) > 150) & (a[..., 2] >= a[..., 0])
R.FARBEN_FLECK["schnee"] = lambda a: (a[..., :3].min(axis=2) > 150) & (a[..., 2] >= a[..., 0]) & (a[..., 2] > 195)

# Nachbereitung je Teil (nach Sichtung der Rohbilder). FLECK: Bodenfleck zum Bodenton abdunkeln und Rand weich ausblenden (ab = Hoehenanteil, ab dem gesucht wird);
# PLATTE: Schnitt auf Hoehenanteil und/oder Farbe (siehe baue-zeitfahren-requisiten.py)
SCHNEE_WEG = {("f", "tor2"): dict(ab=0.6, breite=12, umriss=2, umriss_ab=0.78), ("f", "tafel"): dict(ab=0.72, breite=8), ("f", "zentrum"): dict(ab=0.72, breite=9, alle=True),
              # Wuestenpfad: Sandflecken und Bodenplatte laufen mit dem ganzen Fuss weich aus
              ("w", "tor"): dict(ab=0.68, breite=12, alle=True, umriss=2, umriss_ab=0.78), ("w", "tafel"): dict(ab=0.7, breite=10, alle=True, umriss=1, umriss_ab=0.8),
              ("w", "zentrum"): dict(ab=0.62, breite=16, alle=True),
              ("m", "tor2"): dict(ab=0.78, breite=6, alle=True), ("m", "tafel"): dict(ab=0.75, breite=7, alle=True), ("m", "zentrum2"): dict(ab=0.78, breite=8, alle=True), ("m", "zentrum3"): dict(ab=0.66, breite=16, alle=True),
              # Hoellenschlund: Platten unter Tafel und Vulkan laufen aus, Tor steht auf Geroell (nur Flecken und Feuerstelle zwischen den Pfeilern weg)
              ("h", "tafel"): dict(ab=0.74, breite=10, alle=True, umriss=1, umriss_ab=0.85), ("h", "zentrum2"): dict(ab=0.5, breite=16, alle=True)}
# Felsblock unter dem Berg (Diorama-Sockel): je Spalte alles unterhalb des tiefsten hellen Schneebildpunkts weg, danach laeuft der Schnee der Oberseite im Raster aus
BLOCK_WEG = {("f", "zentrum"): dict(ab=0.5, zugabe=1),
             # Moorwald: Grasplatte (helles Gruen) und Pfad unter den Teilen; Spalte fuer Spalte alles unterhalb des tiefsten Grases weg, Gras selbst auch
             ("m", "tor2"): dict(ab=0.7, zugabe=0, farbe="pfuetze", entfernen=True),
             ("m", "tafel"): dict(ab=0.62, zugabe=0, farbe="gras", entfernen=True),
             ("m", "zentrum2"): dict(ab=0.68, zugabe=0, farbe="gras2", entfernen=True),
             # m_zentrum3: dunkle Platte mit Schleimstreifen; Vorderkanten der Platte (Anteile von Breite/Hoehe, links-unten-rechts) schneiden die schwarzen Seitenflaechen weg,
             # leuchtendes Gruen im unteren Drittel (Schleimstreifen) auch; die Giftglut-Hoehle im Stamm (hoeher im Bild) bleibt
             # Hoellen-Vulkan steht auf einem Felsblock: Vorderkanten der Oberflaeche (links, Ecke unten, rechts), Seitenflaechen darunter weg; Lava ueber der Kante faellt mit weg
             ("h", "zentrum2"): dict(ab=0.6, zugabe=0, kante=[(0.0, 0.575), (0.5, 0.775), (1.0, 0.585)], kante_rand=2),
             ("m", "zentrum3"): dict(ab=0.72, zugabe=0, farbe="leuchtend", entfernen=True, kante=[(0.0, 0.70), (0.52, 0.875), (1.0, 0.68)], kante_rand=5)}
FLECK = {("w", "tafel"): dict(ab=0.78, farbe="sand", tint=0.6, breite=6)}   # heller Sandfleck unter der Tafel zum Bodenton abdunkeln
# Frost-Tor: die Raute aus hellem Schnee unter den Pfeilern fliegt raus (Farbe), Reste duenner Randlinien auch (offnen); Pfeiler-Fuesse bleiben
PLATTE = {("h", "tor"): dict(schnitt=1.0, farbe=[("violett_h", 0.68), ("feuer", 0.72)])}


# Rechtecke (x0, x1, y0, y1 als Anteil des zugeschnittenen Bildes), die nach dem Schnitt wegfallen: Reste von Platte und Schneekruemeln zwischen und neben den Pfeilern
WEG = {("w", "tor"): [(0.30, 0.47, 0.74, 1.0)]}   # Wuestenpfad: loses graues Becken (zweite, unbrennende Feuerschale) unten links


def rechtecke_weg(im, rects):
    a = np.array(im); h, w = a.shape[:2]
    for x0, x1, y0, y1 in rects:
        a[int(h * y0):int(h * y1), int(w * x0):int(w * x1), 3] = 0
    im = Image.fromarray(a, "RGBA")
    return im.crop(im.getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox())


BAYER = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]], np.float32) / 16.0 + 1 / 32.0


def dithern(im):
    """Halbdurchsichtige Bildpunkte (weicher Auslauf des Schneefleckens) zu Pixelkunst: geordnetes Raster (Bayer 4x4), nur ganz oder gar nicht deckend."""
    a = np.array(im); h, w = a.shape[:2]
    t = np.tile(BAYER, (h // 4 + 1, w // 4 + 1))[:h, :w]
    al = a[..., 3].astype(np.float32) / 255.0
    teil_ = (al > 0.02) & (al < 0.98)
    a[..., 3] = np.where(teil_, np.where(al > t, 255, 0), np.where(al >= 0.98, 255, 0)).astype(np.uint8)
    return Image.fromarray(a, "RGBA")


def schnee_auslaufen(im, spec):
    """Schneeplatte unter dem Teil (heller Schnee plus dunkelblauer Randstrich) wird zu einer Schneewehe, die in geordnetem Raster (Bayer) zum Rand hin ausduennt.
    Grauer Stein (auch mit blauem Schimmer) bleibt unberuehrt: nur heller Schnee und der Randstrich in den aeusseren zwei Bildpunkten werden angefasst."""
    a = np.array(im); h, w = a.shape[:2]
    sil = a[..., 3] > 8
    d = R.abstand(sil, spec["breite"])
    hell = R.FARBEN["schnee_hell"](a.astype(np.int16))
    rand = R.FARBEN["blau"](a.astype(np.int16)) & (d <= 2)
    m = (hell | rand) & sil
    if spec.get("alle"):   # Berg: auch der dunkle Fels am Fuss blendet aus (sonst bleiben abgeschnittene dunkle Streifen als Schmierpixel stehen)
        m = sil.copy()
    m[:int(h * spec["ab"])] = False
    f = np.clip((d - 2) / float(spec["breite"]), 0.0, 1.0)
    t = np.tile(BAYER, (h // 4 + 1, w // 4 + 1))[:h, :w]
    # weich statt Raster (Koordinator 14.12.: Bayer-Raster sieht auf dem Boden gepunktet aus): Deckkraft laeuft mit dem Abstand zum Rand von 0 auf 1
    glatt = f * f * (3 - 2 * f)
    al = a[..., 3].astype(np.float32)
    al = np.where(m, np.where(d <= 2, 0.0, al * glatt), al)
    al[(al < 34) & m] = 0.0   # fast durchsichtige Schlieren am Rand ganz weg (sonst bleiben graue Schmierpixel unter dem Teil)
    a[..., 3] = al.astype(np.uint8)
    # verwaiste dunkle Umrisspixel (Strich der Platte an Fackelschalen und Fuessen): dunkel, tief im Bild, am transparenten Rand, zwei Durchgaenge
    for _ in range(spec.get("umriss", 0)):
        ok = a[..., 3] > 8
        rand = np.zeros_like(ok)
        rand[1:-1, 1:-1] = ~(ok[:-2, 1:-1] & ok[2:, 1:-1] & ok[1:-1, :-2] & ok[1:-1, 2:])
        dunkel = a[..., :3].max(axis=2) < 80; dunkel[:int(h * spec.get("umriss_ab", 0.8))] = False
        a[ok & rand & dunkel, 3] = 0
    return Image.fromarray(a, "RGBA")


def block_weg(im, spec):
    a = np.array(im); h, w = a.shape[:2]
    a16 = a.astype(np.int16)
    hell = R.FARBEN[spec.get("farbe", "schnee_hell")](a16) & (a[..., 3] > 8)
    y0 = int(h * spec["ab"])
    if spec.get("kante"):
        px = [p[0] * (w - 1) for p in spec["kante"]]; py = [p[1] * (h - 1) - spec.get("kante_rand", 0) for p in spec["kante"]]
        for x in range(w):
            a[int(max(0, np.interp(x, px, py))):, x, 3] = 0
        hell = hell & (a[..., 3] > 8)
    for x in range(w):
        ys = np.nonzero(hell[y0:, x])[0]
        if len(ys): a[y0 + ys[-1] + 1 + spec["zugabe"]:, x, 3] = 0
    if spec.get("entfernen"):
        m = hell.copy()
        for n in spec.get("auch", []):
            m |= R.FARBEN[n](a16) & (a[..., 3] > 8)
        m[:y0] = False
        a[m, 3] = 0
    return Image.fromarray(a, "RGBA")


# grauer Rauch ueber dem Krater (die Engine macht den Rauch selbst): helles, unbuntes Grau im oberen Drittel weg
RAUCH_WEG = {("h", "zentrum2")}


def rauch_weg(im):
    a = np.array(im); h = a.shape[0]; a16 = a.astype(np.int16)
    m = (a16[..., :3].min(axis=2) > 105) & (abs(a16[..., 0] - a16[..., 2]) < 30) & (a[..., 3] > 8); m[int(h * 0.3):] = False
    a[m, 3] = 0
    return Image.fromarray(a, "RGBA")


def teil(k, art):
    art = ROHWAHL.get((k, art), art)   # ab hier heisst art wie das Rohbild-Teil (tor2, zentrum2 ...), die Nachbereitungs-Tabellen oben sind damit verschluesselt
    name = f"{k}_{art}"
    if not os.path.exists(os.path.join(ROH, name + ".png")):
        return None, None
    im = Image.open(os.path.join(ROH, name + ".png")).convert("RGBA")
    if (k, art) in PLATTE:
        im = R.platte_weg(im, PLATTE[(k, art)])
    if (k, art) in RAUCH_WEG:
        im = rauch_weg(im)
    if (k, art) in BLOCK_WEG:
        im = block_weg(im, BLOCK_WEG[(k, art)])
    if (k, art) in SCHNEE_WEG:
        im = schnee_auslaufen(im, SCHNEE_WEG[(k, art)])
    if (k, art) in FLECK:
        im = R.fleck_weich(im, k, FLECK[(k, art)])
        if FLECK[(k, art)].get("dither"): im = dithern(im)
    im = G.bereinige(im, anteil=0.3)
    bb = im.getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox()
    im = im.crop(bb)
    if (k, art) in WEG:
        im = rechtecke_weg(im, WEG[(k, art)])
    return im, name


def baue(gebiet):
    k = GEBIETE[gebiet]
    ziel = os.path.join(AUS, gebiet); os.makedirs(ziel, exist_ok=True)
    index, quellen = {}, {}
    for art in ARTEN:
        im, roh = teil(k, art)
        if im is None: continue
        im.save(os.path.join(ziel, art + ".png"), "PNG")
        s, mitte = R.schatten(im)
        s.save(os.path.join(ziel, art + "_schatten.png"), "PNG")
        index[art] = {"w": im.width, "h": im.height, "fuss": [im.width // 2, im.height], "schatten": {"w": s.width, "h": s.height, "mitte": list(mitte)}}
        quellen[art + ".png"] = roh
    json.dump(index, open(os.path.join(ziel, "index.json"), "w"), indent=1)
    json.dump({"ansicht": "iso (isometric=true, view low top-down)", "quelle": "PixelLab pixflux (v2/create-image-pixflux), bestellt mit scripts/pixellab-zeitfahren-tor-tafel-zentrum-14-12.py, Protokoll data/generated/zeitfahren-tor-bestellung.json",
               "datum": "2026-12-14", "bau": "python3 -I scripts/baue-zeitfahren-tor-tafel-zentrum.py " + gebiet, "dateien": quellen,
               "hinweis": "freigestellt ohne Boden und Sockel; zu jedem Teil <art>_schatten.png (Anker = Fusspunkt); keine Figuren, keine Animationen"},
              open(os.path.join(ziel, "quellen.json"), "w"), indent=1, ensure_ascii=False)
    print(gebiet, "->", ziel, len(index), "Teile")


def bogen(gebiet, aus):
    ziel = os.path.join(AUS, gebiet)
    index = json.load(open(os.path.join(ziel, "index.json")))
    boden = Image.open(os.path.join(WURZEL, "public", "sprites", "welten", R.BODEN[gebiet])).convert("RGBA")
    Z = 3; W = 1500; H = max(i["h"] for i in index.values()) * Z + 80
    sc = Image.new("RGBA", (W, H), (0, 0, 0, 255))
    for y in range(0, H, boden.height):
        for x in range(0, W, boden.width): sc.paste(boden, (x, y))
    x = 30
    for n in index:
        im = Image.open(os.path.join(ziel, n + ".png")); s = Image.open(os.path.join(ziel, n + "_schatten.png"))
        im = im.resize((im.width * Z, im.height * Z), Image.NEAREST); s = s.resize((s.width * Z, s.height * Z), Image.NEAREST)
        fx, fy = x + im.width // 2, H - 40
        sc.alpha_composite(s, (fx - index[n]["schatten"]["mitte"][0] * Z, fy - index[n]["schatten"]["mitte"][1] * Z))
        sc.alpha_composite(im, (fx - im.width // 2, fy - im.height))
        x += im.width + 40
    os.makedirs(aus, exist_ok=True)
    pfad = os.path.join(aus, f"{gebiet}.jpg"); sc.convert("RGB").save(pfad, "JPEG", quality=90); print("Bogen", pfad)


if __name__ == "__main__":
    a = [x for x in sys.argv[1:] if not x.startswith("--")]
    gl = a or list(GEBIETE)
    for g in gl: baue(g)
    if "--bogen" in sys.argv:
        for g in gl: bogen(g, "/mnt/project-files/tor-tafel-zentrum")
