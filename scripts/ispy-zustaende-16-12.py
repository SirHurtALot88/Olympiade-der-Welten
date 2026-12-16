#!/usr/bin/env python3
"""I-Spy Zustaende per Skript statt Bestellung (0 Generationen):
 - tor_riss / tor_offen aus f_torkammer2_ausgeschnitten (Rohbild-Zuschnitt, siehe schneide-ispy-probe-16-12.py)
 - sternenuhr_geloest: blaue Pixel der Sternenuhr in Gold umgefaerbt
Ausgabe data/generated/ispy-assets-roh/z_*.png
"""
import os, colorsys, random
from PIL import Image, ImageDraw
W = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = os.path.join(W, "data", "generated", "ispy-assets-roh")
random.seed(7)

def tor_zustaende():
    # Das Rohbild (192x160) wird verwendet, damit die Koordinaten stimmen; Zuschnitt wie schneide-ispy-probe (Polygon f_torkammer2)
    roh = Image.open(os.path.join(D, "f_torkammer2.png")).convert("RGBA")
    m = Image.new("L", roh.size, 0)
    ImageDraw.Draw(m).polygon([(0,0),(192,0),(192,121),(188,123),(103,93),(17,124),(0,124)], fill=255)
    basis = Image.new("RGBA", roh.size, (0, 0, 0, 0)); basis.paste(roh, (0, 0), m)
    tor = [(46,117),(45,66),(50,52),(60,45),(70,42),(80,46),(90,55),(95,66),(96,100)]
    # Riss: gezackte dunkle Linien mit hellem Rand quer durch das Tor
    r = basis.copy(); d = ImageDraw.Draw(r)
    for x0, y0 in ((62, 48), (78, 52)):
        x, y = x0, y0; pts = [(x, y)]
        for _ in range(9):
            x += random.choice((-3, -2, 2, 3)); y += random.choice((5, 6, 7)); pts.append((x, y))
        d.line([(a + 1, b) for a, b in pts], fill=(150, 110, 70, 255), width=1)
        d.line(pts, fill=(14, 8, 6, 255), width=2)
    for k in range(7):
        x = random.randint(52, 90); y = random.randint(60, 105); d.rectangle([x, y, x + 1, y + 1], fill=(190, 150, 100, 255))
    # nur im Torbereich bleiben die Risse, sonst Original
    tm = Image.new("L", roh.size, 0); ImageDraw.Draw(tm).polygon(tor, fill=255)
    out = basis.copy(); out.paste(r, (0, 0), tm); out.crop(basis.getbbox()).save(os.path.join(D, "z_tor_riss.png"))
    # Offen: Tor dunkel, nur ein schmaler Fluegel links bleibt (haengt schief)
    o = basis.copy(); od = ImageDraw.Draw(o)
    from PIL import ImageChops
    tm2 = Image.new("L", roh.size, 0); ImageDraw.Draw(tm2).polygon(tor, fill=255)
    o.paste((10, 8, 14, 255), (0, 0), ImageChops.multiply(tm2, m))
    for k in range(6):
        od.line([(46, 117 - k * 3), (95, 100 - k * 3 - 8)] if False else [(60 + k * 6, 100 - k * 2), (62 + k * 6, 106 - k * 2)], fill=(6, 5, 10, 255))
    fl = Image.new("L", roh.size, 0)
    ImageDraw.Draw(fl).polygon([(46,117),(45,66),(50,52),(55,50),(56,112)], fill=255)
    o.paste(roh, (0, 0), fl)
    o.crop(basis.getbbox()).save(os.path.join(D, "z_tor_offen.png"))

def sternenuhr_geloest():
    im = Image.open(os.path.join(D, "p_sternenuhr.png")).convert("RGBA"); px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            if a and b > r + 25 and b > 90:
                h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
                nr, ng, nb = colorsys.hsv_to_rgb(0.11, min(1, s * 0.95), min(1, v * 1.05))
                px[x, y] = (int(nr * 255), int(ng * 255), int(nb * 255), a)
    im.save(os.path.join(D, "z_sternenuhr_geloest.png"))

tor_zustaende(); sternenuhr_geloest()
