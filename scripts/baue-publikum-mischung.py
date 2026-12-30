#!/usr/bin/env python3
"""Zuschauerbloecke je Arena aus den 38 Fan-Figuren vom 16.12. (PixelLab, Herkunft docs/design/fans-biome-16-12.md).

Ersetzt die vier immer gleichen Koepfe (arena/tdm/publikum_*.png). Je Gruppe die alten Masse (64x40 bzw. 64x42), acht je Streifen. Aufruf: python3 -I scripts/baue-publikum-mischung.py <fan-ordner>   (Standard /mnt/project-files/fans)
"""
import json, os, random, sys
from PIL import Image

WURZEL = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
ZIEL = os.path.join(WURZEL, "public", "sprites", "arena", "publikum")
QUELLE = sys.argv[1] if len(sys.argv) > 1 else "/mnt/project-files/fans"

THEMEN = {
    "hoelle": "hoelle_brutalo hoelle_imp hoelle_golem hoelle_kultist hoelle_schaedel hoelle_teufelin hoelle_wasserspeier hoelle_hund",
    "himmel": "himmel_putto himmel_chorengel himmel_wolkenschaf himmel_sonnenwisp",
    "wald": "wald_ent wald_eule wald_fuchs wald_igel wald_pilz moor_frosch dschungel_affe dschungel_chamaeleon frost_yeti himmel_wolkenschaf wueste_kaktus orbital_astronaut",
    "wueste": "wueste_kaktus wueste_mumie wueste_schakal wueste_skorpion",
    "moor": "moor_frosch moor_krokodil moor_zombie moor_irrlicht hoelle_golem",
    "dschungel": "dschungel_affe dschungel_papagei dschungel_chamaeleon dschungel_tiki",
    "orbital": "orbital_alien orbital_astronaut orbital_cyborg orbital_droide orbital_tentakel",
    "frost": "frost_yeti frost_pinguin frost_schneemann frost_eisfee wald_fuchs hoelle_brutalo dschungel_papagei orbital_astronaut",
    "tafel": "moor_frosch hoelle_brutalo wald_igel frost_yeti moor_krokodil wald_fuchs hoelle_golem dschungel_affe",
}


def figur(name, jubel):
    datei = f"{name}-jubel-04.png" if jubel else f"{name}-stand.png"
    im = Image.open(os.path.join(QUELLE, name, datei)).convert("RGBA")
    return im.crop(im.getbbox())


def klein(im, hoehe):
    breite = max(1, round(im.width * hoehe / im.height))
    k = im.resize((breite, hoehe), Image.BOX)
    a = k.getchannel("A").point(lambda v: 255 if v >= 110 else 0)
    k.putalpha(a)
    return k


def block(namen, jubel, saat):
    r = random.Random(saat)
    H = 42 if jubel else 40
    bild = Image.new("RGBA", (64, H), (0, 0, 0, 0))
    folge = []
    while len(folge) < 9:
        runde = list(namen)
        r.shuffle(runde)
        folge += runde
    # hintere Reihe: 5 Figuren, hoeher und abgedunkelt
    for i in range(5):
        k = klein(figur(folge[i], jubel), r.choice([19, 20, 21]))
        dunkel = Image.new("RGBA", k.size, (18, 12, 24, 0))
        dunkel.putalpha(k.getchannel("A").point(lambda v: 90 if v else 0))
        k.alpha_composite(dunkel)
        x = 7 + i * 12 + r.randint(-1, 1)
        fuss = H - 14 - (r.choice([0, 3]) if jubel else r.choice([0, 1]))
        bild.alpha_composite(k, (max(0, min(64 - k.width, x - k.width // 2)), max(0, fuss - k.height)))
    # vordere Reihe: 4 Figuren
    for i in range(4):
        k = klein(figur(folge[5 + i], jubel), r.choice([23, 24, 25]))
        x = 9 + i * 15 + r.randint(-1, 1)
        fuss = H - (r.choice([0, 2, 4]) if jubel else 3)
        bild.alpha_composite(k, (max(0, min(64 - k.width, x - k.width // 2)), max(0, fuss - k.height)))
    if not jubel:  # Holzbank vor den Sitzenden
        px = bild.load()
        for y in range(H - 6, H):
            for x in range(1, 63):
                if y == H - 6 or y == H - 3:
                    px[x, y] = (40, 24, 14, 255)
                elif y < H - 3:
                    px[x, y] = (150, 98, 52, 255) if y == H - 5 else (116, 74, 40, 255)
                elif x in range(5, 8) or x in range(56, 59) or x in range(30, 33):
                    px[x, y] = (78, 48, 26, 255)
    return bild


def main():
    herkunft = {}
    for t, (thema, liste) in enumerate(sorted(THEMEN.items())):
        namen = liste.split()
        ordner = os.path.join(ZIEL, thema)
        os.makedirs(ordner, exist_ok=True)
        for art, jubel in (("sitz", False), ("jubel", True)):
            # acht verschiedene Gruppen nebeneinander (je 64 breit); die Engine schneidet sie aus und spiegelt (publikumBank)
            gruppen = [block(namen, jubel, 1000 * t + 50 * jubel + j) for j in range(8)]
            streifen = Image.new("RGBA", (8 * 64, gruppen[0].height), (0, 0, 0, 0))
            for j, g in enumerate(gruppen):
                streifen.alpha_composite(g, (64 * j, 0))
            streifen.save(os.path.join(ordner, f"bank_{art}.png"), optimize=True)
        herkunft[thema] = {"paket": "PixelLab", "figuren": namen, "gebaut_mit": "scripts/baue-publikum-mischung.py", "generationen": 0,
                           "vorlage": "Fan-Figuren 16.12. (docs/design/fans-biome-16-12.md), nur zusammengesetzt"}
    with open(os.path.join(ZIEL, "quellen.json"), "w", encoding="utf-8") as f:
        json.dump(herkunft, f, ensure_ascii=False, indent=1)


if __name__ == "__main__":
    main()
