#!/usr/bin/env python3
"""Strecken-Assets (14.12.): breites Start-/Ziel-Tor je Gebiet aus den PixelLab-Rohbildern (data/generated/strecken-assets-probe-roh/<k>_tor_breit.png) in Bausteine
zerlegen. Deterministisch, ohne Netz. Beläge sind nicht Teil davon (nicht freigegeben).

    python3 -I scripts/baue-strecken-assets-probe.py [gebiet ...] [--bogen]
    --bogen: Kontaktbogen auf dem echten Boden nach /mnt/project-files/strecken-assets-probe/ (Tor mit 6 Figuren-Platzhaltern, Tore fuer 2/3/4/8 Spuren)

Ausgabe public/sprites/welten/zf-strecken/<gebiet>/: tor_links.png, tor_tuch.png, tor_mitte.png, tor_rechts.png, index.json (Zusammenbau-Regel, Tuchflaeche), quellen.json.
Zusammenbau: tor_zusammen(gebiet, spuren): links | k1 Mittelstuecke | Tuchzone | k2 Mittelstuecke | rechts, Tuch ungefaehr mittig. Die Mittelstuecke sind Balkenstuecke der Breite
P, um (P, P/2) in der Iso-Schraege (2:1) versetzt; der Balken ist an der Schnittstelle glatt (Stein/Holz ohne Muster), die Naht faellt nicht auf.
"""
import importlib.util, json, os, sys
import numpy as np
from PIL import Image, ImageDraw

WURZEL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ROH = os.path.join(WURZEL, "data", "generated", "strecken-assets-probe-roh")
AUS = os.path.join(WURZEL, "public", "sprites", "welten", "zf-strecken")
spec = importlib.util.spec_from_file_location("req", os.path.join(WURZEL, "scripts", "baue-zeitfahren-requisiten.py"))
R = importlib.util.module_from_spec(spec); spec.loader.exec_module(R)
G = R.G

LANE = 36                    # Bildpunkte je Spur (horizontale Projektion), Concept: 6 Spuren = 216
FIG_H, FIG_B = 82, 22        # Normalfigur (Groesse 5) in Bildpunkten laut Concept, Riese 2x
TEAM = [(214, 64, 64), (64, 110, 214), (230, 190, 50), (70, 170, 90), (170, 90, 200), (235, 235, 235)]
# Je Gebiet (nach Sichtung der Rohbilder gesetzt): Rohbild, Schnitt, Fuesse (Fussmitte der Pfeiler), Pfeilerhalbbreite entlang der Achse, Durchgang w0 (Abstand der Innenkanten),
# x_l/x_r = Spalten des Mittelstuecks (reiner Balken, Breite P = x_r - x_l, gerade), x_b0/x_b1 = Tuchzone, balken_y = Zeilen des Balkens in den Spalten x_l bis x_r,
# platte = Schneeplatte unter dem Tor wegnehmen (ab Zeile), tuch = Tuchflaeche in Bildpunkten der Tuchzone (fuer Schrift/Teamfarbe der Engine)
GEBIETE = {
    "frostpass": dict(roh="f_tor_breit", boden="zf-frostpass/boden.png", x_l=188, x_r=208, x_b0=128, x_b1=188, balken_y=(40, 150), tuch_ende=198,
                      fuss_l=(100, 205), fuss_r=(242, 275), halb=36, w0=80, platte=185, tuch=dict(x0=3, x1=58, oben_links=66, neigung=0.5, unten=192)),
    "wuestenpfad": dict(roh="w_tor_breit", boden="zf-wuestenpfad/boden.png", x_l=194, x_r=206, x_b0=112, x_b1=192, balken_y=(86, 132), tuch_ende=None,
                        fuss_l=(80, 295), fuss_r=(247, 378), halb=40, w0=85, platte=None, splitter=(0, 13, 140), oben_weg=(0, 9, 56), tuch=dict(x0=3, x1=78, oben_links=57, neigung=0.5, unten=190)),
}


def smooth(t):
    t = np.clip(t, 0.0, 1.0)
    return t * t * (3 - 2 * t)


def platte_weg(im, ab, breite=9):
    """Schneeplatte unter dem Tor (helles Weiss, blauer Rand) fliegt raus: je Bildpunkt zaehlt der Abstand zum naechsten Stein/Metall/Flamme; nah am Pfeilerfuss bleibt
    eine weich auslaufende Schneewehe, weiter weg wird alles durchsichtig; verwaiste Umrissreste fallen in bereinige weg."""
    a = np.array(im); h, w = a.shape[:2]
    a16 = a.astype(np.int16)
    deckt = a[..., 3] > 8
    boden = np.zeros((h, w), bool); boden[ab:] = True
    platte = deckt & boden & (((a16[..., :3].min(axis=2) > 150) & (a16[..., 2] >= a16[..., 0])) | (a16[..., 2] > a16[..., 0] + 50))
    stein = deckt & ~platte
    stein[:ab - 12] = False
    d = np.full((h, w), breite + 1, np.int32); cur = stein.copy(); d[cur] = 0
    for i in range(1, breite + 1):
        cur = cur | np.roll(cur, 1, 0) | np.roll(cur, -1, 0) | np.roll(cur, 1, 1) | np.roll(cur, -1, 1)
        d[cur & (d > i)] = i
    f = 1.0 - smooth((d - 1) / float(breite))
    al = a[..., 3].astype(np.float32)
    al = np.where(platte, al * f, al)
    al[(al < 40) & platte] = 0
    a[..., 3] = al.astype(np.uint8)
    return G.bereinige(Image.fromarray(a, "RGBA"), anteil=0.02)


def tor_roh(g):
    c = GEBIETE[g]
    im = Image.open(os.path.join(ROH, c["roh"] + ".png")).convert("RGBA")
    return platte_weg(im, c["platte"]) if c["platte"] else G.bereinige(im, anteil=0.02)


def tuch_zone(im, c):
    """Tuchzone zuschneiden. 'splitter' (x0, x1, ab_zeile): der Pfeilerfuss reicht ueber die Schnittlinie in die Tuchzone, dort alles unter dem Tuch (nicht tuerkis) wegnehmen,
    sonst steht der Fuss bei breiteren Toren als loser Balken unter dem Tuch."""
    t = im.crop((c["x_b0"], 0, c["x_b1"], c["tuch_ende"] or im.height))
    if c.get("splitter"):
        a = np.array(t); x0, x1, ab = c["splitter"]
        tuerkis = (a[..., 1] > 140) & (a[..., 2] > 120) & (a[..., 0] < 130)
        sl = np.zeros(a.shape[:2], bool); sl[ab:, x0:x1] = True
        a[sl & ~tuerkis, 3] = 0
        sand = (a[..., 0] > 150) & (a[..., 1] > 110) & (a[..., 0] > a[..., 2].astype(np.int16) + 40)   # Sandstein der Pfeilerkappe (hell), Holzbalken ist dunkler
        sa = np.zeros(a.shape[:2], bool); sa[:, x0:x1] = True
        a[sa & sand, 3] = 0
        if c.get("oben_weg"):   # Balkenende hinter der Pfeilerkappe (ragt ueber die Tuchecke), nur dort sinnvoll
            ox0, ox1, oz = c["oben_weg"]; a[:oz, ox0:ox1, 3] = 0
        t = Image.fromarray(a, "RGBA")
    return t


def bausteine(g):
    c = GEBIETE[g]; im = tor_roh(g); w, h = im.size
    return (im.crop((0, 0, c["x_b0"], h)),
            tuch_zone(im, c),
            im.crop((c["x_l"], c["balken_y"][0], c["x_r"], c["balken_y"][1])),
            im.crop((c["x_r"], 0, w, h)))


def tor_zusammen(g, spuren):
    """links | k1 Mittelstuecke | Tuchzone | k2 Mittelstuecke | rechts. Rueckgabe (Bild, k, (Abschnitt x, y) des Zuschnitts gegenueber dem Zusammenbau-Ursprung)."""
    c = GEBIETE[g]; links, tuch, mitte, rechts = bausteine(g)
    P = c["x_r"] - c["x_l"]; DY = P // 2
    k = max(1, 1 + round((LANE * spuren - c["w0"]) / P)); k1 = k // 2; k2 = k - k1
    W = c["x_b0"] + tuch.width + rechts.width + k * P
    H = rechts.height + k * DY + 4
    out = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    out.alpha_composite(links, (0, 0))
    for i in range(k1):
        out.alpha_composite(mitte, (c["x_b0"] + i * P, c["balken_y"][0] + (c["x_b0"] - c["x_l"]) // 2 + i * DY))
    out.alpha_composite(tuch, (c["x_b0"] + k1 * P, k1 * DY))
    for j in range(k2):
        out.alpha_composite(mitte, (c["x_b1"] + k1 * P + j * P, c["balken_y"][0] + (c["x_b1"] - c["x_l"]) // 2 + (k1 + j) * DY))
    out.alpha_composite(rechts, (c["x_r"] + (k - 1) * P, (k - 1) * DY))
    bb = out.getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox()
    return out.crop(bb), k, (bb[0], bb[1])


# ---------- Kontaktbogen ----------
def figur(d, fx, fy, hoehe, farbe, aussen=False):
    """Platzhalter: Koerper (abgerundetes Rechteck) und Kopf, Fusspunkt (fx, fy)."""
    b = int(hoehe * FIG_B / FIG_H); kopf = int(hoehe * 0.2)
    kw = (0, 0, 0, 255) if not aussen else (255, 255, 255, 230)
    f = farbe + (255,) if not aussen else (0, 0, 0, 0)
    d.rounded_rectangle([fx - b // 2, fy - int(hoehe * 0.78), fx + b // 2, fy], radius=max(2, b // 5), fill=f, outline=kw)
    d.ellipse([fx - kopf // 2 - 1, fy - hoehe, fx + kopf // 2 + 1, fy - hoehe + kopf + 2], fill=f, outline=kw)


def tor_mit_figuren(g, spuren, figuren=True, riese=True):
    c = GEBIETE[g]; P = c["x_r"] - c["x_l"]
    img, k, (ox, oy) = tor_zusammen(g, spuren)
    fl = (c["fuss_l"][0] - ox, c["fuss_l"][1] - oy); fr = (c["fuss_r"][0] + (k - 1) * P - ox, c["fuss_r"][1] + (k - 1) * (P // 2) - oy)
    ex, ey = fr[0] - fl[0], fr[1] - fl[1]; n = (ex * ex + ey * ey) ** 0.5; ux, uy = ex / n, ey / n
    a0 = (fl[0] + ux * c["halb"], fl[1] + uy * c["halb"]); a1 = (fr[0] - ux * c["halb"], fr[1] - uy * c["halb"])
    szene = Image.new("RGBA", (img.width, img.height + 40), (0, 0, 0, 0)); szene.alpha_composite(img, (0, 40))
    d = ImageDraw.Draw(szene)
    pos = [(a0[0] + (a1[0] - a0[0]) * (i + 0.5) / spuren, a0[1] + (a1[1] - a0[1]) * (i + 0.5) / spuren + 40) for i in range(spuren)]
    if riese:   # Riese (Groesse 9 bis 10, doppelt so gross) als Umriss in der dritten Spur: zeigt die Durchfahrtshoehe
        p = pos[min(2, spuren - 1)]; figur(d, int(p[0]), int(p[1]) + 10, FIG_H * 2, (0, 0, 0), aussen=True)
    if figuren:
        for i, (x, y) in enumerate(pos): figur(d, int(x), int(y), FIG_H, TEAM[i % 6])
    return szene


def kachel(boden, w, h):
    sc = Image.new("RGBA", (w, h))
    for y in range(0, h, boden.height):
        for x in range(0, w, boden.width): sc.paste(boden, (x, y))
    return sc


def bogen(g, aus):
    os.makedirs(aus, exist_ok=True)
    boden = Image.open(os.path.join(WURZEL, "public", "sprites", "welten", GEBIETE[g]["boden"])).convert("RGBA")
    t6 = tor_mit_figuren(g, 6)
    sc = kachel(boden, t6.width + 60, t6.height + 60); sc.alpha_composite(t6, (30, 30))
    sc.resize((sc.width * 2, sc.height * 2), Image.NEAREST).convert("RGB").save(os.path.join(aus, f"{g}-tor-6-spuren-figuren.jpg"), "JPEG", quality=90)
    teile = [tor_mit_figuren(g, n, figuren=True, riese=False) for n in (2, 3, 4, 8)]
    W = sum(t.width for t in teile) + 40 * (len(teile) + 1); H = max(t.height for t in teile) + 60
    sc = kachel(boden, W, H); x = 40
    for t in teile: sc.alpha_composite(t, (x, 30)); x += t.width + 40
    sc.convert("RGB").save(os.path.join(aus, f"{g}-tor-2-3-4-8-spuren.jpg"), "JPEG", quality=90)
    print("Bogen", g, "->", aus)


def baue(g):
    c = GEBIETE[g]; ziel = os.path.join(AUS, g); os.makedirs(ziel, exist_ok=True)
    l, t, m, r = bausteine(g)
    for n, b in (("links", l), ("tuch", t), ("mitte", m), ("rechts", r)): b.save(os.path.join(ziel, f"tor_{n}.png"))
    P = c["x_r"] - c["x_l"]
    index = {"tor": {"links": list(l.size), "tuch": list(t.size), "mitte": list(m.size), "rechts": list(r.size), "tuch_flaeche": c["tuch"],
                     "regel": {"x_b0": c["x_b0"], "x_b1": c["x_b1"], "x_l": c["x_l"], "x_r": c["x_r"], "periode_dx": P, "periode_dy": P // 2, "balken_y": list(c["balken_y"]),
                               "spur_px": LANE, "durchgang_w0": c["w0"], "fuss_links": list(c["fuss_l"]), "fuss_rechts": list(c["fuss_r"]), "pfeiler_halb": c["halb"],
                               "text": "k = max(1, 1 + round((spur_px*spuren - w0) / dx)), k1 = k // 2, k2 = k - k1. Zusammenbau: links bei (0,0); Mittelstueck i < k1 bei (x_b0 + i*dx, balken_y0 + (x_b0 - x_l)/2 + i*dy); "
                                       "Tuchzone bei (x_b0 + k1*dx, k1*dy); Mittelstueck j < k2 bei (x_b1 + (k1+j)*dx, balken_y0 + (x_b1 - x_l)/2 + (k1+j)*dy); rechts bei (x_r + (k-1)*dx, (k-1)*dy). "
                                       "Reihenfolge links, Mitte, Tuch, Mitte, rechts (rechts zuletzt). Referenz: tor_zusammen() in scripts/baue-strecken-assets-probe.py"}}}
    json.dump(index, open(os.path.join(ziel, "index.json"), "w"), indent=1)
    json.dump({"quelle": "PixelLab v2/create-image-pixflux, bestellt mit scripts/pixellab-strecken-assets-probe-14-12.py, Protokoll data/generated/strecken-assets-probe-bestellung.json",
               "datum": "2026-12-14", "bau": "python3 -I scripts/baue-strecken-assets-probe.py " + g, "dateien": {"tor_*.png": c["roh"]},
               "hinweis": "freigestellt ohne Boden; nicht eingebaut; keine Figuren, keine Animationen"}, open(os.path.join(ziel, "quellen.json"), "w"), indent=1, ensure_ascii=False)
    print("gebaut", g, "->", ziel)


if __name__ == "__main__":
    gl = [x for x in sys.argv[1:] if not x.startswith("--")] or [g for g, c in GEBIETE.items() if os.path.exists(os.path.join(ROH, c["roh"] + ".png"))]
    for g in gl:
        baue(g)
        if "--bogen" in sys.argv: bogen(g, "/mnt/project-files/strecken-assets-probe")
