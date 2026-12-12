#!/usr/bin/env python3
"""Baut die Reparatur-Auftraege der Blut-QS (07.12.) fuer scripts/figuren-repariere-richtung.py.

    python3 -I docs/design/blut-qs-07-12/auftraege-bauen.py > docs/design/blut-qs-07-12/auftraege.json

Regel (docs/regeln/pixellab.md, Chris 07.12.): angriff/treffer ohne Blut, tod in der Blutfarbe der Kreatur
oder kreativ. Nord immer als Rueckenfassung (Lehre der Nord-Reparatur 21.11.).
"""
import json

# Probe 07.12.: Verneinungen wie "no blood splatter" ziehen bei pixminimax das Blut erst herein (Kaelthra
# Treffer und Zyra Tod kamen damit wieder blutrot). Deshalb nennen die Texte Blut gar nicht mehr, sondern
# beschreiben positiv, was zu sehen ist (weisser Aufprallblitz, Funken, Asche, gruener Schleim).
NB = " Only a small white impact flash, nothing else flies off."
RUECKEN = "seen from behind, back to the camera the whole time, never turns around, face never visible: "
TREFFER = "staggers backward as if shoved hard by a heavy blow, flinching, then steadies"
TREFFER_N = "jolts forward as if shoved hard in the back, flinches, then steadies"

# slug: (Subjekt vorn, Subjekt Ruecken, Startpose Ruecken)
S = {
    "a-kalya": ("a tall pale grey alien seer woman with a ribbed stone-like head crest falling like long hair, long grey ribbed robes and thin long hands",
                "seen from behind: a tall pale grey alien seer woman, ribbed stone-like head crest falling down her back like long hair, long grey ribbed robes",
                "standing with her back to the camera"),
    "angrod": ("a rugged dark-skinned male soldier with goggles, a tactical vest and dark combat clothes", None, None),
    "brobot": ("a dark armored insect-like robot warrior with purple glowing eyes, antennae and translucent purple insect wings", None, None),
    "delamare": ("a pale sea witch with long white hair, a dark dress and dark green octopus tentacles instead of legs",
                 "seen from behind: a pale sea witch, long white hair down her back, dark green octopus tentacles instead of legs",
                 "standing with her back to the camera"),
    "furomar": ("a dark spiky demon knight woman with antler-like horns, black jagged armor, a sword and a smoky ghostly lower body", None, None),
    "grumpp": ("a big chubby green frog standing upright with a pale yellow belly", None, None),
    "impulse": ("a sleek white armored android woman with a black visor, orange accents and tall pointed helmet fins",
                "seen from behind: a sleek white armored android woman, black back plates, tall pointed helmet fins",
                "standing with her back to the camera"),
    "isuzu": ("a young woman with long wavy golden hair and a white and gold dress", None, None),
    # Aussehen bleibt am Startbild (blutverschmiert, Kadaver); im Subjekt steht es neutral, damit pixminimax nichts
    # Neues dazudichtet.
    "kaelthra": ("a savage muscular barbarian woman with elf ears, wild dark hair, dark stained skin, fur cape, fur loincloth and boots, a predator-tooth necklace, dark claws, a furry tail, carrying a dead wolf carcass over her shoulder",
                 "a savage muscular barbarian woman seen from behind: wild dark hair, shaggy fur cape, furry tail, dark stained arms and legs, fur boots, a dead wolf carcass slung over her shoulder",
                 "standing with her back to the camera, the carcass over her shoulder"),
    "kaijo-murane": ("a bald grey-skinned man in a sleek black armored bodysuit", None, None),
    "lilly": ("a slender elf rogue woman with long brown hair, a dark leather top and a dagger", None, None),
    "moonscourge": ("a huge blue-grey bull-headed warrior woman with big curled ram horns, dark red and black armor and a red loincloth, wielding a huge double-bladed battle axe",
                    "seen from behind: a huge blue-grey bull-headed warrior woman, big curled ram horns, dark armor on her broad back, a red loincloth",
                    "standing with her back to the camera"),
    "serena": ("a young woman with long silver-white hair and a small silver crown, pale blue and silver armored dress", None, None),
    "sloth": ("a small winged fairy girl riding on the back of a big brown monitor lizard", None, None),
    "snow-eagle": ("a golden armored winged robot warrior with a smooth golden helmet and bright golden feather-blade wings",
                   "seen from behind: a golden armored winged robot warrior, golden back plates, bright golden feather-blade wings spread",
                   "standing with its back to the camera, golden wings spread"),
    "steel-sinister": (None, "seen from behind: a man in a dark horned bronze helmet and a long green cloak covering his back", "standing with his back to the camera"),
    "taryn": (None, "seen from behind: a slim female ninja in a black hood and black clothes, a long blade on her back", "standing with her back to the camera"),
    "venom": ("a hulking black symbiote monster with a wide toothy grin, white eyes and writhing black tentacles on its back",
              "seen from behind: a hulking black symbiote monster, broad black back with writhing black tentacles",
              "standing with its back to the camera"),
    "vexon": ("a man with short black hair, blue visor goggles and a black tactical suit", None, None),
    "zephyra": ("a ghostly pale woman with long flowing white hair and a wispy white dress that fades into mist", None, None),
    "zynara": ("a female serpent-lizard sorceress with a dark scaled reptile head, glowing purple eyes, purple rune-lined cobra hood, black scale armor with purple gems, a coiled snake tail instead of legs, holding a dark staff", None, None),
    "abysskraken": (None, "seen from behind: a huge teal sea kraken monster, broad scaly back, tentacles on its back and head, big clawed arms", "standing with its back to the camera"),
    "barkwing": ("a small wooden tree dragon with bark skin, antler-like branches on its head and leafy wings", None, None),
    "brightpaw": (None, "seen from behind: a big white wolf with cream fur, glowing cyan rune markings and a bushy tail", "standing with its back to the camera, tail down"),
    "cyrn": (None, "seen from behind: a big leafy treant with a body of dense green leaves, wooden legs, holding a wooden spear", "standing with its back to the camera"),
    "don-micelio-valens": ("an upright brown mouse in a black suit with a long pink tail", None, None),
    "elum-kaa": ("a dark-skinned man with long dreadlocks and brown hooded robes", None, None),
    "faith": ("a young man with short dark hair in white and gold priest robes holding a golden staff", None, None),
    "puschelix": ("a small fluffy green moss cat creature with leafy fur, big eyes and pink flowers on its head", None, None),
    "riley-le-rouge": (None, "seen from behind: a woman with long blonde hair in brown leather armor holding a sword", "standing with her back to the camera"),
    "talahon": ("a young man with black hair, a black tracksuit and a gold chain", None, None),
    "tremble": ("a skeletal horned demon with dark rotting armor and glowing green bones", None, None),
    "umbrafond": ("a huge tree creature with a wide green leaf canopy, long root arms and a glowing green heart in its trunk", None, None),
    "vargan": (None, "seen from behind: a man in a thick brown fur parka with the hood up, holding a long spear", "standing with his back to the camera"),
    "wheatley": (None, "seen from behind: a round metal robot orb with dark grey mechanical bat wings", "floating with its back to the camera"),
    "xerathis": ("a slim grey alien woman with big black eyes in a dark suit with glowing cyan lines", None, None),
    "yinen": ("a male ninja in a black hood and mask with dark armor", None, None),
    "nahli-ke": ("a slender pale grey alien woman with a long tendril-like head crest and a thin tail",
                 "seen from behind: a slender pale grey alien woman, long tendril-like head crest down her back, thin tail",
                 "standing with her back to the camera"),
    "zeynorr-driftblade": ("an alien man in sleek dark blue sci-fi armor with glowing cyan lights and a spiky crested helmet",
                           "seen from behind: an alien man in sleek dark blue sci-fi armor with glowing cyan lights, spiky crested helmet",
                           "standing with his back to the camera"),
    "steel-sentinel": ("a big steel robot knight with white and gold armor plates, a blue glowing visor, a sword and a round gold-trimmed shield",
                       "seen from behind: a big steel robot knight, white and gold back plates, holding a sword and a round shield",
                       "standing with its back to the camera"),
    "waechterbot": ("a tall dark steel guardian robot with spiked shoulder plates and glowing blue eyes",
                    "seen from behind: a tall dark steel guardian robot with spiked shoulder plates",
                    "standing with his back to the camera"),
    "zyra": ("a muscular female demon warrior with red-brown skin, long black hair, huge curled orange ram horns, heavy black plate armor with spiked pauldrons, holding a big dark long-shafted battle axe",
             "seen from behind: a muscular female demon warrior, long black hair, huge curled orange ram horns, heavy black back armor, holding a big long-shafted battle axe",
             "standing with her back to the camera"),
    "amarie": ("a slender female dark winged warrior with very long straight black hair, pale skin, large black curved horns, big dark bat-like wings, sleek black spiked armor with red accents, holding a long jagged black spear",
               "seen from behind: a slender female dark winged warrior, very long straight black hair, large black curved horns, big dark bat-like wings, thin black tail",
               "standing with her back to the camera, wings folded"),
    "jolia-noireclair": ("a slender black lizard warrior woman in glossy black plate armor with amber eyes, a spiky black crest, a long black tail, two long dark swords in her hands and a black-glazed eclair pastry hanging on her belt",
                         "seen from behind: a slender black lizard warrior woman, spiky black crest on the back of her head, glossy black back plate armor, long black tail, two long dark swords held in her hands",
                         "standing with her back to the camera, two long swords held low"),
    "vorrak": ("a huge dark bronze armored war mech with a shoulder cannon and a red glowing eye", None, None),
    "threnox": (None, "seen from behind: a pale skeleton carrying a large bone harp", "standing with its back to the camera"),
    "arachna": ("a spider woman with a golden-skinned human upper body, blonde hair and a crown, on a big dark spider body with long black legs", None, None),
    "glorpix": ("a small green turtle-like creature with a golden crown, an orange cape and a basketball", None, None),
    "knoedelsohn": ("a small green dragon with yellow horns and green wings", None, None),
    "nytharos": ("a giant dark green cobra with a wide hood", None, None),
    "orkessa-glamcrusher": ("a green-skinned orc woman with long pink hair, a black top and a red skirt",
                            "seen from behind: a green-skinned orc woman with long pink hair down her back, a black top and a red skirt",
                            "standing with her back to the camera"),
    "roddox-harthelm": ("a huge muscular brown bull-headed minotaur with big horns holding a wooden staff", None, None),
    "rubio-stone": (None, "seen from behind: a big muscular dark-skinned warrior in dark armor holding a stone hammer", "standing with his back to the camera"),
    "scavenger": ("a hulking brute in a dark iron helmet and leather armor with bare muscular arms", None, None),
    "stormfang": ("a hulking grey wolf-headed warrior in dark armor with two round shields", None, None),
    "tahra": ("a blonde paladin woman in white and gold horned plate armor", None, None),
    "velkin": ("a pale young vampire man with messy black hair, red eyes and a dark coat", None, None),
    "wavepiercer": ("a blue axolotl warrior with pink gills holding a small sword, riding a splash of water", None, None),
    "frayja-accounting": ("a hunched vulture-headed woman with a dark feathered cloak", None, None),
    "grossmutter-igid": ("an old grey-skinned troll granny with wild white hair, a grey shawl and red trousers", None, None),
    "harbinger": ("a black spiked armored android knight with green eyes and a blue energy blade", None, None),
    "hulk": ("a big blue-skinned horned brute with a heavy pack on his back", None, None),
    "king-arlen-morgolor": ("an old king with a white beard, a golden crown, golden plate armor and a red cape", None, None),
    "kyori": ("an orca-headed swordsman in a white jacket with a red sash, holding a sword", None, None),
    "lucien-valecroft": ("a pale vampire lord with slicked black hair and a black cape with red lining, holding a wine glass", None, None),
    "nimri": ("a small cyan-skinned fairy with pink translucent wings", None, None),
    "rootheart": (None, "seen from behind: a wooden treant guardian with a bark body, mossy green shoulders, a round wooden shield and a staff with a green crystal", "standing with its back to the camera"),
    "darkblade": ("a tall faceless wraith assassin in tattered black robes and a deep black hood with a pale white mask, holding two long dark blades crossed",
                  "seen from behind: a tall wraith assassin in tattered black robes and a deep black hood, two long dark blades held at its sides",
                  "standing with its back to the camera"),
    # D-P-Rest (07.12., nach dem Rebase auf main dazugekommen)
    "blood-cook-brutta": ("a huge muscular female orc butcher with grey-green skin, big tusks, black top-knot and long braid, bare stained arms, a dark stained leather butcher apron, holding one huge stained meat cleaver",
                          "a huge muscular female orc butcher seen from behind: black top-knot and a long thick black braid down her back, broad bare stained back and shoulders, the apron strings tied behind, one huge meat cleaver in her hand",
                          "standing with her back to the camera, the cleaver in her hand"),
    "calista": ("a confident noblewoman duelist with dark hair in a bun, a long crimson and gold brocade gown with high collar, gold belt, a flowing red cape, holding one golden-hilted longsword", None, None),
    "camille": ("a female elf assassin archer in a black hood and face mask with glowing red eyes, long black hair, black leather armor with steel gauntlets, a black cloak, holding one large black recurve bow", None, None),
    "akali": (None, "seen from behind: a slim female ninja with very long black hair down her back, black clothes, holding twin blades", "standing with her back to the camera"),
}

A = []


def auftrag(slug, art, richtung, text, kategorie):
    vorn, ruecken, pose = S[slug]
    if richtung == "north":
        A.append({"slug": slug, "art": art, "richtung": richtung, "text": RUECKEN + text, "subjekt": ruecken, "pose": pose, "kategorie": kategorie})
    else:
        A.append({"slug": slug, "art": art, "richtung": richtung, "text": text, "subjekt": vorn, "kategorie": kategorie})


# --- a) Blut in angriff/treffer -------------------------------------------------------------
for slug, r in [("a-kalya", "east"), ("angrod", "east"), ("brobot", "south"), ("delamare", "east"), ("furomar", "east"),
                ("grumpp", "south"), ("grumpp", "east"), ("impulse", "east"), ("kaijo-murane", "east"), ("serena", "east"),
                ("sloth", "east"), ("vexon", "south"), ("zynara", "south"), ("barkwing", "east"), ("don-micelio-valens", "east"),
                ("elum-kaa", "south"), ("faith", "east"), ("puschelix", "east"), ("talahon", "east"), ("tremble", "east"),
                ("umbrafond", "south"), ("xerathis", "east"), ("yinen", "east")]:
    auftrag(slug, "treffer", r, TREFFER + "." + NB, "blut-angriff-treffer")
auftrag("zephyra", "treffer", "south", "staggers backward as if shoved hard, her ghostly form flickering and her white hair whipping, then steadies." + NB, "blut-angriff-treffer")
for slug in ["delamare", "impulse", "steel-sinister", "abysskraken", "brightpaw", "cyrn", "riley-le-rouge", "vargan", "wheatley"]:
    auftrag(slug, "treffer", "north", TREFFER_N + "." + NB, "blut-angriff-treffer")

K = "then returns to the starting pose."
KNB = NB
auftrag("kaelthra", "angriff", "south", "swings the dead wolf carcass like a club and rakes her claws at an enemy in front, " + K + KNB, "blut-angriff-treffer")
auftrag("kaelthra", "angriff", "east", "swings the dead wolf carcass like a club and rakes her claws at an enemy in front, " + K + KNB, "blut-angriff-treffer")
auftrag("kaelthra", "angriff", "north", "swings the dead wolf carcass like a club and rakes her claws at an enemy beyond her at the top of the picture, " + K + KNB, "blut-angriff-treffer")
auftrag("kaelthra", "treffer", "south", TREFFER + ", snarling." + KNB, "blut-angriff-treffer")
auftrag("kaelthra", "treffer", "east", TREFFER + ", snarling." + KNB, "blut-angriff-treffer")
auftrag("kaelthra", "treffer", "north", TREFFER_N + "." + KNB, "blut-angriff-treffer")
auftrag("isuzu", "angriff2", "south", "raises her hands and conjures a glowing golden orb of holy light, then releases it in a bright golden flash at an enemy in front, " + K + " She stays standing the whole time." + NB, "blut-angriff-treffer")
auftrag("lilly", "angriff", "south", "draws her dagger, steps forward and slashes in a fast arc at an enemy in front, " + K + NB, "blut-angriff-treffer")
auftrag("moonscourge", "angriff", "east", "swings the huge double-bladed battle axe in a wide heavy arc at an enemy in front, " + K + NB, "blut-angriff-treffer")
auftrag("moonscourge", "angriff", "north", "swings the huge double-bladed battle axe in a wide heavy overhead arc at an enemy beyond her at the top of the picture, " + K + NB, "blut-angriff-treffer")
auftrag("moonscourge", "treffer", "east", "staggers backward as if shoved hard, raising the double-bladed battle axe to block, then steadies." + NB, "blut-angriff-treffer")
auftrag("snow-eagle", "angriff", "east", "raises one golden gauntlet and fires a bright beam of golden light at an enemy in front, golden wings flaring, " + K + " It stays standing the whole time." + NB, "blut-angriff-treffer")
auftrag("snow-eagle", "angriff", "north", "raises one golden gauntlet and fires a bright beam of golden light at an enemy beyond it at the top of the picture, golden wings flaring, " + K + " It stays standing the whole time." + NB, "blut-angriff-treffer")
auftrag("taryn", "angriff", "north", "draws her long blade and slashes in a fast wide arc at an enemy beyond her at the top of the picture, " + K + " No other characters in the picture." + NB, "blut-angriff-treffer")
auftrag("venom", "angriff", "south", "lashes out with a sweeping claw strike of its black tentacle arms at an enemy in front, " + K + " No other characters in the picture." + NB, "blut-angriff-treffer")
auftrag("venom", "angriff", "north", "lashes out with a sweeping claw strike of its black tentacle arms at an enemy beyond it at the top of the picture, " + K + " No other characters in the picture." + NB, "blut-angriff-treffer")

# --- b) tod mit falscher Blutfarbe ----------------------------------------------------------
for r in ["south", "east", "north"]:
    weg = "collapses forward away from the camera, face down" if r == "north" else "collapses face down"
    auftrag("zyra", "tod", r, f"is cut down: she drops the battle axe, flames burst from the cracks of her armor, she falls to her knees and {weg}, her body burning out and crumbling into black ash and glowing embers that drift away, only the armor and the axe remain.", "tod-blutfarbe")
    auftrag("amarie", "tod", r, f"is pierced through the chest: she drops the spear, her bat wings spasm, tear and crumble into drifting black feathers and dark ash, she falls to her knees and {weg} under the ragged wings, lying still as black smoke rises.", "tod-blutfarbe")
    auftrag("nahli-ke", "tod", r, f"is struck down: glowing bright green alien slime bursts from the wound, she staggers, falls and {weg}, lying still in a puddle of bright green slime.", "tod-blutfarbe")
    auftrag("zeynorr-driftblade", "tod", r, f"is struck down: his armor's cyan lights flicker and spark, glowing bright green alien slime leaks out, he staggers and {weg}, lying still in a small puddle of bright green slime as the lights go dark.", "tod-blutfarbe")
    auftrag("steel-sentinel", "tod", r, f"is struck down: bright yellow sparks burst from cracks in its steel armor, grey smoke pours out, armor plates break off, it staggers and {weg} with a heavy clank, lying still, its blue visor light flickering and going dark.", "tod-blutfarbe")
    auftrag("waechterbot", "tod", r, f"is struck down: bright yellow sparks burst from his cracked steel armor, grey smoke pours out, he staggers and {weg} with a heavy clank, lying still as his blue eyes flicker and go dark.", "tod-blutfarbe")
    if r == "north":
        jt = "is struck in the back, drops both swords, falls forward away from the camera face down into a splash of black cream and bright green lizard slime, lies still."
    else:
        jt = "is run through by a blade, drops both swords, falls to her knees and collapses face down onto the eclair on her belt, crushing it, black cream and bright green lizard slime splatter into a dark green pool around her, she lies still."
    auftrag("jolia-noireclair", "tod", r, jt, "tod-blutfarbe")
auftrag("vorrak", "tod", "east", "is struck down: bright yellow sparks and grey smoke burst from his armored mech body, he crashes to the ground and lies still, his red eye light flickering and going dark.", "tod-blutfarbe")
auftrag("threnox", "tod", "north", "is struck, a puff of pale bone dust bursts from the hit, the skeleton staggers, drops the harp and collapses forward away from the camera into a heap of loose bones, lying still.", "tod-blutfarbe")
auftrag("a-kalya", "tod", "north", "is struck down: she slumps forward away from the camera and her stone-like body cracks apart into grey stone shards on the ground, lying still.", "tod-blutfarbe")

# --- Nord-Drehung im D-P-Kader (Chris 21.11.: immer fixen) -----------------------------------
# erster Versuch ("dashes forward away from the camera") lief in die Tiefe und wurde winzig: zweiter Text bleibt am Platz
auftrag("akali", "angriff", "north", "stays in place and the same size the whole time: takes one short step and slashes her twin blades in a fast crossing arc toward an enemy beyond her at the top of the picture, " + K + NB, "nord-drehung-dp")
auftrag("akali", "treffer", "north", TREFFER_N + "." + NB, "nord-drehung-dp")
auftrag("akali", "tod", "north", "is struck in the back, staggers, drops her blades and falls forward away from the camera, face down, lying still.", "nord-drehung-dp")
auftrag("brightpaw", "angriff", "north", "lunges forward away from the camera and snaps its jaws at an enemy beyond it at the top of the picture, the cyan rune markings flaring, " + K + NB, "nord-drehung-dp")
auftrag("brightpaw", "tod", "north", "is struck down, staggers, its legs buckle and it slumps onto its belly facing away from the camera, the cyan rune markings fading out, lying still.", "nord-drehung-dp")

# --- c) rote Treffer-Effekte (Hiebstriche, Splitter, Tropfen): kein Blut im engen Sinn, aber eingebackene Effekte,
# die mit dem kommenden Treffer-Effekt im Spiel doppelt waeren (Chris 07.12.: "die effekte aus den ganzen animationen
# raus zu entfernen"). Ausgelassen: the-dark-lady (Blutmagie ist ihr Markenzeichen), small-red-machine und vx-88
# (rote Funken an roter Ruestung), lava-golem (Lava).
for slug, r in [("arachna", "south"), ("glorpix", "east"), ("knoedelsohn", "east"), ("nytharos", "south"),
                ("orkessa-glamcrusher", "east"), ("roddox-harthelm", "south"), ("scavenger", "east"), ("stormfang", "east"),
                ("tahra", "south"), ("wavepiercer", "east"), ("frayja-accounting", "east"), ("grossmutter-igid", "south"),
                ("harbinger", "south"), ("hulk", "east"), ("king-arlen-morgolor", "east"), ("kyori", "south"),
                ("lucien-valecroft", "east"), ("nimri", "east")]:
    auftrag(slug, "treffer", r, TREFFER + "." + NB, "roter-treffer-effekt")
for slug in ["orkessa-glamcrusher", "rubio-stone", "moonscourge"]:
    auftrag(slug, "treffer", "north", TREFFER_N + "." + NB, "roter-treffer-effekt")
auftrag("lilly", "angriff", "east", "draws her dagger, steps forward and slashes in a fast arc at an enemy in front, " + K + NB, "roter-treffer-effekt")
auftrag("velkin", "angriff", "south", "lunges forward and slashes with his clawed hand in a fast arc at an enemy in front, " + K + NB, "roter-treffer-effekt")
auftrag("moonscourge", "angriff", "south", "swings the huge double-bladed battle axe in a wide heavy arc at an enemy in front, " + K + NB, "roter-treffer-effekt")

# --- Grenzfall darkblade (Voidborn-Wraith): statt hellrotem Blut zerfaellt er in Schatten (07.12., nach Sichtung)
for r in ["south", "east", "north"]:
    weg = "sinks forward away from the camera" if r == "north" else "sinks to his knees"
    auftrag("darkblade", "tod", r, f"is struck down: his blades fall from his hands, he {weg}, his black robes unravel into wisps of black smoke and dark purple shadow that drift away, until only the empty hood, the white mask and the two blades lie on the ground.", "tod-blutfarbe")

# --- Nord-Drehung im Kader T-G (Franky-Spielstand), gleiche Freigabe wie D-P ---------------------------------
auftrag("rootheart", "angriff", "north", "shoulders stay square, head does not turn: raises the staff and the green crystal flares, then it slams the staff down toward an enemy beyond it at the top of the picture, green roots burst from the ground in front of it, then returns to the starting pose.", "nord-drehung-mensch")
auftrag("rootheart", "treffer", "north", TREFFER_N + "." + NB, "nord-drehung-mensch")

# --- D-P-Rest: Brutta (Angriff/Treffer spritzten Blut), Calista (roter Treffer-Spritzer), Camille (roter Hieb im Gesicht)
CHOP = "raises the huge meat cleaver high over her head and chops it down hard like butchering meat at an enemy "
auftrag("blood-cook-brutta", "angriff", "south", CHOP + "in front, grinning, then returns to the starting pose." + NB, "blut-angriff-treffer")
auftrag("blood-cook-brutta", "angriff", "east", CHOP + "in front, grinning, then returns to the starting pose." + NB, "blut-angriff-treffer")
auftrag("blood-cook-brutta", "angriff", "north", "shoulders stay square, head does not turn: " + CHOP + "beyond her at the top of the picture, then returns to the starting pose." + NB, "blut-angriff-treffer")
auftrag("blood-cook-brutta", "treffer", "south", TREFFER + ", growling." + NB, "blut-angriff-treffer")
auftrag("blood-cook-brutta", "treffer", "east", TREFFER + ", growling." + NB, "blut-angriff-treffer")
auftrag("blood-cook-brutta", "treffer", "north", TREFFER_N + "." + NB, "blut-angriff-treffer")
auftrag("calista", "treffer", "east", TREFFER + ", her red cape swirling." + NB, "blut-angriff-treffer")
auftrag("camille", "treffer", "south", TREFFER + ", her black cloak swirling." + NB, "roter-treffer-effekt")

# --- zweite Versuche nach der Sichtpruefung (07.12.) ----------------------------------------------------------
# isuzu angriff2 Sued: erster Versuch hatte einen fremden Kopf am unteren Bildrand; taryn angriff Nord drehte das
# Gesicht zur Kamera; threnox tod Nord schrumpfte auf Puppengroesse; waechterbot tod Nord drehte sich nach vorn.
ZWEIT = [
    ("isuzu", "angriff2", "south", "alone in the picture, no other characters: raises her hands and conjures a glowing golden orb of holy light, then releases it in a bright golden flash in front of her, then returns to the starting pose. She stays standing and the same size the whole time."),
    ("taryn", "angriff", "north", "shoulders stay square to the camera, head does not turn, the hood always faces away: raises her long blade overhead and brings it down in a fast vertical slash at an enemy beyond her at the top of the picture, then returns to the starting pose." + NB),
    ("threnox", "tod", "north", "stays the same size: a puff of pale bone dust bursts from the hit, the skeleton drops the harp, its bones come apart and tumble down into a scattered pile of loose bones on the ground right where it stood, lying still."),
    ("darkblade", "tod", "north", "shoulders stay square, he never turns around, the mask is never visible, only the back of the black hood: his blades fall from his hands, he slumps forward away from the camera face down, his black robes unravel into wisps of black smoke and dark purple shadow that drift away, until only the empty hood and the two blades lie on the ground."),
    ("waechterbot", "tod", "north", "shoulders stay square, he never turns around, his face is never visible: bright yellow sparks burst from his back armor, grey smoke pours out, his knees buckle and he topples forward away from the camera onto his front, lying still, only his back armor visible."),
]
ZWEIT_A = []
for slug, art, r, text in ZWEIT:
    vor = len(A)
    auftrag(slug, art, r, text, "zweiter-versuch")
    ZWEIT_A.append(A.pop())
import sys
if "--zweit" in sys.argv:
    print(json.dumps(ZWEIT_A, ensure_ascii=False, indent=1))
    sys.exit()

print(json.dumps(A, ensure_ascii=False, indent=1))
