#!/usr/bin/env python3
"""Zuschnitt der I-Spy-Probe (16.12.): nimmt den Boden (Diorama) von den Rohbildern weg, 0 Generationen.
    python3 -I scripts/schneide-ispy-probe-16-12.py   -> data/generated/ispy-assets-roh/*_ausgeschnitten.png
"""
import os
from PIL import Image, ImageDraw
W = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = os.path.join(W, "data", "generated", "ispy-assets-roh")
# Behalte-Polygone in Bildpixeln (alles ausserhalb wird durchsichtig)
POLY = {
 "p_gewoelbe": [[(0,0),(192,0),(192,104),(184,104),(96,74),(8,103),(0,103)]],
 "p_hinweiswand": [[(0,0),(192,0),(192,100),(168,118),(96,86),(20,124),(0,120)], [(118,80),(172,80),(172,118),(145,133),(120,119)]],
 "f_torkammer2": [[(0,0),(192,0),(192,121),(188,123),(103,93),(17,124),(0,124)]],
 "h_sternwarte": [[(0,0),(192,0),(192,127),(190,129),(95,95),(13,129),(0,128)]],
 "h_zeughaus": [[(0,0),(192,0),(192,106),(187,106),(96,73),(6,107),(0,107)]],
 "h_gewoelbe_ecke": [[(0,0),(192,0),(192,113),(185,113),(97,78),(7,114),(0,114)]],
 "h_zeughaus2": [[(0,0),(192,0),(192,107),(188,107),(95,74),(5,107),(0,107)]],
 "f_truhe2": [[(0,0),(96,0),(96,46),(78,54),(57,67),(47,67),(20,54),(0,50)]],
 "f_truhe_auf": [[(0,0),(96,0),(96,58),(78,60),(62,76),(48,78),(30,68),(18,62),(0,62)]],
 "f_schreibtisch": [[(0,0),(128,0),(128,52),(100,64),(70,80),(62,80),(36,68),(20,64),(0,60)]],
 "f_schreibtisch_durchsucht": [[(0,0),(128,0),(128,50),(104,58),(70,80),(50,78),(20,66),(10,60),(0,60)]],
 "f_buecherwand": [[(0,0),(128,0),(128,90),(96,92),(88,98),(54,106),(32,96),(28,92),(0,92)]],
 "f_zeugenstuhl": [[(0,0),(80,0),(80,60),(66,72),(50,86),(40,86),(20,76),(10,70),(0,66)]],
 "f_waage": [[(0,0),(96,0),(96,56),(70,68),(72,80),(60,82),(46,74),(30,66),(26,56),(0,56)]],
 "g_gittertor": [[(0,0),(160,0),(160,76),(140,72),(120,62),(66,92),(50,86),(20,70),(0,66)]],
 "p_torkammer": [[(0,0),(192,0),(192,138),(176,150),(168,152),(150,146),(136,150),(128,140),(124,126),(110,122),(62,106),(50,114),(24,118),(10,114),(0,110)]],
}
for n, polys in POLY.items():
    im = Image.open(os.path.join(D, n + ".png")).convert("RGBA")
    m = Image.new("L", im.size, 0); d = ImageDraw.Draw(m)
    for p in polys: d.polygon(p, fill=255)
    out = Image.new("RGBA", im.size, (0, 0, 0, 0)); out.paste(im, (0, 0), m)
    out = out.crop(out.getbbox()); out.save(os.path.join(D, n + "_ausgeschnitten.png"))
    print(n, out.size)


# Fasswand: die graue Bodenplatte per Farbschluessel entfernen (Platte ist neutralgrau, Faesser braun/blau)
PLATTE = {(34, 33, 34), (92, 91, 91), (57, 57, 56), (71, 71, 71)}
def ohne_platte(n):
    im = Image.open(os.path.join(D, n + ".png")).convert("RGBA"); px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            if px[x, y][:3] in PLATTE: px[x, y] = (0, 0, 0, 0)
    im = im.crop(im.getbbox()); im.save(os.path.join(D, n + "_ausgeschnitten.png")); print(n, im.size)
ohne_platte("d_fasswand")
