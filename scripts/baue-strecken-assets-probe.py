#!/usr/bin/env python3
"""Strecken-Assets Probe Frostpass (14.12.): aus den PixelLab-Rohbildern (data/generated/strecken-assets-probe-roh/) das breite Start-/Ziel-Tor in Bausteine
zerlegen und die Belag-Streifen schneiden. Deterministisch, ohne Netz.

    python3 -I scripts/baue-strecken-assets-probe.py [--bogen]
    --bogen: Kontaktbogen auf dem echten Frostpass-Boden nach /mnt/project-files/strecken-assets-probe/

Ausgabe public/sprites/welten/zf-strecken/frostpass/:
  tor_links.png, tor_mitte.png, tor_rechts.png   Bausteine des breiten Tors (siehe index.json "tor"): links = linker Pfeiler samt Tuch, mitte = wiederholbares
                                                 Balkenstueck (je Stueck um dx, dy = (20, 10) in der Iso-Schraege versetzt), rechts = rechter Pfeiler
  b_geraeumt.png, b_schnee.png, b_eis.png        Belag-Ausschnitte (96 Zeilen bzw. kleiner), ungespiegelt; die Welt legt sie gespiegelt nahtlos wie b_flach
  index.json, quellen.json
Bausteine-Zusammenbau (fuer die Engine und fuer den Bogen): tor_zusammen(spuren) unten; Spuren 2 bis 8, Durchgang = 60 + 20 * k Bildpunkte, k = round((36 * Spuren - 60) / 20).
"""
import importlib.util, json, os, sys
import numpy as np
from PIL import Image, ImageDraw

WURZEL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ROH = os.path.join(WURZEL, "data", "generated", "strecken-assets-probe-roh")
AUS = os.path.join(WURZEL, "public", "sprites", "welten", "zf-strecken", "frostpass")
spec = importlib.util.spec_from_file_location("req", os.path.join(WURZEL, "scripts", "baue-zeitfahren-requisiten.py"))
R = importlib.util.module_from_spec(spec); spec.loader.exec_module(R)
G = R.G

# Schnittlinien im Rohbild f_tor_breit (320 x 300), nach Sichtung gesetzt: Spalten X_L bis X_R sind reiner Balken (Stein mit Schneekappe), dort wird geschnitten
X_L, X_R = 188, 208
PERIODE = X_R - X_L          # 20 Bildpunkte Breite = 10 Bildpunkte Hoehenversatz (Iso 2:1)
DY = PERIODE // 2
BALKEN_Y = (40, 150)         # Zeilen des Balkens in den Spalten X_L bis X_R
LANE = 36                    # Bildpunkte je Spur (horizontale Projektion), Concept: 6 Spuren = 216
GROUND_AB = 185              # unterhalb davon liegt die Schneeplatte


def smooth(t):
    t = np.clip(t, 0.0, 1.0)
    return t * t * (3 - 2 * t)


def platte_weg(im, breite=9):
    """Die Schneeplatte unter dem Tor (helles Weiss, blauer Rand) fliegt raus: je Bildpunkt zaehlt der Abstand zum naechsten Stein/Metall/Flamme;
    nah am Pfeilerfuss bleibt eine weich auslaufende Schneewehe, weiter weg wird alles durchsichtig. Danach fallen verwaiste Umrissreste weg."""
    a = np.array(im); h, w = a.shape[:2]
    a16 = a.astype(np.int16)
    deckt = a[..., 3] > 8
    boden = np.zeros((h, w), bool); boden[GROUND_AB:] = True
    platte = deckt & boden & (((a16[..., :3].min(axis=2) > 150) & (a16[..., 2] >= a16[..., 0])) | (a16[..., 2] > a16[..., 0] + 50))
    stein = deckt & ~platte
    stein[:GROUND_AB - 12] = False
    d = np.full((h, w), breite + 1, np.int32); cur = stein.copy(); d[cur] = 0
    for i in range(1, breite + 1):
        cur = cur | np.roll(cur, 1, 0) | np.roll(cur, -1, 0) | np.roll(cur, 1, 1) | np.roll(cur, -1, 1)
        d[cur & (d > i)] = i
    f = 1.0 - smooth((d - 1) / float(breite))
    al = a[..., 3].astype(np.float32)
    al = np.where(platte, al * f, al)
    al[(al < 40) & platte] = 0
    a[..., 3] = al.astype(np.uint8)
    # dunkle Umrissreste der Platte (duenne Linien ohne Stein dahinter): Gruppen von dunklen Bildpunkten am Rand, die nicht zum grossen Teil gehoeren, fliegen in bereinige raus
    im2 = Image.fromarray(a, "RGBA")
    return G.bereinige(im2, anteil=0.02)


def tor_roh():
    im = Image.open(os.path.join(ROH, "f_tor_breit.png")).convert("RGBA")
    return platte_weg(im)


X_B0, X_B1 = 128, 188   # Tuchzone (Tuch haengt unter dem Balken): Spaltenphase 128 = 188 = 8 (mod 20), damit Stuecke ohne Stoss aneinanderpassen
TUCH = {"x0": 131 - X_B0, "x1": 186 - X_B0, "oben_links": 66, "neigung": 0.5, "unten": 192}   # Tuchflaeche in Bildpunkten der Tuchzone, fuer Schrift/Teamfarbe der Engine


def tor_bausteine():
    im = tor_roh()
    w, h = im.size
    links = im.crop((0, 0, X_B0, h))                        # linker Pfeiler samt Balkenansatz
    tuch = im.crop((X_B0, 0, X_B1, 198))                      # Tuchzone: Balken mit Tuch
    mitte = im.crop((X_L, BALKEN_Y[0], X_R, BALKEN_Y[1]))   # wiederholbares Balkenstueck
    rechts = im.crop((X_R, 0, w, h))                        # rechter Pfeiler
    return links, tuch, mitte, rechts


def tor_zusammen(spuren, bausteine=None):
    """Setzt das Tor fuer 'spuren' Spuren zusammen: links | k1 Balkenstuecke | Tuchzone | k2 Balkenstuecke | rechts (k = k1 + k2, Tuch ungefaehr mittig).
    Rueckgabe (Bild, k, (Abschnitt x, y) des Zuschnitts gegenueber dem Zusammenbau-Ursprung)."""
    links, tuch, mitte, rechts = bausteine or tor_bausteine()
    k = max(1, round((LANE * spuren - 60) / PERIODE)); k1 = k // 2; k2 = k - k1
    W = X_B0 + tuch.width + rechts.width + k * PERIODE
    H = rechts.height + k * DY + 4
    out = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    out.alpha_composite(links, (0, 0))
    for i in range(k1):
        out.alpha_composite(mitte, (X_B0 + i * PERIODE, BALKEN_Y[0] + (X_B0 - X_L) // 2 + i * DY))
    out.alpha_composite(tuch, (X_B0 + k1 * PERIODE, k1 * DY))
    for j in range(k2):
        out.alpha_composite(mitte, (X_B1 + k1 * PERIODE + j * PERIODE, BALKEN_Y[0] + (X_B1 - X_L) // 2 + (k1 + j) * DY))
    out.alpha_composite(rechts, (X_R + (k - 1) * PERIODE, (k - 1) * DY))
    bb = out.getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox()
    return out.crop(bb), k, (bb[0], bb[1])


# ---------- Belaege ----------
def lade(n):
    return Image.open(os.path.join(ROH, n + ".png")).convert("RGBA")


def spiegel_nahtlos(im, breit=384):
    """Streifen waagerecht an der Kante spiegeln, bis er 'breit' Bildpunkte lang ist: links und rechts passt er nahtlos an sich selbst."""
    teile = [im, im.transpose(Image.FLIP_LEFT_RIGHT)]
    out = Image.new("RGBA", (breit, im.height))
    x = 0; i = 0
    while x < breit:
        out.paste(teile[i % 2], (x, 0)); x += im.width; i += 1
    return out


def belag_eis():
    return lade("f_b_eis2").crop((96, 92, 262, 188))      # reine Eisflaeche mitten im zugefrorenen Fluss (166 x 96), keine Ufer, kein Schnee


def belag_schnee():
    return lade("f_b_geraeumt").crop((232, 2, 300, 82))    # Schneewehen oben rechts neben dem Wegkreuz (68 x 80), ohne Felsen und Wegrand


def belag_geraeumt():
    """Linker Arm des geraeumten Wegs (Rohbild kam als Wegkreuz mit Mittelstrich): Mittelstrich und Randstriche weg (aus dem Nachbarbildpunkt oben oder unten
    uebernommen), dunkler nasser Schiefer mit Schneewall; die kleinen Randpfosten am unteren Rand bleiben (wirken wie Leitpfosten)."""
    im = lade("f_b_geraeumt").crop((0, 79, 108, 175))
    a = np.array(im); h, w = a.shape[:2]
    a16 = a.astype(np.int16)
    hell = (a16[..., :3].min(axis=2) > 105) & (abs(a16[..., 0] - a16[..., 2]) < 70)
    zone = np.zeros((h, w), bool); zone[31:68] = True      # Strassenflaeche samt Randstrichen, ohne Schneewaelle
    fort = hell & zone
    for _ in range(2): fort = fort | (np.roll(fort, 1, 0) & hell & zone)
    ziel = a.copy()
    for x in range(w):
        for y in np.nonzero(fort[:, x])[0]:
            for d in range(1, 8):
                for yy in (y - d, y + d):
                    if 31 <= yy < 68 and not fort[yy, x]:
                        ziel[y, x] = a[yy, x]; break
                else: continue
                break
    return Image.fromarray(ziel, "RGBA")


BELAEGE = {"b_eis": belag_eis, "b_schnee": belag_schnee, "b_geraeumt": belag_geraeumt}


# ---------- Kontaktbogen ----------
FUSS_L = (100, 205)    # Fussmitte des linken Pfeilers im Rohbild (Zusammenbau-Ursprung = links bei (0,0))
FUSS_R = (242, 275)    # Fussmitte des rechten Pfeilers im Rohbild (vor Verschiebung um k)
PFEILER_HALB = 36      # halbe Pfeilerbreite entlang der Torachse
FIG_H, FIG_B = 82, 22  # Normalfigur (Groesse 5) in Bildpunkten laut Concept (Spur 36 px, Riese 2x)
TEAM = [(214, 64, 64), (64, 110, 214), (230, 190, 50), (70, 170, 90), (170, 90, 200), (235, 235, 235)]


def figur(d, fx, fy, hoehe, farbe, aussen=False):
    """Platzhalter: Koerper (abgerundetes Rechteck) und Kopf, Fusspunkt (fx, fy)."""
    b = int(hoehe * FIG_B / FIG_H); kopf = int(hoehe * 0.2)
    kw = (0, 0, 0, 255) if not aussen else (255, 255, 255, 230)
    f = farbe + (255,) if not aussen else (0, 0, 0, 0)
    d.rounded_rectangle([fx - b // 2, fy - int(hoehe * 0.78), fx + b // 2, fy], radius=max(2, b // 5), fill=f, outline=kw)
    d.ellipse([fx - kopf // 2 - 1, fy - hoehe, fx + kopf // 2 + 1, fy - hoehe + kopf + 2], fill=f, outline=kw)


def tor_mit_figuren(spuren, figuren=True, riese=True):
    g, k, (ox, oy) = tor_zusammen(spuren)
    fl = (FUSS_L[0] - ox, FUSS_L[1] - oy); fr = (FUSS_R[0] + (k - 1) * PERIODE - ox, FUSS_R[1] + (k - 1) * DY - oy)
    ex, ey = fr[0] - fl[0], fr[1] - fl[1]; n = (ex * ex + ey * ey) ** 0.5; ux, uy = ex / n, ey / n
    a0 = (fl[0] + ux * PFEILER_HALB, fl[1] + uy * PFEILER_HALB); a1 = (fr[0] - ux * PFEILER_HALB, fr[1] - uy * PFEILER_HALB)
    szene = Image.new("RGBA", (g.width, g.height + 40), (0, 0, 0, 0)); szene.alpha_composite(g, (0, 40))
    d = ImageDraw.Draw(szene)
    pos = [(a0[0] + (a1[0] - a0[0]) * (i + 0.5) / spuren, a0[1] + (a1[1] - a0[1]) * (i + 0.5) / spuren + 40) for i in range(spuren)]
    if riese:   # Riese (Groesse 9 bis 10, doppelt so gross) als Umriss in der dritten Spur, zeigt die Durchfahrtshoehe
        figur(d, int(pos[min(2, spuren - 1)][0]), int(pos[min(2, spuren - 1)][1]) + 10, FIG_H * 2, (0, 0, 0), aussen=True)
    if figuren:
        for i, (x, y) in enumerate(pos): figur(d, int(x), int(y), FIG_H, TEAM[i % 6])
    return szene


def bogen(aus):
    os.makedirs(aus, exist_ok=True)
    boden = Image.open(os.path.join(WURZEL, "public", "sprites", "welten", "zf-frostpass", "boden.png")).convert("RGBA")
    Z = 2
    # Blatt 1: 6-Spur-Tor mit sechs Figuren und Riesenumriss auf dem echten Boden; Blatt 2: Tore fuer 2, 3, 4, 8 Spuren; Blatt 3: Belaege auf dem Boden
    def kachel(w, h):
        sc = Image.new("RGBA", (w, h))
        for y in range(0, h, boden.height):
            for x in range(0, w, boden.width): sc.paste(boden, (x, y))
        return sc
    t6 = tor_mit_figuren(6)
    sc = kachel(t6.width + 60, t6.height + 60)
    sch, mitte = R.schatten(tor_zusammen(6)[0])
    sc.alpha_composite(t6, (30, 30))
    sc.resize((sc.width * Z, sc.height * Z), Image.NEAREST).convert("RGB").save(os.path.join(aus, "tor-6-spuren-figuren.jpg"), "JPEG", quality=90)
    teile = [tor_mit_figuren(n, figuren=True, riese=False) for n in (2, 3, 4, 8)]
    W = sum(t.width for t in teile) + 40 * (len(teile) + 1); H = max(t.height for t in teile) + 60
    sc = kachel(W, H); x = 40
    for t in teile: sc.alpha_composite(t, (x, 30)); x += t.width + 40
    sc.convert("RGB").save(os.path.join(aus, "tor-2-3-4-8-spuren.jpg"), "JPEG", quality=90)
    # Belaege: gespiegelt nahtlos 384 breit, im Streifen, links und rechts der echte Boden zum Vergleich
    zeilen = []
    for n in ("b_geraeumt", "b_schnee", "b_eis"):
        zeilen.append(spiegel_nahtlos(Image.open(os.path.join(AUS, n + ".png")).convert("RGBA"), 384 * 2))
    sc = kachel(384 * 2 + 40, sum(z.height for z in zeilen) + 40 * (len(zeilen) + 1)); y = 40
    for z in zeilen: sc.alpha_composite(z, (20, y)); y += z.height + 40
    sc.convert("RGB").resize((sc.width * 2 // 2 * 1, sc.height), Image.NEAREST).save(os.path.join(aus, "belaege-auf-boden.jpg"), "JPEG", quality=90)
    print("Bogen ->", aus)


def baue():
    os.makedirs(AUS, exist_ok=True)
    l, t, m, r = tor_bausteine()
    for n, b in (("links", l), ("tuch", t), ("mitte", m), ("rechts", r)): b.save(os.path.join(AUS, f"tor_{n}.png"))
    index = {"tor": {"links": [l.width, l.height], "tuch": [t.width, t.height], "mitte": [m.width, m.height], "rechts": [r.width, r.height], "tuch_flaeche": TUCH,
                     "regel": {"x_b0": X_B0, "x_b1": X_B1, "x_l": X_L, "x_r": X_R, "periode_dx": PERIODE, "periode_dy": DY, "balken_y": list(BALKEN_Y), "spur_px": LANE,
                               "text": "k = round((spur_px*spuren - 60) / dx), k1 = k // 2, k2 = k - k1. Zusammenbau: links bei (0,0); Mittelstueck i < k1 bei (x_b0 + i*dx, balken_y0 + (x_b0 - x_l)/2 + i*dy); "
                                       "Tuchzone bei (x_b0 + k1*dx, k1*dy); Mittelstueck j < k2 bei (x_b1 + (k1+j)*dx, balken_y0 + (k1+j)*dy); rechts bei (x_r + (k-1)*dx, (k-1)*dy). Reihenfolge links, Mitte, Tuch, Mitte, rechts (rechts zuletzt). "
                                       "Referenz: tor_zusammen() in scripts/baue-strecken-assets-probe.py"}}}
    for n, f in BELAEGE.items():
        s = f()   # ungespiegelt wie b_flach & Co.; die Welt spiegelt die Streifen beim Legen nahtlos (spiegel_nahtlos zeigt das im Bogen)
        s.save(os.path.join(AUS, n + ".png")); index[n] = {"w": s.width, "h": s.height}
    json.dump(index, open(os.path.join(AUS, "index.json"), "w"), indent=1)
    json.dump({"quelle": "PixelLab (v2/create-image-pixflux fuer das Tor, v2/create-image-pixen fuer die Belaege), bestellt mit scripts/pixellab-strecken-assets-probe-14-12.py, "
                         "Protokoll data/generated/strecken-assets-probe-bestellung.json (5 von 5 Generationen)", "datum": "2026-12-14",
               "bau": "python3 -I scripts/baue-strecken-assets-probe.py",
               "dateien": {"tor_links/tuch/mitte/rechts.png": "f_tor_breit (Platte weggeschnitten, in Bausteine zerlegt)", "b_eis.png": "f_b_eis2 (Ausschnitt)", "b_schnee.png": "f_b_geraeumt (Schneeausschnitt)", "b_geraeumt.png": "f_b_geraeumt (Wegarm, bereinigt)"},
               "hinweis": "Probe, nicht eingebaut; keine Figuren, keine Animationen"}, open(os.path.join(AUS, "quellen.json"), "w"), indent=1, ensure_ascii=False)
    print("gebaut ->", AUS)


if __name__ == "__main__":
    baue()
    if "--bogen" in sys.argv: bogen("/mnt/project-files/strecken-assets-probe")
