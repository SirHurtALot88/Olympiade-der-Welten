"""Teileliste der Pilot-Welten (12.12.): Prompts, Groessen, Saaten. Wird von pixellab-pilot-welten-12-12.py geladen.

Namensschema: <welt>_<teil>; Welten: liga, hoelle, himmel, orbital.
Alle Requisiten ueber create-image-pixen (view high top-down, direction south, no_background); Boeden ueber create-tiles-pro (isometrisch, 48).
"""

A = {}

STIL = ("pixel art game asset, same pixel density as an 80x80 chibi character sprite, crisp hard pixels, cute chibi proportions, "
        "chunky stubby shapes, oversized details, clean single dark outline, at most three shades per material, saturated colors")
FREI = "floating object cutout on transparent background, nothing underneath it, no text, no logo, no letters"
PX = {"view": "high top-down", "direction": "south", "outline": "single color black outline", "detail": "medium detail"}

WELT = {
    "liga": ("clean futuristic sports broadcast equipment, white and teal panels, glowing yellow accents, slightly scuffed", False),
    "hoelle": ("infernal pit, cracked black basalt, glowing lava seams, rusty chains, bone, sulfur, grim but cute chibi", True),
    "himmel": ("white marble with gold trim, cold divine light, a few small dried blood stains, stern but cute chibi, simple and uncluttered", True),
    "orbital": ("derelict orbital station, brushed steel panels, yellow-orange hazard stripes, cyan status lights, scratched, cold", True),
}
_saat = {"liga": 3000, "hoelle": 3100, "himmel": 3200, "orbital": 3300}
_zaehler = {}


def objekt(welt, teil, w, h, motiv, zweck, saat=None, extra=None, ohne_welt=False):
    """Ein Requisit, 1 Generation."""
    n = _zaehler.get(welt, 0)
    _zaehler[welt] = n + 1
    baustein, dreck = WELT[welt]
    if ohne_welt:
        baustein = "dark fantasy"
    prompt = f"{motiv}, {baustein}, {STIL}, {'slightly grimy, worn, weathered, ' if dreck else ''}{FREI}"
    e = dict(PX)
    if extra:
        e.update(extra)
    A[f"{welt}_{teil}"] = dict(art="pixen", gen=(w, h), prompt=prompt, saat=saat or _saat[welt] + n, zweck=zweck, extra=e)


def boden(welt, teil, beschreibung, zweck, feature=None, saat=None, size=48, **extra):
    n = _zaehler.get(welt, 0)
    _zaehler[welt] = n + 1
    baustein, _ = WELT[welt]
    A[f"{welt}_{teil}"] = dict(art="tiles", prompt=beschreibung + ", " + baustein.split(",")[0] + ", pixel art, crisp hard pixels, dark inner outline",
                               saat=saat or _saat[welt] + n, zweck=zweck, size=size, feature=feature, extra=extra)


# ======================================================================= Liga-Schicht (einmal)
objekt("liga", "startrampe", 64, 48, "low start ramp platform for runners with two small steps on the front and a glowing yellow start line painted on top, white and teal side panels", "Liga: Startrampe")
objekt("liga", "zeitmessbogen", 80, 72, "timing gate arch for a race track, two thick white and teal pillars joined by a top beam with a glowing yellow sensor strip and a small blank teal screen, open in the middle", "Liga: Zeitmessbogen")
objekt("liga", "zwischenzeit_tafel", 48, 64, "split time board on a short post, a teal hologram panel showing a few blank glowing yellow bars, no digits", "Liga: Zwischenzeit-Tafel")
objekt("liga", "drohne", 32, 32, "small hovering camera drone with one big round lens eye and four tiny rotors, white and teal body", "Liga: Kameradrohne")
objekt("liga", "absperrung", 48, 32, "short straight energy barrier segment, two small white posts with a glowing teal band between them", "Liga: Absperrung gerade")
objekt("liga", "banner", 32, 64, "tall banner on a pole, plain light grey cloth hanging down with a swallow tail, no emblem, completely neutral grey so it can be recolored", "Liga: Banner neutral zum Umfaerben")
objekt("liga", "weltentor", 80, 80, "world portal gate, a thick round white and teal ring standing upright with swirling glowing teal energy inside", "Liga: Weltentor offen")

# ======================================================================= Orbitalring Kranz-7
O = "orbital"
boden(O, "boden", "1). brushed dark steel deck grating with cyan light strips 2). riveted steel hull plates with yellow-orange hazard stripe edge 3). sticky magnetic plate, dark blue with glowing cyan circles 4). open void of space with stars and a small dead planet",
      "Orbital: Bodensatz Gitterdeck, Hullplatte, Magnetplatte, Leck ins All", tile_view_angle=30, tile_depth_ratio=0.0)
boden(O, "weg", "steel walkway path on dark steel deck, glowing cyan edge lights, path of brushed light steel plates", "Orbital: Weg-Autotiles (Gitterdeck-Steg)", feature="roads", tile_view_angle=30)
objekt(O, "block", 48, 48, "raised isometric deck block of dark steel, flat top of steel grating, visible front left and front right wall faces of riveted hull plates with a cyan light strip, fills the whole 48 pixel wide diamond footprint", "Orbital: Hoehenblock")
objekt(O, "klippenecke", 48, 48, "raised isometric deck block with a broken torn corner, bent steel plates and exposed cables hanging at the front edge, flat top of steel grating", "Orbital: Klippenecke (Abbruchkante)")
objekt(O, "rampe", 48, 48, "isometric loading ramp, a sloped steel plate with yellow-orange hazard stripes rising from the front right up to the back left, side walls of riveted hull plates, fills the 48 pixel wide diamond footprint", "Orbital: Rampe (Laderampe)")
objekt(O, "trugwand_fest", 48, 64, "a solid closed bulkhead wall segment of dark steel with a sealed hatch and yellow-orange hazard stripes, cyan lights", "Orbital: Trugwand echt (Schott)")
objekt(O, "trugwand_trug", 48, 64, "a hologram wall segment, flickering translucent cyan holographic bulkhead with a faint grid, a glowing projector on each side, glitching scanlines", "Orbital: Trugwand falsch (Hologramm)")
objekt(O, "sperrblock", 48, 48, "a heavy sealed steel cargo container block with yellow-orange hazard stripes and big rivets, rounded corners", "Orbital: Sperrblock (Container)")
objekt(O, "schmalsteg", 64, 32, "one long narrow steel plank catwalk with hazard stripes, thin flat grated beam, nothing around it, running diagonally lower left to upper right", "Orbital: Schmalsteg (Rohrbruecke)")
objekt(O, "laserraster", 48, 64, "a laser grid emitter pair, two chunky steel posts with glowing red laser beams between them, warning triangle on the post", "Orbital: Taktgefahr Laserraster")
objekt(O, "schleuse", 64, 64, "airlock door frame, a round heavy steel hatch door half open with yellow-orange hazard stripes and a cyan status light", "Orbital: Deko Schleuse")
objekt(O, "leitungen", 48, 48, "bundle of thick cables and pipes running up out of a steel floor panel and bending over, a few sparks, cyan and orange wires", "Orbital: Deko Leitungen")
objekt(O, "warnlampe", 32, 48, "round orange rotating warning beacon lamp on a short steel post, glowing", "Orbital: Deko Warnlampe")
objekt(O, "fenster", 64, 48, "big round porthole window frame in a steel wall panel showing outer space with stars and a dead grey cracked planet, thick riveted frame", "Orbital: Deko Fenster ins All")
objekt(O, "kryotank", 40, 64, "tall cryo tank capsule with a frosted glass window, a sleeping chibi shape inside, cyan glow, steel base", "Orbital: Deko Kryotank")
objekt(O, "antenne", 48, 64, "satellite dish antenna on a steel mast, slightly bent, blinking red light", "Orbital: Deko Antenne")
objekt(O, "hydrokultur", 48, 48, "steel planter tub with a hydroponic plant, glowing cyan grow light above, a few leafy green leaves", "Orbital: Deko Hydrokultur-Kuebel")
objekt(O, "frachtgreifer", 64, 64, "cargo crane grabber arm with a big claw hanging from a steel frame, holding a small crate, yellow-orange hazard stripes", "Orbital: Deko Frachtgreifer")
objekt(O, "zuschauer_a", 96, 48, "group of three chunky chibi spectators standing side by side cheering with raised arms: a grey alien with big black eyes, a round cleaning robot with a broom, a chibi astronaut in an orange suit, only the three characters, no scenery, no spaceship", "Orbital: Zuschauergruppe A", ohne_welt=True)
objekt(O, "zuschauer_b", 96, 48, "group of three chunky chibi robot fans standing side by side waving little flags: a tall boxy robot, a one-eyed drone on a stick, a stubby android with a cap", "Orbital: Zuschauergruppe B")

# ======================================================================= Himmelsfeste
H = "himmel"
boden(H, "boden", "1). polished white marble floor with thin gold inlay lines 2). soft fluffy white and pink cloud floor 3). translucent glass floor tiles over a drop to clouds, pale blue 4). open sky with drifting clouds far below, pale blue and pink",
      "Himmel: Bodensatz Marmor, Wolke, Glasboden, Abgrund", tile_view_angle=30, tile_depth_ratio=0.0)
boden(H, "weg", "golden path on white marble floor, gold paving stones with a thin white edge, a divine road", "Himmel: Weg-Autotiles (Goldweg)", feature="roads", tile_view_angle=30)
objekt(H, "block", 48, 48, "raised isometric terrace block of white marble, plain flat marble top with a thin gold inlay line and nothing standing on it, visible front left and front right wall faces of white marble bricks with gold trim, simple cube shape, fills the whole 48 pixel wide diamond footprint", "Himmel: Hoehenblock")
objekt(H, "klippenecke", 48, 48, "raised isometric marble terrace block with a broken crumbled corner, cracked marble chunks falling away, a few puffs of cloud at the edge, flat top", "Himmel: Klippenecke (abgebrochene Terrasse)")
objekt(H, "rampe", 48, 48, "small simple isometric marble stairway block with six wide steps and gold trim rising from the front right up to the back left, low marble side walls, compact, nothing else, fills the 48 pixel wide diamond footprint", "Himmel: Rampe (Marmortreppe)")
objekt(H, "trugwand_fest", 48, 64, "a solid white marble wall slab with a gold frame and a carved sun disc, heavy and closed", "Himmel: Trugwand echt (Marmorwand)")
objekt(H, "trugwand_trug", 48, 64, "a thin flat vertical wall slab made of translucent glowing white holy light with a thin gold frame, ghostly see-through glow, no clouds", "Himmel: Trugwand falsch (Lichtvorhang)")
objekt(H, "sperrblock", 48, 48, "a plain heavy white marble cube block with gold trim on the corners and one carved wing on the front, solid, nothing on top", "Himmel: Sperrblock (Marmorblock)")
objekt(H, "schmalsteg", 64, 32, "one long narrow golden plank walkway, thin flat gold beam, nothing around it, running diagonally lower left to upper right", "Himmel: Schmalsteg (Goldsteg)")
objekt(H, "lichtschranke", 48, 64, "judgement light barrier, two slim white marble posts with gold tops and a glowing white and gold beam of light between them", "Himmel: Taktgefahr Lichtschranke des Urteils")
objekt(H, "wolkenrand", 64, 40, "a low fluffy bank of bright white and light pink clouds, soft round puffs of similar size, no dark parts, simple", "Himmel: Deko Wolkenrand")
objekt(H, "saeule", 32, 64, "a tall white marble column with a gold capital and base, a small crack", "Himmel: Deko Saeule")
objekt(H, "glocke", 48, 64, "a big golden bell hanging in a white marble frame, a rope, slightly dented", "Himmel: Deko Glocke")
objekt(H, "engelsstatue", 40, 64, "a decayed headless angel statue of white marble with big feathered wings, one wing broken off, moss free but stained with dried blood, gold sash", "Himmel: Deko Engelsstatue im Verfall")
objekt(H, "lichtbrunnen", 48, 48, "a small fountain of glowing white light, a round marble basin with a golden spout and a column of shining light and sparkles", "Himmel: Deko Lichtbrunnen")
objekt(H, "harfe", 40, 56, "a golden harp automaton, a big gold harp on a small marble pedestal with gears and a crank handle", "Himmel: Deko Harfenautomat")
objekt(H, "waage", 48, 56, "a golden judgement scale on a white marble stand, two golden pans, one pan heavy with a small black heart", "Himmel: Deko Waage")
objekt(H, "urteilstafel", 40, 56, "a tall white marble verdict tablet on a golden stand with blank carved lines and a golden wax seal", "Himmel: Deko Urteilstafel")
objekt(H, "zuschauer_a", 96, 48, "group of three chunky chibi angel spectators standing side by side cheering with raised arms, white robes, golden halos, small feathered wings, one holds a clipboard, stern faces", "Himmel: Zuschauergruppe A")
objekt(H, "zuschauer_b", 96, 48, "group of three chunky chibi cherubs and a stern chibi angel judge standing side by side cheering, golden trumpets, pink and white robes, small halos", "Himmel: Zuschauergruppe B")

# ======================================================================= Hoellenschlund
L = "hoelle"
boden(L, "boden", "1). rough black ash and charcoal ground with small bone fragments 2). cracked black basalt slabs with glowing orange lava seams 3). deep grey ash dune field, soft and drifting 4). bubbling molten lava with bright orange glow and dark crust",
      "Hoelle: Bodensatz Aschefeld, Basaltplatte, Aschedünen (zehrt), Lava (Gefahr)", tile_view_angle=30, tile_depth_ratio=0.0)
boden(L, "weg", "path of cracked black basalt slabs with faint glowing orange seams on dark ash ground, a road through hell", "Hoelle: Weg-Autotiles (Basaltweg)", feature="roads", tile_view_angle=30)
objekt(L, "block", 48, 48, "raised isometric terrain block of black basalt, one meter high, flat top with glowing orange lava cracks, visible front left and front right cliff faces of rough dark rock, fills the whole 48 pixel wide diamond footprint", "Hoelle: Hoehenblock")
objekt(L, "klippenecke", 48, 48, "raised isometric basalt block with a broken jagged corner, hanging iron chain and a few loose rock chunks at the front edge, a lava drip, flat top", "Hoelle: Klippenecke (geborstene Saeule)")
objekt(L, "rampe", 48, 48, "isometric ramp made of giant curved ribcage bones laid as steps, rising from the front right up to the back left, dark basalt side walls, fills the 48 pixel wide diamond footprint", "Hoelle: Rampe (Rippenbogen)")
objekt(L, "trugwand_fest", 48, 64, "a solid closed gate wall of black basalt with an iron frame and a carved horned skull, heavy and sealed", "Hoelle: Trugwand echt (Basalttor)")
objekt(L, "trugwand_trug", 48, 64, "a gate wall made only of dark red smoke and soot haze in the shape of a basalt wall with a faint iron frame, wispy and translucent, glowing embers", "Hoelle: Trugwand falsch (Rauchtor)")
objekt(L, "sperrblock", 48, 48, "a heavy black basalt sarcophagus block bound with rusty chains, a carved horned skull on the front", "Hoelle: Sperrblock (Sarkophag)")
objekt(L, "schmalsteg", 64, 32, "one long narrow plank walkway made of lashed femur bones, thin flat beam of bones, nothing around it, running diagonally lower left to upper right", "Hoelle: Schmalsteg (Knochensteg)")
objekt(L, "flammenduese", 40, 56, "a flame jet nozzle, a stubby black iron pipe on a basalt base spouting a big bright orange and yellow fire plume", "Hoelle: Taktgefahr Flammenduese")
objekt(L, "lavafall", 64, 64, "a small lava waterfall pouring from a black basalt cliff into a glowing lava pool, bright orange, sulfur yellow foam", "Hoelle: Deko Lavafall")
objekt(L, "schaedelpfeiler", 40, 64, "a tall black basalt pillar topped by a big horned skull with glowing red eyes, a few small skulls stacked on it", "Hoelle: Deko Schaedelpfeiler")
objekt(L, "feuerkessel", 40, 48, "a big iron fire cauldron on three stubby legs, full of roaring orange flames, rusty", "Hoelle: Deko Feuerkessel")
objekt(L, "ketten", 48, 64, "a rusty iron frame with several heavy chains hanging down, ending in hooks and a dangling shackle", "Hoelle: Deko Kettenbuendel")
objekt(L, "knochenhaufen", 48, 40, "a pile of bones and skulls, ribs and femurs stacked in a heap, bone white", "Hoelle: Deko Knochenhaufen")
objekt(L, "daemonenstatue", 48, 64, "a stubby chibi demon statue of black stone with big curved horns, folded wings and glowing orange eyes, grinning", "Hoelle: Deko Daemonenstatue")
objekt(L, "kaefig", 40, 64, "a hanging iron cage on a short chain with a tiny shivering chibi sinner inside, rusty bars, orange glow below", "Hoelle: Deko Kaefig mit Zuschauer")
objekt(L, "schwefelquelle", 48, 40, "a sulfur vent, a small crater of yellow crusted rock with a plume of sickly yellow smoke and bubbles", "Hoelle: Deko Schwefelquelle")
objekt(L, "zuschauer_a", 96, 48, "group of three chunky chibi hell spectators standing side by side cheering with raised arms: a green zombie, a little red imp holding a lump of coal, a skeleton, only the three characters, no scenery", "Hoelle: Zuschauergruppe A", ohne_welt=True)
objekt(L, "zuschauer_b", 96, 48, "group of three chunky chibi hell spectators on a bone bench cheering: a big red horned demon, a small black hellhound pup with three heads, a ghost with chains, only the three characters, no scenery", "Hoelle: Zuschauergruppe B", ohne_welt=True)
