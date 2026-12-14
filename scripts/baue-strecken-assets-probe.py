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
    # Frostpass: dritte Bestellung f3_tor_breit (Versuch 2 der hohen Fassung, Durchfahrt ca. 165 px): dicker Steinbalken mit Schneekappe liegt frei, kleines Tuch links.
    # Das niedrige erste Tor (f_tor_breit) und die Wand-Fassung (f2_tor_breit, Balken ganz hinter dem Tuch) bleiben als Rohbilder im Repo.
    "frostpass": dict(roh="f3_tor_breit", boden="zf-frostpass/boden.png", modus="rechts", x_l=186, x_r=202, dy=9, x_b1=186, zu_rechts=[(180, 186, 285)], balken_y=(84, 172),
                      saum=(160, 0.5625), fuss_l=(82, 268), fuss_r=(232, 355), halb=48, w0=54, platte=None, tuch=dict(x0=108, x1=156, oben_links=70, neigung=0.5, unten=210)),
    "wuestenpfad": dict(roh="w_tor_breit", boden="zf-wuestenpfad/boden.png", x_l=194, x_r=206, x_b0=112, x_b1=192, balken_y=(86, 132), tuch_ende=None,
                        fuss_l=(80, 295), fuss_r=(247, 378), halb=40, w0=85, tor8_bereinigen=True, platte=None, splitter=(0, 13, 140), oben_weg=(0, 9, 56), tuch=dict(x0=3, x1=78, oben_links=57, neigung=0.5, unten=190)),
    # Moorwald: Rohbild fiel nach rechts steigend aus und wird gespiegelt (Balken faellt dann wie bei den anderen nach rechts ab). Tuch bleibt links am Pfeiler, die Balkenstuecke
    # (nur Holz, Tuch weg) kommen rechts vom Tuch hinein; Wurzelfuesse des rechten Pfeilers, die unter das Tuch ragen, wandern mit dem rechten Pfeiler.
    "moorwald": dict(roh="m_tor_breit", boden="zf-moorwald/boden.png", modus="rechts", tor8_bereinigen=True, spiegeln=True, weiss_weg=True, nur_holz=True,
                     x_l=157, x_r=182, dy=10, x_b1=192, zu_rechts=[(165, 192, 236)], balken_y=(80, 140),
                     fuss_l=(75, 280), fuss_r=(240, 350), halb=45, w0=75, platte=None, tuch=dict(x0=118, x1=190, oben_links=100, neigung=0.4, unten=232)),
    # Hoellenschlund: Balken liegt hinter dem Tuch, deshalb besteht das Mittelstueck aus Balken samt Tuch (Tuch wird einfach laenger, der Saum unten ist eine Schraege),
    # Schnitt mitten im Tuch (x_b1 = x_r), Pfeiler und Tuchende rechts wandern weiter
    "hoellenschlund": dict(roh="h_tor_breit", boden="hoellenschlund-iso/boden.png", modus="rechts", tuch_kurz=(104, 0.6, 70, 250), x_l=140, x_r=155, dy=9, x_b1=155, zu_rechts=[], balken_y=(80, 230),
                           saum=(201, 0.6), fuss_l=(95, 292), fuss_r=(232, 372), halb=38, w0=61, platte=None, tuch=dict(x0=131, x1=170, oben_links=82, neigung=0.6, unten=222)),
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
    if c.get("spiegeln"): im = im.transpose(Image.FLIP_LEFT_RIGHT)
    if c.get("weiss_weg"):   # helle Fehlpixel (weisser Strich neben dem Tuch)
        a = np.array(im); a[(a[..., :3].min(axis=2) > 235) & (a[..., 3] > 8), 3] = 0; im = Image.fromarray(a, "RGBA")
    if c.get("tuch_kurz"): im = tuch_kuerzen(im, c)
    return platte_weg(im, c["platte"]) if c["platte"] else G.bereinige(im, anteil=0.02)


def tuch_kuerzen(im, c):
    """S1: Tuch, das den ganzen Weg zuhaengt (Hoellenschlund), auf einen schmalen Fransenstreifen unter dem Balken kuerzen: alle Tuch-Bildpunkte (rotes Tuch, nicht Stein oder Lava)
    unterhalb der Schraege (ya bei x_l, Steigung wie der Balken, kleine Zaehne) fallen weg. tuch_kurz = (ya, steigung, x0, x1): nur Spalten x0 bis x1 (zwischen den Pfeilern)."""
    ya, steig, x0, x1 = c["tuch_kurz"]
    a = np.array(im); h, w = a.shape[:2]; a16 = a.astype(np.int16)
    tuch = (a16[..., 0] > a16[..., 1] * 2 + 10) & (a16[..., 0] > a16[..., 2] + 30) & (a16[..., 0] < 200) & (a16[..., 3] > 8)
    for x in range(x0, min(x1, w)):
        y0 = int(ya + (x - c["x_l"]) * steig) + (3 if (x // 3) % 2 else 0)
        col = tuch[:, x].copy()
        if 138 <= x < 192: col = a[:, x, 3] > 0   # zwischen den Pfeilern fliegt unter der Schraege alles weg (auch die dunkle Umrisslinie des Tuchs)
        col[:max(0, y0)] = False
        a[col, x, 3] = 0
    return Image.fromarray(a, "RGBA")


def streifen_rechts(g):
    """Mittelstueck im Modus 'rechts': nur Holz (Tuch weg, alles unter dem Tuch weg) oder Balken samt Tuch mit schraegem Saum."""
    c = GEBIETE[g]; im = tor_roh(g)
    st = im.crop((c["x_l"], c["balken_y"][0], c["x_r"], c["balken_y"][1]))
    a = np.array(st); h, w = a.shape[:2]; a16 = a.astype(np.int16)
    if c.get("nur_holz"):
        lila = (a16[..., 2] > a16[..., 1] + 15) & (a16[..., 0] > a16[..., 1] + 8)   # auch der dunkle Schattenstreifen des Tuchs
        for x in range(w):
            ys = np.nonzero(lila[:, x])[0]
            if len(ys): a[ys[0]:, x, 3] = 0
    if c.get("saum"):   # Saum des Tuchs als Schraege wie der Balken: unterhalb der Linie (Zeile ya bei x_l, Steigung) alles weg
        ya, steig = c["saum"]
        for x in range(w):
            a[max(0, int(ya - c["balken_y"][0] + x * steig)):, x, 3] = 0
    return Image.fromarray(a, "RGBA")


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


def rechts_teile(g):
    """Modus 'rechts': (links, rechts, cx0, mitte): links = Spalten bis x_b1, rechts = ab cx0 (x_b1 oder weiter links wegen Pfeilerfuessen aus 'zu_rechts'), mitte = Balkenstueck."""
    c = GEBIETE[g]; im = tor_roh(g)
    arr = np.array(im)
    links = arr.copy(); links[:, c["x_b1"]:, 3] = 0
    rechts = arr.copy(); rechts[:, :c["x_b1"], 3] = 0
    cx0 = c["x_b1"]
    for x0, x1, ry in c.get("zu_rechts", []):
        links[ry:, x0:x1, 3] = 0
        rechts[ry:, x0:x1] = arr[ry:, x0:x1]
        cx0 = min(cx0, x0)
    lb = Image.fromarray(links, "RGBA"); lb = lb.crop(lb.getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox())
    return Image.fromarray(links, "RGBA"), Image.fromarray(rechts[:, cx0:], "RGBA"), cx0, streifen_rechts(g)


def tor_zusammen_rechts(g, spuren):
    """Modus 'rechts': links (bis x_b1) | a Mittelstuecke | rechts (ab x_b1, samt Pfeilerfuessen aus 'zu_rechts'). Rueckgabe wie tor_zusammen, k = a + 1."""
    c = GEBIETE[g]; w, h = tor_roh(g).size
    P = c["x_r"] - c["x_l"]; DY = c["dy"]
    a = max(0, round((LANE * spuren - c["w0"]) / P))
    links, rechts, cx0, mitte = rechts_teile(g)
    out = Image.new("RGBA", (w + a * P + 4, h + a * DY + 4), (0, 0, 0, 0))
    out.alpha_composite(links, (0, 0))
    y0 = c["balken_y"][0] + round((c["x_b1"] - c["x_l"]) * DY / P)
    for j in range(a):
        out.alpha_composite(mitte, (c["x_b1"] + j * P, y0 + j * DY))
    out.alpha_composite(rechts, (cx0 + a * P, a * DY))
    bb = out.getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox()
    return out.crop(bb), a + 1, (bb[0], bb[1])


def tor_zusammen(g, spuren):
    """links | k1 Mittelstuecke | Tuchzone | k2 Mittelstuecke | rechts. Rueckgabe (Bild, k, (Abschnitt x, y) des Zuschnitts gegenueber dem Zusammenbau-Ursprung)."""
    if GEBIETE[g].get("modus") == "rechts": return tor_zusammen_rechts(g, spuren)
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
    c = GEBIETE[g]; P = c["x_r"] - c["x_l"]; dy = c.get("dy", P // 2)
    img, k, (ox, oy) = tor_zusammen(g, spuren)
    fl = (c["fuss_l"][0] - ox, c["fuss_l"][1] - oy); fr = (c["fuss_r"][0] + (k - 1) * P - ox, c["fuss_r"][1] + (k - 1) * dy - oy)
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


def baue_rechts(g):
    c = GEBIETE[g]; ziel = os.path.join(AUS, g); os.makedirs(ziel, exist_ok=True)
    l, r, cx0, m = rechts_teile(g)
    for n, b in (("links", l), ("mitte", m), ("rechts", r)): b.save(os.path.join(ziel, f"tor_{n}.png"))
    P = c["x_r"] - c["x_l"]
    index = {"tor": {"modus": "rechts", "links": list(l.size), "mitte": list(m.size), "rechts": list(r.size), "tuch_flaeche": c["tuch"],
                     "regel": {"x_b1": c["x_b1"], "x_l": c["x_l"], "x_r": c["x_r"], "rechts_ursprung_x": cx0, "periode_dx": P, "periode_dy": c["dy"], "balken_y": list(c["balken_y"]),
                               "spiegeln": bool(c.get("spiegeln")), "spur_px": LANE, "durchgang_w0": c["w0"], "fuss_links": list(c["fuss_l"]), "fuss_rechts": list(c["fuss_r"]), "pfeiler_halb": c["halb"],
                               "text": "a = max(0, round((spur_px*spuren - w0) / dx)). Zusammenbau: links bei (0,0) (volle Rohbildgroesse, durchsichtig ab x_b1); Mittelstueck j < a bei (x_b1 + j*dx, balken_y0 + round((x_b1 - x_l)*dy/dx) + j*dy); "
                                       "rechts bei (rechts_ursprung_x + a*dx, a*dy). Reihenfolge links, Mitte, rechts. Referenz: tor_zusammen_rechts() in scripts/baue-strecken-assets-probe.py"}}}
    json.dump(index, open(os.path.join(ziel, "index.json"), "w"), indent=1)
    json.dump({"quelle": "PixelLab v2/create-image-pixflux, bestellt mit scripts/pixellab-strecken-assets-probe-14-12.py, Protokoll data/generated/strecken-assets-probe-bestellung.json",
               "datum": "2026-12-14", "bau": "python3 -I scripts/baue-strecken-assets-probe.py " + g, "dateien": {"tor_*.png": c["roh"] + (" (gespiegelt)" if c.get("spiegeln") else "")},
               "hinweis": "freigestellt ohne Boden; nicht eingebaut; keine Figuren, keine Animationen"}, open(os.path.join(ziel, "quellen.json"), "w"), indent=1, ensure_ascii=False)
    print("gebaut", g, "(rechts) ->", ziel)


def baue(g):
    if GEBIETE[g].get("modus") == "rechts": return baue_rechts(g)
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


def tor8(g):
    """S1 (Strecken-Abschnitte): das breite Tor fuer acht Spuren (12,3 m Durchfahrt) als EIN Bild nach <gebiet>/tor_8.png; Fusspunkt = Mitte der Pfeilerfuesse im zugeschnittenen Bild
    (links unveraendert, rechts um (k-1) bzw. a Perioden versetzt). Gibt den Fusspunkt fuer ZFH_GEBIET.fuss aus."""
    c = GEBIETE[g]; im, k, (ox, oy) = tor_zusammen(g, 8)
    P = c["x_r"] - c["x_l"]; DY = c["dy"] if c.get("modus") == "rechts" else P // 2
    n = (k - 1)
    fr = (c["fuss_r"][0] + n * P, c["fuss_r"][1] + n * DY)
    fx, fy = round((c["fuss_l"][0] + fr[0]) / 2) - ox, round((c["fuss_l"][1] + fr[1]) / 2) - oy
    if c.get("tor8_bereinigen"): im = G.bereinige(im, anteil=0.05, dilatiere=1)   # lose Splitter aus den Schnittstellen der Bausteine (unter dem Tuch) fliegen raus
    im.save(os.path.join(AUS, g, "tor_8.png"))
    print("tor_8", g, im.size, "Fusspunkt", [fx, fy])


if __name__ == "__main__":
    gl = [x for x in sys.argv[1:] if not x.startswith("--")] or [g for g, c in GEBIETE.items() if os.path.exists(os.path.join(ROH, c["roh"] + ".png"))]
    for g in gl:
        baue(g)
        if "--tor8" in sys.argv: tor8(g)
        if "--bogen" in sys.argv: bogen(g, "/mnt/project-files/strecken-assets-probe")
