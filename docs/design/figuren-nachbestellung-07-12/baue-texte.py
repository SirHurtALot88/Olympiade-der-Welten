#!/usr/bin/env python3
"""Texte der zwoelf fehlenden D-P-Figuren (Kategorie 1, Chris 07.12.) -> subjekte.json (Grundfigur) und animationen.json.
Regeln: docs/regeln/pixellab.md, Leitfaden docs/design/animationen-konzept-07-12.md 5.2-5.5a. Blut nie im Prompt von angriff/treffer
(auch nicht verneint); Tod kreativ je Kreatur. Aufruf aus der Repo-Wurzel: python3 -I docs/design/figuren-nachbestellung-07-12/baue-texte.py"""
import json, os

HIER = os.path.dirname(os.path.abspath(__file__))
ENDE = " Compact pose with a small margin inside the frame. Chibi proportions like a cute game sprite. Full body pixel art character."
LEER = " Only the figure moves, the air around it stays empty."
KEIN = " No second weapon, no other character anywhere in the picture."

F = {}


def fig(slug, nr, beschreibung, subjekt, ruecken, pose, walk, walk_n, angriff, angriff_n, treffer, treffer_n, tod, tod_n):
    F[slug] = dict(spieler_id=f"player-{nr}-{slug}", beschreibung=beschreibung + ENDE, subjekt=subjekt, ruecken=ruecken, pose=pose,
                   walk=(walk, walk_n), angriff=(angriff + KEIN, angriff_n + KEIN), treffer=(treffer + LEER, treffer_n + LEER), tod=(tod, tod_n))


fig("seraphene", "2147",
    "Seraphene, a Bard of race Human, archetype Vampire/Servant. A confident, powerful, cool and eerie female vampire priestess, menacing and dark, not cute, standing upright with her chin raised. Very pale skin, glowing crimson eyes, black hair under a long black nun's veil that falls over her shoulders. She wears a black gothic nun's habit of black lace and cloth with a low V-cut front showing one glowing red cross emblem on her chest, tattered black sleeves and a long ragged black skirt. Both bare hands are stained deep crimson up to the wrists and dripping, clearly visible, held open at her sides. A few thin red ribbons of magic curl close around her. No weapon, no second prop.",
    "a pale female vampire priestess in a long black nun's veil and a tattered black lace habit, glowing red eyes, a red cross emblem on her chest, both hands stained crimson, thin red ribbons of magic around her",
    "a female vampire priestess seen from directly behind: the back of a long black nun's veil over black hair, a tattered black lace habit and a long ragged black skirt, crimson stained hands at her sides",
    "standing with her back to the camera, both hands open at her sides",
    "glides forward in slow measured steps with both crimson hands held open, the black veil and the ragged hem swaying, thin red ribbons trailing close behind her, then returns to the starting pose",
    "glides away from the camera in slow measured steps with both crimson hands held open, the black veil and the ragged hem swaying, then returns to the starting pose",
    "plants her feet, raises both crimson hands high and thin red ribbons of magic whip out and spiral in a tight ring close around her, then she claps her hands together and the ribbons snap back into her palms, staying in the picture, then returns to the starting pose.",
    "raises both crimson hands high above her head and thin red ribbons of magic spiral upward close around her, aiming at an unseen target beyond her at the top of the picture, then she claps her hands and the ribbons snap back, then returns to the starting pose.",
    "hunches forward and sways, the black veil whipping to one side, her glowing red eyes squeezed shut for a moment, then straightens back into the starting pose.",
    "jolts forward away from the camera as if struck in the back, the black veil whipping, then straightens back into the starting pose.",
    "her glowing red eyes flicker and go dark and the red cross on her chest fades, she sinks to her knees with her crimson hands open, then her body crumbles into pale grey ash and dust from the edges inward, the black veil and the tattered habit settling on the small pile of ash, lies still",
    "her red glow flickers out, she sinks to her knees and falls forward away from the camera, face down, her body crumbles into pale grey ash and dust, the black veil settling on the small pile of ash, lies still")

fig("rahel", "0603",
    "Rahel, a Sprinter of race Demon, archetype Fallen Angel. A confident, powerful, cool tribal feathered priestess with a sleek, athletic runner's build. A tall headdress of brown and rust-red feathers shaped like a bird's head with one glowing blue gem on the forehead, long wavy dark brown hair, warm tan skin with small tribal tattoos on her face, a calm piercing gaze. A mantle of brown fur with teal and brown feathers around her shoulders, a deep V neckline, wide flowing sleeves with bronze embroidery, an ornate bronze belt with a round medallion over a long layered sand-brown skirt. A glowing blue ring of arcane light circles her open left hand. No weapon.",
    "a tribal feathered priestess with a tall brown feathered bird headdress with a blue gem, long dark brown hair, a fur and teal feather mantle, wide flowing sleeves, a bronze belt, a glowing blue ring of light in her left hand",
    "a tribal feathered priestess seen from directly behind: the back of a tall brown feathered headdress, long wavy dark brown hair, a fur and teal feather mantle across her back, wide flowing sleeves, a long layered skirt",
    "standing with her back to the camera, her left hand open at her side",
    "runs forward in a quick light sprinting stride, leaning into it, the feathered headdress and the mantle bouncing, the blue ring of light trailing her left hand, then returns to the starting pose",
    "runs away from the camera in a quick light sprinting stride, leaning into it, the feathered headdress and the mantle bouncing, then returns to the starting pose",
    "spins once on one foot, the feathers of her mantle fanning out, and sweeps her left hand in a tight arc so the blue ring of light flares and snaps shut close around her, a few loose feathers drifting down, staying in the picture, then returns to the starting pose.",
    "raises her left hand high above her head toward an unseen target beyond her at the top of the picture, the blue ring of light flares and snaps shut close around her wrist, the feathers of her mantle fanning out, then returns to the starting pose.",
    "flinches and ducks her head, the feathers of her headdress and mantle ruffling and flying up, then straightens back into the starting pose.",
    "jolts forward away from the camera as if struck in the back, the feathers of her mantle ruffling, then straightens back into the starting pose.",
    "the blue ring of light flickers out and the gem on her headdress goes dark, she sinks to her knees and her headdress and mantle molt in a drift of brown and teal feathers that settles over her body like a blanket, lies still",
    "the blue light flickers out, she sinks to her knees and falls forward away from the camera, face down, her headdress and mantle molting in a drift of brown and teal feathers that settles over her back, lies still")

fig("ithuriel", "0678",
    "Ithuriel, a Sprinter of race Animal, archetype Isolated. A confident, powerful, cool dark winged valkyrie, fierce and menacing, not cute. Long wild silver-white hair, pale skin, glowing red eyes. Black plated armor over her whole body with sharp shoulder plates, gauntlets and greaves, and a short tattered skirt of black feathers. Two large black feathered wings folded halfway behind her, close to her body. She holds one single long thin black sword lowered in her right hand, the point toward the ground. No second weapon.",
    "a dark winged valkyrie woman with wild silver-white hair and glowing red eyes, black plated armor with sharp shoulder plates, two large black feathered wings, a short skirt of black feathers, holding one long thin black sword low",
    "a dark winged valkyrie seen from directly behind: wild silver-white hair down her back, two large black feathered wings folded behind her, black plated back armor, a short skirt of black feathers, one long thin black sword in her right hand",
    "standing with her back to the camera, wings folded behind her, the sword held low at her side",
    "strides forward with long swift steps like a fast runner, the wings folded close, the sword held low and the feather skirt swaying, then returns to the starting pose",
    "strides away from the camera with long swift steps like a fast runner, the wings folded close, the sword held low, then returns to the starting pose",
    "plants her feet, lifts the one single black sword with both hands and brings it down in a tight diagonal slash in front of her, a short pale silver streak following the blade, the wings flaring only slightly and the body staying fully visible, then returns to the starting pose.",
    "lifts the one single black sword high with both hands and brings it down in a tight chop toward an unseen target beyond her at the top of the picture, a short pale silver streak following the blade, shoulders staying square, then returns to the starting pose.",
    "reels back, her black wings snapping open halfway and loose black feathers flying off, then folds them and steadies in the starting pose.",
    "jolts forward away from the camera as if struck in the back, the black wings snapping open halfway, then folds them and steadies in the starting pose.",
    "her red eyes go dark, the sword slips from her hand, her wings go limp and shed their black feathers in a cloud that falls around her, she sinks to her knees and topples sideways, the loose feathers settling over her armor, lies still",
    "her wings go limp and shed their black feathers in a cloud, the sword slips from her hand, she sinks to her knees and falls forward away from the camera, face down, the loose feathers settling over her back, lies still")

fig("runo", "1694",
    "Runo, a Hero of race Human, archetype Mage/Warrior. A confident, powerful, cool female battle mage knight with a stern determined face and long wavy brown hair. She wears ornate black plate armor with gold trim, a sculpted black breastplate with a deep neckline, spiked black pauldrons, black gauntlets, a dark layered skirt over armored thighs, black armored boots, and a long tattered dark grey cape flowing behind her. In her open left hand crackling blue-white lightning arcs around the palm. In her right hand she holds one single great sword with a glowing orange molten blade, lowered with the point toward the ground. No second sword.",
    "a female battle mage knight with long wavy brown hair in ornate black plate armor with spiked pauldrons and a tattered grey cape, lightning crackling in her left hand, holding one great sword with a glowing orange blade",
    "a female battle mage knight seen from directly behind: long wavy brown hair, a long tattered dark grey cape over black plate armor with spiked pauldrons, one great sword with a glowing orange blade in her right hand",
    "standing with her back to the camera, the great sword held low at her side",
    "marches forward with a heavy steady stride, the tattered cape swaying, lightning flickering in her left hand, the sword held low, then returns to the starting pose",
    "marches away from the camera with a heavy steady stride, the tattered cape swaying, the sword held low, then returns to the starting pose",
    "plants her feet, lightning arcs from her left hand down along the blade, then she raises the one single great sword with both hands and brings it down in a heavy overhead chop in front of her, a short burst of orange sparks where it lands, then lifts it back and returns to the starting pose.",
    "lightning arcs along the blade, she raises the one single great sword high with both hands and brings it down in a heavy chop toward an unseen target beyond her at the top of the picture, a short burst of orange sparks, shoulders staying square, then returns to the starting pose.",
    "staggers back, her cape snapping, lightning in her palm flickering wildly for a moment, then plants the sword and steadies in the starting pose.",
    "jolts forward away from the camera as if struck in the back, the cape snapping, then plants the sword and steadies in the starting pose.",
    "the lightning in her palm gutters out and the glow of the sword fades to dull grey, she drops to her knees leaning on the sword, the black armor cracks along the seams with thin wisps of smoke, then she topples and the tattered cape settles over her, lies still",
    "the lightning gutters out and the glow of the sword fades to dull grey, she drops to her knees leaning on the sword, then falls forward away from the camera, face down, the tattered cape settling over her, lies still")

fig("alyssa", "0845",
    "Alyssa, a Rogue of race Demon, archetype Servant/Succubus. A confident, powerful, cool and sly dark demon rogue with a smirk. Long straight dark brown hair, tanned skin. Two large dark red and black bat-like wings folded halfway behind her, close to her body. She wears a black lace bra top with leather straps, black lace high-cut briefs with garter straps, black fishnet tights, black fingerless gloves, dark ink tattoos on her arms and shoulders, bare toned midriff and bare thighs, no shirt. She holds one single long broadsword with a black crossguard planted point down in front of her with both hands resting on the hilt. No second weapon.",
    "a sly dark demon woman with long dark brown hair, two big dark red and black bat wings, a black lace bra top, lace briefs, fishnet tights, tattooed arms, black fingerless gloves, one broadsword planted point down in front of her",
    "a dark demon woman seen from directly behind: long straight dark brown hair down her back, two big dark red and black bat wings folded behind her, a strapped black lace top, fishnet tights, one broadsword in her right hand",
    "standing with her back to the camera, wings folded behind her, the sword held low at her side",
    "saunters forward with a confident swaying stride, hips swaying, the wings folded close, the broadsword carried low in one hand, then returns to the starting pose",
    "saunters away from the camera with a confident swaying stride, the wings folded close, the broadsword carried low in one hand, then returns to the starting pose",
    "grips the one single broadsword in both hands, flips it up and slashes it in a fast wide arc in front of her, then follows with a quick lunge, her wings flaring only slightly and the body staying fully visible, then returns to the starting pose.",
    "grips the one single broadsword in both hands, lifts it high and brings it down in a tight chop toward an unseen target beyond her at the top of the picture, shoulders staying square, the wings flaring only slightly, then returns to the starting pose.",
    "flinches and arches back, the wings snapping open halfway, a smirk turning into a grimace, then folds them and steadies in the starting pose.",
    "jolts forward away from the camera as if struck in the back, the wings snapping open halfway, then folds them and steadies in the starting pose.",
    "the smirk fades, she sinks to her knees and her wings curl around her body like a cocoon, her form dissolves into black smoke and glowing red embers rising, only the broadsword stays planted point down in a small pile of ash, lies still",
    "she sinks to her knees with her back to the camera and her wings curl around her like a cocoon, her form dissolves into black smoke and glowing red embers rising, only the broadsword stays planted point down in a small pile of ash, lies still")

fig("amber", "0780",
    "Amber, a Rogue of race Human, archetype Pirate/Swashbuckler/Amazoness. A confident, powerful, cool, muscular tanned pirate warrior woman with a swaggering stance. Long wavy dark brown hair, strong toned arms and abs, black ink tattoos on her arms and a large butterfly tattoo on her stomach. She wears a black leather bikini top, short black denim shorts with a wide brown belt with pouches, black fingerless gloves and black boots, bare muscular midriff and bare strong legs, no shirt. She holds one single long black curved cutlass lowered in her right hand, the point toward the ground. No second weapon.",
    "a muscular tanned pirate woman with long wavy dark brown hair, a black leather bikini top, black denim shorts with a brown belt, tattooed arms and a butterfly tattoo on her stomach, black fingerless gloves, one long black curved cutlass",
    "a muscular tanned pirate woman seen from directly behind: long wavy dark brown hair down her bare back, black bikini straps, black denim shorts with a wide brown belt, tattooed arms, one long black curved cutlass in her right hand",
    "standing with her back to the camera, the cutlass held low at her side",
    "swaggers forward with a loose confident stride, shoulders rolling, the long hair swaying, the cutlass swinging low in her hand, then returns to the starting pose",
    "swaggers away from the camera with a loose confident stride, the long hair swaying, the cutlass swinging low in her hand, then returns to the starting pose",
    "spins the one single black cutlass in a fast flourish, slashes it across in a wide arc in front of her and finishes with a quick forward lunge, then returns to the starting pose.",
    "spins the one single black cutlass in a fast flourish, then thrusts it upward in a short stab toward an unseen target beyond her at the top of the picture, shoulders staying square, then returns to the starting pose.",
    "staggers back with a grunt, one hand flying to her ribs, her long hair whipping, then grits her teeth and steadies in the starting pose.",
    "jolts forward away from the camera as if struck in the back, her long hair whipping, then grits her teeth and steadies in the starting pose.",
    "staggers, the cutlass slips from her hand and clatters to the ground, she sinks to her knees, laughs weakly and tips onto her back with her arms spread, a small dark red pool spreading beneath her, lies still",
    "staggers, the cutlass slips from her hand and clatters to the ground, she sinks to her knees and falls forward away from the camera, face down, a small dark red pool spreading beneath her, lies still")

fig("devlish", "1269",
    "Devlish, a Sprinter of race Demon, archetype Warlock/Succubus. A confident, powerful, cool and wicked demon sorceress with a smirk. Long wavy fiery red hair, pale skin, glowing red eyes, pointed ears and two large curved black horns. She wears spiked black demonic plate armor with red gem inlays on the chest and one huge spiked right shoulder pauldron, a deep V neckline, a black corset, black gauntlets and a dark red cape. Two small bat wings folded behind her. In her left hand she holds one single tall black staff topped with a burning skull with small orange flames. A small flame also dances in the palm of her right hand. No second staff.",
    "a wicked demon sorceress with long fiery red hair and two big curved black horns, spiked black demonic armor with red gems, a dark red cape, small bat wings, holding one tall black staff topped with a burning skull, a flame in her other palm",
    "a demon sorceress seen from directly behind: long wavy fiery red hair, two big curved black horns, a long dark red cape over spiked black armor, small bat wings folded behind her, one tall black staff with a burning skull in her left hand",
    "standing with her back to the camera, the skull staff held at her side",
    "sprints forward in a quick light stride, the red hair and the dark red cape streaming behind her, the skull staff carried close, the flame in her palm flickering, then returns to the starting pose",
    "sprints away from the camera in a quick light stride, the red hair and the dark red cape streaming, the skull staff carried close, then returns to the starting pose",
    "slams the butt of the one single skull staff on the ground so the flames on the skull flare up, then thrusts her right palm forward and the small flame bursts into a ring of orange sparks close in front of her, staying in the picture, then returns to the starting pose.",
    "slams the butt of the one single skull staff on the ground so the flames on the skull flare up, then raises her right palm and the small flame bursts into a ring of orange sparks above her toward an unseen target beyond her at the top of the picture, shoulders staying square, then returns to the starting pose.",
    "recoils with a hiss, the cape whipping and the flames on the skull guttering for a moment, then plants the staff and steadies in the starting pose.",
    "jolts forward away from the camera as if struck in the back, the cape whipping, then plants the staff and steadies in the starting pose.",
    "the flames on the skull and in her palm gutter out, her horns crack, she burns from within, glowing cracks spreading over her armor, she sinks to her knees and crumbles into a smoldering pile of grey ash and cinders, the burnt-out skull staff lying in it, lies still",
    "the flames gutter out, she sinks to her knees and falls forward away from the camera, face down, glowing cracks spreading over her back, she crumbles into a smoldering pile of grey ash and cinders, the burnt-out skull staff lying in it, lies still")

fig("bubblegrim", "2482",
    "Bubblegrim, a Sprinter of race Human, archetype Vampire/Ninja/Wraith. A confident, powerful, cool and eerie gothic woman with a cold unreadable stare. Pale face with dark gothic makeup, straight black hair in a bob with bangs. She wears a glossy dark maroon latex catsuit zipped up the front over her whole body, tight and curvy. On her back a brass steampunk backpack with two round tanks and pipes. In each hand she holds the end of a thin chain; each chain hangs down at her side and ends in one glass flask of dark bubbling liquid, two flasks in total, one at each side. No other weapon.",
    "a pale gothic woman with a black bob haircut and dark makeup in a glossy dark maroon latex catsuit, a brass steampunk backpack with tanks and pipes, holding two chains each ending in a glass flask of dark bubbling liquid",
    "a pale gothic woman seen from directly behind: a black bob haircut, a glossy dark maroon latex catsuit, a brass steampunk backpack with two round tanks and pipes on her back, two chains in her hands ending in glass flasks",
    "standing with her back to the camera, a chain with a flask hanging from each hand",
    "walks forward in a quick sleek stride, the two chain flasks swinging at her sides, the dark liquid in them bubbling, then returns to the starting pose",
    "walks away from the camera in a quick sleek stride, the two chain flasks swinging at her sides, then returns to the starting pose",
    "swings both chains in a fast circle around her so the two glass flasks whirl, then flings them forward and they smash together and burst into a cloud of dark violet bubbles close in front of her, staying in the picture, then reels the chains back and returns to the starting pose.",
    "swings both chains in a fast circle above her head so the two glass flasks whirl, then flings them upward toward an unseen target beyond her at the top of the picture, a cloud of dark violet bubbles bursting above her, shoulders staying square, then returns to the starting pose.",
    "jerks back, the chains swinging wildly and the flasks bubbling over, her bob haircut whipping, then straightens back into the starting pose.",
    "jolts forward away from the camera as if struck in the back, the chains swinging wildly, then straightens back into the starting pose.",
    "the flasks slip from her hands and shatter, she sinks to her knees and her body dissolves into a heap of glistening dark bubbles that pop one by one, only the glossy maroon catsuit and the brass backpack remain lying crumpled and empty, lies still",
    "the flasks slip from her hands and shatter, she falls forward away from the camera, face down, and her body dissolves into a heap of glistening dark bubbles that pop one by one, only the glossy maroon catsuit and the brass backpack remain lying crumpled and empty, lies still")

fig("flimmera", "2500",
    "Flimmera, a Tactician of race Animal, archetype Beast. NOT a human and NOT humanoid: a cute fluffy giant moth creature sitting on six thin legs, no arms, no human body. Thick cream-white fur covering a round body like a coat, a small head with two huge round glossy black eyes and two large feathery cream antennae, two large translucent tan-gold wings folded behind its back. Next to its feet stands one single small golden ornate teapot with a curl of steam rising from the spout. A calm, clever, self-assured look.",
    "a cute fluffy cream-white giant moth creature on six thin legs with two huge black eyes, large feathery antennae and folded translucent tan-gold wings, one small golden teapot with steam beside its feet",
    "a fluffy cream-white giant moth creature seen from directly behind: a round furry back, two large translucent tan-gold wings folded on its back, six thin legs, the feathery antennae pointing up and forward, one small golden teapot beside it",
    "standing on all six legs with its back to the camera, wings folded on its back",
    "scuttles forward on its six thin legs in quick tiny steps, the wings quivering and the antennae bobbing, the teapot steaming beside it, then returns to the starting pose",
    "scuttles away from the camera on its six thin legs in quick tiny steps, the wings quivering, then returns to the starting pose",
    "plants all six legs, spreads its large wings and beats them once, a puff of glittering golden scale dust swirls close around it and flickers bright, dim, bright, then folds the wings and returns to the starting pose. Stays on its legs, the body stays fully visible.",
    "plants all six legs, spreads its large wings and beats them once, a puff of glittering golden scale dust swirls upward toward an unseen target beyond it at the top of the picture and flickers bright, dim, bright, then folds the wings and returns to the starting pose. Stays on its legs.",
    "flutters backward in a startled hop, the fur puffing up and the antennae flattening, then settles back into the starting pose.",
    "hops forward away from the camera in a startled flutter, the fur puffing up, then settles back into the starting pose.",
    "flickers like a candle going out, bright, dim, bright, dim, the wings curl up, the fluffy fur loses its color and the body shrivels into a pale grey husk, a last puff of golden dust drifts up, the steam from the teapot stops, lies still",
    "flickers like a candle going out, bright, dim, bright, dim, the wings curl up over its back, the fur loses its color and the body shrivels into a pale grey husk, a last puff of golden dust drifts up, lies still")

fig("lithara", "1719",
    "Lithara, a Bard of race Demon, archetype Succubus/Trickster/Ambassador. A confident, powerful, cool, elegant and sly demoness with a knowing smile. Pale skin, glowing red eyes, dark red lips, long pointed elf ears, long wavy black hair and two large curved black ram horns curling back from her head. She wears an ornate black gothic gown with fine embroidered patterns, a tall stiff collar with a white lace ruff at the neck, long sleeves and a long flowing skirt down to the floor, and one large dark bat wing with a red inner membrane folded behind her back. In her right hand she holds one single glossy red apple raised in front of her chest. No second prop.",
    "a sly pale demoness with two curved black ram horns, pointed ears and long wavy black hair, glowing red eyes, an ornate black gothic gown with a tall lace collar, a dark bat wing behind her, holding one glossy red apple",
    "a pale demoness seen from directly behind: long wavy black hair, two curved black ram horns, the back of an ornate black gothic gown with a tall collar, one dark bat wing folded on her back, a long flowing skirt",
    "standing with her back to the camera, one hand held up at her side",
    "glides forward with an elegant sashaying stride, the long gown swaying, tossing the red apple lightly in her raised hand, then returns to the starting pose",
    "glides away from the camera with an elegant sashaying stride, the long gown swaying, then returns to the starting pose",
    "tosses the one single red apple high, snaps her fingers so a ring of dark red sparks pulses outward close around her, and catches the apple again with a sly smile, staying in the picture, then returns to the starting pose.",
    "tosses the one single red apple high above her head toward an unseen target beyond her at the top of the picture, snaps her fingers so a ring of dark red sparks pulses close around her, and catches the apple again, shoulders staying square, then returns to the starting pose.",
    "flinches with a gasp, the wing flaring and the apple nearly slipping, her horns tilting, then steadies in the starting pose.",
    "jolts forward away from the camera as if struck in the back, the wing flaring, then steadies in the starting pose.",
    "the apple drops from her hand and rolls away, she clutches her throat as if poisoned, her horns and wing sag, dark fumes rise from her gown, she sinks to her knees and collapses into the black gown that settles like a heap of cloth, lies still",
    "the apple drops from her hand and rolls away, she clutches her throat as if poisoned, her horns and wing sag, dark fumes rise from her gown, she falls forward away from the camera, face down, the black gown settling over her like a heap of cloth, lies still")

fig("tyriana", "1265",
    "Tyriana, an Overseer of race Demon, archetype Trickster/Succubus. A confident, powerful, cool and graceful dark winged sorceress with a playful smile. Long wavy fiery red hair, fair skin. She wears a skin-tight black bodysuit with fine silver filigree patterns and a deep neckline, black thigh-high armored boots with bare thighs above them, black gauntlets, and a long train of black feathers streaming behind her hips like a tail. Two large black feathered wings with glowing cyan tips folded halfway behind her, close to her body. In her right hand she holds one single tall black staff topped with a glowing cyan crystal blade. In her left hand floats a small swirl of cyan frost light. No second staff.",
    "a graceful dark winged sorceress with long fiery red hair, a skin-tight black filigree bodysuit, thigh-high black boots, two black feathered wings with glowing cyan tips, a feather tail, holding one tall black staff with a cyan crystal blade",
    "a dark winged sorceress seen from directly behind: long wavy fiery red hair, two black feathered wings with glowing cyan tips folded behind her, a long train of black feathers, one tall black staff with a cyan crystal in her right hand",
    "standing with her back to the camera, wings folded behind her, the staff held at her side",
    "walks forward with a light graceful stride, the long red hair and the black feather train swaying, the staff carried close, the cyan frost swirl floating at her left hand, then returns to the starting pose",
    "walks away from the camera with a light graceful stride, the long red hair and the black feather train swaying, the staff carried close, then returns to the starting pose",
    "spins the one single staff in a quick circle and stabs it forward in a short thrust, a burst of cyan frost shards flares close around the crystal tip while the swirl of frost in her left hand pulses, her wings flaring only slightly and the body staying fully visible, then returns to the starting pose.",
    "spins the one single staff in a quick circle and thrusts it upward in a short stab toward an unseen target beyond her at the top of the picture, a burst of cyan frost shards flaring around the crystal tip, shoulders staying square, then returns to the starting pose.",
    "flinches back with a gasp, the feathers of her wings ruffling and the frost swirl scattering for a moment, then steadies in the starting pose.",
    "jolts forward away from the camera as if struck in the back, the feathers of her wings ruffling, then steadies in the starting pose.",
    "the cyan glow of the crystal and the wing tips goes dark, frost creeps up her body from the feet, she freezes solid and shatters into glittering pale blue ice shards that fall in a small heap with a few black feathers, the staff lying beside it, lies still",
    "the cyan glow goes dark, frost creeps up her back from the feet, she freezes solid and shatters into glittering pale blue ice shards that fall in a small heap with a few black feathers, the staff lying beside it, lies still")

fig("vision", "1058",
    "Vision, a Mage of race Human, archetype Jungle/Warlock/Isolated. A confident, powerful, cool, calm and eerie dark sorceress. A black hood pulled up over her head, a pale face with closed eyes looking down, dark hair under the hood, a long black cloak with jagged spiked shoulder pieces, a black corset top with a deep neckline and a bare midriff with a small glyph tattoo, a long ragged black skirt. Both hands hang open at her sides with fingertips glowing ember red and a few red embers rising from them. No weapon, no staff.",
    "a dark hooded sorceress with a pale face and closed eyes, a long black cloak with jagged spiked shoulders, a black corset top, a bare midriff with a glyph tattoo, a ragged black skirt, ember-red glowing fingertips",
    "a dark hooded sorceress seen from directly behind: a black hood pulled up, a long black cloak with jagged spiked shoulder pieces, a long ragged black skirt, red embers glowing at her fingertips at her sides",
    "standing with her back to the camera, hood up, both hands hanging at her sides",
    "walks forward with slow calm steps, the long black cloak trailing, her head bowed under the hood, a few red embers drifting from her fingertips, then returns to the starting pose",
    "walks away from the camera with slow calm steps, the long black cloak trailing, her hood up, then returns to the starting pose",
    "raises both glowing hands, the ember-red sparks gather between her palms, then she thrusts both palms forward and a burst of glowing red embers flares close in front of her, staying in the picture, her hood staying up, then returns to the starting pose.",
    "raises both glowing hands above her head so the ember-red sparks gather, then thrusts both palms upward toward an unseen target beyond her at the top of the picture, a burst of red embers flaring above her, hood staying up, shoulders staying square, then returns to the starting pose.",
    "flinches and hunches, the black cloak whipping around her, the embers at her fingertips scattering for a moment, then straightens back into the starting pose.",
    "jolts forward away from the camera as if struck in the back, the black cloak whipping, then straightens back into the starting pose.",
    "the red glow in her fingertips goes out, she lowers her head and her body burns away into drifting glowing embers and grey ash, the empty black cloak with its hood sinking flat to the ground, lies still",
    "the red glow in her fingertips goes out, she sinks forward away from the camera and her body burns away into drifting glowing embers and grey ash, the empty black cloak with its hood sinking flat to the ground, lies still")


def main():
    subj, anim = {}, {}
    for slug, f in F.items():
        assert len(f["subjekt"]) <= 300, (slug, len(f["subjekt"]))
        assert len(f["ruecken"]) <= 300, (slug, "ruecken", len(f["ruecken"]))
        assert 400 <= len(f["beschreibung"]) <= 1200, (slug, len(f["beschreibung"]))
        subj[slug] = dict(spieler_id=f["spieler_id"], beschreibung=f["beschreibung"], subjekt=f["subjekt"], konzeptbild=f"public/portraits/{slug}.jpg")
        anim[slug] = dict(subjekt=f["subjekt"], subjekt_ruecken=f["ruecken"], pose_ruecken=f["pose"])
        for art in ("walk", "angriff", "treffer", "tod"):
            v, n = f[art]
            anim[slug][art] = dict(text=v, nord=n)
    json.dump(subj, open(os.path.join(HIER, "subjekte.json"), "w"), indent=1, ensure_ascii=False)
    json.dump(anim, open(os.path.join(HIER, "animationen.json"), "w"), indent=1, ensure_ascii=False)
    print(len(F), "Figuren")


main()
