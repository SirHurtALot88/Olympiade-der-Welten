#!/usr/bin/env python3
"""Kategorie 5: Nord-Streifen, die zur Kamera drehen (Figuren in den KI-Kaedern nach dem Draft), -> nord2-auftraege.json.
Nord immer als Rueckenfassung (animationen-konzept-07-12.md 5.5a). Aufruf aus der Repo-Wurzel: python3 -I docs/design/figuren-nachbestellung-07-12/baue-nord.py"""
import json, os
HIER = os.path.dirname(os.path.abspath(__file__))
V = "seen from behind, back to the camera the whole time, never turns around, face never visible: "
KEIN = " No second weapon, no other character anywhere in the picture."
LEER = " Only the figure moves, the air around it stays empty."
A = []
def f(slug, ruecken, pose, **t):
    for art, text in t.items():
        if art == "treffer":
            text = "jolts forward away from the camera as if struck in the back, " + text + ", then steadies in the starting pose." + LEER
        elif art == "angriff":
            text = text + ", shoulders staying square, then returns to the starting pose." + KEIN
        elif art == "walk":
            text = text + ", then returns to the starting pose"
        A.append({"slug": slug, "art": art, "richtung": "north", "text": V + text, "subjekt": ruecken[:300], "pose": pose})

f("alarm", "a round dark grey and rust-brown robot seen from directly behind: a rounded riveted metal back, small red boots, a little red staff in one hand", "standing with its back to the camera",
  walk="stomps away from the camera on its short legs with a heavy rolling gait")
f("umbra", "a hooded figure seen from directly behind: a black hood with a bird-like mask beak in profile, a tattered black coat, a pistol held at its side", "standing with its back to the camera, the pistol held low",
  treffer="the tattered coat whipping")
f("bladewalker", "a dark blue armored cyber ninja seen from directly behind: a dark blue helmet, armored back plates with a glowing cyan core, two cyan blades crossed on its back", "standing with its back to the camera, two blades crossed on its back",
  angriff="draws both cyan blades and brings them down in a tight crossing chop toward an unseen target beyond it at the top of the picture")
f("inefinna", "a white-haired angel woman seen from directly behind: very long pale blond hair down her back under a golden halo, a long white and gold cloak", "standing with her back to the camera",
  angriff="raises one hand above her head and a brief crescent of golden light flashes above her toward an unseen target beyond her at the top of the picture")
f("malagor", "a hulking dark demon knight seen from directly behind: two big curved horns on a dark helmet, spiked black shoulder armor, a long tattered black cloak", "standing with his back to the camera",
  treffer="the tattered cloak whipping")
f("xelara", "a tall pale grey alien seen from directly behind: a smooth round grey head, a long black coat", "standing with its back to the camera",
  walk="walks away from the camera in a slow gliding stride, the long black coat swaying", angriff="raises one thin hand above its head and a ring of pale light pulses close around it toward an unseen target beyond it at the top of the picture", treffer="the long black coat whipping")
f("bombblitzer", "a hulking armored football brute seen from directly behind: a dark helmet with a red stripe, spiked black and red shoulder pads with a number nine, a football under one arm", "standing with his back to the camera, the football under his arm",
  walk="stomps away from the camera with a heavy stride, the football under his arm")
f("puschelix", "a small fluffy green moss cat seen from directly behind: leafy fur, pointed leafy ears, a big leafy tail", "sitting with its back to the camera", treffer="the leafy fur puffing up")
f("yinen", "a hooded masked assassin seen from directly behind: a black hood, dark leather armor with shoulder plates, a dark belt", "standing with his back to the camera", treffer="the dark cloth whipping")
f("xylaris", "a winged angel woman seen from directly behind: long white hair, two large golden feathered wings spread behind her, a long green and cream gown", "standing with her back to the camera, wings spread behind her",
  angriff="raises one hand above her head and a ring of golden light pulses close around her toward an unseen target beyond her at the top of the picture, the body staying fully visible")
f("tremble", "a hulking bony green monster seen from directly behind: two curved horns on a dark skull, a ribbed bony back with glowing green spots, long thin arms", "standing with its back to the camera",
  angriff="raises both arms and brings them down in a heavy overhead smash toward an unseen target beyond it at the top of the picture, a few green sparks close around it")
f("sir-ruckus", "a knight rabbit seen from directly behind: two long brown ears sticking out of a steel helmet, silver armor, a short red cape", "standing with his back to the camera",
  angriff="hops forward and swings a quick overhead chop toward an unseen target beyond him at the top of the picture")
f("etherealmind", "a purple-skinned sorceress seen from directly behind: a deep purple hood and a long purple cloak, a tall staff with a golden crescent in her hand", "standing with her back to the camera, the staff upright in her hand",
  angriff="raises the staff above her head and a ring of pink-purple light pulses close around her toward an unseen target beyond her at the top of the picture")
json.dump(A, open(os.path.join(HIER, "nord2-auftraege.json"), "w"), indent=1, ensure_ascii=False)
print(len(A))
