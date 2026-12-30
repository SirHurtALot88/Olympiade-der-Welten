#!/usr/bin/env python3
"""Arena-Assets 30.12., erste Runde (Chris: neue bewegte Assets). Erste Runde hoechstens 25 Generationen.

    flock /tmp/pixellab-bestell.lock python3 -I scripts/pixellab-arena-assets-30-12.py startbild <name>
    flock /tmp/pixellab-bestell.lock python3 -I scripts/pixellab-arena-assets-30-12.py bestelle <name>
    python3 -I scripts/pixellab-arena-assets-30-12.py bauen <name>

Baut auf scripts/pixellab-anim-assets-16-12.py auf (je Aufruf genau ein POST, nie wiederholt).
Ausgaben unter /mnt/project-files/arena-assets-30-12/.
"""
import importlib.util
import os
import sys

HIER = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("anim", os.path.join(HIER, "pixellab-anim-assets-16-12.py"))
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)

m.ROH = os.path.join(m.ROOT, "data", "generated", "arena-assets-30-12-roh")
m.LOG = os.path.join(m.ROOT, "data", "generated", "arena-assets-30-12-bestellung.json")
m.AUS = "/mnt/project-files/arena-assets-30-12"
m.LIMIT = 25.0
m.NEU.clear()
m.AUFTRAEGE.clear()


def stueck(name, size, seed, was, bewegung=None, **a):
    start = m.neu(name, size, seed, was)
    if bewegung:
        m.AUFTRAEGE[name] = dict(start=start, description=bewegung, **a)


stueck("kiste", (80, 80), 30101, "a sturdy wooden supply crate with iron corner braces and a rope, seen diagonally from a corner",
       "a heavy blow hits the crate from the left, the planks crack and burst apart, splinters and boards fly outward, then it collapses into a low pile of broken wood",
       frames=12, pad=24, ohne=[2, 3], subject="a wooden supply crate", pose="intact and still")
stueck("tuer-bruch", (96, 112), 30102, "a closed heavy plank wooden door with iron bands set in a free standing grey stone door arch, seen diagonally from a corner",
       "something rams the wooden door from behind, the door bursts into splinters and planks that fly forward and fall, the stone arch stays standing with a dark empty opening",
       frames=12, pad=28, subject="a wooden door in a stone arch", pose="closed")
stueck("fass", (72, 88), 30103, "a big upright oak wine barrel with black iron hoops, seen diagonally from above",
       "the barrel swells and bursts open, staves and iron hoops fly apart, dark red wine splashes outward, leaving broken staves in a heap",
       frames=12, pad=28, ohne=[3, 4, 5, 6], subject="an oak barrel", pose="intact and still")
stueck("baerenfalle", (88, 64), 30104, "an open steel bear trap with two jaws full of sharp teeth lying flat with a short chain, seen diagonally from above",
       "the trap snaps shut violently, both toothed jaws swing up and clamp together, the whole trap jumps a little and rattles",
       frames=8, pad=(12, 32, 12, 8), subject="an open steel bear trap", pose="open and flat")
stueck("pudding", (72, 72), 30105, "a giant glossy pink jelly pudding with a cherry on top on a round white plate, appetizing, seen from high above at 45 degrees",
       "the jelly pudding wobbles heavily from side to side and bounces, the cherry jiggles, the plate stays perfectly still",
       frames=8, loop=True, pad=8, subject="a jelly pudding on a plate", pose="standing still")
stueck("ramen", (80, 64), 30106, "a huge dark ceramic ramen noodle soup bowl with egg halves, meat slices, green onions and a pair of chopsticks, appetizing, seen from high above at 45 degrees")
stueck("kessel", (80, 88), 30107, "an alchemist's black iron cauldron on three legs over glowing embers, filled with glowing green potion, seen diagonally from above",
       "the green potion bubbles and boils, bubbles rise and pop, greenish vapor curls upward, the embers flicker, the cauldron stays perfectly still",
       frames=8, loop=True, pad=(8, 28, 8, 4), subject="an iron cauldron with green potion", pose="simmering")
stueck("tribuene-goblins", (144, 112), 30108, "a small wooden spectator stand with two rows holding six rowdy green goblin and bearded dwarf sports fans holding beer mugs and small pennants, seen diagonally from a corner",
       "the fans jump up and cheer wildly, raise their beer mugs and wave their pennants, then sit down again, the wooden stand stays still",
       frames=8, loop=True, pad=(8, 16, 8, 4), subject="a wooden stand with goblin and dwarf fans", pose="sitting")

# Zweitversuche (erste Sichtung: Falle war nur ein Rahmen, Tribuene mit Grasplatte)
stueck("baerenfalle-b", (88, 72), 30204, "a hunter's bear trap made of two curved semicircular steel jaws with long pointed triangular teeth, jaws wide open lying flat in a circle, round trigger plate in the middle, seen diagonally from above",
       "the two curved toothed jaws snap shut violently upward and clamp together, the trap jumps a little and rattles",
       frames=8, pad=(12, 32, 12, 8), subject="an open bear trap with toothed steel jaws", pose="open and flat")
stueck("tribuene-b", (144, 112), 30208, "a free standing raised wooden bleacher bench made only of timber beams and two plank steps, on it six rowdy sports fans sitting, green goblins and bearded dwarves holding beer mugs and small red pennants, nothing underneath the wooden legs, seen diagonally from a corner",
       "the fans jump up and cheer wildly, raise their beer mugs and wave their pennants, then sit down again, the wooden bench stays still",
       frames=8, loop=True, pad=(8, 16, 8, 4), subject="a wooden bleacher with goblin and dwarf fans", pose="sitting")

if __name__ == "__main__":
    if sys.argv[1] == "kontakt":
        m.kontakt(sys.argv[2], *sys.argv[3:])
    else:
        {"bestelle": m.bestelle, "bauen": m.bauen, "startbild": m.startbild}[sys.argv[1]](sys.argv[2])
