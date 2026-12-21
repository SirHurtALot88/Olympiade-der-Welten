#!/usr/bin/env python3
"""Zeitfahren-Zuschauer in Iso-Blickrichtungen (21.12.): aus den PixelLab-Rohbildern (data/generated/zeitfahren-zuschauer-roh/) die Spielbilder unter
public/sprites/welten/zf-zuschauer/<gebiet>/ bauen. Deterministisch, ohne Netz.

    python3 -I scripts/baue-zeitfahren-zuschauer.py [frostpass ...]
    python3 -I scripts/baue-zeitfahren-zuschauer.py --bogen    # Kontaktbogen nach /mnt/project-files/abnahme/zeitfahren-zuschauer-21-12/

Je Gebiet zwei erzeugte Ansichten: so (blickt nach unten rechts, Sueden-Osten) und no (blickt nach oben rechts, Norden-Osten). Die beiden anderen Blickrichtungen
(SW, NW) spiegelt der Setzer zur Laufzeit (arena-engine/61-09, Eigenschaft spiegel). Die Schneeplatte unter den Figuren wird ueber ihre Palette weggeschnitten
(Flut von aussen, nur Platten-Farben), kleine Reste entfallen. Zu jeder Ansicht ein weicher Bodenschatten (Anker = Mitte unten), index.json, quellen.json.
"""
import importlib.util, json, os, sys
from collections import deque
import numpy as np
from PIL import Image

WURZEL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ROH = os.path.join(WURZEL, "data", "generated", "zeitfahren-zuschauer-roh")
AUS = os.path.join(WURZEL, "public", "sprites", "welten", "zf-zuschauer")
spec = importlib.util.spec_from_file_location("req", os.path.join(WURZEL, "scripts", "baue-zeitfahren-requisiten.py"))
R = importlib.util.module_from_spec(spec); spec.loader.exec_module(R)

# Rohname und Zuschnitt je Gebiet und Ansicht. Zuschnitt: pal = Farben der Platte (aus dem Rohbild abgelesen), flut = von aussen wegfluten (sonst ueberall ab palY entfernen),
# cut = Liste (x0, x1, y): ab dieser Zeile faellt alles in den Spalten x0 bis x1 weg (Fusslinie je Figur; die Plattenfarbe gleicht oft der Kleidung, dann geht nur geometrisch)
GEBIETE = {
    "frostpass": {
        "so": ("f_zusch_so", dict(flut=True, palY=30, pal=[(226, 242, 253), (185, 213, 238), (126, 159, 208), (122, 154, 204), (115, 149, 199), (139, 172, 214)])),
        "no": ("f_zusch_no", dict(flut=True, pal=[(229, 245, 250), (158, 195, 231), (80, 110, 134), (85, 116, 139)])),
    },
    "wuestenpfad": {
        "so": ("w_zusch_so", dict(pal=[(231, 180, 112), (190, 140, 86)], palY=29, tol=14, cut=[(0, 96, 38), (0, 33, 30), (66, 96, 30)])),
        "no": ("w_zusch_no", dict(cut=[(0, 31, 30), (31, 41, 42), (41, 54, 51), (54, 67, 45), (67, 96, 30)])),
    },
    "hoellenschlund": {
        "so": ("h_zusch_so2", dict(pal=[(79, 72, 95), (31, 25, 55), (46, 40, 68)], palY=34, tol=5, cut=[(0, 22, 34), (22, 40, 47), (40, 58, 40), (58, 80, 47), (80, 96, 34)])),
        "no": ("h_zusch_no", dict(pal=[(59, 58, 60), (64, 63, 65), (94, 93, 93)], palY=30, tol=6, cut=[(0, 27, 34), (27, 40, 39), (40, 56, 38), (56, 75, 41), (75, 96, 34)])),
    },
    "moorwald": {
        "so": ("m_zusch_so", dict(flut=True, pal=[(88, 135, 80), (59, 96, 54), (64, 107, 60), (41, 70, 36), (47, 79, 42), (152, 185, 93), (194, 246, 93), (74, 118, 70)], cut=[(0, 96, 51)])),
        "no": ("m_zusch_no", dict(pal=[(65, 158, 69), (104, 222, 89), (56, 95, 56), (36, 73, 35), (70, 148, 71), (56, 122, 63)], palY=34, tol=6, cut=[(0, 38, 47), (38, 58, 51), (58, 96, 48)])),
    },
}
YMIN = 40   # die Platte liegt im unteren Drittel; weiter oben wird nie etwas weggeschnitten (Muetzen sind weiss)


def platte_weg(a, pal, tol=7, flut=True, palY=YMIN):
    h, w = a.shape[:2]; op = a[..., 3] > 8
    pm = np.zeros((h, w), bool)
    for c in pal:
        pm |= np.abs(a[..., :3].astype(int) - np.array(c)).max(axis=2) <= tol
    pm &= op
    seen = ~op; q = deque(zip(*np.nonzero(seen)))
    while q:
        y, x = q.popleft()
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                yy, xx = y + dy, x + dx
                if 0 <= yy < h and 0 <= xx < w and not seen[yy, xx] and pm[yy, xx] and yy >= palY:
                    seen[yy, xx] = True; q.append((yy, xx))
    b = a.copy()
    if not flut:   # ohne Flut: jeder Bildpunkt dieser Farben ab palY faellt weg
        pm[:palY] = False; b[pm, 3] = 0; return b
    b[seen & op, 3] = 0
    # Reste: Platten-Farben, die von der Flut nicht erreicht wurden (Kantenfarben dazwischen): kleine Gruppen dieser Farben in der unteren Haelfte entfallen
    rest = pm & ~seen; rest[:palY] = False; lab = np.zeros((h, w), bool)
    for y, x in zip(*np.nonzero(rest)):
        if lab[y, x]: continue
        grp = [(y, x)]; lab[y, x] = True; i = 0
        while i < len(grp):
            cy, cx = grp[i]; i += 1
            for dy in (-1, 0, 1):
                for dx in (-1, 0, 1):
                    yy, xx = cy + dy, cx + dx
                    if 0 <= yy < h and 0 <= xx < w and rest[yy, xx] and not lab[yy, xx]:
                        lab[yy, xx] = True; grp.append((yy, xx))
        if len(grp) < 30:
            for yy, xx in grp: b[yy, xx, 3] = 0
    return b


def reste_weg(a, mini=40):
    """Kleine abgesprengte Inseln (Plattenreste) entfernen; die Figuren sind eine grosse Insel (8er-Nachbarschaft)."""
    h, w = a.shape[:2]; op = a[..., 3] > 8; lab = np.zeros((h, w), np.int32); n = 0; groessen = {}
    for y in range(h):
        for x in range(w):
            if op[y, x] and not lab[y, x]:
                n += 1; lab[y, x] = n; q = deque([(y, x)]); c = 0
                while q:
                    cy, cx = q.popleft(); c += 1
                    for dy in (-1, 0, 1):
                        for dx in (-1, 0, 1):
                            yy, xx = cy + dy, cx + dx
                            if 0 <= yy < h and 0 <= xx < w and op[yy, xx] and not lab[yy, xx]:
                                lab[yy, xx] = n; q.append((yy, xx))
                groessen[n] = c
    b = a.copy()
    for k, c in groessen.items():
        if c < mini: b[lab == k, 3] = 0
    return b


def baue(gebiet):
    ziel = os.path.join(AUS, gebiet); os.makedirs(ziel, exist_ok=True)
    index, quellen = {}, {}
    for ans, (roh, sp) in GEBIETE[gebiet].items():
        a = np.array(Image.open(os.path.join(ROH, roh + ".png")).convert("RGBA"))
        for x0, x1, y in sp.get("cut", []): a[y:, x0:x1, 3] = 0
        if sp.get("pal"): a = platte_weg(a, sp["pal"], sp.get("tol", 7), sp.get("flut", False), sp.get("palY", YMIN))
        im = Image.fromarray(reste_weg(a), "RGBA")
        im = im.crop(im.getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox())
        n = "zuschauer_" + ans
        im.save(os.path.join(ziel, n + ".png"), "PNG")
        s, mitte = R.schatten(im)
        s.save(os.path.join(ziel, n + "_schatten.png"), "PNG")
        index[n] = {"w": im.width, "h": im.height, "fuss": [im.width // 2, im.height], "schatten": {"w": s.width, "h": s.height, "mitte": list(mitte)}}
        quellen[n + ".png"] = roh
    json.dump(index, open(os.path.join(ziel, "index.json"), "w"), indent=1)
    json.dump({"ansicht": "iso (isometric=true, view low top-down), je Gebiet so und no; sw und nw durch Spiegeln im Setzer",
               "quelle": "PixelLab pixflux (v2/create-image-pixflux), bestellt mit scripts/pixellab-zuschauer-ansichten-21-12.py, Protokoll data/generated/zeitfahren-zuschauer-bestellung.json",
               "datum": "2026-12-21", "bau": "python3 -I scripts/baue-zeitfahren-zuschauer.py " + gebiet, "dateien": quellen},
              open(os.path.join(ziel, "quellen.json"), "w"), indent=1, ensure_ascii=False)
    print(gebiet, "->", ziel, len(index), "Ansichten")


BODEN = R.BODEN


def bogen(gebiet, aus):
    ziel = os.path.join(AUS, gebiet); index = json.load(open(os.path.join(ziel, "index.json")))
    boden = Image.open(os.path.join(WURZEL, "public", "sprites", "welten", BODEN[gebiet])).convert("RGBA")
    Z = 3; W, H = 4 * 140 * Z // 2 + 60, 120 * Z
    sc = Image.new("RGBA", (W, H), (0, 0, 0, 255))
    for y in range(0, H, boden.height):
        for x in range(0, W, boden.width): sc.paste(boden, (x, y))
    # vier Ansichten: SO, SW (gespiegelt), NO, NW (gespiegelt)
    x = 30
    for n, sp in (("zuschauer_so", False), ("zuschauer_so", True), ("zuschauer_no", False), ("zuschauer_no", True)):
        im = Image.open(os.path.join(ziel, n + ".png")); s = Image.open(os.path.join(ziel, n + "_schatten.png"))
        if sp: im = im.transpose(Image.FLIP_LEFT_RIGHT); s = s.transpose(Image.FLIP_LEFT_RIGHT)
        im = im.resize((im.width * Z, im.height * Z), Image.NEAREST); s = s.resize((s.width * Z, s.height * Z), Image.NEAREST)
        fx, fy = x + im.width // 2, H - 30
        mx = index[n]["schatten"]["mitte"][0] * Z
        sc.alpha_composite(s, (fx - (s.width - mx if sp else mx), fy - index[n]["schatten"]["mitte"][1] * Z))
        sc.alpha_composite(im, (fx - im.width // 2, fy - im.height)); x += im.width + 30
    os.makedirs(aus, exist_ok=True)
    sc.convert("RGB").save(os.path.join(aus, f"zuschauer-{gebiet}.jpg"), "JPEG", quality=90)


if __name__ == "__main__":
    a = [x for x in sys.argv[1:] if not x.startswith("--")]
    for g in (a or list(GEBIETE)): baue(g)
    if "--bogen" in sys.argv:
        for g in (a or list(GEBIETE)): bogen(g, "/mnt/project-files/abnahme/zeitfahren-zuschauer-21-12")
