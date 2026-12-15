#!/usr/bin/env python3
"""Zuschnitt Takeshi Welle 1 (ohne Generation): Pappwand aus dem Iso-Bild, Steinpfeiler und Steinsockel per Farbfilter entfernen, danach Loch-Zustand.

    python3 -I scripts/baue-takeshi-welle1.py pappwand
"""
import os, sys
from PIL import Image, ImageFilter

W = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ROH = os.path.join(W, "data", "generated", "takeshi-welle1-roh")
AUS = os.path.join(W, "data", "generated", "takeshi-welle1-bau")


def grau(p):
    r, g, b, a = p
    return a > 0 and abs(r - g) < 22 and abs(g - b) < 26 and max(r, g, b) < 170


def pappwand():
    os.makedirs(AUS, exist_ok=True)
    im = Image.open(os.path.join(ROH, "t_pappwand_iso.png")).convert("RGBA")
    px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            if grau(px[x, y]):
                px[x, y] = (0, 0, 0, 0)
    # kleine Reste (einzelne Pixel/Streifen) entfernen: Alpha-Maske oeffnen
    a = im.getchannel("A").filter(ImageFilter.MinFilter(3)).filter(ImageFilter.MaxFilter(3))
    im.putalpha(Image.composite(im.getchannel("A"), Image.new("L", im.size, 0), a.point(lambda v: 255 if v > 0 else 0)))
    im = im.crop(im.getbbox())
    # Kontrast (PM-Sichtung 15.12.): Pappe dunkler und satter, dunkle Kontur rundum
    px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            if a:
                px[x, y] = (int(r * 0.78), int(g * 0.70), int(b * 0.62), a)
    gross = Image.new("RGBA", (im.width + 4, im.height + 4), (0, 0, 0, 0))
    gross.paste(im, (2, 2))
    rand = gross.getchannel("A").filter(ImageFilter.MaxFilter(3))
    kontur = Image.new("RGBA", gross.size, (24, 14, 8, 255))
    kontur.putalpha(rand)
    kontur.alpha_composite(gross)
    im = kontur
    im.save(os.path.join(AUS, "t_pappwand_iso_zugeschnitten.png"))
    print("pappwand", im.size)


def raetseltor():
    """Eck-Diorama: Bodenplatte per Polygon entfernen, Waende mit Scheibe und Tuer bleiben."""
    from PIL import ImageDraw
    os.makedirs(AUS, exist_ok=True)
    im = Image.open(os.path.join(ROH, "t_raetseltor.png")).convert("RGBA")
    m = Image.new("L", im.size, 0)
    ImageDraw.Draw(m).polygon([(0, 142), (95, 102), (192, 144), (192, 192), (0, 192)], fill=255)
    a = im.getchannel("A")
    a.paste(0, mask=m)
    im.putalpha(a)
    im = im.crop(im.getbbox())
    im.save(os.path.join(AUS, "t_raetseltor_zugeschnitten.png"))
    print("raetseltor", im.size)


def platten2():
    """Rote Figur/Rune auf dem Plattenfeld durch Steingrau ersetzen (Leuchten kommt per Einfaerbung im Spiel)."""
    os.makedirs(AUS, exist_ok=True)
    im = Image.open(os.path.join(ROH, "t_platten2.png")).convert("RGBA")
    px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            if a and r > 70 and r > g + 12 and r > b + 8:
                px[x, y] = (98, 98, 102, a)
    for y in range(22, 47):   # dunkle rote Kontur der Figur (Bereich oben links, von Hand ermittelt)
        for x in range(40, 63):
            r, g, b, a = px[x, y]
            if a and (r - g >= 4 or max(r, g, b) < 62):
                px[x, y] = (98, 98, 102, a)
    im.save(os.path.join(AUS, "t_platten2_bereinigt.png"))
    print("platten2", im.size)


def wippe():
    """Graue Bodenschatten (zwei feste Grautöne) entfernen."""
    os.makedirs(AUS, exist_ok=True)
    im = Image.open(os.path.join(ROH, "t_wippe.png")).convert("RGBA")
    px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            if a and (r, g, b) in ((184, 183, 184), (179, 178, 177)):
                px[x, y] = (0, 0, 0, 0)
    im.crop(im.getbbox()).save(os.path.join(AUS, "t_wippe_ohne_schatten.png"))
    print("wippe", im.getbbox())


def zielband():
    """Frontales Bild in die Iso-Achse scheren (links unten nach rechts oben): je Spalte um 0,5 Pixel je Pixel nach oben versetzen."""
    os.makedirs(AUS, exist_ok=True)
    im = Image.open(os.path.join(ROH, "t_zielband.png")).convert("RGBA")
    im = im.crop(im.getbbox())
    w, h = im.size
    neu = Image.new("RGBA", (w, h + w // 2 + 1), (0, 0, 0, 0))
    for x in range(w):
        neu.paste(im.crop((x, 0, x + 1, h)), (x, (w - 1 - x) // 2))
    neu.save(os.path.join(AUS, "t_zielband_iso.png"))
    print("zielband", neu.size)


def startgatter():
    """Pferch ohne Erdboden: graubraune Bodenfarben entfernen, Zaun (satteres Braun und dunkle Kontur) bleibt."""
    os.makedirs(AUS, exist_ok=True)
    im = Image.open(os.path.join(ROH, "t_startgatter.png")).convert("RGBA")
    px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            if a and 88 < r < 126 and g >= 80 and (r - b) < 42:
                px[x, y] = (0, 0, 0, 0)
    im.crop(im.getbbox()).save(os.path.join(AUS, "t_startgatter_ohne_boden.png"))
    print("startgatter", im.getbbox())


if __name__ == "__main__":
    {"pappwand": pappwand, "raetseltor": raetseltor, "platten2": platten2, "wippe": wippe, "zielband": zielband, "startgatter": startgatter}[sys.argv[1]]()
