#!/usr/bin/env python3
"""Probe 31.12. (PixelLab-Rest vor dem 7.1.): vier bewegte Stuecke, hoechstens 5 Generationen.

    flock /tmp/pixellab-bestell.lock python3 scripts/pixellab-probe-31-12.py startbild lavafontaene
    flock /tmp/pixellab-bestell.lock python3 scripts/pixellab-probe-31-12.py bestelle <name>
    python3 scripts/pixellab-probe-31-12.py bauen <name>

Baut auf scripts/pixellab-anim-assets-16-12.py auf (je Aufruf genau ein POST, nie wiederholt).
"""
import importlib.util
import os
import sys

HIER = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("anim", os.path.join(HIER, "pixellab-anim-assets-16-12.py"))
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)

m.ROH = os.path.join(m.ROOT, "data", "generated", "probe-31-12-roh")
m.LOG = os.path.join(m.ROOT, "data", "generated", "probe-31-12-bestellung.json")
m.AUS = "/mnt/project-files/pixellab-31-12"
m.LIMIT = 5.0
m.NEU.clear()
m.AUFTRAEGE.clear()
A = os.path.join(m.ROOT, "public", "sprites", "arena")

m.AUFTRAEGE["glutbecken"] = {
    "start": os.path.join(A, "breaking", "ring-glutbecken.png"), "frames": 8, "loop": True, "pad": (12, 26, 12, 4),
    "description": "the glowing embers pulse and the flames flicker and lick upward, small sparks drift up, the iron bowl and its legs stay perfectly still",
    "subject": "an iron brazier full of glowing coals", "pose": "burning steadily",
}
m.AUFTRAEGE["fahnenmast"] = {
    "start": os.path.join(A, "battlefield", "battlefield-fahnenmast.png"), "frames": 8, "loop": True, "pad": (24, 4, 24, 4),
    "description": "the flag waves and billows strongly in the wind, ripples run through the cloth, the pole stays perfectly still",
    "subject": "a flag on a tall pole", "pose": "flag hanging in a light breeze",
}
m.AUFTRAEGE["schachuhr"] = {
    "start": os.path.join(A, "schach", "schachuhr.png"), "frames": 8, "pad": (16, 16, 16, 8),
    "description": "one button on top of the chess clock is slammed down hard and the other button pops up, the whole clock shakes from the hit, a small impact flash, then it stands still again",
    "subject": "a wooden chess clock with two dials and two buttons", "pose": "standing still",
}
start = m.neu("lavafontaene", (96, 112), 311201, "a single burst of glowing molten lava splashing upward, bright orange and yellow liquid with dark red crust drops, only the liquid itself, no rocks, no crater, seen diagonally from above")
m.AUFTRAEGE["lavafontaene"] = {
    "start": start, "frames": 8, "pad": (16, 24, 16, 4),
    "description": "a tall fountain of molten lava shoots up high, drops of lava spray outward to all sides and fall back down, then the fountain collapses into a small glowing puddle",
    "subject": "a splash of molten lava", "pose": "a low burst of lava",
}

if __name__ == "__main__":
    {"bestelle": m.bestelle, "bauen": m.bauen, "startbild": m.startbild}[sys.argv[1]](sys.argv[2])
