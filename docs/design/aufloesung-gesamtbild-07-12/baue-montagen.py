#!/usr/bin/env python3
"""Montagen zur Aufloesungsfrage (docs/design/aufloesung-gesamtbild-07-12.md).

Nimmt echte Arena-Aufnahmen (scripts/miss-figurgroesse-07-12.mjs, Leinwand in der Pixeldichte der App bei 1920 bzw. 2560
Fensterbreite) und setzt dieselben Figuren in vier Kamera-Varianten hinein:
  1  Heute (Zoom 1):   alle Figuren auf die heutige Spielhoehe gerechnet, wie es der Motor tut (naechster Nachbar)
  2  1:1 ohne Zoom:    hochaufgeloeste Figuren in voller Aufloesung vor der unveraenderten Kulisse (Riesen im Bild)
  3  Zoom 1,5:         Ausschnitt 1,5-fach, Kulisse hochgezogen (naechster Nachbar), alle Figuren auf dieselbe Welthoehe
  4  Zoom 2:           Ausschnitt 2-fach
Unter jeder Figur steht der Faktor Bildschirm-px je Sprite-px: 1,00 = jedes gezeichnete Pixel ist genau ein Bildschirmpixel.

Aufruf: /usr/bin/python3 docs/design/aufloesung-gesamtbild-07-12/baue-montagen.py
"""
import json, os, sys
from PIL import Image, ImageDraw, ImageFont

HIER = os.path.dirname(os.path.abspath(__file__))
WURZEL = os.path.abspath(os.path.join(HIER, "..", "..", ".."))
AUF = os.path.join(HIER, "aufnahmen")
AUS = os.path.join(HIER, "montagen")
os.makedirs(AUS, exist_ok=True)
SCHRIFT = os.path.join(WURZEL, "public/fonts/barlow-condensed-latin-600-normal.woff2")
def schrift(g): return ImageFont.truetype(SCHRIFT, g)

# Figuren: (Etikett, Ordner, Farbe). Blick: east fuer Bahn/Feld, south fuer Buehne.
FIGUREN = [
    ("Kanon 80\nAbyssalfin", os.path.join(HIER, "figuren/kanon-abyssalfin"), (255, 205, 96)),
    ("v3 128\nMeerwesen", os.path.join(HIER, "figuren/v3-128"), (120, 220, 255)),
    ("v3 168\nMeerwesen", os.path.join(HIER, "figuren/v3-168"), (190, 150, 255)),
    ("Kanon 80\nEnforcer", os.path.join(WURZEL, "public/sprites/figuren/enforcer"), (255, 205, 96)),
    ("Bestand 128\nA-Kalya", os.path.join(WURZEL, "public/sprites/figuren/a-kalya"), (120, 220, 255)),
    ("Bestand 168\nLilithara", os.path.join(WURZEL, "public/sprites/figuren/lilithara"), (190, 150, 255)),
]
KANON = {0, 3}   # Figuren, die heute schon so im Spiel stehen

def lade(ordner, blick):
    im = Image.open(os.path.join(ordner, blick + ".png")).convert("RGBA")
    return im.crop(im.getbbox())

# Je Disziplin: Aufnahme-Zeitpunkt, Blick, Mitte des Ausschnitts und Fusslinie als Anteil der Leinwand (0..1)
SZENEN = json.load(open(os.path.join(HIER, "szenen.json")))
MESS = json.load(open(os.path.join(HIER, "messung.json")))

def heutige_hoehe(d, breite):
    """Bildschirmhoehe (px) einer Figur der Groesse 5 heute: Median ueber die gemessenen PixelLab-Figuren, auf Groessenfaktor 1,022 bezogen."""
    if "h0" in SZENEN[d]: return SZENEN[d]["h0"][str(breite)]   # eigene Leinwand (Mini-DM): von Hand aus der Messung uebernommen
    e = MESS["figurhoehe"][d][str(breite)]
    return e[{"max": "hoehe_groesse5_max", "min": "hoehe_groesse5_min"}.get(SZENEN[d].get("hoehe"), "hoehe_groesse5")]

PW, PH = 960, 540

def panel(aufnahme, szene, h0, zoom, nativ, titel, unter, blick):
    W, H = aufnahme.size
    cx, cy = szene["mitte"][0] * W, szene["mitte"][1] * H
    aw, ah = PW / zoom, PH / zoom
    x0 = min(max(cx - aw / 2, 0), W - aw); y0 = min(max(cy - ah / 2, 0), H - ah)
    aus = aufnahme.crop((round(x0), round(y0), round(x0 + aw), round(y0 + ah))).resize((PW, PH), Image.NEAREST).convert("RGBA")
    fuss = (szene["fuss"] * H - y0) * zoom
    fuss = min(max(fuss, 150), PH - 40)
    z = ImageDraw.Draw(aus)
    bilder = []
    for i, (name, ordner, farbe) in enumerate(FIGUREN):
        im = lade(ordner, blick)
        if nativ and i not in KANON: f = 1.0
        else: f = h0 * zoom / im.height
        g = im.resize((max(1, round(im.width * f)), max(1, round(im.height * f))), Image.NEAREST)
        bilder.append((name, g, f, farbe))
    luecke = 26
    gesamt = sum(b[1].width for b in bilder) + luecke * (len(bilder) - 1)
    x = max(8, (PW - gesamt) // 2) + szene.get("dx", 0)
    for name, g, f, farbe in bilder:
        # Bodenschatten wie im Motor (flache Ellipse)
        s = Image.new("RGBA", aus.size, (0, 0, 0, 0)); sz = ImageDraw.Draw(s)
        sz.ellipse((x + g.width * 0.12, fuss - g.height * 0.05, x + g.width * 0.88, fuss + g.height * 0.05), fill=(0, 0, 0, 70))
        aus.alpha_composite(s)
        oben = round(fuss - g.height)
        if oben < 0: g = g.crop((0, -oben, g.width, g.height)); oben = 0
        aus.alpha_composite(g, (round(x), oben))
        t = "×" + ("%.2f" % f).replace(".", ",")
        fnt = schrift(19)
        tw = z.textlength(t, font=fnt)
        tx = x + g.width / 2 - tw / 2; ty = min(fuss + 8, PH - 26)
        z.rectangle((tx - 5, ty - 1, tx + tw + 5, ty + 22), fill=(10, 14, 22, 215))
        z.text((tx, ty), t, font=fnt, fill=farbe)
        x += g.width + luecke
    # Kopfzeile
    z.rectangle((0, 0, PW, 34), fill=(10, 14, 22, 230))
    z.text((10, 4), titel, font=schrift(24), fill=(255, 255, 255))
    tw = z.textlength(unter, font=schrift(18))
    z.text((PW - tw - 10, 8), unter, font=schrift(18), fill=(170, 190, 215))
    return aus

# ---- Zusatzvariante (Chris/Ramona moegen den Kanon-Chibi-Stil lieber): Kanon 80 pixelgenau verdoppelt ----
KANON_FIGUREN = [("Abyssalfin", os.path.join(HIER, "figuren/kanon-abyssalfin"))] + [
    (n, os.path.join(WURZEL, "public/sprites/figuren", s)) for n, s in (("Enforcer", "enforcer"), ("Murky", "murky"), ("Amarie", "amarie"), ("Myrkos", "myrkos"))]
GELB, BLAU, LILA = (255, 205, 96), (120, 220, 255), (190, 150, 255)

def panel_frei(aufnahme, szene, zoom, liste, titel, unter, blick):
    """Wie panel(), aber mit frei vorgegebenem Faktor je Figur: liste = [(Ordner, Faktor, Farbe)]."""
    W, H = aufnahme.size
    cx, cy = szene["mitte"][0] * W, szene["mitte"][1] * H
    aw, ah = PW / zoom, PH / zoom
    x0 = min(max(cx - aw / 2, 0), W - aw); y0 = min(max(cy - ah / 2, 0), H - ah)
    aus = aufnahme.crop((round(x0), round(y0), round(x0 + aw), round(y0 + ah))).resize((PW, PH), Image.NEAREST).convert("RGBA")
    fuss = min(max((szene["fuss"] * H - y0) * zoom, 190), PH - 40)
    z = ImageDraw.Draw(aus)
    bilder = []
    for ordner, f, farbe in liste:
        im = lade(ordner, blick)
        bilder.append((im.resize((max(1, round(im.width * f)), max(1, round(im.height * f))), Image.NEAREST), f, farbe))
    luecke = 22
    x = max(8, (PW - sum(b[0].width for b in bilder) - luecke * (len(bilder) - 1)) // 2)
    for g, f, farbe in bilder:
        s = Image.new("RGBA", aus.size, (0, 0, 0, 0))
        ImageDraw.Draw(s).ellipse((x + g.width * 0.12, fuss - g.height * 0.05, x + g.width * 0.88, fuss + g.height * 0.05), fill=(0, 0, 0, 70))
        aus.alpha_composite(s)
        oben = round(fuss - g.height)
        if oben < 0: g = g.crop((0, -oben, g.width, g.height)); oben = 0
        aus.alpha_composite(g, (round(x), oben))
        t = "×" + ("%.2f" % f).replace(".", ","); fnt = schrift(19); tw = z.textlength(t, font=fnt)
        tx = x + g.width / 2 - tw / 2; ty = min(fuss + 8, PH - 26)
        z.rectangle((tx - 5, ty - 1, tx + tw + 5, ty + 22), fill=(10, 14, 22, 215)); z.text((tx, ty), t, font=fnt, fill=farbe)
        x += g.width + luecke
    z.rectangle((0, 0, PW, 34), fill=(10, 14, 22, 230))
    z.text((10, 4), titel, font=schrift(24), fill=(255, 255, 255))
    tw = z.textlength(unter, font=schrift(18)); z.text((PW - tw - 10, 8), unter, font=schrift(18), fill=(170, 190, 215))
    return aus

def bogen_kanon(d, breite):
    sz = SZENEN[d]
    datei = os.path.join(AUF, "%s-%d-%03ds.jpg" % (d, breite, sz["zeit"]))
    if not os.path.exists(datei): return None
    a = Image.open(datei).convert("RGB"); h0 = heutige_hoehe(d, breite); blick = sz.get("blick", "east")
    v128, v168 = os.path.join(HIER, "figuren/v3-128"), os.path.join(HIER, "figuren/v3-168")
    kanon2 = [(o, 2.0, GELB) for _, o in KANON_FIGUREN]
    za, zb = 124.0 / h0, 153.0 / h0     # Kamera, in der eine Figur 124 px (Kanon-Koerper 62 px mal 2) bzw. 153 px (v3 168 nativ) hoch steht
    kom = lambda x: ("%.2f" % x).replace(".", ",")
    p = [
        panel_frei(a, sz, 1.0, [(o, h0 / lade(o, blick).height, GELB) for _, o in KANON_FIGUREN] + [(v128, h0 / lade(v128, blick).height, BLAU)],
                   "A  Heute (Zoom 1)", "Figur %d px hoch" % round(h0), blick),
        panel_frei(a, sz, za, kanon2 + [(v128, 124.0 / lade(v128, blick).height, BLAU)],
                   "B  Kanon 80 pixelgenau ×2, Kamera dazu passend (Zoom %s)" % kom(za), "rechts v3 128 zum Vergleich", blick),
        panel_frei(a, sz, zb, kanon2 + [(v168, 1.0, LILA)],
                   "C  Kanon 80 pixelgenau ×2 in der Kamera der 168er (Zoom %s)" % kom(zb), "rechts v3 168 nativ", blick),
        panel_frei(a, sz, zb, [(o, 3.0, GELB) for _, o in KANON_FIGUREN[:4]] + [(v168, 1.0, LILA)],
                   "D  Kanon 80 pixelgenau ×3 in derselben Kamera (Zoom %s)" % kom(zb), "rechts v3 168 nativ", blick),
    ]
    rand = 10; kopf = 84
    B = Image.new("RGB", (PW * 2 + rand * 3, PH * 2 + rand * 3 + kopf), (16, 20, 30))
    z = ImageDraw.Draw(B)
    z.text((rand, 6), "%s  ·  Fenster %d×%d  ·  Kanon 80 verdoppelt" % (sz["name"], breite, breite * 9 // 16), font=schrift(34), fill=(255, 255, 255))
    z.text((rand, 48), "Vorhandene Kanon-Figuren (80×80, create-character-pro), von links: Abyssalfin · Enforcer · Murky · Amarie · Myrkos; ganz rechts die v3-Probe. "
           "×2,00 und ×3,00 sind ganze Faktoren: jedes Pixel wird ein gleich großes Quadrat, nichts verschmiert.", font=schrift(19), fill=(170, 190, 215))
    for i, q in enumerate(p):
        B.paste(q.convert("RGB"), (rand + (i % 2) * (PW + rand), kopf + rand + (i // 2) * (PH + rand)))
    B.save(os.path.join(AUS, "kanon-x2-%s-%d.jpg" % (d, breite)), quality=92)
    return p

def bogen(d, breite):
    sz = SZENEN[d]
    datei = os.path.join(AUF, "%s-%d-%03ds.jpg" % (d, breite, sz["zeit"]))
    if not os.path.exists(datei): return None
    a = Image.open(datei).convert("RGB")
    h0 = heutige_hoehe(d, breite)
    blick = sz.get("blick", "east")
    p = [
        panel(a, sz, h0, 1.0, False, "1  Heute: alles auf Spielhöhe gerechnet", "Figur %d px hoch" % round(h0), blick),
        panel(a, sz, h0, 1.0, True, "2  Neue Figuren 1:1, Kulisse unverändert", "128er 120 px, 168er 153 px", blick),
        panel(a, sz, h0, 1.5, False, "3  Kamera-Zoom 1,5", "Figur %d px hoch" % round(h0 * 1.5), blick),
        panel(a, sz, h0, 2.0, False, "4  Kamera-Zoom 2", "Figur %d px hoch" % round(h0 * 2), blick),
    ]
    rand = 10; kopf = 84
    B = Image.new("RGB", (PW * 2 + rand * 3, PH * 2 + rand * 3 + kopf), (16, 20, 30))
    z = ImageDraw.Draw(B)
    z.text((rand, 6), "%s  ·  Fenster %d×%d" % (sz["name"], breite, breite * 9 // 16), font=schrift(34), fill=(255, 255, 255))
    z.text((rand, 48), "Zahl unter der Figur: Bildschirm-px je gezeichnetem Pixel (×1,00 = volle Schärfe, darunter gehen Details verloren, darüber sieht man Klötzchen).  "
           "Figuren von links: Kanon 80 · v3 128 · v3 168 (Probe 07.12.) · Kanon 80 · Bestand 128 · Bestand 168", font=schrift(19), fill=(170, 190, 215))
    for i, q in enumerate(p):
        B.paste(q.convert("RGB"), (rand + (i % 2) * (PW + rand), kopf + rand + (i // 2) * (PH + rand)))
    ziel = os.path.join(AUS, "%s-%d.jpg" % (d, breite))
    B.save(ziel, quality=92)
    return p

if __name__ == "__main__":
    alle = {}
    for d in SZENEN:
        for breite in (1920, 2560):
            p = bogen(d, breite)
            if p: alle[(d, breite)] = p; print("gebaut", d, breite)
    kanon = {}
    for d in SZENEN:
        for breite in (1920, 2560):
            p = bogen_kanon(d, breite)
            if p: kanon[(d, breite)] = p
    kr = [k for k in kanon if k[1] == 1920]
    if kr:
        f = 0.6; pw, ph = round(PW * f), round(PH * f); rand = 8; kopf = 96
        K = Image.new("RGB", ((pw + rand) * 4 + rand, kopf + (ph + rand + 30) * len(kr) + rand), (16, 20, 30))
        z = ImageDraw.Draw(K)
        z.text((rand, 6), "Kanon-Chibi-Stil in groß: vorhandene 80er-Figuren pixelgenau ×2 (und ×3), Arenen bei 1920×1080", font=schrift(38), fill=(255, 255, 255))
        z.text((rand, 54), "A heute · B Kanon ×2 mit passender Kamera (rechts v3 128) · C Kanon ×2 in der Kamera der 168er (rechts v3 168 nativ) · D Kanon ×3 in derselben Kamera. "
               "Figuren: Abyssalfin · Enforcer · Murky · Amarie · Myrkos.", font=schrift(20), fill=(170, 190, 215))
        for r, k in enumerate(kr):
            y = kopf + r * (ph + rand + 30)
            z.text((rand, y), SZENEN[k[0]]["name"], font=schrift(24), fill=(255, 220, 130))
            for i, q in enumerate(kanon[k]):
                K.paste(q.convert("RGB").resize((pw, ph), Image.LANCZOS), (rand + i * (pw + rand), y + 30))
        K.quantize(256, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.FLOYDSTEINBERG).save(os.path.join(HIER, "kontaktbogen-kanon-x2.png"), optimize=True)
        print("Kontaktbogen Kanon", K.size)
    # Kontaktbogen: je Disziplin eine Zeile (1920): Heute | 1:1 ohne Zoom | Zoom 1,5 | Zoom 2, halbe Groesse waere unlesbar -> 2/3
    reihen = [k for k in alle if k[1] == 1920]
    if reihen:
        f = 0.6; pw, ph = round(PW * f), round(PH * f); rand = 8; links = 0; kopf = 96
        K = Image.new("RGB", (links + (pw + rand) * 4 + rand, kopf + (ph + rand + 30) * len(reihen) + rand), (16, 20, 30))
        z = ImageDraw.Draw(K)
        z.text((rand, 6), "Auflösung der Figuren: heutige Arenen bei 1920×1080, vier Kamera-Varianten je Disziplin", font=schrift(38), fill=(255, 255, 255))
        z.text((rand, 54), "Unter jeder Figur: Bildschirm-px je gezeichnetem Pixel. ×1,00 = volle Schärfe · unter 1 gehen Details verloren · über 1 sieht man Klötzchen. "
               "Von links: Kanon 80 · v3 128 · v3 168 · Kanon 80 · Bestand 128 (A-Kalya) · Bestand 168 (Lilithara). Bei 2560×1440 ist alles 1,33-mal größer: dort steht die 128er schon ohne Zoom fast bei ×1.",
               font=schrift(20), fill=(170, 190, 215))
        for r, k in enumerate(reihen):
            y = kopf + r * (ph + rand + 30)
            z.text((rand, y), SZENEN[k[0]]["name"], font=schrift(24), fill=(255, 220, 130))
            for i, q in enumerate(alle[k]):
                K.paste(q.convert("RGB").resize((pw, ph), Image.LANCZOS), (links + rand + i * (pw + rand), y + 30))
        K.quantize(256, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.FLOYDSTEINBERG).save(os.path.join(HIER, "kontaktbogen.png"), optimize=True)
        print("Kontaktbogen", K.size)
