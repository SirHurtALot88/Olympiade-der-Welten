#!/usr/bin/env python3
"""Baut aus den Roh-Bildern (data/generated/welten-illustration-roh) die Dateien fuer das Zeitfahren-Mockup (13.12.):
public/sprites/welten/hoelle/illustration/etappe/*.png und daten.js (window.ETAPPE_DATEN).
    python3.13 -I scripts/baue-hoelle3-etappe.py
Reine Nachbearbeitung, keine Bestellung."""
import json, os
from PIL import Image
import numpy as np

W = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ROH = os.path.join(W, "data/generated/welten-illustration-roh")
AUS = os.path.join(W, "public/sprites/welten/hoelle/illustration/etappe")
os.makedirs(AUS, exist_ok=True)
daten = {}


def rgba(n):
    return Image.open(os.path.join(ROH, n + ".png")).convert("RGBA")


def schneide(blatt, rect, name, fuss, sc, klein=False):
    im = rgba(blatt).crop(rect)
    bb = im.getbbox()
    # Fusspunkt relativ zum Ausschnitt
    f = (fuss[0] - rect[0], fuss[1] - rect[1])
    im.save(os.path.join(AUS, name + ".png"), optimize=True)
    return {"name": name, "datei": name + ".png", "fx": f[0], "fy": f[1], "sc": sc, "klein": klein, "w": im.width, "h": im.height}


# ---- Requisiten (Blatt p_felsen von Hand geschnitten, p_deko nach Komponenten) ----
props = [
    schneide("p_felsen", (8, 2, 86, 128), "p_spitze_a", (47, 100), .8),
    schneide("p_felsen", (162, 5, 248, 112), "p_spitze_b", (207, 96), .8),
    schneide("p_felsen", (72, 96, 165, 184), "p_schaedelsaeule", (119, 160), .75),
    schneide("p_felsen", (15, 168, 90, 238), "p_fels_a", (52, 215), .7, True),
    schneide("p_felsen", (92, 168, 168, 256), "p_felsstapel", (130, 238), .75),
    schneide("p_felsen", (160, 100, 242, 215), "p_spitze_c", (205, 205), .8),
    schneide("p_felsen", (180, 195, 235, 236), "p_sockel", (206, 228), .7, True),
    schneide("p_deko", (22, 22, 86, 90), "p_kessel_feuer", (54, 86), .6, True),
    schneide("p_deko", (97, 33, 159, 85), "p_knochen", (128, 80), .7, True),
    schneide("p_deko", (166, 22, 234, 91), "p_ketten", (200, 87), .7),
    schneide("p_deko", (94, 96, 159, 165), "p_baum_a", (126, 160), .75),
    schneide("p_deko", (24, 97, 87, 164), "p_baum_b", (55, 160), .75),
    schneide("p_deko", (35, 167, 73, 235), "p_schaedelpfahl", (54, 230), .65, True),
    schneide("p_deko", (166, 173, 234, 234), "p_kessel_lava", (200, 230), .6, True),
]
hind = {
    "block": schneide("p_hindernis", (22, 26, 98, 94), "h_block", (60, 84), .55),
    "zaun": schneide("p_hindernis", (3, 148, 130, 246), "h_zaun", (66, 240), .5),
    "duese": schneide("p_hindernis", (155, 70, 240, 236), "h_duese", (198, 212), .5),
}
wahr = schneide("p_wahrzeichen", (0, 0, 256, 256), "w_schaedeltor", (128, 236), .8)
daten["hindernisse"] = hind
daten["bogen"] = {"datei": "liga/zeitmessbogen.png", "fuss": [25, 47]}
FIG = [("glorpix", "Glorpix", 2), ("abu-t", "Abu-T", 5), ("hellvoice", "Hellvoice", 5), ("arabelle-stormtide", "Arabelle Stormtide", 5),
       ("pandemonium", "Pandemonium", 8), ("grieving-colossus", "Grieving Colossus", 10)]   # Groesse aus data/generated/oly-player-groesse.json
figuren = []
for slug, name, g in FIG:
    d = {"slug": slug, "name": name, "g": g, "sheets": {}}
    for r in ("east", "north", "south"):
        im = Image.open(os.path.join(W, "public/sprites/figuren", slug, f"walk-{r}.png")).convert("RGBA"); al = np.array(im)[:, :, 3]
        h = im.height; n = im.width // h; bots, tops, ls, rs = [], [], [], []
        for i in range(n):
            c = al[:, i * h:(i + 1) * h] > 16; ys = np.where(c.any(1))[0]; xs = np.where(c.any(0))[0]
            if len(ys): bots.append(ys.max() + 1); tops.append(ys.min()); ls.append(xs.min()); rs.append(xs.max() + 1)
        d["sheets"][r] = {"fw": h, "fh": h, "n": n, "fuss": int(np.median(bots)), "oben": int(np.median(tops)), "mx": float((np.median(ls) + np.median(rs)) / 2)}
    st = Image.open(os.path.join(W, "public/sprites/figuren", slug, "angriff-east.png"))
    d["sheets"]["angriff"] = {"fw": st.height, "fh": st.height, "n": st.width // st.height}
    figuren.append(d)
daten["figuren"] = figuren
daten["baukastenIndex"] = json.load(open(os.path.join(W, "public/sprites/welten/index-hoelle.json")))

# ---- Handgemalt: zwei Stuecke aus einem Guss, Pfad von Hand nachgezeichnet ----
def reinhard(quelle, ziel, st=.8):
    q = np.array(quelle.convert("YCbCr")).astype(float); z = np.array(ziel.convert("YCbCr")).astype(float)
    for c in range(3):
        mq, sq, mz, sz = q[:, :, c].mean(), q[:, :, c].std() + 1e-6, z[:, :, c].mean(), z[:, :, c].std() + 1e-6
        q[:, :, c] = (q[:, :, c] - mq) * (1 + st * (sz / sq - 1)) + mq + st * (mz - mq)
    return Image.fromarray(np.clip(q, 0, 255).astype(np.uint8), "YCbCr").convert("RGB")


def farbangleich(quelle, ziel):
    """Histogramm-Angleich je Kanal (Quelle bekommt die Farbverteilung des Ziels): gleicht die Palette zweier getrennt erzeugter Bilder an."""
    q = np.array(quelle.convert("RGB")); z = np.array(ziel.convert("RGB")); aus = np.empty_like(q)
    for c in range(3):
        qv, qi, qc = np.unique(q[:, :, c].ravel(), return_inverse=True, return_counts=True)
        zv, zc = np.unique(z[:, :, c].ravel(), return_counts=True)
        qcdf = np.cumsum(qc) / q[:, :, c].size; zcdf = np.cumsum(zc) / z[:, :, c].size
        aus[:, :, c] = np.interp(qcdf, zcdf, zv)[qi].reshape(q.shape[:2])
    return Image.fromarray(aus)


bild_start = rgba("v3_start_b").convert("RGB"); bild_ganz = rgba("v3_ganz_a").convert("RGB")
bild_start.save(os.path.join(AUS, "v3_start_b.png"), optimize=True)
reinhard(bild_ganz, bild_start, .65).save(os.path.join(AUS, "v3_ganz_a.png"), optimize=True)
YS, UE = 34, 40
start_pf = [(74, 182), (74, 255), (88, 272), (112, 272), (200, 272), (232, 262), (247, 232), (248, 196), (262, 177), (288, 174), (312, 188), (326, 215),
            (331, 255), (350, 288), (378, 290), (400, 268), (425, 238), (448, 216), (472, 209), (500, 208)]
ganz_pf = [(24, 244), (60, 250), (95, 268), (115, 288), (140, 300), (190, 300), (205, 290), (212, 260), (213, 220), (222, 200), (236, 196), (250, 205), (258, 230),
           (262, 262), (280, 282), (310, 280), (340, 262), (365, 250), (395, 247), (428, 246)]
X2 = 512 - UE
pfad = [(x, y + YS) for x, y in start_pf] + [(X2 + x, y) for x, y in ganz_pf]
daten["hand"] = {
    "W": X2 + 512, "H": 384 + YS,
    "teile": [{"datei": "v3_start_b.png", "x": 0, "y": YS, "fuellen": True},
              {"datei": "v3_ganz_a.png", "x": X2, "y": 0, "ueberlapp": UE, "fuellen": True}],
    "pfad": pfad,
    "block": (150, YS + 272), "duese": (X2 + 150, 300),
    "steg": ((X2 + 366, 250), (X2 + 425, 247)),
    "props": [{"name": "p_schaedelpfahl", "x": 140, "y": 292}, {"name": "p_kessel_feuer", "x": 178, "y": 330}, {"name": "p_knochen", "x": 86, "y": 330},
              {"name": "p_ketten", "x": 560, "y": 322}, {"name": "p_kessel_feuer", "x": 700, "y": 322}, {"name": "p_schaedelpfahl", "x": 668, "y": 281},
              {"name": "p_spitze_a", "x": 300, "y": 392}, {"name": "p_baum_b", "x": 440, "y": 392}],
}
json.dump(props, open("/tmp/props.json", "w"))

# ---- Mittelweg: nahtloser Boden (Min-Cut-Naht in beide Richtungen), Abschnitte mit gedithertem Rand, Farbangleich ----
def nahtlos(im, S=256, ov=48, x0=0, y0=0):
    """Macht aus einem Bild eine periodische Kachel S x S: je Richtung wird der Ueberlappstreifen entlang der Naht mit minimalem Fehler
    vereint (harte Pixelkante, kein Verwaschen): links der Naht die Fortsetzung des rechten Rands, rechts davon das Bild selbst."""
    a = np.array(im.convert("RGB")).astype(int)
    c = a[y0:y0 + S + ov, x0:x0 + S + ov]

    def mische(Aa, Bb):                      # Aa links der Naht, Bb rechts der Naht, beide (Zeilen, ov, 3)
        e = ((Aa - Bb) ** 2).sum(2).astype(float); Hh, ow = e.shape
        cost = e.copy(); back = np.zeros((Hh, ow), int)
        for y in range(1, Hh):
            for x in range(ow):
                lo, hi = max(0, x - 1), min(ow, x + 2); k = lo + int(np.argmin(cost[y - 1, lo:hi])); cost[y, x] += cost[y - 1, k]; back[y, x] = k
        x = int(np.argmin(cost[-1])); out = np.empty_like(Aa)
        for y in range(Hh - 1, -1, -1):
            out[y, :x] = Aa[y, :x]; out[y, x:] = Bb[y, x:]
            if y: x = back[y, x]
        return out
    h = c[:, :S].copy()
    h[:, :ov] = mische(c[:, S:S + ov], c[:, :ov])            # (S+ov, S): waagerecht periodisch
    ht = np.transpose(h, (1, 0, 2))                          # (S, S+ov): jetzt senkrecht wie waagerecht behandeln
    v = ht[:, :S].copy()
    v[:, :ov] = mische(ht[:, S:S + ov], ht[:, :ov])
    return Image.fromarray(np.transpose(v, (1, 0, 2)).astype(np.uint8))


B4 = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16.0 + 1 / 32.0


def dither_rand(im, links=0, oben=0, unten=0):
    """Alpha-Verlauf als Bayer-Dither (hart 0/255) an den Raendern."""
    a = np.array(im.convert("RGBA")); h, w = a.shape[:2]
    al = np.full((h, w), 255, np.uint8)
    yy, xx = np.mgrid[0:h, 0:w]; thr = B4[yy % 4, xx % 4]
    if links: al[(xx < links) & ((xx + .5) / links < thr)] = 0
    if oben: al[(yy < oben) & ((yy + .5) / oben < thr)] = 0
    if unten: al[(yy >= h - unten) & ((h - yy - .5) / unten < thr)] = 0
    a[:, :, 3] = al
    return Image.fromarray(a)


UEB = 40
ref = rgba("m2_gerade_a").convert("RGB")
boden = nahtlos(reinhard(rgba("m_boden").convert("RGB"), ref, .7), 320, 64, 120, 8)
boden.save(os.path.join(AUS, "boden_nahtlos.png"), optimize=True)
SEG = {  # Name: (typ, ein, aus, Polylinie (lokal), Zusatz)
    "m2_gerade_a": ("gerade", 128, 128, [(0, 128), (384, 128)], {}),
    "m2_gerade_b": ("gerade", 128, 128, [(0, 128), (384, 128)], {}),
    "m2_steg_a": ("steg", 129, 129, [(0, 129), (384, 129)], {"steg": [158, 228]}),
    "m2_steg_b": ("steg", 130, 130, [(0, 130), (384, 130)], {"steg": [150, 245]}),
    "m2_treppe_b": ("treppe", 128, 128, [(0, 128), (384, 128)], {"treppe": [105, 128, 270, 292]}),
    "m2_kurve_b": ("kurve", 67, 183, [(0, 67), (40, 67), (60, 90), (60, 150), (75, 172), (112, 172), (140, 160), (156, 140), (156, 90), (170, 67), (215, 67), (250, 85), (271, 110),
                                       (271, 160), (290, 182), (340, 183), (384, 183)], {}),
}
for extra in SEG_EXTRA if "SEG_EXTRA" in globals() else []:
    SEG[extra[0]] = extra[1:]
segmente = {}
for n, (typ, ein, aus, poly, zus) in SEG.items():
    if not os.path.exists(os.path.join(ROH, n + ".png")):
        continue
    im = reinhard(rgba(n).convert("RGB"), ref, .8)
    out = dither_rand(im, links=UEB, oben=36, unten=36)
    out.save(os.path.join(AUS, n + ".png"), optimize=True)
    segmente[n] = dict({"datei": n + ".png", "w": im.width, "h": im.height, "typ": typ, "ein": ein, "aus": aus, "poly": poly}, **zus)
wz = wahr
wz["sc"] = .8
daten["mittel"] = {"props": props, "segmente": segmente, "boden": "boden_nahtlos.png", "wahrzeichen": wz, "rand": 60, "ueberlapp": UEB}
daten["kostenHtml"] = """<h3>Kosten in PixelLab-Generationen (1 je Bild)</h3>
<table><tr><th></th><th>Welt mit 12 Strecken</th><th>alle 12 Reiche</th><th>Neue Strecke</th></tr>
<tr><td>Baukasten</td><td>ca. 48 (Kernsatz 41 + Liga 7)</td><td>ca. 499</td><td>0, nur Pfad und Saat</td></tr>
<tr><td>Mittelweg</td><td>ca. 35-40 (Bibliothek, Trefferquote ca. 45 %)</td><td>ca. 420-480</td><td>0, Saat zieht neue Kette</td></tr>
<tr><td>Handgemalt</td><td>ca. 95-100 (+5 Requisitenbogen)</td><td>ca. 1150</td><td>7-9 je Strecke</td></tr></table>
<p>Gemessen: 29 von 40 Generationen verbraucht (inkl. 2 frueher). Pixen malt 512x384 mit waagrechtem Weg sehr gut, kleine Abschnitte nur etwa jeder zweite brauchbar.</p>"""
open(os.path.join(AUS, "daten.js"), "w").write("window.ETAPPE_DATEN=" + json.dumps(daten, separators=(",", ":")) + ";\n")
print("ok", len(props), "Props")
