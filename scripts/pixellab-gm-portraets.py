#!/usr/bin/env python3
"""GM-Portraets und Icon-Probe (22.11.): statische Bilder bei PixelLab, Stil der Vorstands-Portraets.

    flock /tmp/pixellab-bestell.lock python3 -I scripts/pixellab-gm-portraets.py gm <gmId> [<gmId> ...]
    flock /tmp/pixellab-bestell.lock python3 -I scripts/pixellab-gm-portraets.py icon <slug> [<slug> ...]
    flock /tmp/pixellab-bestell.lock python3 -I scripts/pixellab-gm-portraets.py icon-neu <slug> [<slug> ...]
    flock /tmp/pixellab-bestell.lock python3 -I scripts/pixellab-gm-portraets.py gm-neu <gmId> [<gmId> ...]
    python3 -I scripts/pixellab-gm-portraets.py guthaben

gm-neu (07.12.): bewusster zweiter Auftrag von Hand fuer ein missratenes Portraet (falsche Rasse, falsches Geschlecht,
Ganzkoerper statt Bueste). Das alte Bild wird ueberschrieben (es bleibt in der git-Historie); der
alte quellen.json-Eintrag bleibt unter "ersetzt" am neuen stehen. Eigener Saat-Versatz je Versuch (GM_NEU_VERSATZ).
Seit 07.12. steht vor dem Prompt schwacher Rassen eine Nachschaerfung (RASSE_VORSATZ), weil Dwarf, Voidborn, Mutant
und Tauren sonst als Mensch im Kostuem kamen (Review docs/design/pixellab-gm-sponsor-items-07-12.md).

Endpunkt /v2/create-image-pixflux. Je Bild genau EIN POST, KEINE Wiederholung (auch nicht bei 5xx, Zeitablauf
oder Netzfehler: dann Abbruch des ganzen Laufs und Bericht; der Auftrag gilt als verbraucht und wird ohne
Rueckfrage nicht erneut geschickt). Bewusst NICHT ueber scripts/lib/pixellab_api.py, weil dessen api() bei 5xx
selbst wiederholt. Ein Ziel, das schon existiert, wird uebersprungen. Reserve 150 Generationen: darunter
bestellt das Skript nicht. Der Schluessel kommt aus PIXELLAB_API_KEY oder (Cloud-Umgebung) aus dem Netzwerk-Proxy.

GM: Prompt-Baustein aus data/gm-aussehen.json (scripts/gm-aussehen-erzeugen.py), 192x224, Ziel
public/portraits/gm/<gmId>.png, Herkunft public/portraits/gm/quellen.json. Statische Portraets, keine
Spielfiguren und keine Animationen.
Icon: Tabelle ICONS unten, Ziel und quellen.json im jeweiligen Ordner.
"""
import base64
import io
import json
import os
import sys
import urllib.request

from PIL import Image

WURZEL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
API = "https://api.pixellab.ai/v2"
RESERVE = 150
# Zweitauftraege (gm-neu): Saat = 2300 + Platz + Versatz. Je weiterem Versuch desselben GM von Hand erhoehen.
GM_NEU_VERSATZ = {"gm-talent-builder-10": 600, "gm-risk-gambler-05": 600, "gm-systems-tinkerer-07": 600, "gm-rivalry-hawk-08": 600}
GM_NEU_STANDARD = 500
# Nachschaerfung vor dem Prompt (07.12.), nur fuer Rassen, die im Review als Mensch gelesen wurden.
RASSE_VORSATZ = {
    "Dwarf": "fantasy dwarf from a fantasy RPG, very short and very wide stocky body, oversized head, huge round potato nose, big pointed ears",
    "Voidborn": "faceless shadow creature, the whole head is a ball of swirling black and violet smoke with tiny stars inside, no human face, only two glowing white dot eyes",
    "Mutant": "three-eyed mutant monster with a big third eye in the middle of the forehead, lumpy purple and grey skin, short tentacles instead of hair",
    "Tauren": "bull-headed minotaur, full cow head covered in brown fur with a wide bovine snout and big horns, no human face",
    "Gnom": "head and shoulders close-up of a gnome",
}
# Einzelne GMs, bei denen das Bild dem Datensatz widersprach (falsches Geschlecht, falsches Tier).
GM_VORSATZ = {
    "gm-rivalry-hawk-03": "old woman with a grey hair bun and a clearly female face",
    "gm-risk-gambler-05": "anthropomorphic black raven, the head is a bird head with a large black beak and round bird eyes, glossy black feathers instead of skin and hair, no human face",
    "gm-systems-tinkerer-07": "black shadow silhouette figure without a face, the head is a dark smoke cloud with stars, no skin, no hair, no mouth, only two glowing white dot eyes",
    "gm-facility-architect-05": "adult gnome woman, head and shoulders portrait, realistic proportions, wrinkled leathery face",
    # QS-Runde 2 (07.12.): las sich als kleiner baertiger Mensch
    "gm-rivalry-hawk-08": "close-up bust portrait cropped at the chest of a fantasy gnome, huge head filling the picture, oversized round red nose, enormous pointed ears sticking out sideways, huge bushy white eyebrows, long white beard, no legs visible, clearly not a human",
    "gm-star-chaser-06": "fantasy dwarf from a fantasy RPG, very short and very wide stocky body, oversized head, huge round potato nose, big pointed ears, enormous braided beard with golden rings reaching the belt, clearly not a human",
    "gm-systems-tinkerer-10": "gaunt old man with thin grey hair, deep wrinkles and sunken cheeks",
}
# Kommentatoren (12.12., Freigabe Chris): selber Stil, Format und Endpunkt wie die GM-Portraets, Ziel public/portraits/kommentatoren/.
KOMMENTATOR_ZIEL = os.path.join(WURZEL, "public", "portraits", "kommentatoren")
KOMMENTATOREN = {
    "gorrak-schaedelspalter": dict(name="Gorrak Schaedelspalter", saat=2900, prompt=(
        "ancient battle-scarred male orc veteran, dark green skin covered in old scars, one broken tusk and one long tusk, grey streaked hair in a "
        "thick braid, grim bitter scowl, a trophy chain of teeth and a worn champion belt buckle on the chest, wearing a battered broadcast headset "
        "with a microphone, sports commentator booth with microphones")),
    "vex-nightshade": dict(name="Vex Nightshade", saat=2901, prompt=(
        "elegant female dark elf, dusky violet-grey skin, long pointed ears, sharp cheekbones, white silver hair, one raised eyebrow, sarcastic "
        "smirk, stylish black leather jacket with high collar, wearing a headset, holding a notepad and a pen, dangerous and clever look")),
    "silas-velvet": dict(name="Silas Velvet", saat=2902, prompt=(
        "undead male showman, pale grey decaying skin with stitches and a missing patch of cheek showing teeth, huge fake showman grin, sunken eyes, "
        "slicked back pomaded black hair, crimson velvet suit with a bow tie, holding an old vintage stage microphone, greasy and creepy")),
    "werbesprecher": dict(name="Der Werbesprecher", saat=2903, prompt=(
        "small green imp goblin hall announcer, pointed ears, huge oversized salesman grin full of teeth, slicked pomade hair, loud checkered orange "
        "and yellow jacket, holding a retro tube radio microphone, retro radio presenter, cheesy")),
}
# Neufassung 12.12. (Chris: Gorrak zu jung, Silas zu menschlich; Klischee ausdruecklich erlaubt). Saat-Versatz je Versuch von Hand erhoehen.
KOMMENTATOR_NEU = {
    "gorrak-schaedelspalter": dict(versatz=500, prompt=(
        "very old grumpy bitter male orc veteran, grey-green wrinkled leathery skin with deep wrinkles and old scars across the face, white hair "
        "and a long scraggly grey beard, one tusk broken off short and one long yellowed tusk, one cloudy milky blind eye, heavy drooping eyelids, "
        "grim sour scowl, battered scratched old champion belt buckle on the chest, wearing a worn old broadcast headset with a microphone, "
        "holding a dented beer mug, grumpy old commentator")),
    "silas-velvet": dict(versatz=600, prompt=(
        "undead zombie game show host, sickly grey-green cracked rotting skin with deep cracks and peeling flesh, hollow sunken cheeks, a hole in the cheek with the jawbone and teeth showing, "
        "dark rings around milky dead eyes, huge greasy fake showman grin with grey teeth, slicked back pomaded black hair, crimson velvet suit with a bow tie, "
        "holding an old vintage stage microphone, cheesy zombie TV host")),
}
# Silas v3 (12.12., Chris: kein Gruen, kantiges hartes Gesicht, untoter Monsterjaeger). Zwei Varianten, Datei silas-v3a/v3b, Saat 3700/3701.
SILAS_V3_KERN = ("gaunt undead monster hunter, narrow hard angular face, sharp chiseled jaw, high cheekbones, hollow sunken cheeks, stern serious stare, "
                 "long silver-grey hair tied back, grey stubble, old scars across the face and one scar over an eye, visible decay marks on the skin, "
                 "wearing a broadcast headset with a microphone, ")
SILAS_V3 = {
    "silas-v3a": dict(saat=3700, prompt=(SILAS_V3_KERN + "ashen grey skin with a slight blue tint, glowing ice-blue eyes, dark velvet coat in deep crimson and black, "
                      "cold blue-violet dark background, no green, bust portrait, head and shoulders, facing the viewer, "
                      "detailed pixel art character portrait, 2D HD RPG style, rich shading, clean dark outline")),
    "silas-v3b": dict(saat=3701, prompt=(SILAS_V3_KERN + "bone-pale sallow skin, glowing amber golden eyes, black coat with a silver chain across the chest, "
                      "dark background with warm purple and reddish light, no green, bust portrait, head and shoulders, facing the viewer, "
                      "detailed pixel art character portrait, 2D HD RPG style, rich shading, clean dark outline")),
}
# Werbesprecher v4 (12.12., Chris: kreativer, andere Rasse, kein Gruen als Hauptfarbe; Stimme = glatter Radio-DJ). Vier Varianten, Saat 3800 bis 3803.
WERBE_V4_STIL = ("bust portrait, head and shoulders, facing the viewer, smug greasy salesman grin, dark radio studio background with warm amber lamp light, "
                 "no green, detailed pixel art character portrait, 2D HD RPG style, rich shading, clean dark outline")
WERBE_V4 = {
    "werbesprecher-v4a": dict(saat=3800, prompt=("small red-skinned devil imp salesman, small curved horns, slicked pomaded black hair, a gold tooth in a wide slimy grin, "
                      "pinstripe suit, holding a contract with tiny fine print, wearing a retro radio headset, " + WERBE_V4_STIL)),
    "werbesprecher-v4b": dict(saat=3801, prompt=("satyr goat-man lounge crooner, twisted ram horns, dark sunglasses, burgundy velvet blazer, gold chain, "
                      "smooth smug grin, retro tube microphone in front, lounge lighting, " + WERBE_V4_STIL)),
    "werbesprecher-v4c": dict(saat=3802, prompt=("lizardfolk used-car salesman, copper and orange scales, a slicked-back crest combed backwards, pastel blazer, "
                      "gold rings, tongue slightly sticking out, retro radio microphone, " + WERBE_V4_STIL)),
    "werbesprecher-v4d": dict(saat=3803, prompt=("living treasure chest mimic with a row of teeth as a mouth and a long tongue, wearing a bow tie and a tiny top hat, "
                      "a retro microphone standing in front of it, gold coins spilling out of the lid, cheerful salesman grin, " + WERBE_V4_STIL)),
}
GM_ZIEL = os.path.join(WURZEL, "public", "portraits", "gm")
GM_GROESSE = (192, 224)
# Wie public/portraits/vorstand (Stilprobe 22.11.), nur Buero statt Sitzungssaal.
GM_STIL = ("bust portrait, head and shoulders, facing the viewer, dark manager office background with warm lamp light, "
           "detailed pixel art character portrait, 2D HD RPG style, rich shading, clean dark outline")
ICON_STIL = "single item icon, pixel art game item, 16-bit RPG style, clean dark outline"
# Eigener, einheitlicher Oly-Stil fuer Sponsoren (Chris, 22.11.): Wappenschild mit Metallrand und Banner darunter.
# Anlehnung an Farben und Form-Idee der echten Marke ist erlaubt, keine Kopie des Originallogos.
LOGO_STIL = ("heraldic sponsor crest, pointed shield shape with a thick riveted steel border, empty ribbon banner below the shield, "
             "flat bold shapes, centered, pixel art badge, 16-bit RPG style, clean dark outline")

# slug -> Ordner unter public/sprites, Groesse, Saat, Prompt, Bezug
ICONS = {
    # Ausruestung: drei der acht Familien (docs/design/zwischen-den-spieltagen-22-11.md Abschnitt 59), je eine Stufe.
    "helm-standard": dict(ordner="ausruestung", g=64, saat=31, bezug="Familie Helm, Standard (Einfacher Helm)",
        prompt=f"simple plain iron sports helmet with leather chin strap, grey steel, {ICON_STIL}"),
    "plattenpanzer-selten": dict(ordner="ausruestung", g=64, saat=32, bezug="Familie Plattenpanzer, Selten (Verstärkter Plattenpanzer)",
        prompt=f"reinforced steel plate chest armor with blue enamel trim and rivets, torso armor only, {ICON_STIL}"),
    "amulett-legendaer": dict(ordner="ausruestung", g=64, saat=33, bezug="Familie Amulett, Legendär (Herz der Qual)",
        prompt=f"legendary golden amulet on a chain with a glowing dark red heart shaped crystal wrapped in thorns, {ICON_STIL}"),
    # Ausruestung komplett (07.12., Freigabe Chris „neue bilder für items“): die uebrigen 29 der 8 Familien x 4 Stufen.
    # Stufenfarbe wie in der App: Standard grau/braun, Selten blau, Episch violett, Legendaer gold.
    "lederruestung-standard": dict(ordner="ausruestung", g=64, saat=101, bezug="Familie lederruestung, standard (Einfache Lederrüstung)",
        prompt=f"simple plain brown leather chest armor vest, torso armor only, {ICON_STIL}"),
    "lederruestung-selten": dict(ordner="ausruestung", g=64, saat=102, bezug="Familie lederruestung, selten (Verstärkte Lederrüstung)",
        prompt=f"studded dark brown with steel rivets and blue stitching, leather chest armor vest, torso armor only, {ICON_STIL}"),
    "lederruestung-episch": dict(ordner="ausruestung", g=64, saat=103, bezug="Familie lederruestung, episch (Verzierte Lederrüstung)",
        prompt=f"ornate black with silver embroidery and violet gem clasps, leather chest armor vest, torso armor only, {ICON_STIL}"),
    "lederruestung-legendaer": dict(ordner="ausruestung", g=64, saat=104, bezug="Familie lederruestung, legendaer (Schattenhaut)",
        prompt=f"legendary pitch black shadow leather with glowing golden runes and wisps of dark smoke, leather chest armor vest, torso armor only, {ICON_STIL}"),
    "plattenpanzer-standard": dict(ordner="ausruestung", g=64, saat=105, bezug="Familie plattenpanzer, standard (Einfacher Plattenpanzer)",
        prompt=f"simple plain grey steel plate chest armor, torso armor only, {ICON_STIL}"),
    "plattenpanzer-episch": dict(ordner="ausruestung", g=64, saat=106, bezug="Familie plattenpanzer, episch (Verzierter Plattenpanzer)",
        prompt=f"ornate engraved silver with violet gems and filigree, steel plate chest armor, torso armor only, {ICON_STIL}"),
    "plattenpanzer-legendaer": dict(ordner="ausruestung", g=64, saat=107, bezug="Familie plattenpanzer, legendaer (Bollwerk)",
        prompt=f"legendary massive golden fortress-like with a glowing lion crest and towering shoulder plates, steel plate chest armor, torso armor only, {ICON_STIL}"),
    "robe-standard": dict(ordner="ausruestung", g=64, saat=108, bezug="Familie robe, standard (Einfache Robe)",
        prompt=f"simple plain grey linen wizard robe garment on its own, no person, {ICON_STIL}"),
    "robe-selten": dict(ordner="ausruestung", g=64, saat=109, bezug="Familie robe, selten (Verstärkte Robe)",
        prompt=f"sturdy blue with a leather belt and silver trim, wizard robe garment on its own, no person, {ICON_STIL}"),
    "robe-episch": dict(ordner="ausruestung", g=64, saat=110, bezug="Familie robe, episch (Verzierte Robe)",
        prompt=f"ornate violet with silver embroidered symbols and a jeweled collar, wizard robe garment on its own, no person, {ICON_STIL}"),
    "robe-legendaer": dict(ordner="ausruestung", g=64, saat=111, bezug="Familie robe, legendaer (Sternenrobe)",
        prompt=f"legendary midnight blue covered in glowing golden stars and a shining moon clasp, wizard robe garment on its own, no person, {ICON_STIL}"),
    "handschuhe-standard": dict(ordner="ausruestung", g=64, saat=112, bezug="Familie handschuhe, standard (Einfache Handschuhe)",
        prompt=f"simple plain brown leather pair of gloves, {ICON_STIL}"),
    "handschuhe-selten": dict(ordner="ausruestung", g=64, saat=113, bezug="Familie handschuhe, selten (Verstärkte Handschuhe)",
        prompt=f"reinforced leather with steel knuckle plates and blue straps, pair of gloves, {ICON_STIL}"),
    "handschuhe-episch": dict(ordner="ausruestung", g=64, saat=114, bezug="Familie handschuhe, episch (Verzierte Handschuhe)",
        prompt=f"ornate silver plated with violet gems on the back of the hand, pair of gloves, {ICON_STIL}"),
    "handschuhe-legendaer": dict(ordner="ausruestung", g=64, saat=115, bezug="Familie handschuhe, legendaer (Titanenfäuste)",
        prompt=f"legendary huge golden titan gauntlets with glowing cracks of fire, pair of gloves, {ICON_STIL}"),
    "schuhe-standard": dict(ordner="ausruestung", g=64, saat=116, bezug="Familie schuhe, standard (Einfache Schuhe)",
        prompt=f"simple plain brown leather pair of sports boots, {ICON_STIL}"),
    "schuhe-selten": dict(ordner="ausruestung", g=64, saat=117, bezug="Familie schuhe, selten (Verstärkte Schuhe)",
        prompt=f"sturdy leather with steel toe caps and blue laces, pair of sports boots, {ICON_STIL}"),
    "schuhe-episch": dict(ordner="ausruestung", g=64, saat=118, bezug="Familie schuhe, episch (Verzierte Schuhe)",
        prompt=f"ornate silver trimmed with violet gems and small feather ornaments, pair of sports boots, {ICON_STIL}"),
    "schuhe-legendaer": dict(ordner="ausruestung", g=64, saat=119, bezug="Familie schuhe, legendaer (Siebenmeiler)",
        prompt=f"legendary golden seven league winged with glowing wings at the heels and speed sparks, pair of sports boots, {ICON_STIL}"),
    "helm-selten": dict(ordner="ausruestung", g=64, saat=120, bezug="Familie helm, selten (Verstärkter Helm)",
        prompt=f"reinforced steel with cheek guards and a blue stripe, sports helmet, {ICON_STIL}"),
    "helm-episch": dict(ordner="ausruestung", g=64, saat=121, bezug="Familie helm, episch (Verzierter Helm)",
        prompt=f"ornate engraved silver with a violet plume and a gem on the forehead, sports helmet, {ICON_STIL}"),
    "helm-legendaer": dict(ordner="ausruestung", g=64, saat=122, bezug="Familie helm, legendaer (Krone der Wachsamkeit)",
        prompt=f"legendary golden crown-helmet with a glowing open eye gem in the middle, sports helmet, {ICON_STIL}"),
    "umhang-standard": dict(ordner="ausruestung", g=64, saat=123, bezug="Familie umhang, standard (Einfacher Umhang)",
        prompt=f"simple plain grey wool cape cloak garment on its own, no person, {ICON_STIL}"),
    "umhang-selten": dict(ordner="ausruestung", g=64, saat=124, bezug="Familie umhang, selten (Verstärkter Umhang)",
        prompt=f"heavy blue with a steel clasp and fur collar, cape cloak garment on its own, no person, {ICON_STIL}"),
    "umhang-episch": dict(ordner="ausruestung", g=64, saat=125, bezug="Familie umhang, episch (Verzierter Umhang)",
        prompt=f"ornate violet velvet with silver embroidery and a jeweled brooch, cape cloak garment on its own, no person, {ICON_STIL}"),
    "umhang-legendaer": dict(ordner="ausruestung", g=64, saat=126, bezug="Familie umhang, legendaer (Mantel des Phönix)",
        prompt=f"legendary cape made of burning red and golden phoenix feathers with glowing embers, cape cloak garment on its own, no person, {ICON_STIL}"),
    "amulett-standard": dict(ordner="ausruestung", g=64, saat=127, bezug="Familie amulett, standard (Einfaches Amulett)",
        prompt=f"simple plain round iron amulet on a chain, {ICON_STIL}"),
    "amulett-selten": dict(ordner="ausruestung", g=64, saat=128, bezug="Familie amulett, selten (Verstärktes Amulett)",
        prompt=f"silver with a blue crystal in a sturdy frame, amulet on a chain, {ICON_STIL}"),
    "amulett-episch": dict(ordner="ausruestung", g=64, saat=129, bezug="Familie amulett, episch (Verziertes Amulett)",
        prompt=f"ornate silver filigree with a large violet crystal, amulet on a chain, {ICON_STIL}"),
    # Materialien (07.12.): acht Sorten, bisher zwei Buchstaben als Platzhalter.
    "material-seil": dict(ordner="ausruestung", g=64, saat=130, bezug="Material seil",
        prompt=f"coiled bundle of thick hemp rope, crafting material, {ICON_STIL}"),
    "material-eisen": dict(ordner="ausruestung", g=64, saat=131, bezug="Material eisen",
        prompt=f"three stacked grey iron ingots, crafting material, {ICON_STIL}"),
    "material-feder": dict(ordner="ausruestung", g=64, saat=132, bezug="Material feder",
        prompt=f"single large white and blue feather, crafting material, {ICON_STIL}"),
    "material-linse": dict(ordner="ausruestung", g=64, saat=133, bezug="Material linse",
        prompt=f"round glass lens in a brass ring, crafting material, {ICON_STIL}"),
    "material-rauchkraut": dict(ordner="ausruestung", g=64, saat=134, bezug="Material rauchkraut",
        prompt=f"bundle of dried grey-green herbs tied with string, a wisp of smoke rising, crafting material, {ICON_STIL}"),
    "material-kristall": dict(ordner="ausruestung", g=64, saat=135, bezug="Material kristall",
        prompt=f"cluster of glowing violet crystals, crafting material, {ICON_STIL}"),
    "material-banner": dict(ordner="ausruestung", g=64, saat=136, bezug="Material banner",
        prompt=f"small red cloth pennant banner on a short wooden pole, crafting material, {ICON_STIL}"),
    "material-leder": dict(ordner="ausruestung", g=64, saat=137, bezug="Material leder",
        prompt=f"rolled piece of brown leather hide tied with a strap, crafting material, {ICON_STIL}"),
    # Truhen (07.12.): Holz und Gold passend zur Eisentruhe der Stilprobe vom 22.11. (public/sprites/beute/kiste-eisen-*.png).
    "kiste-holz-zu": dict(ordner="beute", g=128, saat=138, bezug="Truhe kiste-holz-zu",
        prompt="closed simple treasure chest, plain light pine wood with rope handles and a small iron latch, front three-quarter view slightly from above, pixel art game item, 16-bit RPG style, clean dark outline, detailed shading"),
    "kiste-holz-offen": dict(ordner="beute", g=128, saat=139, bezug="Truhe kiste-holz-offen",
        prompt="open simple treasure chest with the lid up, plain light pine wood with rope handles, empty inside, front three-quarter view slightly from above, pixel art game item, 16-bit RPG style, clean dark outline, detailed shading"),
    "kiste-gold-zu": dict(ordner="beute", g=128, saat=140, bezug="Truhe kiste-gold-zu",
        prompt="closed luxurious treasure chest, shining gold plating with red gems and ornate engravings, golden lock in the middle, front three-quarter view slightly from above, pixel art game item, 16-bit RPG style, clean dark outline, detailed shading"),
    "kiste-gold-offen": dict(ordner="beute", g=128, saat=141, bezug="Truhe kiste-gold-offen",
        prompt="open luxurious treasure chest with the lid up, shining gold plating with red gems, warm golden light glowing from inside, front three-quarter view slightly from above, pixel art game item, 16-bit RPG style, clean dark outline, detailed shading"),
    # Essen/Trinken: eigene Objekte in Markenfarben, ohne fremdes Logo; der Name steht in der App als Text daneben.
    "energydrink-dose": dict(ordner="verpflegung", g=64, saat=41, bezug="Energy-Drink (blau-silberne Dose, Hirschkopf wie Sponsor Red Stag Energy)",
        prompt=f"slim tall energy drink can, blue and silver diagonal checker pattern with a small red stag head emblem, {ICON_STIL}"),
    "cola-dose": dict(ordner="verpflegung", g=64, saat=42, bezug="Cola (rote Dose, neutral)",
        prompt=f"soda can, plain bright red with one white horizontal band, plain without logo, water drops on it, {ICON_STIL}"),
    "doener": dict(ordner="verpflegung", g=64, saat=43, bezug="Döner",
        prompt=f"doner kebab in flatbread with sliced meat, lettuce, tomato, onion and white sauce, wrapped in paper at the bottom, {ICON_STIL}"),
    # Sponsoren: eigenes Sinnbild im Wappen, Farben an die Vorbild-Marke angelehnt, kein fremdes Logo.
    "red-stag-energy": dict(ordner="sponsoren", g=96, saat=51, bezug="Sponsor red-stag-energy (Red Stag Energy), Versuch mit Schrift im Banner",
        prompt="red stag head with big antlers in front of a yellow sun disc on a dark blue and silver field, "
               + LOGO_STIL.replace("empty ribbon banner below the shield", "ribbon banner below the shield with the words RED STAG")),
    "rainforest-commerce": dict(ordner="sponsoren", g=96, saat=52, bezug="Sponsor rainforest-commerce (Rainforest Commerce), Banner leer",
        prompt=f"green jungle tree growing out of an open brown shipping box on a black field with an orange curved stripe, {LOGO_STIL}, no text"),
    "alphasearch-global": dict(ordner="sponsoren", g=96, saat=53, bezug="Sponsor alphasearch-global (Alphasearch Global), Banner leer",
        prompt=f"golden magnifying glass over a globe on a white field divided into blue, red, yellow and green quarters, {LOGO_STIL}, no text"),
}

# Zweitauftraege fuer Icons (icon-neu): geaenderter Prompt, weil der erste Versuch missriet.
ICON_NEU = {
    # erster Versuch: flache Stahlplatte statt Brustpanzer
    "plattenpanzer-standard": f"simple plain grey steel breastplate cuirass with rounded chest and two shoulder straps, torso armor only, {ICON_STIL}",
    # erster Versuch: blasses graues Gespenst, auf dunklem Grund kaum zu sehen
    # zweiter Zweitauftrag (QS-Runde 2): der hellbraune Leinenrock mit Strick sah aus wie ein Bademantel
    "robe-standard": f"simple plain grey-blue hooded mage battle robe with long sleeves, a high collar and a leather belt with pouches, fantasy wizard robe garment on its own, no person, {ICON_STIL}",
}

ICON_NEU_VERSATZ = {"robe-standard": 600}


def kopf():
    h = {"Content-Type": "application/json"}
    k = os.environ.get("PIXELLAB_API_KEY")
    if k:
        h["Authorization"] = f"Bearer {k}"
    return h


def einmal(method, pfad, body=None):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(API + pfad, data=data, method=method, headers=kopf())
    with urllib.request.urlopen(req, timeout=240) as r:
        return json.loads(r.read())


def guthaben():
    return einmal("GET", "/balance")["subscription"]["generations"]


def bestelle(ziel_ordner, datei, prompt, groesse, saat, transparent, zusatz, ersetzen=False):
    ziel = os.path.join(ziel_ordner, datei)
    if os.path.exists(ziel) and not ersetzen:
        print(f"{datei}: existiert schon, uebersprungen")
        return
    vorher = guthaben()
    if vorher - 1 < RESERVE:
        sys.exit(f"Guthaben {vorher:.1f}: Reserve {RESERVE} waere beruehrt, Abbruch")
    body = {"description": prompt, "image_size": {"width": groesse[0], "height": groesse[1]},
            "no_background": transparent, "seed": saat}
    r = einmal("POST", "/create-image-pixflux", body)  # genau ein POST; jede Ausnahme bricht den Lauf ab
    b = r["image"]["base64"]
    if "," in b[:40]:
        b = b.split(",", 1)[1]
    os.makedirs(ziel_ordner, exist_ok=True)
    Image.open(io.BytesIO(base64.b64decode(b))).convert("RGBA" if transparent else "RGB").save(ziel, "PNG", optimize=True)
    gen = (r.get("usage") or {}).get("generations")
    nachher = guthaben()
    qpfad = os.path.join(ziel_ordner, "quellen.json")
    q = json.load(open(qpfad)) if os.path.exists(qpfad) else {}
    alt = q.get(datei) if ersetzen else None
    q[datei] = {"paket": "PixelLab", "endpunkt": "/create-image-pixflux", "groesse": f"{groesse[0]}x{groesse[1]}",
                **zusatz, "saat": saat, "generationen": gen, "guthaben_vorher": round(vorher, 2),
                "guthaben_nachher": round(nachher, 2), "prompt": prompt}
    if alt:
        q[datei]["ersetzt"] = [*alt.pop("ersetzt", []), alt]
    json.dump(q, open(qpfad, "w"), indent=1, ensure_ascii=False)
    print(json.dumps({"datei": datei, "usage": r.get("usage"), "vorher": round(vorher, 2), "nachher": round(nachher, 2)}), flush=True)


def main():
    art = sys.argv[1]
    if art == "guthaben":
        print(guthaben())
        return
    if art in ("gm", "gm-neu"):
        gms = json.load(open(os.path.join(WURZEL, "data", "gm-aussehen.json")))["gms"]
        alle = sorted(gms)
        neu = art == "gm-neu"
        for gm_id in sys.argv[2:]:
            a = gms[gm_id]
            vorsatz = GM_VORSATZ.get(gm_id) or RASSE_VORSATZ.get(a["rasse"])
            # Trainingsjacke: beim ersten Versuch malte PixelLab ein echtes Markenzeichen auf die Brust (tb-10, 07.12.).
            ohne_marke = ", plain tracksuit without any brand logo or emblem" if a["archetyp"] == "talent_builder" else ""
            prompt = f"{vorsatz + ', ' if vorsatz else ''}{a['prompt']}{ohne_marke}, {GM_STIL}"
            saat = 2300 + alle.index(gm_id) + (GM_NEU_VERSATZ.get(gm_id, GM_NEU_STANDARD) if neu else 0)
            bestelle(GM_ZIEL, gm_id + ".png", prompt, GM_GROESSE, saat, False,
                     {"gmId": gm_id, "name": a["name"], "archetyp": a["archetyp"], "rasse": a["rasse"]}, ersetzen=neu)
    elif art in ("kommentator", "kommentator-neu"):
        # kommentator-neu: bewusster zweiter Auftrag von Hand, Saat + 500, altes Bild wird ersetzt.
        neu = art == "kommentator-neu"
        for slug in sys.argv[2:]:
            k = KOMMENTATOREN[slug]
            n = KOMMENTATOR_NEU.get(slug) if neu else None
            bestelle(KOMMENTATOR_ZIEL, slug + ".png", f"{(n or k)['prompt']}, {GM_STIL}", GM_GROESSE, k["saat"] + (n["versatz"] if n else 500), False,
                     {"name": k["name"], "kommentator": slug}, ersetzen=neu)
    elif art == "kommentator-v3":
        for slug in sys.argv[2:]:
            v = SILAS_V3[slug]
            bestelle(KOMMENTATOR_ZIEL, slug + ".png", v["prompt"], GM_GROESSE, v["saat"], False,
                     {"name": "Silas Velvet", "kommentator": "silas-velvet", "variante": slug})
    elif art == "kommentator-v4":
        for slug in sys.argv[2:]:
            v = WERBE_V4[slug]
            bestelle(KOMMENTATOR_ZIEL, slug + ".png", v["prompt"], GM_GROESSE, v["saat"], False,
                     {"name": "Der Werbesprecher", "kommentator": "werbesprecher", "variante": slug})
    elif art in ("icon", "icon-neu"):
        # icon-neu (07.12.): bewusster zweiter Auftrag von Hand fuer ein missratenes Icon, Prompt aus ICON_NEU, Saat + 500.
        for slug in sys.argv[2:]:
            i = ICONS[slug]
            neu = art == "icon-neu"
            bestelle(os.path.join(WURZEL, "public", "sprites", i["ordner"]), slug + ".png", ICON_NEU[slug] if neu else i["prompt"],
                     (i["g"], i["g"]), i["saat"] + (ICON_NEU_VERSATZ.get(slug, 500) if neu else 0), True, {"bezug": i["bezug"]}, ersetzen=neu)
    else:
        sys.exit("gm | icon | guthaben")


if __name__ == "__main__":
    main()
