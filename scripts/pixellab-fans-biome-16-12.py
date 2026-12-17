#!/usr/bin/env python3
"""Fans Teil 2 (16.12., Chris): boese/grummelige Fans und weitere Biome. Nutzt Weg, Protokoll und Funktionen aus pixellab-fans-16-12.py.

    flock /tmp/pixellab-bestell.lock python3 -I scripts/pixellab-fans-biome-16-12.py stand <name>
    flock /tmp/pixellab-bestell.lock python3 -I scripts/pixellab-fans-biome-16-12.py anim <name> <jubel|buhen>
    python3 -I scripts/pixellab-fans-biome-16-12.py summe | liste | bauen <name>

Grenze dieses Auftrags: 70 Generationen ueber den 51 aus Teil 1 (Koordinator 16.12.). Probe: 1 boeser Fan, max. 3 Gen, dann Halt.
"""
import importlib.util, os, sys

pfad = os.path.join(os.path.dirname(os.path.abspath(__file__)), "pixellab-fans-16-12.py")
spec = importlib.util.spec_from_file_location("fans1", pfad)
f = importlib.util.module_from_spec(spec); spec.loader.exec_module(f)
BASIS = 51.0
f.OBERGRENZE = BASIS + 70.0

BOESE = " Even though cute chibi, the face looks grumpy and menacing."
S_WALD = f.STIL.replace("grimy dark fantasy", "enchanted mossy forest fantasy")
S_WUESTE = f.STIL.replace("grimy dark fantasy", "sun-baked desert fantasy, sandstone and gold")
S_MOOR = f.STIL.replace("grimy dark fantasy", "gloomy foggy swamp fantasy")
S_DSCH = f.STIL.replace("grimy dark fantasy", "lush tropical jungle fantasy")
S_ORB = f.STIL_ORBITAL

# ---- boese / grummelige Fans ----
f.fan("hoelle_brutalo", 16741, "hoelle", "Hoelle-Fan boese 1: grummeliger Hellraiser-Fan, Dornenschultern",
      "a tiny chubby hulking demon brute spectator, dark crimson skin, two big curved black horns, small tusks, spiked black leather shoulder pads and a chain across the chest, "
      "a deep angry scowl with thick eyebrows, glowing red eyes, a short tail." + BOESE, f.STIL)
f.fan("hoelle_kultist", 16742, "hoelle", "Hoelle-Fan boese 2: Kultist mit Kapuze",
      "a tiny chubby hooded cultist spectator, a tattered black and blood red robe with a deep hood, the face in deep shadow with two glowing red eyes and a few sharp fangs, "
      "a rope belt with a small skull, bony hands." + BOESE, f.STIL)
f.fan("hoelle_wasserspeier", 16743, "hoelle", "Hoelle-Fan boese 3: Wasserspeier",
      "a tiny chubby stone gargoyle spectator, cracked grey stone skin with moss, two short crooked horns, folded bat wings made of stone, a sneering mouth with chipped fangs, "
      "glowing orange eyes, small claws." + BOESE, f.STIL)
f.fan("orbital_cyborg", 16744, "orbital", "Orbital-Fan boese: Cyborg-Schlaeger",
      "a tiny chubby cyborg thug spectator, half face covered by a dented steel plate with one glowing red camera eye, a scar across the other eye, a bald head with cables, "
      "a sleeveless dark jacket, one arm replaced by a robotic arm with exposed pistons." + BOESE, S_ORB)

# ---- Wald ----
f.fan("wald_ent", 16751, "wald", "Wald-Fan 1: kleiner Baumwaechter",
      "a tiny chubby baby tree ent spectator, a body of brown bark with moss patches, a crown of green leaves on the head, glowing green eyes in a knotty face with a kind smile, "
      "twig arms with a few leaves, root feet.", S_WALD)
f.fan("wald_fuchs", 16752, "wald", "Wald-Fan 2: Fuchs",
      "a tiny chubby forest fox spectator standing upright on two legs, orange fur with a white belly and white cheeks, big pointy ears, a huge fluffy tail with a white tip, "
      "bright cunning eyes, a small green leaf scarf.", S_WALD)
f.fan("wald_pilz", 16753, "wald", "Wald-Fan 3: Pilzwesen",
      "a tiny chubby mushroom creature spectator, a big red cap with white dots as the head covering, a pale cream stem body, small round black eyes and a cheerful smile, "
      "tiny stubby arms and legs, small glowing spores around.", S_WALD)
f.fan("wald_eule", 16754, "wald", "Wald-Fan 4: Eule",
      "a tiny chubby owl spectator standing upright, brown and cream feathers, huge round amber eyes, small ear tufts, a small curved beak, folded wings like arms, "
      "stubby talon feet, a tiny acorn necklace.", S_WALD)
f.fan("wald_igel", 16755, "wald", "Wald-Fan 5: Igel",
      "a tiny chubby hedgehog spectator standing upright, brown spiky back, a cream colored face with a small black nose and big dark eyes, tiny paws, "
      "a red mushroom hat stuck on the spikes.", S_WALD)

# ---- Wueste ----
f.fan("wueste_kaktus", 16761, "wueste", "Wueste-Fan 1: Kaktuswesen",
      "a tiny chubby cactus creature spectator, a round green cactus body with two stubby cactus arms, small white spines, a pink flower on top of the head, "
      "a cheerful face with big eyes, a little clay pot as feet.", S_WUESTE)
f.fan("wueste_skorpion", 16762, "wueste", "Wueste-Fan 2: Skorpion",
      "a tiny chubby scorpion spectator standing upright on two stubby legs, a sandy brown armored body, two big pincers held up in front, a curled tail with a stinger over the back, "
      "big shiny black eyes, a grumpy proud face.", S_WUESTE)
f.fan("wueste_schakal", 16763, "wueste", "Wueste-Fan 3: Schakal",
      "a tiny chubby jackal spectator standing upright, sleek black fur with golden markings, very tall pointed ears, a long snout with a wide happy grin, "
      "a gold collar with a blue gem, a short bushy tail.", S_WUESTE)
f.fan("wueste_mumie", 16764, "wueste", "Wueste-Fan 4: Mumie",
      "a tiny chubby mummy spectator, a body wrapped in dirty linen bandages with loose ends, one big glowing yellow eye visible in the gap of the bandages on the face, "
      "a gold bracelet, sand falling from the bandages.", S_WUESTE)

# ---- Moor ----
f.fan("moor_frosch", 16771, "moor", "Moor-Fan 1: Moorfrosch",
      "a tiny chubby swamp frog spectator standing upright, olive green warty skin, huge bulging yellow eyes, a very wide mouth with a long pink tongue, "
      "webbed hands and feet, a lily pad on the head.", S_MOOR)
f.fan("moor_irrlicht", 16772, "moor", "Moor-Fan 2: Irrlicht",
      "a tiny chubby will-o-wisp spectator, a small round ghostly body of glowing teal and pale green light with a wispy tail, big hollow dark eyes and a cheerful tiny mouth, "
      "tiny stubby arms made of glowing mist, a little rusty lantern hanging from the body.", S_MOOR)
f.fan("moor_zombie", 16773, "moor", "Moor-Fan 3: Moorleiche",
      "a tiny chubby swamp zombie spectator, grey-green rotten skin covered with algae and moss, torn brown rags, one eyeball hanging slightly out, a lopsided toothy grin with a missing tooth, "
      "stubby arms, a small crab clinging to the shoulder.", S_MOOR)
f.fan("moor_schnecke", 16774, "moor", "Moor-Fan 4: Sumpfschnecke",
      "a tiny chubby swamp snail creature spectator standing upright on a soft slimy foot, a big spiral purple-brown shell on the back with mushrooms and moss growing on it, "
      "a round face with two long eye stalks and big eyes, a sleepy happy smile.", S_MOOR)
f.fan("moor_krokodil", 16775, "moor", "Moor-Fan 4 (statt Schnecke): Sumpfkrokodil",
      "a tiny chubby baby swamp crocodile spectator standing upright on two stubby legs, murky green scaly skin with a pale yellow belly, a wide snout with a toothy grin and two nostrils, "
      "small bumpy spikes along the back, a thick tail, big yellow slit eyes on top of the head, a bit of duckweed on the head.", S_MOOR)

# ---- Dschungel ----
f.fan("dschungel_affe", 16781, "dschungel", "Dschungel-Fan 1: Affe",
      "a tiny chubby monkey spectator, brown fur with a cream colored face, big round ears, a long curled tail, a mischievous wide grin, bright eyes, a yellow banana tucked in a belt of vines.", S_DSCH)
f.fan("dschungel_papagei", 16782, "dschungel", "Dschungel-Fan 2: Papagei",
      "a tiny chubby parrot spectator standing upright, bright red body with blue and yellow wing feathers like arms, a big curved pale beak, a white face patch with a round eye, "
      "long red tail feathers, a colorful feather headdress.", S_DSCH)
f.fan("dschungel_chamaeleon", 16783, "dschungel", "Dschungel-Fan 3: Chamaeleon",
      "a tiny chubby chameleon spectator standing upright, bright green skin with orange and teal spots, two big swivelling round eyes on cone shaped bumps, a curled tail, "
      "tiny clawed hands, a wide smile.", S_DSCH)
f.fan("dschungel_tiki", 16784, "dschungel", "Dschungel-Fan 4: Tiki-Geist",
      "a tiny chubby tiki spirit spectator, a carved wooden totem mask face as the head with big round eyes, a wide mouth with square teeth and red and turquoise painted patterns, "
      "a skirt of palm leaves and feathers, small wooden arms.", S_DSCH)


# Lose Pixelgruppen (z. B. schwebende Spritzer), die nicht an der Figur haengen, werden beim Bauen entfernt (Koordinator 16.12. 23:37)
def ohne_lose(im, abstand=1, klein=40):
    px = im.load(); w, h = im.size
    punkte = {(x, y) for y in range(h) for x in range(w) if px[x, y][3]}
    gruppen = []
    while punkte:
        start = punkte.pop(); g = [start]; i = 0
        while i < len(g):
            x, y = g[i]; i += 1
            for dy in range(-abstand, abstand + 1):
                for dx in range(-abstand, abstand + 1):
                    q = (x + dx, y + dy)
                    if q in punkte: punkte.remove(q); g.append(q)
        gruppen.append(g)
    if len(gruppen) < 2: return im
    gruppen.sort(key=len, reverse=True)
    im = im.copy(); px = im.load()
    for g in gruppen[1:]:
        if len(g) <= klein:
            for x, y in g: px[x, y] = (0, 0, 0, 0)
    return im


# Bodenflecken (Gras, Erde), die pixflux trotz "no ground patch" einbaut: Farben mit Toleranz, nur unterhalb der Zeile ab
BODEN = {
    "wald_fuchs": ([(103, 139, 90), (63, 85, 51), (200, 247, 134), (88, 67, 80)], 58, 26),
    "wueste_kaktus": ([(236, 195, 144), (215, 169, 114), (187, 137, 92)], 56, 14),
    "wueste_skorpion": ([(186, 174, 129), (181, 168, 125)], 48, 14),
    "moor_zombie": ([(90, 82, 77), (66, 52, 43)], 66, 12),
    "moor_schnecke": ([(78, 119, 86), (144, 189, 98), (139, 184, 100), (56, 91, 71), (197, 219, 113), (43, 79, 78), (29, 59, 64)], 54, 16),
    "wald_pilz": ([(79, 64, 88), (35, 63, 26), (41, 73, 32), (104, 167, 71), (241, 173, 12), (162, 101, 6), (23, 20, 43)], 64, 30),
}


def ohne_boden(name, im):
    if name not in BODEN: return im
    farben, ab, tol = BODEN[name]; im = im.copy(); px = im.load()
    for y in range(ab, im.height):
        for x in range(im.width):
            q = px[x, y]
            if q[3] and any(sum(abs(q[i] - c[i]) for i in range(3)) <= tol for c in farben): px[x, y] = (0, 0, 0, 0)
    return im


NEU = {n for n in f.A if n.split("_")[0] in ("wald", "wueste", "moor", "dschungel")} | {"hoelle_brutalo", "hoelle_kultist", "hoelle_wasserspeier", "orbital_cyborg"}
_alt_schatten = f.ohne_schatten
f.ohne_schatten = lambda name, im: ohne_lose(ohne_lose(ohne_boden(name, _alt_schatten(name, im))), abstand=2, klein=14) if name in NEU else _alt_schatten(name, im)

if __name__ == "__main__":
    k = sys.argv[1] if len(sys.argv) > 1 else "liste"
    if k == "guthaben": print(f.guthaben())
    elif k == "summe": print(f"verbraucht laut Protokoll: {f.verbraucht(f.protokoll()):.2f} von {f.OBERGRENZE} (Basis {BASIS}); Konto {f.guthaben():.3f}")
    elif k == "liste":
        p = f.protokoll()
        for n, a in f.A.items(): print(f"{n:18s} {'ok' if n in p else '--'}  {a['zweck']}")
    elif k == "stand": f.stand(sys.argv[2])
    elif k == "anim": f.anim(sys.argv[2], sys.argv[3])
    elif k == "bauen": f.bauen(sys.argv[2])
