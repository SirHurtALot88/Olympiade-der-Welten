#!/usr/bin/env python3
"""I-Spy-Moebel je Raum (30.12.): Horror-Gruft und Aztekentempel, je fuenf Fundorte. Hoechstens 40 Generationen.

    flock /tmp/pixellab-bestell.lock python3 scripts/pixellab-ispy-raeume-30-12.py startbild <name>
    flock /tmp/pixellab-bestell.lock python3 scripts/pixellab-ispy-raeume-30-12.py bestelle <name>
    python3 scripts/pixellab-ispy-raeume-30-12.py bauen <name>

Baut auf scripts/pixellab-anim-assets-16-12.py auf (je Aufruf genau ein POST, nie wiederholt). Der offene Zustand ist das
letzte Bild der Oeffnen-Folge, so passen zu und offen genau aufeinander.
"""
import importlib.util
import os
import sys

HIER = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("anim", os.path.join(HIER, "pixellab-anim-assets-16-12.py"))
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)

m.ROH = os.path.join(m.ROOT, "data", "generated", "ispy-raeume-30-12-roh")
m.LOG = os.path.join(m.ROOT, "data", "generated", "ispy-raeume-30-12-bestellung.json")
m.AUS = "/mnt/project-files/ispy-raeume-30-12"
m.LIMIT = 49.0   # 19 fuer Horror/Azteken, 30 fuer Museum, Lost Place, Ruinengarten
m.NEU.clear()
m.AUFTRAEGE.clear()


def stueck(name, size, seed, was, bewegung=None, **a):
    start = m.neu(name, size, seed, was)
    if bewegung:
        m.AUFTRAEGE[name] = dict(start=start, description=bewegung, **a)


ECKE = ", seen diagonally from a corner"
# Horror-Gruft
stueck("horror_truhe", (96, 80), 31201, "a closed heavy grey stone sarcophagus with a carved skull on the lid and iron chains" + ECKE,
       "the heavy stone lid grinds slowly sideways and tilts off, pale green light and mist rise out of the open coffin, the stone box stays still",
       frames=8, pad=(8, 24, 8, 4), subject="a closed stone sarcophagus", pose="closed")
stueck("horror_schreibtisch", (96, 80), 31202, "a gothic black stone altar table with an open ancient spell book, three dripping red candles and a small skull" + ECKE,
       "the pages of the book flip wildly, the book slides off and the candles topple over, papers scatter, the stone table stays still",
       frames=8, pad=(8, 12, 8, 4), subject="a stone altar with a book and candles", pose="tidy")
stueck("horror_schrank", (72, 104), 31203, "a tall rusty iron cage with a closed barred door and a heavy padlock, bones inside" + ECKE,
       "the padlock falls off and the barred cage door swings wide open, the cage stays still",
       frames=8, pad=(20, 8, 20, 4), subject="a closed iron cage", pose="door closed")
stueck("horror_stuhl", (72, 88), 31204, "a skeleton sitting slumped on a tall spiked black iron chair, chained at the wrists" + ECKE)
stueck("horror_tor", (112, 112), 31205, "a closed wrought iron crypt gate with sharp spikes set in a short mossy dark stone arch" + ECKE,
       "the iron gate bends, cracks and swings wide open inward leaving a dark passage, the stone arch stays still",
       frames=8, pad=12, subject="a closed iron crypt gate in a stone arch", pose="closed")
# Aztekentempel
stueck("aztec_truhe", (96, 80), 31211, "a closed aztec treasure casket of carved stone and gold plates with a golden sun face and turquoise inlays, on short legs" + ECKE,
       "the golden lid lifts and swings open, bright golden light and gold glitter rise out, the casket stays still",
       frames=8, pad=(8, 24, 8, 4), subject="a closed aztec golden casket", pose="closed")
stueck("aztec_schreibtisch", (96, 80), 31212, "a low aztec stone offering table with carved glyph tablets, an open folded codex scroll and a small jade figure" + ECKE,
       "the stone tablets slide off the table, the codex scroll unrolls and pieces scatter, the stone table stays still",
       frames=8, pad=(12, 12, 12, 4), subject="an aztec stone table with tablets", pose="tidy")
stueck("aztec_schrank", (80, 104), 31213, "a tall upright round aztec calendar stone wheel with carved glyph rings mounted on a stone base" + ECKE,
       "the carved rings of the stone wheel rotate and a hidden compartment in the middle slides open with green jade glow, the base stays still",
       frames=8, pad=12, subject="an aztec calendar stone", pose="still and closed")
stueck("aztec_stuhl", (72, 96), 31214, "a large carved aztec stone head statue with a feather headdress and glowing amber eyes on a small stepped pedestal" + ECKE)
stueck("aztec_tor", (112, 112), 31215, "a closed aztec temple door slab with a carved feathered serpent, set in a short stepped stone arch with vines" + ECKE,
       "the heavy stone slab cracks and slides upward into the arch leaving a dark passage, dust falls, the arch stays still",
       frames=8, pad=12, subject="a closed aztec stone door", pose="closed")

# Zweitversuch: erster Entwurf mit Grasplatte
stueck("horror_tor_b", (104, 112), 31305, "only a tall closed black wrought iron double gate with sharp spikes between two narrow weathered dark stone pillars topped with skulls, the pillars end flat at the bottom, nothing in front, no grass, no plants, no paving" + ECKE,
       "the two iron gate leaves bend, crack and swing wide open inward, the padlock breaks off, the stone pillars stay still",
       frames=8, pad=12, subject="a closed iron gate between two stone pillars", pose="closed")

# Museum, Lost Place, Ruinengarten (30.12., zweite Runde)
def raum(r, seed, truhe, schreib, schrank, stuhl, tor):
    stueck(r + "_truhe", (96, 80), seed + 1, truhe[0] + ECKE, truhe[1], frames=8, pad=(8, 24, 8, 4), subject=truhe[2], pose="closed")
    stueck(r + "_schreibtisch", (96, 80), seed + 2, schreib[0] + ECKE, schreib[1], frames=8, pad=(12, 12, 12, 4), subject=schreib[2], pose="tidy")
    stueck(r + "_schrank", (72, 104), seed + 3, schrank[0] + ECKE, schrank[1], frames=8, pad=(20, 8, 20, 4), subject=schrank[2], pose="door closed")
    stueck(r + "_stuhl", (72, 96), seed + 4, stuhl + ECKE)
    stueck(r + "_tor", (112, 112), seed + 5, tor[0] + ECKE, tor[1], frames=8, pad=12, subject=tor[2], pose="closed")


raum("museum", 31400,
     ("a closed golden jeweled reliquary shrine chest with a domed lid on a short dark marble plinth", "the domed golden lid swings open, bright white light and sparkles rise out, the plinth stays still", "a closed golden reliquary shrine"),
     ("a museum glass display case table with a dark wooden frame, ancient artifacts and a golden mask under the closed glass", "the glass lid bursts open, glass shards and the artifacts scatter, the wooden table stays still", "a museum display case table"),
     ("a tall closed museum glass cabinet with a brass frame holding old vases and relics", "the glass cabinet door swings wide open, the cabinet stays still", "a closed museum glass cabinet"),
     "an empty full plate armor suit standing guard with a halberd on a small round marble pedestal",
     ("a closed tall bronze museum double door with relief panels set in a short white marble arch with columns", "the two bronze door leaves swing wide open inward showing a dark passage, the marble arch stays still", "a closed bronze double door in a marble arch"))
raum("lostplace", 31500,
     ("a closed heavy rusty old iron safe box with a round combination wheel, peeling paint", "the round wheel spins and the heavy safe door swings open, yellow light and banknotes spill out, the safe stays still", "a closed rusty safe"),
     ("an old rusty metal control desk with a cracked green screen monitor, switches and loose cables", "the monitor flickers and sparks, cables snap loose and papers scatter, the metal desk stays still", "a rusty control desk with a monitor"),
     ("a tall closed rusty dented metal locker with vent slits and a padlock", "the padlock breaks off and the locker door swings wide open, the locker stays still", "a closed rusty metal locker"),
     "a broken mannequin sitting slumped in an old rusty wheelchair",
     ("a closed rusty steel bunker blast door with a wheel handle and faded yellow hazard stripes set in a short cracked concrete frame", "the wheel turns and the heavy steel door swings wide open leaving a dark passage, the concrete frame stays still", "a closed rusty bunker door"))
raum("ruinengarten", 31600,
     ("a closed mossy stone chest wrapped in thick roots with small glowing white flowers", "the roots pull back and the mossy stone lid lifts open, soft golden light and petals rise out, the stone chest stays still", "a closed root covered stone chest"),
     ("a round mossy stone table with a bronze sundial, old scrolls and ivy", "the sundial topples, the scrolls unroll and leaves scatter, the stone table stays still", "a mossy stone table with a sundial"),
     ("a tall thick hollow tree trunk with a small closed round wooden door and iron hinges, mushrooms on the bark", "the round wooden door swings wide open with green firefly glow inside, the tree trunk stays still", "a hollow tree trunk with a closed door"),
     "a crouching moss covered stone gargoyle on a short cracked pillar",
     ("a closed rusty ornate garden gate overgrown with rose vines between two crumbling ivy covered stone pillars", "the two gate leaves tear through the vines and swing wide open inward, the stone pillars stay still", "a closed garden gate between two stone pillars"))

if __name__ == "__main__":
    if sys.argv[1] == "kontakt":
        m.kontakt(sys.argv[2], *sys.argv[3:])
    else:
        {"bestelle": m.bestelle, "bauen": m.bauen, "startbild": m.startbild}[sys.argv[1]](sys.argv[2])
