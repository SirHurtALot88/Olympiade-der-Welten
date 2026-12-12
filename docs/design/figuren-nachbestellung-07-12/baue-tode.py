#!/usr/bin/env python3
"""Kategorie 2 (Chris 07.12.: 'generische animationen bitte neu machen ja'): neue Tode fuer die 36 Figuren mit 'nur Umkippen'
plus die vier ohne Todesbewegung. Je Figur ein kreativer Tod passend zu Kreatur und Eigenheit, Stoff laut lib/battle/kreatur-stoff.ts.
Schreibt tode-auftraege.json fuer scripts/figuren-repariere-richtung.py (south, east, north je Figur).
Aufruf aus der Repo-Wurzel: python3 -I docs/design/figuren-nachbestellung-07-12/baue-tode.py"""
import json, os

HIER = os.path.dirname(os.path.abspath(__file__))
VOR = "seen from behind, back to the camera the whole time, never turns around, face never visible: "
D = {}


def f(slug, subj, rueck, pose, tod, nord):
    assert len(subj) <= 300 and len(rueck) <= 300, (slug, len(subj), len(rueck))
    D[slug] = (subj, rueck, pose, tod, nord)


f("ashanti", "a blonde female elf archer with pointed ears in dark leather armor and trousers, a bow and a quiver of arrows on her back",
  "a blonde female elf archer seen from directly behind: long blonde hair down her back, a long bow and a quiver of arrows across her back, dark leather armor",
  "standing with her back to the camera, the bow on her back",
  "an arrow hits her, she staggers, her hand drops from the bow and she sinks to her knees, then falls onto her side while green forest leaves drift down and settle over her, lies still",
  "an arrow hits her in the back, she staggers, sinks to her knees and falls forward away from the camera, face down, green forest leaves drifting down and settling over her back, lies still")
f("buttercup", "a huge armored black bull on four legs with big curved horns, iron armor plates and a glowing lantern hanging at its chest",
  "a huge armored black bull seen from directly behind: a broad back with iron armor plates, big curved horns, a thin tail, four legs",
  "standing on all four legs with its back to the camera",
  "the lantern at its chest flickers and goes dark, it bellows, its front legs buckle and it sinks onto its knees, then rolls onto its side, the iron armor plates clatter loose and a puff of dust rises, lies still",
  "the lantern flickers and goes dark, it bellows, its front legs buckle and it sinks onto its knees, then collapses forward away from the camera onto its belly, the iron armor plates clattering loose and a puff of dust rising, lies still")
f("catherine", "a blonde female paladin in golden plate armor with a long blue cape, a big golden hammer in one hand and a blue shield with a golden bird emblem on her other arm",
  "a blonde female paladin seen from directly behind: long blonde hair, a long blue cape over golden plate armor, a big golden hammer and a blue shield at her sides",
  "standing with her back to the camera, the hammer held low at her side",
  "the golden light on her armor flickers out, the hammer slips from her hand and thuds down, she sinks to her knees with bowed head as if in prayer, then slumps forward onto her blue shield while a few golden sparks drift upward, lies still",
  "the golden light on her armor flickers out, the hammer slips from her hand, she sinks to her knees with bowed head and falls forward away from the camera, face down, the blue cape settling over her, a few golden sparks drifting upward, lies still")
f("deadface", "a grim man in a black hood and spiked black plate armor over dark tattered cloth, a short dark sword hanging in his hand",
  "a grim man seen from directly behind: a black hood, spiked black shoulder armor, a long tattered black cloak",
  "standing with his back to the camera, the sword held low at his side",
  "the sword slips from his hand, the shadows clinging to him bleed off as thin black smoke, he sinks to his knees, the black hood sags and he topples onto his side, a small dark red pool spreading beneath him, lies still",
  "the sword slips from his hand, thin black smoke bleeds off the shadows around him, he sinks to his knees and falls forward away from the camera, face down, the black cloak settling over him, lies still")
f("die-liebenden", "a man with dark hair in a green tunic and a woman with long brown hair in a white gown, embracing each other, a warm golden glow between them",
  "a man in a green tunic and a woman with long brown hair in a white gown seen from behind, embracing each other, a warm golden glow between them",
  "standing with their backs to the camera, embracing",
  "the golden glow between them dims, they hold each other tighter and sink to their knees together, then their embrace dissolves into golden light motes that drift upward, only the green tunic and the white gown lie entwined on the ground, lies still",
  "the golden glow between them dims, they hold each other tighter and sink to their knees together, then their embrace dissolves into golden light motes drifting upward, only the green tunic and the white gown lie entwined on the ground, lies still")
f("dyrth", "a huge black voidborn gargoyle with a horned head, glowing white eyes, a muscular dark body and two big black feathered wings with arrows stuck in them",
  "a huge black voidborn gargoyle seen from directly behind: a broad muscular dark back, two big black feathered wings with arrows stuck in them, a horned head",
  "standing with its back to the camera, wings folded",
  "its white eyes dim, the stone-like black body cracks, it sinks onto its knees folding the wings around itself, then crumbles into black dust and drifting shadow wisps, leaving a heap of black feathers and dust with the arrows sticking in it, lies still",
  "its glow dims, the black body cracks, it sinks onto its knees folding the wings around itself, then crumbles away from the camera into black dust and drifting shadow wisps, leaving a heap of black feathers with the arrows sticking in it, lies still")
f("elea-cinnamora", "a young female elf with long wavy ginger hair, a cream blouse with a brown laced bodice, a green skirt and a pendant necklace",
  "a young female elf seen from directly behind: long wavy ginger hair down her back, a brown bodice, a long green skirt",
  "standing with her back to the camera",
  "she drops the pinch of cinnamon she holds, a puff of brown cinnamon dust bursts up around her, she sinks to her knees coughing and slumps onto her side, the dust slowly settling over her like sugar powder, lies still",
  "a puff of brown cinnamon dust bursts up around her, she sinks to her knees and slumps forward away from the camera, face down, the dust slowly settling over her back like sugar powder, lies still")
f("elum-kaa", "a bearded dark-skinned man with long dreadlocks in a brown hooded wanderer's robe with green vines at his wrists, two small robin birds near his hands",
  "a dark-skinned man seen from directly behind: long dreadlocks, a brown hooded wanderer's robe with green vines at the wrists",
  "standing with his back to the camera",
  "the little birds flutter up and away, his robe sags, he sinks to his knees and lies back, then green moss, tiny sprouts and small white flowers grow out of his robe and spread over him, lies still",
  "he sinks to his knees and falls forward away from the camera, face down, green moss, tiny sprouts and small white flowers growing out of his robe and spreading over his back, lies still")
f("faith", "a dark-haired bearded priest in long white and gold robes holding a tall golden staff with a glowing tip",
  "a dark-haired priest seen from directly behind: short black hair, a long white robe with golden embroidery on the back, a tall golden staff in his hand",
  "standing with his back to the camera, the staff upright in his hand",
  "the golden light of the staff fades and the staff slips from his hand, he kneels and bows his head, his white robe glows and breaks into golden light motes that rise upward, only the empty white robe and the staff remain on the ground, lies still",
  "the golden light of the staff fades, the staff slips from his hand, he kneels and bows his head, his white robe glows and breaks into golden light motes rising upward, only the empty white robe and the staff remain on the ground, lies still")
f("frayja-accounting", "a hunched crow-like accountant with a pale bone beak, a shaggy dark feathered body and thin claws holding sheets of paper",
  "a hunched crow-like accountant seen from directly behind: a shaggy dark feathered back, a spiky feather crest, thin legs",
  "standing hunched with its back to the camera",
  "the sheets of paper flutter out of its claws, it staggers, black feathers molt and fly up in a cloud and the body shrinks into a heap of black feathers with the pale beak sticking out, a few loose papers settling on top, lies still",
  "the sheets of paper flutter away, it staggers, black feathers molt and fly up in a cloud and the body sinks away from the camera into a heap of black feathers, a few loose papers settling on top, lies still")
f("greybeard", "a stocky old viking shaman with a very long grey beard and long grey hair, bare tattooed arms, a brown leather vest, holding a long wooden staff",
  "a stocky old viking shaman seen from directly behind: long grey hair, a broad back in a brown leather vest, tattooed bare arms, a long wooden staff",
  "standing with his back to the camera, the staff in his hand",
  "the blue tattoos on his arms glow pale and fade, he sinks to his knees leaning on the staff, a pale blue spirit wisp rises from him, then he slumps forward against the staff, lies still",
  "the tattoos on his arms glow pale and fade, he sinks to his knees leaning on the staff, a pale blue spirit wisp rises from him, then he slumps forward away from the camera against the staff, lies still")
f("grimflora", "a hulking dark green carnivorous plant monster with a big toothy flower-trap maw, a body of leaves and thick vine arms",
  "a hulking dark green plant monster seen from directly behind: a mass of dark green leaves and vines covering its back and the back of its head, thick vine arms",
  "standing with its back to the camera",
  "the toothy maw gapes in a last hiss, the leaves wilt and turn brown, the vines go limp and the whole body shrivels and collapses into a heap of dry brown leaves with a few drops of green sap, lies still",
  "the leaves wilt and turn brown, the vines go limp and the whole body shrivels and sags away from the camera into a heap of dry brown leaves with a few drops of green sap, lies still")
f("grossmutter-igid", "a hunched undead granny with wild white hair, grey rotting skin, a dark blue vest, faded red trousers and long arms hanging",
  "a hunched undead granny seen from directly behind: messy grey hair on the back of her head, a dark grey shawl over a hunched back, faded red trousers",
  "standing hunched with her back to the camera",
  "her head lolls, tufts of white hair drop out, she groans and sags, then folds in on herself and crumbles into a heap of rags, grey dust and old bones with her sandals on top, lies still",
  "her head lolls, tufts of grey hair drop out, she groans and sags, then folds in on herself and crumbles away from the camera into a heap of rags, grey dust and old bones, lies still")
f("grok-na", "a giant hulking rock ape monster with a mossy brown stone-like hide, a spiked back ridge, long thick arms and glowing pale blue eyes",
  "a giant hulking rock ape monster seen from directly behind: a broad cracked stone-like back with a spiked ridge, thick arms",
  "standing hunched with its back to the camera",
  "the pale blue eyes go dark, cracks run through its stony hide, it sinks onto its knees and topples, its body breaks apart into boulders and gravel with a rolling cloud of dust, lies still",
  "the pale blue glow goes dark, cracks run through its stony back, it sinks onto its knees and topples forward away from the camera, its body breaking apart into boulders and gravel with a cloud of dust, lies still")
f("jara", "a blonde female knight with her hair in a bun, silver plate armor with gold trim, a round wooden shield on one arm and a sword in her other hand",
  "a blonde female knight seen from directly behind: her blonde hair in a bun, silver plate armor with gold trim, a round wooden shield on her arm, a sword at her side",
  "standing with her back to the camera, the sword held low at her side",
  "she plants the sword and sinks to one knee leaning on it with her head bowed, the dented shield slips from her arm and rolls away spinning, then the sword tips over and she falls onto her side, a small dark red pool spreading beneath her, lies still",
  "she plants the sword and sinks to one knee leaning on it with her head bowed, the shield slips from her arm and rolls away, then she falls forward away from the camera, face down, lies still")
f("kento", "a young ninja with short black hair, a black mask over his nose and mouth and black clothes, one thin curved blade in each hand",
  "a young ninja seen from directly behind: short black hair, black clothes, a thin curved blade in each hand held low at his sides",
  "standing with his back to the camera, a blade in each hand held low",
  "the two blades slip from his hands and stick in the ground crossed, he sinks to his knees, then his body dissolves into a puff of black smoke leaving only the black mask lying between the crossed blades, lies still",
  "the two blades slip from his hands and stick in the ground crossed, he sinks to his knees, then his body dissolves into a puff of black smoke leaving only the black mask lying between the crossed blades, lies still")
f("kora", "a muscular minotaur woman with a brown bull head and curved horns, brown fur, leather armor and a fur skirt, a huge spiked mace on her shoulder",
  "a muscular minotaur woman seen from directly behind: a brown bull head with curved horns, brown fur, a leather harness across her back, a tail, a huge spiked mace on her shoulder",
  "standing with her back to the camera, the mace on her shoulder",
  "she bellows, the huge spiked mace slides off her shoulder and thuds down, she drops to her knees with a snort of breath, then topples onto her side, a small dark red pool spreading beneath her, lies still",
  "she bellows, the huge spiked mace slides off her shoulder and thuds down, she drops to her knees and falls forward away from the camera, face down, lies still")
f("lord-gildnor", "a demon lord in dark spiked plate armor with a horned helmet, glowing red eyes and a long dark red cape",
  "a demon lord seen from directly behind: a dark horned helmet, a long dark red cape over spiked black armor, the sword held low at his side",
  "standing with his back to the camera, the sword held low at his side",
  "the red eyes in the helmet go dark, black-red ichor leaks from the armor joints, he drops to his knees and the armor caves in on itself, leaving an empty suit of dark spiked armor with the red cape draped over it, lies still",
  "the red glow goes dark, black-red ichor leaks from the armor joints, he drops to his knees and the armor caves in on itself away from the camera, leaving an empty suit of dark spiked armor with the red cape draped over it, lies still")
f("marin-solis", "a slim teal-skinned aquatic humanoid with a smooth fish-like head, large black eyes, fins on its head and arms, a dark swimsuit with glowing cyan lines",
  "a slim teal-skinned aquatic humanoid seen from directly behind: a smooth fish-like head with fins, a dark swimsuit with glowing cyan lines",
  "standing with its back to the camera",
  "the cyan lines on its suit flicker and go dark, it sinks to its knees, then its body collapses into a splash of water that spreads into a shallow puddle with a few small bubbles, only the dark swimsuit lying in it, lies still",
  "the cyan lines flicker and go dark, it sinks to its knees, then its body collapses away from the camera into a splash of water that spreads into a shallow puddle with a few small bubbles, only the dark swimsuit lying in it, lies still")
f("mictone", "a dark horned centaur huntress with a black bull-like head, big curved horns, dark armor trimmed with green leaves and four horse legs, a bow",
  "a dark horned centaur huntress seen from directly behind: a black bull-like head with big curved horns, dark armor trimmed with green leaves, a dark horse body and tail, four legs",
  "standing on four legs with her back to the camera",
  "she rears up on her hind legs with a cry, the bow slips from her hand, her legs fold and she topples onto her side while green leaves drift down around her, lies still",
  "she rears up with a cry, the bow slips from her hand, her legs fold and she collapses forward away from the camera onto her belly while green leaves drift down around her, lies still")
f("mindtamer", "a slim grey alien woman with a big glass dome helmet with a glowing orange brain inside, a dark bodysuit and drifting orange sparks around her",
  "a slim grey alien woman seen from directly behind: a big round glass dome helmet with a glowing orange brain inside, a dark bodysuit, orange sparks around her",
  "standing with her back to the camera",
  "the glowing brain in the dome flickers, the orange sparks go out one by one, a crack runs through the glass and a puff of orange mist escapes, she sinks to her knees and tips over, lies still",
  "the glowing brain in the dome flickers, the orange sparks go out one by one, a crack runs through the glass, she sinks to her knees and tips forward away from the camera, face down, lies still")
f("myrth", "a translucent pale blue ghost girl with long pale blonde curls, a black bow in her hair, a ruffled pale blue dress trailing wisps of smoke below, no legs, hugging a plush bunny",
  "a translucent pale blue ghost girl seen from directly behind: long pale blonde curls with a dark bow, a translucent pale blue body trailing wisps of smoke below, no legs",
  "floating with her back to the camera",
  "she hugs the plush bunny tight, the pale blue glow flickers, her ghostly body fades into drifting wisps of pale smoke and a few falling playing cards, leaving only the black bow and the plush bunny lying on the ground, lies still",
  "she hugs the plush bunny tight, the glow flickers, her ghostly body fades away from the camera into drifting wisps of pale smoke and a few falling playing cards, leaving only the black bow and the plush bunny, lies still")
f("nyrell-winterfang", "a female elf hunter with long silver-white hair, pointed ears, dark leather straps and bracers, a long bow and a quiver of arrows",
  "a female elf hunter seen from directly behind: long silver-white hair down her back, a quiver of arrows and a long bow slung across her back, dark leather straps",
  "standing with her back to the camera, the bow on her back",
  "a gust of pale frost swirls around her, the bow slips from her hand, she sinks to her knees and falls onto her back, a thin layer of white frost spreading over her armor and silver hair, her breath fogging, lies still",
  "a gust of pale frost swirls around her, the bow slips from her hand, she sinks to her knees and falls forward away from the camera, face down, a thin layer of white frost spreading over her back and silver hair, lies still")
f("ronin", "a muscular middle-aged samurai with a black topknot, a torn grey sleeveless tunic, dark trousers and a katana in his hand",
  "a muscular samurai seen from directly behind: a black topknot, a torn grey sleeveless tunic over a broad muscular back, a katana in his hand",
  "standing with his back to the camera, the katana held low at his side",
  "he plants the katana in the ground and kneels with both hands on the hilt and his head bowed, silent, while a few pink cherry blossom petals drift down, then the sword and he tip over together, a small dark red pool spreading, lies still",
  "he plants the katana in the ground and kneels with both hands on the hilt and his head bowed, cherry blossom petals drifting down, then he falls forward away from the camera, face down, lies still")
f("rubio-stone", "a huge dark-skinned warrior in dark stone-like armor with glowing red gems on the chest and shoulders, a massive stone hammer in one hand",
  "a huge dark-skinned warrior seen from directly behind: dark rocky armor on a broad back with glowing red gems, a massive stone hammer at his side",
  "standing with his back to the camera, the hammer held low at his side",
  "the red gems on his armor flicker and go dark one after another, the hammer slides from his grip, he drops to his knees as cracks run through the stone-like armor, which crumbles into dark rubble and dust, lies still",
  "the red gems on his armor flicker and go dark one after another, the hammer slides from his grip, he drops to his knees as cracks run through the armor, which crumbles away from the camera into dark rubble and dust, lies still")
f("ser-camelot", "a dark knight in spiked black plate armor with gold trim, a deep red hood and a long red cape, glowing red embers in the armor seams",
  "a dark knight seen from directly behind: a deep red hood, spiked black shoulder armor with gold trim, a long red cape covering his back",
  "standing with his back to the camera, the red cape hanging",
  "the red embers in the armor seams die out one by one, a thin wisp of smoke rises, he sinks to his knees and the red cape collapses over him like a blanket, lies still",
  "the red embers in the armor seams die out one by one, a thin wisp of smoke rises, he sinks to his knees and falls forward away from the camera, the red cape collapsing over him like a blanket, lies still")
f("shadowforge", "a stocky bearded dwarf thief in a black hood and dark leather gear with belts, pouches and small grappling hooks",
  "a stocky dwarf thief seen from directly behind: a black hood and a dark cloak, belts and pouches, a coil of rope and small grappling hooks at his belt",
  "standing with his back to the camera",
  "he staggers, the shadows around him pool on the ground, he sinks to his knees and the black hood collapses over a spreading puddle of shadow that soaks into the floor, only the grappling hooks and the coil of rope remaining, lies still",
  "he staggers, the shadows around him pool on the ground, he sinks forward away from the camera and the black hood collapses over a spreading puddle of shadow, only the grappling hooks and the rope remaining, lies still")
f("soulsinger", "a pale elf songstress with long silver-white hair and pointed ears in a long blue and gold gown, her arms spread wide as she sings",
  "a pale elf songstress seen from directly behind: long silver-white hair down her back, a long blue and gold gown, her arms spread wide",
  "standing with her back to the camera, arms spread wide",
  "her song breaks off, the pale blue ghost spirits around her scatter, she sinks to her knees with her hands pressed to her chest, glowing blue motes rise from her and fade, then she slumps onto her gown, lies still",
  "her song breaks off, pale blue ghost spirits scatter above her, she sinks to her knees and falls forward away from the camera, face down, glowing blue motes rising from her back and fading, lies still")
f("sunny", "a blonde angel warrior woman with large white feathered wings, dark steel armor, a dark red skirt and a battle axe",
  "a blonde angel warrior seen from directly behind: long wavy golden-blonde hair between large white feathered wings folded behind her, dark steel back plate, a dark red skirt, the battle axe held low at her side",
  "standing with her back to the camera, wings folded behind her",
  "the golden glow of her hair goes dim, the axe slips from her hand, her white wings droop and shed a cloud of white feathers, she sinks to her knees and falls forward with her wings spread flat, feathers floating down over her, lies still",
  "the golden glow of her hair goes dim, the axe slips from her hand, her white wings droop and shed a cloud of white feathers, she sinks to her knees and falls forward away from the camera, face down, wings spread flat, feathers floating down over her, lies still")
f("swiftfoot", "a short brown-haired female runner in tight dark brown and grey scout armor with shoulder plates and boots",
  "a short brown-haired female runner seen from directly behind: short brown hair, tight dark brown and grey scout armor with a backpack plate and shoulder plates",
  "standing with her back to the camera",
  "she takes one last desperate running stride, her legs give out, she slides along the ground in a cloud of dust and tumbles to a stop on her back, a small dark red scrape on her arm, lies still",
  "she takes one last desperate running stride away, her legs give out, she slides forward away from the camera in a cloud of dust and comes to a stop face down, lies still")
f("swordmaster-yamira", "a female sword master with a long white ponytail, a black sleeveless ninja outfit, fingerless gloves and long swords on her back and in her hands",
  "a female sword master seen from directly behind: a long white ponytail, a black ninja outfit, two long swords crossed on her back",
  "standing with her back to the camera, two swords crossed on her back",
  "the swords slip from her hands and clatter crossed on the ground, the white ponytail falls over her shoulder, she sinks to her knees with a calm face and bows her head, then falls forward onto the crossed swords, lies still",
  "the swords slip from her hands and clatter crossed on the ground, the white ponytail falls over her shoulder, she sinks to her knees and bows her head, then falls forward away from the camera onto the crossed swords, lies still")
f("timantha", "a mage in a round copper space helmet with a dark glass visor and a bronze and grey armored suit with glowing blue lights",
  "a mage seen from directly behind: a round copper helmet, a bronze and grey armored suit with a backpack unit and glowing blue lights",
  "standing with her back to the camera",
  "the blue lights on her suit flicker out one by one, a crack runs across the dark visor, a puff of white steam hisses from the suit, she sinks to her knees and tips over, lies still",
  "the blue lights on her suit flicker out one by one, a puff of white steam hisses from the backpack unit, she sinks to her knees and falls forward away from the camera, face down, lies still")
f("xerathis", "a slim grey alien with a large head, huge black almond eyes and a dark bodysuit with glowing cyan lines",
  "a slim grey alien seen from directly behind: a large smooth grey head, a dark bodysuit with glowing cyan lines on the back",
  "standing with its back to the camera",
  "the cyan lines on its bodysuit flicker and go out, it wobbles, sinks to its knees and slumps onto its side, a small pool of pale green fluid spreading beneath it, lies still",
  "the cyan lines on its bodysuit flicker and go out, it wobbles, sinks to its knees and slumps forward away from the camera, face down, a small pool of pale green fluid spreading, lies still")
f("yukine", "a woman with long black hair in dark bronze armor and a black cloak, holding one long golden spear",
  "a woman seen from directly behind: long black hair, a long black cloak over dark bronze armor, one long golden spear in her right hand",
  "standing with her back to the camera, the spear held at her side",
  "the golden light on the spearhead flickers out, the spear slips from her hand, she sinks to one knee, the black cloak falls over her and a few golden sparks drift up, lies still",
  "the golden light on the spearhead flickers out, the spear slips from her hand, she sinks to one knee and falls forward away from the camera, the black cloak falling over her, a few golden sparks drifting up, lies still")
f("yurei", "a slender brown praying mantis standing on four thin legs with folded spiked forelegs, a triangular head and long thin antennae",
  "a slender brown praying mantis seen from directly behind: a long segmented body, folded wings on its back, four thin legs, long antennae",
  "standing on its legs with its back to the camera",
  "it rears up with its spiked forelegs raised, trembles, then the thin legs fold under it one by one and it rolls onto its back with the legs curled up, a pale ghostly wisp rising from the body, lies still",
  "it rears up with its spiked forelegs raised, trembles, then the thin legs fold under it one by one and it sinks away from the camera onto its belly, a pale ghostly wisp rising from the body, lies still")
f("don-micelio-valens", "a small mouse mobster boss with round grey ears, a black suit and tie, a cigar in his mouth and a thin pink tail",
  "a small mouse mobster seen from directly behind: round grey ears, a black suit, a thin pink tail",
  "standing with his back to the camera",
  "the cigar drops from his mouth and lies smoking on the ground, he clutches his chest, staggers, and topples over backward with his tiny feet in the air, lies still while the thin smoke curls up from the cigar",
  "he clutches his chest, staggers, the cigar drops smoking to the ground, he falls forward away from the camera, face down, the thin pink tail twitching once, lies still while the thin smoke curls up from the cigar")
f("chain", "a hooded dark green figure with a black empty face and two glowing green eyes, chains wrapped across its torso, a tattered cloak",
  "a hooded dark green figure seen from directly behind: a dark green hood, a tattered dark green cloak, chains wrapped over the back",
  "standing with its back to the camera",
  "the green eyes flicker and go out, sparks jump from the chains, they rattle loose and fall around it in a heap, thin oily smoke rises as the empty green cloak sags to the ground, lies still",
  "the green glow flickers out, sparks jump from the chains, they rattle loose and fall in a heap, thin oily smoke rises as the cloak sags away from the camera to the ground, lies still")
f("kloeschen", "a plump pale cream larva-like creature with a round segmented body, no legs and a tiny sleepy face",
  "a plump pale cream larva-like creature seen from directly behind: a round segmented body, no legs, no face visible",
  "resting with its back to the camera, no legs",
  "it trembles and curls up tighter, its color fades to grey, then it deflates with a soft sigh like a balloon into a flat pale husk with a small puddle of light green fluid, lies still",
  "it trembles and curls up tighter, its color fades to grey, then it deflates with a soft sigh like a balloon into a flat pale husk with a small puddle of light green fluid, lies still")
f("vexel", "a coiled steel armored centipede-like robot worm with a segmented metal body, a bright white eye and a long blade at its tail",
  "a coiled steel armored robot worm seen from directly behind: a segmented metal body in coils, a long blade pointing up",
  "coiled with its back to the camera, no legs",
  "the white eye flickers out, sparks and oily smoke leak between the armored segments, the coils loosen and the segments come apart and roll away one by one, the blade clattering down last, lies still",
  "the white eye flickers out, sparks and oily smoke leak between the armored segments, the coils loosen and the segments come apart and roll away from the camera one by one, the blade clattering down last, lies still")
f("mushu", "a slender cream-white feathered dragon on four legs with a horned head, two large feathered wings and a long curling tail",
  "a slender cream-white feathered dragon seen from directly behind: two large feathered wings spread on its back, a long curling tail, four legs",
  "standing on four legs with its back to the camera, wings half open",
  "it tries to take off one last time, flutters and drops, the wings droop and cream-white feathers drift down like snow, it curls its long tail around itself and lies down, lies still",
  "it tries to take off one last time, flutters and drops, the wings droop and cream-white feathers drift down like snow, it curls its long tail around itself and sinks away from the camera onto its belly, lies still")

# Reihenfolge: Figuren in den Kadern der Menschen und der KI zuerst ist nicht noetig, alle 40 kommen dran
auf = []
for slug, (s, r, p, t, n) in D.items():
    for ri in ("south", "east"):
        auf.append({"slug": slug, "art": "tod", "richtung": ri, "text": t, "subjekt": s})
    auf.append({"slug": slug, "art": "tod", "richtung": "north", "text": VOR + n, "subjekt": r, "pose": p})
json.dump(auf, open(os.path.join(HIER, "tode-auftraege.json"), "w"), indent=1, ensure_ascii=False)
print(len(D), "Figuren", len(auf), "Auftraege")
