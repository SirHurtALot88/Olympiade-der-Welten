#!/usr/bin/env python3
"""Kategorien 3 und 4 (Blutfarben im Tod, kleine Reparaturen) -> klein-auftraege.json fuer scripts/figuren-repariere-richtung.py.
Aufruf aus der Repo-Wurzel: python3 -I docs/design/figuren-nachbestellung-07-12/baue-klein.py"""
import json, os
HIER = os.path.dirname(os.path.abspath(__file__))
V = "seen from behind, back to the camera the whole time, never turns around, face never visible: "
KEIN = " No second weapon, no other character anywhere in the picture."
A = []
def a(slug, art, richtung, text, subjekt, pose=None, name=None):
    d = {"slug": slug, "art": art, "richtung": richtung, "text": text, "subjekt": subjekt}
    if pose: d["pose"] = pose
    if name: d["name"] = name
    A.append(d)

# Kategorie 3: Blutfarbe im Tod (nur die Nord-Streifen hatten rotes Blut)
a("lumen-serene", "tod", "north", V + "her golden glow flares and she sinks, falls forward away from the camera, face down, her large cream wings spreading flat, a soft golden light pouring out and rising as golden motes while a few white feathers drift down, lies still",
  "a dark-haired angel woman seen from directly behind: short dark hair, two large cream feathered wings spread behind her, a long white dress", "standing with her back to the camera, wings folded behind her")
a("lady-mournvale", "tod", "north", V + "her green brooch light flickers out, she sways, falls forward away from the camera, face down, a spreading puddle of thick black-red ichor under her dark green gown, thin dark vapor rising, lies still",
  "a tall pale lady seen from directly behind: dark grey hair in a bun, a long dark green Victorian gown with puffed sleeves", "standing with her back to the camera, hands at her sides")
a("orichalcos", "tod", "north", V + "the green arcane glow around him dies, his horned golden mask slips, he sinks forward away from the camera, his black robe collapsing flat as thin green arcane sparks and violet smoke rise from it, only the empty black robe and the red sash remaining, lies still",
  "a hooded demon mage seen from directly behind: a black hood with two golden horns, a black robe with a red sash, hands folded", "standing with his back to the camera, hands folded in front of him")
a("nezhet", "tod", "north", V + "the green glow in her staff dies, she sinks forward away from the camera, her tangle of roots and moss withering, then collapses into a heap of dark roots from which pale glowing green mushrooms sprout and a soft green spore cloud drifts up, lies still",
  "an undead druid seen from directly behind: long tangled dark brown hair like roots down her back, a ragged moss-green robe of roots and leaves", "standing with her back to the camera, staff held at her side")

# Kategorie 4: kleine Reparaturen
a("lilly", "walk", "north", V + "walks away from the camera with a light stalking stride, the dagger held low in her right hand, her hair swaying, then returns to the starting pose",
  "an elf rogue woman seen from directly behind: long plain dark brown hair down her back, a dark leather top, dark trousers, a dagger in her right hand", "standing with her back to the camera, the dagger held low at her side")
a("lilly", "angriff", "north", V + "ducks low, then lunges upward in a quick dagger stab toward an unseen target beyond her at the top of the picture, shoulders staying square, then returns to the starting pose." + KEIN,
  "an elf rogue woman seen from directly behind: long plain dark brown hair down her back, a dark leather top, dark trousers, a dagger in her right hand", "standing with her back to the camera, the dagger held low at her side")
a("corsair", "angriff", "east", "raises her glowing blue hand and fires one compact blue energy pulse in a short burst close in front of her, her long ponytail swaying, then returns to the starting pose." + KEIN,
  "a female augmented spec ops mage in sleek dark armor with glowing cyan lights, a long black ponytail and a glowing blue orb in her hand, blue flames at her feet")
a("lucien-valecroft", "angriff", "east", "lifts the wine glass, then sweeps his black cape open wide with a fast step forward and bares his fangs, a swirl of dark mist close around him, staying in the picture, then returns to the starting pose." + KEIN,
  "a pale vampire lord with slicked black hair in a black high-collared cape, holding a wine glass in one hand")
a("elum-kaa", "walk", "east", "walks forward with a calm wanderer's stride, his brown robe swaying, his empty hands swinging naturally, then returns to the starting pose",
  "a bearded dark-skinned man with long dreadlocks in a brown hooded wanderer's robe with green vines at his wrists, hands empty")
a("elum-kaa", "angriff", "east", "raises both open hands and a ring of green leaves and small vines swirls close around him, then he lowers his hands and the leaves settle, staying in the picture, then returns to the starting pose." + KEIN,
  "a bearded dark-skinned man with long dreadlocks in a brown hooded wanderer's robe with green vines at his wrists, hands empty")
a("kento", "walk", "east", "creeps forward in a stealthy upright stride, the two thin blades held low at his sides, then returns to the starting pose. He stays upright the whole time.",
  "a young ninja with short black hair, a black mask over his nose and mouth and black clothes, one thin curved blade in each hand")
a("kiti", "tod", "north", V + "the two daggers slip from her hands, she sinks to her knees and falls forward away from the camera, face down, the long hair spilling over her back, lies still",
  "a young ninja woman seen from directly behind: long silver-grey hair with red-orange tips falling down her back, a black outfit, a thin dagger in each hand", "standing with her back to the camera, a dagger in each hand held low")
a("darkblade", "angriff", "north", V + "draws both swords from its back and brings them down in a tight crossing chop toward an unseen target beyond it at the top of the picture, shoulders staying square, then returns to the starting pose." + KEIN,
  "a hooded dark wraith assassin seen from directly behind: a black hood, a long ragged black cloak, two long swords crossed on its back", "standing with its back to the camera, two swords crossed on its back", name="angriff2")
a("seraphel-luxori", "angriff", "north", V + "raises one hand above her head and a brief burst of golden light flashes above her toward an unseen target beyond her at the top of the picture, the wings staying folded close behind her, then returns to the starting pose." + KEIN,
  "a blonde angel woman seen from directly behind: long blonde hair under a golden halo, large golden feathered wings folded behind her, a golden dress", "standing with her back to the camera, wings folded behind her", name="angriff")
json.dump(A, open(os.path.join(HIER, "klein-auftraege.json"), "w"), indent=1, ensure_ascii=False)
print(len(A))
