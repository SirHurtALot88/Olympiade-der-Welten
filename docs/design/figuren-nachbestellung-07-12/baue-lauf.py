#!/usr/bin/env python3
"""Folgeauftrag 07.12.: Lauf-Streifen, in denen Angriff, Zauber oder eine zweite Figur auftaucht (Bahn-Agent, Chris sah es bei Lumen Serene
in der Staffel) -> lauf-auftraege.json. Reine Gehzyklen, positiv formuliert (Gangart, Requisit ruhig, nichts in Bewegung ausser der Figur).
Aufruf aus der Repo-Wurzel: python3 -I docs/design/figuren-nachbestellung-07-12/baue-lauf.py"""
import json, os
HIER = os.path.dirname(os.path.abspath(__file__))
V = "seen from behind, back to the camera the whole time, never turns around, face never visible: "
STILL = " Only the figure moves, the air around it stays empty."
A = []
def f(slug, vorn, ruecken, pose, gang, gang_n, dirs=("south", "east", "north"), name=None):
    for r in dirs:
        d = {"slug": slug, "art": "walk", "richtung": r}
        if name: d["name"] = name
        if r == "north":
            d.update(text=V + gang_n + ", then returns to the starting pose." + STILL, subjekt=ruecken[:300], pose=pose)
        else:
            d.update(text=gang + ", then returns to the starting pose." + STILL, subjekt=vorn[:300])
        A.append(d)
f("lumen-serene", "a dark-haired angel woman with short dark hair, two large cream feathered wings folded behind her and a long white dress",
  "an angel woman seen from directly behind: short dark hair, two large cream feathered wings folded behind her, a long white dress", "standing with her back to the camera, wings folded behind her",
  "walks forward with a calm steady walking cycle in gliding steps, the wings folded and still behind her, her hands relaxed at her sides",
  "walks away from the camera with a calm steady walking cycle in gliding steps, the wings folded and still behind her")
f("kelektros", "a black winged dragon standing upright on two legs with a steadily glowing blue core on its chest, two large dark bat wings and a long tail",
  "a black winged dragon seen from directly behind: two large dark bat wings held open behind it, a long tail, a horned head", "standing with its back to the camera, wings held open",
  "walks forward with a calm steady walking cycle in heavy strides on two legs, the wings held still, the tail swaying low behind it, the blue core glowing steadily",
  "walks away from the camera with a calm steady walking cycle in heavy strides on two legs, the wings held still, the tail swaying low")
f("katniss", "a blonde woman with long wavy hair in ornate red and green armor with a long dark red cape",
  "a blonde woman seen from directly behind: long wavy blonde hair, a long dark red cape over ornate armor", "standing with her back to the camera",
  "walks forward with a calm steady walking cycle, arms swinging naturally, the long cape swaying behind her",
  "walks away from the camera with a calm steady walking cycle, arms swinging naturally, the long cape swaying")
f("waechterbot", "a heavy silver armored robot with spiked shoulder plates, glowing cyan eyes and a cyan chest core",
  "a heavy silver armored robot seen from directly behind: a silver armored back, spiked shoulder plates, a rounded helmet", "standing with its back to the camera",
  "walks forward with a calm steady walking cycle in heavy mechanical strides, the arms swinging naturally, the cyan lights glowing steadily",
  "walks away from the camera with a calm steady walking cycle in heavy mechanical strides, the arms swinging naturally")
f("bearington", "a pink teddy bear standing upright with big black eyes, a blue bow tie and a black frying pan on its back",
  "a pink teddy bear seen from directly behind: a round pink back, round ears, a black frying pan on its back", "standing with its back to the camera",
  "waddles forward with a calm steady walking cycle, the short arms swinging naturally, the frying pan staying on its back",
  "waddles away from the camera with a calm steady walking cycle, the short arms swinging naturally, the frying pan staying on its back", dirs=("south", "north"))
f("reefstrike", "a muscular blue-grey shark-headed man in a cream robe with a rope belt, bandaged fists and a shark tail",
  "a muscular shark-headed man seen from directly behind: a dorsal fin on his head, a broad muscular back in a cream robe with a rope belt, a shark tail", "standing with his back to the camera",
  "walks forward with a calm steady walking cycle, the bandaged fists held loosely at his sides, the tail swaying low",
  "walks away from the camera with a calm steady walking cycle, the fists held loosely at his sides, the tail swaying low")
f("lyselith", "a blonde elf woman with pointed ears in golden plate armor and a long red cape, a big sword with green runes at her side",
  "a blonde elf woman seen from directly behind: long blonde hair, a long red cape over golden armor", "standing with her back to the camera",
  "walks forward with a calm steady walking cycle, the big sword held still at her side, the red cape swaying behind her",
  "walks away from the camera with a calm steady walking cycle, the red cape swaying behind her", dirs=("east",), name="walk2")
f("treantos", "a hulking tree golem with a bark body, green moss and leaves on its shoulders and glowing green runes",
  "a hulking tree golem seen from directly behind: a broad bark back covered in green moss and leaves, thick arms", "standing with its back to the camera",
  "walks forward with a calm steady walking cycle in heavy strides, the thick arms swinging slowly, the green glow steady",
  "walks away from the camera with a calm steady walking cycle in heavy strides, the thick arms swinging slowly")
f("italo-delta", "a man with short black hair in a blue jacket, dark trousers and a purple face mask",
  "a man seen from directly behind: short black hair, a blue jacket, dark trousers", "standing with his back to the camera",
  "walks forward with a calm steady walking cycle, arms swinging naturally",
  "walks away from the camera with a relaxed steady walking cycle, arms swinging naturally", dirs=("north",))
f("sister-ilora", "a pale zombie nurse woman with blond hair, a blood-stained white shirt and a black skirt, hands hanging relaxed with a few small faint sparks",
  "a pale zombie nurse woman seen from directly behind: blond hair, a white shirt, a black skirt", "standing with her back to the camera",
  "walks forward with a calm steady shuffling walking cycle, the arms hanging loosely at her sides, the hands relaxed",
  "walks away from the camera with a calm steady shuffling walking cycle, the arms hanging loosely", dirs=("south", "east"))
f("rahel", "a tribal feathered priestess with a tall feathered headdress, long dark brown hair, a fur and teal feather mantle, wide sleeves and a long layered skirt",
  "a tribal feathered priestess seen from directly behind: a tall feathered headdress, long wavy dark brown hair, a fur and feather mantle", "standing with her back to the camera",
  "walks forward with a calm steady walking cycle, the arms swinging naturally, the hands relaxed, the feathers of the mantle swaying",
  "walks away from the camera with a calm steady walking cycle, the arms swinging naturally", dirs=("east",))
json.dump(A, open(os.path.join(HIER, "lauf-auftraege.json"), "w"), indent=1, ensure_ascii=False)
print(len(A))
