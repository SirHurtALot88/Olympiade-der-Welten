#!/usr/bin/env python3
"""Essstufen 0 (voll) bis 3 (fast leer) je Gericht fuer die Teller der Wettessen-Arena, aus den vorhandenen Bildern geschnitten.

Keine Bestellung. Pudding und Ramen kommen fertig aus der Asset-Runde 30.12. (Ordner `essen/`). Aufruf:
python3 -I scripts/baue-wettessen-teller.py [essen-ordner]
"""
import json, os, shutil, sys
from PIL import Image, ImageDraw

WURZEL = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
G = os.path.join(WURZEL, "public", "sprites", "arena", "wettessen", "gerichte")
ZIEL = os.path.join(WURZEL, "public", "sprites", "arena", "wettessen", "stufen")
ESSEN = sys.argv[1] if len(sys.argv) > 1 else "/mnt/project-files/arena-assets-30-12/essen"


def bild(n):
    im = Image.open(os.path.join(G, n + ".png")).convert("RGBA")
    return im.crop(im.getbbox())


def passend(im, breite):
    h = round(im.height * breite / im.width)
    return im.resize((breite, h), Image.NEAREST)


def teller():
    return passend(bild("teller2"), 72)


def leinwand():
    return Image.new("RGBA", (72, 64), (0, 0, 0, 0))


def kruemel(c, farbe):
    d = ImageDraw.Draw(c)
    for x, y in ((25, 45), (38, 50), (46, 43), (31, 52), (41, 40)):
        d.rectangle([x, y, x + 1, y + 1], fill=farbe)


def teile(name, breite, orte, farbe):
    """Mehrere Stuecke auf dem Teller; je Stufe eines weniger, zum Schluss Reste."""
    t = teller(); st = passend(bild(name), breite); aus = []
    for n in (3, 2, 1, 0):
        c = leinwand(); c.alpha_composite(t, (0, 64 - t.height))
        for x, y in orte[:n]:
            c.alpha_composite(st, (x - st.width // 2, y - st.height))
        if n < 3:
            kruemel(c, farbe)
        aus.append(c)
    return aus


def stapel():
    """Pfannkuchenturm: je Stufe wird er von oben niedriger."""
    t = teller(); turm = passend(bild("pfannkuchen"), 46); aus = []
    fuss = int(turm.height * 0.20)
    for anteil in (1.0, 0.68, 0.40, 0.0):
        c = leinwand(); c.alpha_composite(t, (0, 64 - t.height))
        if anteil:
            weg = int((turm.height - fuss) * (1 - anteil))
            c.alpha_composite(turm.crop((0, weg, turm.width, turm.height)), (36 - turm.width // 2, 60 - turm.height + weg))
        else:
            kruemel(c, (214, 150, 40, 255))
        aus.append(c)
    return aus


def chili():
    """Chili-Topf: die Fuellung im Napf wird kleiner."""
    napf = passend(bild("chili"), 56); aus = []
    W, H = napf.size
    cx, cy, rx, ry = W / 2, H * 0.43, W * 0.39, H * 0.30
    innen = napf.crop((int(cx - rx), int(cy - ry), int(cx + rx), int(cy + ry)))
    for g in (1.0, 0.72, 0.46, 0.0):
        k = napf.copy()
        if g < 1:
            # die Schote ragt ueber den Napfrand hinaus: der Stiel (gruen/rot oberhalb der Oeffnung) geht mit
            q = k.load()
            for y in range(int(cy - ry * 0.55)):
                for x in range(W):
                    r, gr, b, a = q[x, y]
                    if a and abs(x - cx) < rx * 0.75 and ((gr > r and gr > b) or (r > 150 and gr < 60)):
                        q[x, y] = (0, 0, 0, 0)
            d = ImageDraw.Draw(k)
            d.ellipse([cx - rx, cy - ry, cx + rx, cy + ry], fill=(58, 28, 20, 255), outline=(120, 70, 40, 255))
            if g:
                w, h = int(innen.width * g), int(innen.height * g)
                maske = Image.new("L", (w, h), 0); ImageDraw.Draw(maske).ellipse([0, 0, w - 1, h - 1], fill=255)
                k.paste(innen.resize((w, h), Image.NEAREST), (int(cx - w / 2), int(cy - h / 2 + (1 - g) * 6)), maske)
            else:
                d.line([cx - 10, cy + 3, cx + 9, cy - 2], fill=(150, 60, 30, 255), width=2)
        c = leinwand(); c.alpha_composite(k, (36 - W // 2, 64 - H))
        aus.append(c)
    return aus


def main():
    os.makedirs(ZIEL, exist_ok=True)
    mengen = {
        "wurst": teile("wurst", 38, [(36, 44), (28, 54), (46, 56)], (120, 60, 34, 255)),
        "wings": teile("wings", 38, [(36, 44), (24, 56), (49, 56)], (170, 90, 40, 255)),
        "austern": teile("austern", 40, [(36, 42), (25, 55), (48, 55)], (190, 190, 200, 255)),
        "pfannkuchen": stapel(),
        "chili": chili(),
    }
    for n, l in mengen.items():
        for i, im in enumerate(l):
            im.save(os.path.join(ZIEL, f"{n}-{i}.png"), optimize=True)
    for n in ("pudding", "ramen"):
        for i in range(4):
            shutil.copyfile(os.path.join(ESSEN, f"{n}-{i}.png"), os.path.join(ZIEL, f"{n}-{i}.png"))
    with open(os.path.join(ZIEL, "quellen.json"), "w", encoding="utf-8") as f:
        json.dump({n: {"paket": "PixelLab", "gebaut_mit": "scripts/baue-wettessen-teller.py", "generationen": 0,
                       "vorlage": "Arena-Assets 30.12." if n in ("pudding", "ramen") else "wettessen/gerichte/" + n + ".png"}
                   for n in ("wurst", "wings", "austern", "pfannkuchen", "chili", "pudding", "ramen")}, f, ensure_ascii=False, indent=1)


if __name__ == "__main__":
    main()
