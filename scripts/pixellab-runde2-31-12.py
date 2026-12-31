#!/usr/bin/env python3
"""Zweite Runde 31.12.: Kaefig, Ketten (Breaking), Torlicht (Hockey), Blumen (Eiskunstlauf). Hoechstens 8 Generationen.

    flock /tmp/pixellab-bestell.lock python3 scripts/pixellab-runde2-31-12.py startbild|bestelle <name>
    python3 scripts/pixellab-runde2-31-12.py bauen <name>

Baut auf scripts/pixellab-anim-assets-16-12.py auf (je Aufruf genau ein POST, nie wiederholt).
"""
import importlib.util
import os
import sys

HIER = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("anim", os.path.join(HIER, "pixellab-anim-assets-16-12.py"))
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)

m.ROH = os.path.join(m.ROOT, "data", "generated", "runde2-31-12-roh")
m.LOG = os.path.join(m.ROOT, "data", "generated", "runde2-31-12-bestellung.json")
m.AUS = "/mnt/project-files/pixellab-31-12"
m.LIMIT = 8.0
m.NEU.clear()
m.AUFTRAEGE.clear()
B = os.path.join(m.ROOT, "public", "sprites", "arena", "breaking")

m.AUFTRAEGE["kaefig"] = {
    "start": os.path.join(B, "ring-kaefig.png"), "frames": 8, "loop": True, "pad": (20, 4, 20, 8),
    "description": "the hanging iron cage swings slowly like a pendulum to the left and then to the right around the top of its chain, the skeleton inside sways with it, the top end of the chain stays fixed",
    "subject": "an iron cage with a skeleton hanging from a chain", "pose": "hanging straight",
}
m.AUFTRAEGE["ketten"] = {
    "start": os.path.join(B, "ring-ketten.png"), "frames": 8, "loop": True, "pad": (16, 4, 16, 8),
    "description": "the three hanging chains with their hooks sway gently left and right like pendulums, each at a different pace, the wooden bar at the top stays perfectly still",
    "subject": "three iron chains with hooks hanging from a bar", "pose": "hanging straight",
}
torlicht = m.neu("torlicht", (64, 96), 311211, "a hockey goal light, a single red glass warning lamp dome on top of a short dark iron post, the lamp is switched off, seen diagonally from a corner")
m.AUFTRAEGE["torlicht"] = {
    "start": torlicht, "frames": 8, "loop": True, "pad": (20, 20, 20, 4),
    "description": "the red lamp lights up brightly and flashes, a rotating red beam sweeps around with a soft red glow, the iron post stays perfectly still",
    "subject": "a red goal lamp on an iron post", "pose": "lamp off",
}
blumen = m.neu("blumen", (64, 64), 311212, "a small flower bouquet with red roses wrapped in paper with a ribbon, tilted as if flying through the air")
m.AUFTRAEGE["blumen"] = {
    "start": blumen, "frames": 8, "pad": (24, 4, 24, 64),
    "description": "the bouquet falls down in a gentle arc while turning, hits the ground at the bottom with a small bounce, a few petals scatter, then lies still",
    "subject": "a bouquet of roses", "pose": "in the air",
}

if __name__ == "__main__":
    {"bestelle": m.bestelle, "bauen": m.bauen, "startbild": m.startbild}[sys.argv[1]](sys.argv[2])
