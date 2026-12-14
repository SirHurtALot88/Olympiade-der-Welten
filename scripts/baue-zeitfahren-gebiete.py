#!/usr/bin/env python3
"""Zeitfahren-Gebiete (13.12.): aus den PixelLab-Rohbildern (data/generated/zeitfahren-gebiete-roh/) die Spielbilder unter
public/sprites/welten/zf-<gebiet>/ bauen. Deterministisch, ohne Netz.

    python3 -I scripts/baue-zeitfahren-gebiete.py [frostpass|wuestenpfad|moorwald ...]

- weg/steg: das Band der Strasse bzw. des Bruecken-Decks wird ausgeschnitten und auf 384x96 gebracht (die Welt legt es als Streifen entlang der Strasse).
- horizont: links-rechts gespiegelt verdoppelt (nahtlos).
- Sprites (tor, tafel, zentrum, Requisiten, Zuschauer): auf die sichtbare Flaeche zugeschnitten, Fusspunkt = Mitte unten.
- boden, gefahr, klippe: unveraendert.
Zuschnitt je Gebiet steht in BAND (Zeilen von/bis im 384x256-Rohbild), nach Ansicht der Rohbilder gesetzt.
"""
import json, os, sys
import numpy as np
from PIL import Image

WURZEL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ROH = os.path.join(WURZEL, "data", "generated", "zeitfahren-gebiete-roh")
AUS = os.path.join(WURZEL, "public", "sprites", "welten")
GEBIETE = {
    "frostpass": dict(p="f", ordner="zf-frostpass", boden="f_boden2", props=["tanne", "kristall", "knochen", "fackel", "statue"]),
    "wuestenpfad": dict(p="w", ordner="zf-wuestenpfad", boden="w_boden", props=["kaktus", "rippen", "obelisk", "fels", "palme"]),
    "moorwald": dict(p="m", ordner="zf-moorwald", boden="m_boden2", props=["baum", "pilz", "grab", "laterne", "wurzel"]),
}
# Zeilen des Bandes (von, bis) im Rohbild 384x256; Strasse und Bruecken-Deck
BAND = {
    "f_weg": (70, 186), "w_weg": (76, 184), "m_weg": (80, 178),
}
# Bruecken-Deck: (x von, x bis, Zeile von, Zeile bis) im Rohbild; nur das Deck, ohne Fluss und Ufer (Deck = 9,6 m Brueckenlaenge, 16 Bildpunkte je Meter)
STEG = {"f_steg": (120, 266, 74, 172), "w_steg": (104, 262, 78, 176), "m_steg": (128, 266, 86, 176)}
# Wahrzeichen: wenn eine zweite Fassung bestellt wurde, gilt sie
ZENTRUM = {"f": "f_zentrum2", "m": "m_zentrum2"}
GEFAHR = {"m": "m_gefahr2"}
# Gefahren-Flaeche: nur das Wasser, ohne dunklen Rand und Wurzeln der Ecken (links, oben, rechts, unten)
GEFAHR_ZUSCHNITT = {"m_gefahr2": (40, 40, 216, 216)}
# Boden: Rand abschneiden, wo das Rohbild einen dunklen Streifen hat (gespiegelte Kachelung machte daraus breite dunkle Baender): (links, oben, rechts, unten)
HORIZONT_ZUSCHNITT = {"w": (24, 3, 488, 189)}   # Rahmen aus dunklem Fels am Rand weg (links, oben, rechts, unten)
BODEN_ZUSCHNITT = {"f_boden2": (52, 0, 512, 512)}
SPRITES = ["tor", "tafel", "zentrum"]
TOR = {"w": "w_tor2"}
# von Hand: Trümmer am Rand des Rohbilds abschneiden (links, oben, rechts, unten)
SPRITE_BOX = {"w_tor2": (8, 4, 75, 84)}


def lade(n):
    return Image.open(os.path.join(ROH, n + ".png")).convert("RGBA")


def bereinige(im, anteil=0.3, dilatiere=2):
    """Behaelt nur die grossen zusammenhaengenden Teile (Truemmer und Spritzer neben dem Objekt fliegen raus)."""
    a = np.array(im.getchannel("A")) > 8
    d = a.copy()
    for _ in range(dilatiere):   # Luecken von 1-2 Bildpunkten gelten noch als zusammenhaengend
        d = d | np.roll(d, 1, 0) | np.roll(d, -1, 0) | np.roll(d, 1, 1) | np.roll(d, -1, 1)
    lab = np.zeros(a.shape, dtype=np.int32); n = 0; flaechen = {}
    for y, x in zip(*np.nonzero(d)):
        if lab[y, x]: continue
        n += 1; lab[y, x] = n; st = [(y, x)]; f = 0
        while st:
            cy, cx = st.pop(); f += int(a[cy, cx])
            for dy in (-1, 0, 1):
                for dx in (-1, 0, 1):
                    yy, xx = cy + dy, cx + dx
                    if 0 <= yy < a.shape[0] and 0 <= xx < a.shape[1] and d[yy, xx] and not lab[yy, xx]:
                        lab[yy, xx] = n; st.append((yy, xx))
        flaechen[n] = f
    if not flaechen: return im
    gross = max(flaechen.values())
    keep = np.isin(lab, [k for k, f in flaechen.items() if f >= gross * anteil])
    arr = np.array(im); arr[..., 3] = np.where(keep & a, arr[..., 3], 0)
    return Image.fromarray(arr, "RGBA")


def zuschnitt(im, sauber=True, box=None):
    if box:
        arr = np.array(im); m = np.zeros(arr.shape[:2], bool); m[box[1]:box[3], box[0]:box[2]] = True; arr[..., 3] = np.where(m, arr[..., 3], 0); im = Image.fromarray(arr, "RGBA")
    if sauber: im = bereinige(im)
    bb = im.getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox()
    return im.crop(bb) if bb else im


def weich(im, unten=30, seite=16):
    """Wahrzeichen: Unterkante und Seiten laufen in Transparenz aus (das Rohbild ist an der Bildkante hart abgeschnitten)."""
    arr = np.array(im).astype(np.float32); h, w = arr.shape[:2]
    y = np.arange(h)[:, None]; x = np.arange(w)[None, :]
    f = np.clip((h - 1 - y) / unten, 0, 1) * np.clip(x / seite, 0, 1) * np.clip((w - 1 - x) / seite, 0, 1)
    f = f * f * (3 - 2 * f)
    arr[..., 3] *= f
    return Image.fromarray(arr.astype(np.uint8), "RGBA")


def band(n):
    y0, y1 = BAND[n]
    return lade(n).crop((0, y0, 384, y1)).resize((384, 96), Image.NEAREST)


def deck(n):
    x0, x1, y0, y1 = STEG[n]
    return lade(n).crop((x0, y0, x1, y1)).resize((x1 - x0, 96), Image.NEAREST)


def baue(g):
    c = GEBIETE[g]; p = c["p"]; d = os.path.join(AUS, c["ordner"]); os.makedirs(d, exist_ok=True)
    quellen = {}
    def speichere(name, im, roh):
        im.save(os.path.join(d, name), "PNG"); quellen[name] = roh
    if os.path.exists(os.path.join(ROH, c["boden"] + ".png")):
        b = lade(c["boden"])
        if c["boden"] in BODEN_ZUSCHNITT: b = b.crop(BODEN_ZUSCHNITT[c["boden"]])
        speichere("boden.png", b, c["boden"])
    if os.path.exists(os.path.join(ROH, p + "_weg.png")): speichere("weg.png", band(p + "_weg"), p + "_weg")
    if os.path.exists(os.path.join(ROH, p + "_steg.png")): speichere("steg.png", deck(p + "_steg"), p + "_steg")
    for n, ziel in ((GEFAHR.get(p, p + "_gefahr"), "gefahr.png"), (p + "_klippe", "klippe.png")):
        if os.path.exists(os.path.join(ROH, n + ".png")): speichere(ziel, lade(n).crop(GEFAHR_ZUSCHNITT[n]) if n in GEFAHR_ZUSCHNITT else lade(n), n)
    if os.path.exists(os.path.join(ROH, p + "_horizont.png")):
        h = lade(p + "_horizont")
        if p in HORIZONT_ZUSCHNITT: h = h.crop(HORIZONT_ZUSCHNITT[p])
        w, hh = h.size
        z = Image.new("RGBA", (w * 2, hh)); z.paste(h, (0, 0)); z.paste(h.transpose(Image.FLIP_LEFT_RIGHT), (w, 0))
        speichere("horizont.png", z, p + "_horizont")
    for s in SPRITES:
        roh = ZENTRUM.get(p, f"{p}_{s}") if s == "zentrum" else (TOR.get(p, f"{p}_{s}") if s == "tor" else f"{p}_{s}")
        if os.path.exists(os.path.join(ROH, roh + ".png")): speichere(s + ".png", (weich if s == "zentrum" else (lambda i: i))(zuschnitt(lade(roh), box=SPRITE_BOX.get(roh))), roh)
    for s in c["props"]:
        if os.path.exists(os.path.join(ROH, f"{p}_{s}.png")): speichere(f"t_{s}.png", zuschnitt(lade(f"{p}_{s}")), f"{p}_{s}")
    for s in ("zuschauer_a", "zuschauer_b"):
        if os.path.exists(os.path.join(ROH, f"{p}_{s}.png")): speichere(f"t_{s}.png", zuschnitt(lade(f"{p}_{s}")), f"{p}_{s}")
    json.dump({"quelle": "PixelLab pixen (v2/create-image-pixen), bestellt mit scripts/pixellab-zeitfahren-gebiete-13-12.py, Protokoll data/generated/zeitfahren-gebiete-bestellung.json",
               "datum": "2026-12-13", "bau": "python3 -I scripts/baue-zeitfahren-gebiete.py " + g,
               "dateien": quellen, "hinweis": "weg/steg auf 384x96 geschnitten, horizont gespiegelt verdoppelt, Sprites auf die sichtbare Flaeche zugeschnitten; keine Figuren, keine Animationen"},
              open(os.path.join(d, "quellen.json"), "w"), indent=1, ensure_ascii=False)
    print(g, "->", d, sorted(quellen))


if __name__ == "__main__":
    for g in (sys.argv[1:] or list(GEBIETE)):
        baue(g)
