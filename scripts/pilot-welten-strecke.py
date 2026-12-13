#!/usr/bin/env python3
"""Beispielstrecke und Kontaktbogen je Pilot-Welt (12.12.), nur aus den abgelegten Teilen (public/sprites/welten).

    python3.13 -I scripts/pilot-welten-strecke.py <ausgabeordner> [welt ...]

Schreibt je Welt <welt>-strecke.png (20 x 12 Kacheln, 2-fach) und <welt>-kontaktbogen.png (alle Teile neben einer Figur, 2-fach).
Projektion: Zelle (x, y) -> Bildschirm ((x - y) * 24, (x + y) * 12); +x unten rechts, +y unten links. Wegmaske N=-y (oben rechts), O=+x, S=+y, W=-x.
"""
import json
import os
import random
import sys

from PIL import Image, ImageDraw

WURZEL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W = os.path.join(WURZEL, "public", "sprites", "welten")
FIG = "/home/user/Olympiade-der-Welten/public/sprites/figuren"
IDX = {e["id"]: e for e in json.load(open(os.path.join(W, "index.json")))}
BREITE, HOEHE = 20, 12
HOEHE_BLOCK = 24

HIMMEL_BG = {"orbital": ((8, 12, 24), (20, 34, 60)), "himmel": ((178, 214, 240), (244, 214, 226)), "hoelle": ((20, 8, 10), (70, 20, 14))}


def teil(i, spiegel=False):
    e = IDX[i]
    im = Image.open(os.path.join(W, e["datei"])).convert("RGBA")
    f = list(e["fuss"])
    if spiegel:
        im = im.transpose(Image.FLIP_LEFT_RIGHT)
        f[0] = im.width - f[0]
    return im, f


def figur(slug, richtung):
    im = Image.open(os.path.join(FIG, slug, richtung + ".png")).convert("RGBA")
    px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            if px[x, y][3] < 128:
                px[x, y] = (0, 0, 0, 0)
    return im, [40, 65]


def zentrum(x, y, ox, oy):
    return ox + (x - y) * 24, oy + (x + y) * 12


# Strecke (Zellen in Laufrichtung): Start links unten, Rampe hinauf, Plattform, Rampe hinunter, Steg ueber die Gefahrenflaeche, Ziel rechts
WEG = [(2, 10), (3, 10), (4, 10), (5, 10), (6, 10), (6, 9), (6, 8), (6, 7), (6, 6), (6, 5),
       (6, 4), (6, 3), (7, 3), (8, 3), (9, 3),
       (10, 3), (11, 3), (12, 3), (13, 3), (13, 4), (13, 5), (13, 6),
       (14, 6), (15, 6), (16, 6), (17, 6), (18, 6)]
PLATTFORM = [(6, 4), (6, 3), (7, 3), (8, 3), (7, 4), (8, 4)]
RAMPE_SPIEGEL = (6, 5)   # steigt nach hinten rechts (-y)
RAMPE = (9, 3)           # steigt nach hinten links (-x)
STEG = (15, 6)
ZEHR = [(8, 7), (9, 7), (10, 7), (8, 8), (9, 8), (10, 8), (9, 9), (10, 9), (11, 8)]
GEFAHR = [(14, 5), (15, 5), (16, 5), (14, 7), (15, 7), (16, 7), (15, 6), (15, 8), (14, 8), (16, 8)]


def maske(zelle, menge):
    x, y = zelle
    m = 0
    for bit, (dx, dy) in ((1, (0, -1)), (2, (1, 0)), (4, (0, 1)), (8, (-1, 0))):
        if (x + dx, y + dy) in menge:
            m |= bit
    return m


PLAN = {
    "orbital": dict(
        boden=("gitterdeck", "hullplatte", "magnetplatte", "leck"), umland=0, zehr=2, gefahr=3, platz=1,
        hind=[("trugwand_fest", (4, 10)), ("trugwand_trug", (4, 9)), ("sperrblock", (6, 7)), ("laserraster", (11, 3))],
        deko=[("schleuse", (1, 5)), ("leitungen", (9, 11)), ("warnlampe", (3, 7)), ("fenster", (12, 0)), ("kryotank", (4, 3)), ("antenne", (16, 1)),
              ("hydrokultur", (10, 5)), ("frachtgreifer", (19, 8)), ("warnlampe", (14, 3))],
        publikum=[("zuschauer_a", (15, 10)), ("zuschauer_b", (10, 10))], oben=[("leitungen", (7, 3))]),
    "himmel": dict(
        boden=("marmor", "wolke", "glas", None), ruhig=(1, 3), umland=0, zehr=1, gefahr=2, platz=0,
        hind=[("trugwand_fest", (4, 10)), ("trugwand_trug", (4, 9)), ("sperrblock", (6, 7)), ("lichtschranke", (11, 3))],
        deko=[("saeule", (1, 5)), ("glocke", (9, 11)), ("wolkenrand", (3, 7)), ("engelsstatue", (12, 1)), ("lichtbrunnen", (4, 3)), ("harfe", (16, 1)),
              ("waage", (10, 5)), ("urteilstafel", (19, 8)), ("saeule", (14, 3))],
        publikum=[("zuschauer_a", (15, 10)), ("zuschauer_b", (10, 10))], oben=[("waage", (7, 3))]),
    "hoelle": dict(
        boden=("asche", "basalt", "aschedune", "lava"), umland=0, zehr=2, gefahr=3, platz=1,
        hind=[("trugwand_fest", (4, 10)), ("trugwand_trug", (4, 9)), ("sperrblock", (6, 7)), ("flammenduese", (11, 3))],
        deko=[("schaedelpfeiler", (1, 5)), ("ketten", (9, 11)), ("feuerkessel", (3, 7)), ("lavafall", (12, 0)), ("knochenhaufen", (4, 3)), ("daemonenstatue", (16, 1)),
              ("kaefig", (10, 5)), ("schwefelquelle", (19, 8)), ("feuerkessel", (14, 3))],
        publikum=[("zuschauer_a", (15, 10)), ("zuschauer_b", (10, 10))], oben=[("schaedelpfeiler", (7, 3))]),
}


def strecke(welt, ziel):
    pl = PLAN[welt]
    rnd = random.Random(welt)
    ox, oy = (HOEHE) * 24 + 40, 150
    B = (BREITE + HOEHE) * 24 + 80
    H = (BREITE + HOEHE) * 12 + 150 + 60
    c0, c1 = HIMMEL_BG[welt]
    img = Image.new("RGBA", (B, H), c0 + (255,))
    d = ImageDraw.Draw(img)
    for yy in range(H):
        t = yy / H
        d.line([(0, yy), (B, yy)], fill=tuple(int(c0[k] + (c1[k] - c0[k]) * t) for k in range(3)) + (255,))
    if welt == "orbital":
        for _ in range(160):
            d.point((rnd.randrange(B), rnd.randrange(H)), fill=(220, 230, 255, 255))
    weg = set(WEG)
    gesetzt = set()  # Zellen mit Weg-/Hoehenteil
    elemente = []  # (tiefe, reihenfolge, bild, x, y)

    def lege(im, f, x, y, dy=0, ebene=1):
        cx, cy = zentrum(x, y, ox, oy)
        elemente.append(((x + y), ebene, y, im, cx - f[0], cy - f[1] + dy))

    # Boden (flach)
    for y in range(HOEHE):
        for x in range(BREITE):
            if (x, y) in GEFAHR and (x, y) != STEG:
                typ, v = pl["boden"][pl["gefahr"]], rnd.randrange(4)
            elif (x, y) in GEFAHR:
                typ, v = pl["boden"][pl["gefahr"]], 0
            elif (x, y) in ZEHR:
                typ, v = pl["boden"][pl["zehr"]], rnd.randrange(4)
            else:
                typ, v = pl["boden"][pl["umland"]], rnd.choice(pl.get("ruhig", range(4)))
                if rnd.random() < 0.08:
                    typ = pl["boden"][pl["platz"]]
            im, f = teil(f"{welt}/boden-{typ}-{v}")
            lege(im, f, x, y, ebene=0)
    # Weg (Autotiles); Plattform und Rampen als Hoehenteile
    hoch = set(PLATTFORM) | {RAMPE, RAMPE_SPIEGEL}
    wegteile = {e["maske"]: e for e in IDX.values() if e["welt"] == welt and e["typ"] == "weg" and e["maske"] is not None}
    wegvar = {}
    for e in IDX.values():
        if e["welt"] == welt and e["typ"] == "weg" and e["maske"] is not None:
            wegvar.setdefault(e["maske"], []).append(e["id"])
    for z in WEG:
        if z in hoch:
            continue
        m = maske(z, weg)
        if z == STEG:
            continue
        i = rnd.choice(wegvar.get(m, wegvar[15]))
        im, f = teil(i)
        lege(im, f, z[0], z[1], ebene=1)
    # Plattform (Bloecke), Rampen
    for z in PLATTFORM:
        im, f = teil(f"{welt}/block")
        lege(im, f, z[0], z[1], ebene=2)
    im, f = teil(f"{welt}/rampe", spiegel=True)
    lege(im, f, *RAMPE_SPIEGEL, ebene=2)
    im, f = teil(f"{welt}/rampe")
    lege(im, f, *RAMPE, ebene=2)
    # Steg
    im, f = teil(f"{welt}/schmalsteg", spiegel=True)
    lege(im, f, *STEG, ebene=2)
    # Hindernisse
    for n, z in pl["hind"]:
        im, f = teil(f"{welt}/{n}")
        lege(im, f, *z, ebene=3)
    # Deko (auf der Plattform: um die Blockhoehe angehoben)
    for n, z in pl["deko"]:
        im, f = teil(f"{welt}/{n}")
        lege(im, f, *z, ebene=3)
    for n, z in pl["oben"]:
        im, f = teil(f"{welt}/{n}")
        lege(im, f, *z, dy=-HOEHE_BLOCK, ebene=4)
    for n, z in pl["publikum"]:
        im, f = teil(f"{welt}/{n}")
        lege(im, f, *z, ebene=3)
    # Liga-Schicht
    liga = [("startrampe", (2, 10), 0), ("zeitmessbogen", (17, 6), 0), ("zwischenzeit_tafel", (12, 4), 0), ("banner", (16, 5), 0), ("banner", (16, 7), 0),
            ("drohne", (5, 8), -34), ("weltentor", (1, 9), 0), ("absperrung", (1, 11), 0), ("absperrung", (3, 11), 0), ("absperrung", (5, 11), 0)]
    for n, z, dy in liga:
        im, f = teil(f"liga/{n}", spiegel=(n == "absperrung"))
        lege(im, f, *z, dy=dy, ebene=5 if n != "drohne" else 9)
    # Figuren
    for slug, richt, z, dy in (("abu-t", "south", (3, 10), 0), ("arabelle-stormtide", "east", (9, 3), -HOEHE_BLOCK // 2)):
        im, f = figur(slug, richt)
        lege(im, f, *z, dy=dy, ebene=8)
    elemente.sort(key=lambda t: (t[1] == 0 and -1 or 0, t[0] if t[1] else -1, t[1], t[2]))
    # Reihenfolge: Boden zuerst, dann nach Tiefe, Ebene, y
    boden = [e for e in elemente if e[1] == 0]
    rest = sorted([e for e in elemente if e[1] != 0], key=lambda t: (t[0], t[1] if t[1] in (1,) else 2, t[2]))
    for e in boden + rest:
        img.alpha_composite(e[3], (e[4], e[5]))
    # Zuschnitt auf den Inhalt der Karte (Raute der Zellen plus Hoehe der Teile)
    x0, y0 = ox - HOEHE * 24 - 40, oy - 150 + 20
    img = img.crop((max(0, x0), max(0, y0), min(B, x0 + (BREITE + HOEHE) * 24 + 80), min(H, y0 + (BREITE + HOEHE) * 12 + 190)))
    B, H = img.size
    img = img.resize((B * 2, H * 2), Image.NEAREST)
    img.convert("RGB").save(os.path.join(ziel, f"{welt}-strecke.png"))
    print(welt, "Strecke", img.size)


def bogen(welt, ziel):
    teile = [e for e in IDX.values() if e["welt"] in (welt, "liga") and e["typ"] not in ("boden", "weg")]
    boden = [e for e in IDX.values() if e["welt"] == welt and e["typ"] in ("boden",)]
    weg = [e for e in IDX.values() if e["welt"] == welt and e["typ"] == "weg"]
    f = 2
    spalten = 1800
    cells = [(e["id"], Image.open(os.path.join(W, e["datei"])).convert("RGBA")) for e in teile]
    fig, _ = figur("abu-t", "south")
    fig2, _ = figur("arabelle-stormtide", "east")
    bg = (62, 66, 74, 255)
    zeilen = []
    cur, w = [], 0
    for n, im in cells:
        bw = im.width * f + 16
        if w + bw > spalten:
            zeilen.append(cur); cur, w = [], 0
        cur.append((n, im)); w += bw
    zeilen.append(cur)
    # Boden-/Wegkacheln als eigene Zeilen
    def zeile_aus(lst, ft=2):
        return [(e["id"].split("/")[1], Image.open(os.path.join(W, e["datei"])).convert("RGBA")) for e in lst]
    zeilen_boden = [zeile_aus(boden)]
    zeilen_weg = [zeile_aus(weg[:9]), zeile_aus(weg[9:])]
    alle = [("figuren", [("abu-t (Massstab)", fig), ("arabelle-stormtide", fig2)])] + [("teile", z) for z in zeilen] + [("boden", z) for z in zeilen_boden] + [("weg", z) for z in zeilen_weg]
    Hges = 0
    hs = []
    for art, z in alle:
        h = max(im.height * f for _, im in z) + 20
        hs.append(h); Hges += h
    img = Image.new("RGBA", (spalten, Hges + 10), bg)
    d = ImageDraw.Draw(img)
    y = 5
    for (art, z), h in zip(alle, hs):
        x = 8
        for n, im in z:
            img.alpha_composite(im.resize((im.width * f, im.height * f), Image.NEAREST), (x, y + 16))
            d.text((x, y), n.split("/")[-1][:22], fill=(255, 255, 255, 255))
            x += im.width * f + 16
        y += h
    img.convert("RGB").save(os.path.join(ziel, f"{welt}-kontaktbogen.png"))
    print(welt, "Bogen", img.size)


if __name__ == "__main__":
    ziel = sys.argv[1]
    os.makedirs(ziel, exist_ok=True)
    for w in (sys.argv[2:] or ["orbital", "himmel", "hoelle"]):
        strecke(w, ziel)
        bogen(w, ziel)
