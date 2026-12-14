#!/usr/bin/env python3
"""Zeitfahren-Requisiten ohne Sockel (14.12.): aus den PixelLab-Rohbildern (data/generated/zeitfahren-requisiten-roh/) die Spielbilder unter
public/sprites/welten/zf-requisiten/<gebiet>/ bauen. Deterministisch, ohne Netz.

    python3 -I scripts/baue-zeitfahren-requisiten.py [hoellenschlund|frostpass|wuestenpfad|moorwald ...] [--seite]
    python3 -I scripts/baue-zeitfahren-requisiten.py --bogen    # Kontaktboegen nach /mnt/project-files/requisiten-neu/

Je Gebiet entstehen:
- Einzelteile (Zuschnitt auf die sichtbare Flaeche, Truemmer weg): fels_klein, fels_gross, fels_spitz, fels_breit, baum_a, baum_b, pflanze, busch,
  spez_a, spez_b, bergwertung, gipfel, zuschauer (Moorwald: keiner, siehe README).
- Gruppen, aus den Einzelteilen zusammengesetzt (nur Spiegeln und Versetzen, kein Skalieren, damit die Pixelgroesse gleich bleibt):
  gruppe_felsen, gruppe_hang, gruppe_wald, gruppe_gebiet.
- zu jedem Teil ein weicher Bodenschatten <name>_schatten.png: der Standfleck des Teils (untere Kante der Silhouette), flach gedrueckt und weichgezeichnet,
  schwarz mit hoechstens 45 % Deckkraft. Anker: Mittelpunkt des Schattens = Fusspunkt (Mitte unten) des Teils.
- index.json (Groesse, Fusspunkt, Schatten) und quellen.json.
"""
import importlib.util, json, os, sys
import numpy as np
from PIL import Image, ImageFilter

WURZEL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ROH = os.path.join(WURZEL, "data", "generated", "zeitfahren-requisiten-roh")
AUS = os.path.join(WURZEL, "public", "sprites", "welten", "zf-requisiten")
spec = importlib.util.spec_from_file_location("gebiete", os.path.join(WURZEL, "scripts", "baue-zeitfahren-gebiete.py"))
G = importlib.util.module_from_spec(spec); spec.loader.exec_module(G)

GEBIETE = {"hoellenschlund": "h", "frostpass": "f", "wuestenpfad": "w", "moorwald": "m"}
TEILE = ["fels_klein", "fels_gross", "fels_spitz", "fels_breit", "baum_a", "baum_b", "pflanze", "busch", "spez_a", "spez_b", "bergwertung", "gipfel", "zuschauer"]
# Rohname, wenn nach der Sichtung eine Nachbestellung gilt; None = Teil entfaellt (Rohbild mit Rahmen aus Baeumen, nicht freigestellt)
ROHNAME = {("w", "pflanze"): "w_pflanze2", ("m", "busch"): "m_busch2", ("m", "spez_b"): "m_spez_b2", ("m", "zuschauer"): None}
# Teile, deren Rohbild unten bis zur Bildkante dunkel ist: Unterkante weich auslaufen lassen (Stufen in Bildpunkten)
WEICH_UNTEN = {("m", "spez_a"): 10}
# Gruppen: Liste (Teil, spiegeln, x, Fuss-y) auf einer Flaeche; Fuss-y waechst nach vorn (spaeter gezeichnet = vorn)
GRUPPEN = {
    "gruppe_felsen": [("fels_gross", False, 0, 0), ("fels_klein", False, -46, 4), ("fels_klein", True, 52, 6), ("fels_klein", False, 30, 12)],
    "gruppe_hang": [("fels_spitz", False, -30, 0), ("fels_breit", False, 14, 4), ("fels_spitz", True, 52, 2), ("fels_klein", True, -4, 14)],
    "gruppe_wald": [("baum_a", False, -34, 0), ("baum_b", False, 6, -2), ("baum_a", True, 44, 4), ("busch", False, -12, 12), ("pflanze", True, 28, 14)],
    "gruppe_gebiet": [("spez_a", False, -24, 0), ("spez_a", True, 22, 2), ("spez_b", False, -2, 14), ("spez_b", True, 40, 12)],
}


# Iso-Fassung: Teile, die das Modell auf eine Platte (Raute, Block) gestellt hat. Platte wird im Bau weggeschnitten, der weiche Schatten ersetzt sie.
# schnitt = Anteil der Bildhoehe, ab dem alles wegfaellt; farbe = (Farbname, ab Anteil): Bildpunkte dieser Farbe fallen ab dieser Hoehe weg (Plattenoberflaeche).
# Rohbilder in data/generated/zeitfahren-requisiten-roh/<k>_<art>_iso.png. Nach Sichtung der Rohbilder mit Hoehenlineal gesetzt (14.12.).
PLATTE = {
    ("f", "baum_a"): dict(schnitt=0.77),
    ("f", "zuschauer"): dict(schnitt=0.62, farbe=[("weiss", 0.45), ("dunkelblau", 0.5)], offnen=True),
    ("h", "busch"): dict(schnitt=0.74),
    ("h", "gipfel"): dict(schnitt=0.85),
    ("w", "spez_a"): dict(schnitt=0.77),
    ("m", "spez_b"): dict(schnitt=0.60, offnen=True),
    ("m", "pflanze"): dict(schnitt=1.0, farbe=[("scheibe", 0.62), ("gruenspur", 0.82)]),                      # dunkle Scheibe unter dem Gras
    ("m", "busch"): dict(schnitt=1.0, farbe=("violett", 0.55)),                        # dunkel-lila Scheibe unter dem Farn
    ("m", "gipfel"): dict(schnitt=0.81, farbe=("moos", 0.62), offnen=True),            # Rasenblock unter dem Turm
    ("w", "zuschauer"): dict(schnitt=0.72, farbe=[("sand", 0.36), ("braun", 0.5)], offnen=True),
}
# nicht sauber wegzuschneiden (Platte hat dieselben Farben wie das Teil oder hoeher als der Fuss): Nachbestell-Liste
NACHBESTELLEN = [("h", "zuschauer")]   # Probe h_zuschauer_iso2 stand wieder auf Platte
FARBEN = {"gruenspur": lambda a: (a[..., 1] > a[..., 0] + 30) & (a[..., 1] > a[..., 2] + 25) & (a[..., 1] < 150),
          "scheibe": lambda a: (((a[..., 2] > a[..., 1] + 18) & (a[..., 2] > a[..., 0])) | ((abs(a[..., 0] - a[..., 1]) < 10) & (a[..., 2] > a[..., 0] + 8))) & (a[..., :3].max(axis=2) < 130),
          "violett": lambda a: (a[..., 2] > a[..., 1] + 18) & (a[..., 2] > a[..., 0]) & (a[..., :3].max(axis=2) < 130),
          "moos": lambda a: (a[..., 1] > a[..., 0] + 35) & (a[..., 1] > a[..., 2] + 35) & (a[..., 1] > 110),
          "dunkelblau": lambda a: (a[..., 2] > a[..., 0] + 25) & (a[..., :3].max(axis=2) < 120),
          "braun": lambda a: (a[..., 0] > 130) & (a[..., 1] > 80) & (a[..., 2] < 95) & (a[..., 0] - a[..., 1] > 35) & (a[..., 1] > 75),
          "weiss": lambda a: a[..., :3].min(axis=2) > 185, "sand": lambda a: (a[..., 0] > 190) & (a[..., 1] > 125) & (a[..., 2] < 160) & (a[..., 1] > a[..., 2] + 30)}


# Rohnamen der Iso-Proben "grimy" (Nachbestellung 14.12.), wo sie die erste Iso-Fassung ersetzen
ISO_ROH = {("m", "bergwertung"): "m_bergwertung_iso2", ("h", "bergwertung"): "h_bergwertung_iso2", ("w", "fels_gross"): "w_fels_gross_iso2"}
# Bodenflecken, die zu hell und zu scharf am Rand sind (Wuestenpfad: helle Sandinseln): Fleckfarbe zum Bodenton hin abdunkeln und den Rand weich ausblenden.
# (ab = Hoehenanteil, ab dem der Fleck gesucht wird; farbe = Farbname; ton = Bodenton gemischt mit Anteil tint; breite = Auslaufbreite in Bildpunkten)
FLECK = {
    ("w", "fels_klein"): dict(ab=0.55), ("w", "fels_gross"): dict(ab=0.6), ("w", "fels_spitz"): dict(ab=0.7), ("w", "fels_breit"): dict(ab=0.45),
    ("w", "baum_a"): dict(ab=0.8), ("w", "baum_b"): dict(ab=0.88), ("w", "pflanze"): dict(ab=0.7), ("w", "busch"): dict(ab=0.7),
    ("w", "spez_b"): dict(ab=0.65), ("w", "bergwertung"): dict(ab=0.65), ("w", "gipfel"): dict(ab=0.7),
    ("h", "bergwertung"): dict(ab=0.72, farbe="dunkel", tint=0.0),
    # Moorwald: hellgruene Moosflecken zum Bodenton abdunkeln und weich auslaufen lassen
    ("m", "fels_klein"): dict(ab=0.7, farbe="moos"), ("m", "fels_gross"): dict(ab=0.78, farbe="moos"), ("m", "fels_spitz"): dict(ab=0.8, farbe="moos"),
    ("m", "fels_breit"): dict(ab=0.6, farbe="moos"), ("m", "baum_a"): dict(ab=0.88, farbe="moos"), ("m", "baum_b"): dict(ab=0.88, farbe="moos"),
    ("m", "spez_a"): dict(ab=0.85, farbe="moos"),
}
FLECK_GRUPPE = {("w", "gruppe_felsen"): dict(ab=0.5, tint=0.75), ("w", "gruppe_hang"): dict(ab=0.5, tint=0.75), ("w", "gruppe_wald"): dict(ab=0.5, tint=0.75), ("w", "gruppe_gebiet"): dict(ab=0.5, tint=0.75)}
BODENTON = {"m": "zf-moorwald/boden.png", "w": "zf-wuestenpfad/boden.png", "h": "hoellenschlund-iso/boden.png"}
FARBEN_FLECK = {"sand": lambda a: (a[..., 0] > 190) & (a[..., 1] > 125) & (a[..., 2] < 165) & (a[..., 1] > a[..., 2] + 25),
                "dunkel": lambda a: a[..., :3].max(axis=2) < 110,
                "moos": lambda a: (a[..., 1] > a[..., 0] + 35) & (a[..., 1] > a[..., 2] + 35) & (a[..., 1] > 110)}


def abstand(a, maxi):
    """Abstand jedes deckenden Bildpunkts zum Rand der Silhouette (Schritte der 4er-Nachbarschaft, bis maxi)."""
    d = np.zeros(a.shape, np.int32); cur = a.copy()
    for i in range(1, maxi + 1):
        e = cur.copy(); e[1:-1, 1:-1] = cur[1:-1, 1:-1] & cur[:-2, 1:-1] & cur[2:, 1:-1] & cur[1:-1, :-2] & cur[1:-1, 2:]
        e[0, :] = e[-1, :] = e[:, 0] = e[:, -1] = False
        d[cur & ~e] = i; cur = e
    d[cur] = maxi + 1
    return d


def fleck_weich(im, k, spec):
    arr = np.array(im).astype(np.float32); h = arr.shape[0]
    boden = np.array(Image.open(os.path.join(WURZEL, "public", "sprites", "welten", BODENTON[k])).convert("RGB")).reshape(-1, 3).astype(np.float32).mean(axis=0)
    m = FARBEN_FLECK[spec.get("farbe", "sand")](arr) & (arr[..., 3] > 8); m[:int(h * spec["ab"])] = False
    t = spec.get("tint", 0.55)
    arr[..., :3][m] = arr[..., :3][m] * (1 - t) + boden * t
    br = spec.get("breite", 6)
    d = abstand(arr[..., 3] > 8, br)
    f = np.clip(d / (br + 1.0), 0.0, 1.0); f = f * f * (3 - 2 * f)
    arr[..., 3] = np.where(m, arr[..., 3] * np.maximum(f, 0.0), arr[..., 3])
    return Image.fromarray(arr.astype(np.uint8), "RGBA")


def platte_weg(im, spec):
    arr = np.array(im); h = arr.shape[0]
    arr[int(h * spec["schnitt"]):, :, 3] = 0
    f = spec.get("farbe", [])
    for name, ab in ([f] if isinstance(f, tuple) else f):
        m = FARBEN[name](arr.astype(np.int16)); m[:int(h * ab)] = False
        arr[m, 3] = 0
    if spec.get("offnen"):   # duenne Restlinien (Plattenkante) verschwinden, Figuren (>= 2 Bildpunkte dick) bleiben
        a = arr[..., 3] > 8; y0 = int(h * 0.45)
        e = a.copy(); e[1:-1, 1:-1] = a[1:-1, 1:-1] & a[:-2, 1:-1] & a[2:, 1:-1] & a[1:-1, :-2] & a[1:-1, 2:]
        d = e.copy(); d[1:-1, 1:-1] = e[1:-1, 1:-1] | e[:-2, 1:-1] | e[2:, 1:-1] | e[1:-1, :-2] | e[1:-1, 2:]
        d &= a
        a2 = a.copy(); a2[y0:] = d[y0:]
        arr[..., 3] = np.where(a2, arr[..., 3], 0)
    return Image.fromarray(arr, "RGBA")


def lade(n):
    return Image.open(os.path.join(ROH, n + ".png")).convert("RGBA")


def weich_unten(im, stufen):
    arr = np.array(im).astype(np.float32); h = arr.shape[0]
    f = np.clip((h - 1 - np.arange(h)) / stufen, 0, 1)[:, None]
    arr[..., 3] *= f * f * (3 - 2 * f)
    return Image.fromarray(arr.astype(np.uint8), "RGBA")


ISO = "--seite" not in sys.argv   # Standard seit 14.12.: Iso-Fassung (Rohnamen mit Endung _iso); --seite baut die Seitenansicht aus #2258


# Teile, die es in der Iso-Fassung (noch) nicht gibt: Zuschauer Hoellenschlund (drei Versuche, immer auf Platte), Moorwald-Zuschauer
AUSLASSEN = {("h", "zuschauer"), ("m", "zuschauer")}


def teil(k, art):
    if ISO and (k, art) in AUSLASSEN:
        return None, None
    name = ISO_ROH.get((k, art), f"{k}_{art}_iso") if ISO else ROHNAME.get((k, art), f"{k}_{art}")
    if not os.path.exists(os.path.join(ROH, name + ".png")):
        return None, None
    if name is None:
        return None, None
    im = lade(name)
    # Zuschauer sind drei getrennte Figuren: niedrige Schwelle, damit keine wegfaellt
    if ISO and (k, art) in PLATTE:
        im = platte_weg(im, PLATTE[(k, art)])
    if ISO and (k, art) in FLECK:
        im = fleck_weich(im, k, FLECK[(k, art)])
    im = G.bereinige(im, anteil=0.08 if art == "zuschauer" else 0.3)
    bb = im.getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox()
    im = im.crop(bb)
    if ISO and (k, art) in PLATTE:
        im = weich_unten(im, 4)
    if (k, art) in WEICH_UNTEN:
        im = weich_unten(im, WEICH_UNTEN[(k, art)])
    return im, name


def schatten(im):
    """Weicher Standfleck: untere Kante der Silhouette, flach gedrueckt, weichgezeichnet. Rueckgabe Bild, Mittelpunkt = Fusspunkt des Teils."""
    a = np.array(im.getchannel("A")) > 8
    h, w = a.shape
    band = max(4, int(h * 0.16))
    fuss = a[h - band:].any(axis=0)                       # wo steht das Teil auf dem Boden
    sh = max(10, min(26, int(w * 0.28)))
    pad = 8
    m = np.zeros((sh + 2 * pad, w + 2 * pad), np.float32)
    # je Spalte ein flacher Bogen, hoechste Deckkraft in der Mitte der Standspanne
    xs = np.nonzero(fuss)[0]
    if len(xs):
        spans = np.split(xs, np.nonzero(np.diff(xs) > 3)[0] + 1)
        for sp in spans:
            x0, x1 = sp[0], sp[-1] + 1; c = (x0 + x1) / 2; r = max((x1 - x0) / 2, 3)
            for x in range(x0 - 3, x1 + 3):
                t = 1 - ((x - c) / (r + 3)) ** 2
                if t <= 0: continue
                hh = int(sh * 0.5 * t ** 0.5) + 1
                cy = pad + sh // 2
                m[cy - hh:cy + hh, x + pad] = np.maximum(m[cy - hh:cy + hh, x + pad], 1.0)
    img = Image.fromarray((m * 255).astype(np.uint8), "L").filter(ImageFilter.GaussianBlur(2.2))
    arr = np.zeros((m.shape[0], m.shape[1], 4), np.uint8)
    arr[..., 3] = (np.array(img).astype(np.float32) * 0.45).astype(np.uint8)
    return Image.fromarray(arr, "RGBA"), (w // 2 + pad, pad + sh // 2)   # (Bild, Mittelpunkt im Schattenbild)


def gruppe(teile, liste):
    """Setzt Einzelteile zusammen; Rueckgabe zugeschnittenes Bild."""
    ps = []
    for art, spieg, x, y in liste:
        if art not in teile: continue
        im = teile[art]
        ps.append((y, x, im.transpose(Image.FLIP_LEFT_RIGHT) if spieg else im))
    if not ps: return None
    ps.sort(key=lambda p: p[0])
    x0 = min(x - im.width // 2 for _, x, im in ps); x1 = max(x + (im.width + 1) // 2 for _, x, im in ps)
    top = min(y - im.height for y, _, im in ps); bot = max(y for y, _, _ in ps)
    W, H = x1 - x0, bot - top
    c = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    for y, x, im in ps:
        c.alpha_composite(im, (x - im.width // 2 - x0, y - im.height - top))
    bb = c.getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox()
    return c.crop(bb)


def baue(gebiet):
    k = GEBIETE[gebiet]
    ziel = os.path.join(AUS, gebiet); os.makedirs(ziel, exist_ok=True)
    for alt in os.listdir(ziel):   # keine Reste aus einer anderen Ansicht (Seite/Iso) stehen lassen
        if alt.endswith(".png"): os.remove(os.path.join(ziel, alt))
    index, quellen, teile = {}, {}, {}
    for art in TEILE:
        im, roh = teil(k, art)
        if im is None: continue
        teile[art] = im; quellen[f"{art}.png"] = roh
    ausgabe = dict(teile)
    for g, liste in GRUPPEN.items():
        im = gruppe(teile, liste)
        if im is not None:
            if (k, g) in FLECK_GRUPPE: im = fleck_weich(im, k, FLECK_GRUPPE[(k, g)])   # Gruppen tragen den hellen Sandfleck der Einzelteile am Fuss: wie dort abdunkeln und weich ausblenden
            ausgabe[g] = im; quellen[f"{g}.png"] = "zusammengesetzt aus " + ", ".join(sorted({a for a, *_ in liste if a in teile}))
    for n, im in ausgabe.items():
        im.save(os.path.join(ziel, n + ".png"), "PNG")
        s, mitte = schatten(im)
        s.save(os.path.join(ziel, n + "_schatten.png"), "PNG")
        index[n] = {"w": im.width, "h": im.height, "fuss": [im.width // 2, im.height], "schatten": {"w": s.width, "h": s.height, "mitte": list(mitte)}}
    json.dump(index, open(os.path.join(ziel, "index.json"), "w"), indent=1)
    json.dump({"ansicht": "iso (isometric=true, view low top-down)" if ISO else "seite", "quelle": "PixelLab pixflux (v2/create-image-pixflux), bestellt mit scripts/pixellab-zeitfahren-requisiten-14-12.py, Protokoll data/generated/zeitfahren-requisiten-bestellung.json",
               "datum": "2026-12-14", "bau": "python3 -I scripts/baue-zeitfahren-requisiten.py " + gebiet, "dateien": quellen,
               "hinweis": "freigestellte Requisiten ohne Boden und Sockel; zu jedem Teil <name>_schatten.png (weicher Bodenschatten, Anker = Fusspunkt); Gruppen aus Einzelteilen zusammengesetzt; keine Figuren, keine Animationen"},
              open(os.path.join(ziel, "quellen.json"), "w"), indent=1, ensure_ascii=False)
    print(gebiet, "->", ziel, len(ausgabe), "Teile")


# ---- Kontaktbogen: Teile auf dem echten Boden des Gebiets, mit Schatten ----
BODEN = {"hoellenschlund": "hoellenschlund-iso/boden.png", "frostpass": "zf-frostpass/boden.png", "wuestenpfad": "zf-wuestenpfad/boden.png", "moorwald": "zf-moorwald/boden.png"}


def bogen(gebiet, aus):
    ziel = os.path.join(AUS, gebiet)
    index = json.load(open(os.path.join(ziel, "index.json")))
    boden = Image.open(os.path.join(WURZEL, "public", "sprites", "welten", BODEN[gebiet])).convert("RGBA")
    Z, W = 2, 1500
    namen = [n for n in index if not n.startswith("gruppe_") and n not in ("bergwertung", "gipfel")] + ["bergwertung", "gipfel"] + [n for n in index if n.startswith("gruppe_")]
    # Zeilen umbrechen, wenn die Breite nicht reicht
    zeilen, akt, x = [], [], 24
    for n in namen:
        if n not in index: continue
        b = index[n]["w"] * Z + 24
        if x + b > W and akt: zeilen.append(akt); akt, x = [], 24
        akt.append(n); x += b
    zeilen.append(akt)
    hoehen = [max(index[n]["h"] for n in r) * Z + 40 for r in zeilen]
    H = sum(hoehen) + 20
    sc = Image.new("RGBA", (W, H), (0, 0, 0, 255))
    for y in range(0, H, boden.height):
        for x in range(0, W, boden.width):
            sc.paste(boden, (x, y))
    y0 = 10
    for r, h in zip(zeilen, hoehen):
        x = 24
        for n in r:
            im = Image.open(os.path.join(ziel, n + ".png")); s = Image.open(os.path.join(ziel, n + "_schatten.png"))
            im = im.resize((im.width * Z, im.height * Z), Image.NEAREST); s = s.resize((s.width * Z, s.height * Z), Image.NEAREST)
            fx, fy = x + im.width // 2, y0 + h - 20
            sc.alpha_composite(s, (fx - index[n]["schatten"]["mitte"][0] * Z, fy - index[n]["schatten"]["mitte"][1] * Z))
            sc.alpha_composite(im, (fx - im.width // 2, fy - im.height))
            x += im.width + 24
        y0 += h
    os.makedirs(aus, exist_ok=True)
    pfad = os.path.join(aus, f"{gebiet}.jpg")
    sc.convert("RGB").save(pfad, "JPEG", quality=90)
    print("Bogen", pfad)


if __name__ == "__main__":
    a = [x for x in sys.argv[1:] if not x.startswith("--")]
    gl = a or list(GEBIETE)
    for g in gl: baue(g)
    if "--bogen" in sys.argv:
        for g in gl: bogen(g, "/mnt/project-files/requisiten-neu")
