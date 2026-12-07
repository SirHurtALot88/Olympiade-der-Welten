#!/usr/bin/env python3
"""Kategorie 5: Nord-Streifen, die zur Kamera drehen (Figuren in den KI-Kaedern nach dem Draft), -> nord-auftraege.json.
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

f("yuko", "a young woman seen from directly behind: brown hair in a bun, translucent pale blue fairy wings on her back, a black bodysuit", "standing with her back to the camera, wings folded",
  angriff="raises one hand above her head and a small glowing blue butterfly flutters up from her palm in a ring of pale blue sparks close above her toward an unseen target beyond her at the top of the picture",
  tod="her fairy wings flutter and go still, the blue glow fades, she falls forward away from the camera, face down, lies still")
f("dr-ironmind", "an old woman seen from directly behind: a brown hood and a long brown wool robe, a faint blue glow at her hands in front of her", "standing with her back to the camera",
  angriff="raises her glowing blue tablet above her head and a ring of blue light pulses close around her toward an unseen target beyond her at the top of the picture",
  treffer="the blue glow flickering", walk="shuffles away from the camera with small careful steps, her hood bobbing")
f("lys-puppenkopf", "a pale girl seen from directly behind: long straight brown hair down her back, a grey-blue dress", "standing with her back to the camera, arms at her sides",
  angriff="claps her hands above her head and a ring of pale dust bursts out close around her toward an unseen target beyond her at the top of the picture", treffer="her long hair swinging")
f("sanctrix", "an angel woman seen from directly behind: long teal hair down her back, two white feathered wings folded behind her, a long pale green dress", "standing with her back to the camera, wings folded behind her",
  angriff="raises one hand above her head and a brief burst of golden light flashes above her toward an unseen target beyond her at the top of the picture, the wings staying folded",
  treffer="the white wings ruffling", walk="walks away from the camera with a light gliding stride, the wings folded",
  tod="her golden glow fades, her wings droop, she falls forward away from the camera, face down, white feathers floating down over her, lies still")
f("yinen", "a hooded masked assassin seen from directly behind: a black hood, dark leather armor with shoulder plates, a dark belt", "standing with his back to the camera",
  angriff="crouches low, then springs up in a quick upward stab", walk="sneaks away from the camera in a low stalking creep")
f("shadowsage", "a skeleton mage seen from directly behind: a blue-purple hood and a long purple robe with pink trim, a tall wooden staff with a glowing purple orb in his hand", "standing with his back to the camera, the staff upright in his hand",
  angriff="raises the staff above his head and a ring of purple sparks pulses close around him toward an unseen target beyond him at the top of the picture", treffer="the purple orb flickering")
f("bombblitzer", "a hulking armored football brute seen from directly behind: a dark helmet with a red stripe, spiked black and red shoulder pads with a number nine, a football under one arm", "standing with his back to the camera, the football under his arm",
  angriff="raises the football over his head in both hands and slams it down in a heavy overhead smash, a short flash of sparks", treffer="the spiked shoulder pads rattling")
f("clara", "a crowned queen seen from directly behind: long white hair down her back under a golden crown, a long white and pale blue gown", "standing with her back to the camera",
  angriff="raises one hand above her head and a ring of ice crystals swirls close around her toward an unseen target beyond her at the top of the picture")
f("hegrun", "a woman seen from directly behind: long wavy golden hair with a thin golden band, a long cream gown", "standing with her back to the camera",
  angriff="raises one hand above her head and a small flame bursts above her palm toward an unseen target beyond her at the top of the picture",
  tod="she faints, falls forward away from the camera, face down, the long cream gown spreading around her, a few golden sparks drifting up, lies still")
f("puschelix", "a small fluffy green moss cat seen from directly behind: leafy fur, pointed leafy ears, a big leafy tail", "sitting with its back to the camera",
  angriff="pounces upward in a quick hop and swipes with a leafy paw above it, a few green leaves flying close around it")
f("don-micelio-valens", "a small mouse mobster seen from directly behind: round grey ears, a black suit, a thin pink tail", "standing with his back to the camera",
  angriff="raises a small fist and jabs it upward, a puff of cigar smoke curling close around him toward an unseen target beyond him at the top of the picture")
f("steel-sinister", "a man seen from directly behind: a dark horned bronze helmet and a long green cloak covering his back", "standing with his back to the camera",
  angriff="thrusts one hand upward and a ring of green light pulses close around him toward an unseen target beyond him at the top of the picture")
f("xil-vera", "a dark glossy spider-like creature seen from directly behind: a segmented dark carapace, long jointed legs", "standing on its legs with its back to the camera",
  angriff="rears up and stabs its front claws upward in a fast double strike toward an unseen target beyond it at the top of the picture")
f("hisihida", "a stag-headed old wizard seen from directly behind: big branching antlers, a long white mane down his back, a long olive-brown robe, a wooden staff in his hand", "standing with his back to the camera, the staff upright in his hand",
  angriff="raises the staff above his head and a swirl of golden sparks pulses close around him toward an unseen target beyond him at the top of the picture")
f("byrnja", "a pale girl seen from directly behind: a round cake on top of her head, a white bob haircut, a black dress", "standing with her back to the camera",
  angriff="slices downward with one small kitchen knife in a quick chop toward an unseen target beyond her at the top of the picture")
f("rex", "a hulking horned lava demon seen from directly behind: a broad rocky back with glowing orange cracks, two big curved horns, huge arms", "standing with its back to the camera",
  walk="stomps away from the camera with a heavy stride, the orange cracks glowing", treffer="the orange cracks flaring for a moment",
  tod="its glow dims, the rocky body cracks, it sinks and collapses forward away from the camera into a smoldering heap of cooling rock with fading embers, lies still")
f("umbra", "a hooded figure seen from directly behind: a black hood with a bird-like mask beak in profile, a tattered black coat, a pistol held at its side", "standing with its back to the camera, the pistol held low",
  walk="walks away from the camera in a slow steady stride, the pistol held low")
f("nefruet-pixelwick", "a bandaged mummy man seen from directly behind: a bandage-wrapped head, a tattered brown coat", "standing with his back to the camera",
  walk="walks away from the camera in a shuffling stride")
f("greybeard", "a stocky old viking shaman seen from directly behind: long grey hair, a broad back in a brown leather vest, tattooed bare arms, a long wooden staff", "standing with his back to the camera, the staff in his hand",
  angriff="lifts the staff high above his head with both hands and slams it down in a tight chop, a ring of pale blue sparks close around him toward an unseen target beyond him at the top of the picture")
f("timantha", "a mage seen from directly behind: a round copper helmet, a bronze and grey armored suit with a backpack unit and glowing blue lights", "standing with her back to the camera",
  angriff="raises one gloved hand above her head and a ring of pale blue light pulses close around her toward an unseen target beyond her at the top of the picture", treffer="the blue lights flickering")
f("frayja-accounting", "a hunched crow-like accountant seen from directly behind: a shaggy dark feathered back, a spiky feather crest, thin legs", "standing hunched with its back to the camera", treffer="the feathers ruffling")
f("deadface", "a grim man seen from directly behind: a black hood, spiked black shoulder armor, a long tattered black cloak", "standing with his back to the camera", treffer="the tattered cloak whipping")
json.dump(A, open(os.path.join(HIER, "nord-auftraege.json"), "w"), indent=1, ensure_ascii=False)
print(len(A))
