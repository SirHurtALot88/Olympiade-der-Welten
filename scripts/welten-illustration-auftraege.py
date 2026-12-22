"""Auftragsliste Welten-Illustration-Vergleich (13.12.). Namen: <welt>_<teil>."""
A = {}
STIL = ("beautifully hand painted pixel art game background, rich ground detail with mottled dirt, cracks, tiny debris and scattered small props, "
        "soft dithered shading, no visible tile grid, no text, no letters, slightly cute chibi proportions but dark and grimy")


def szene(name, ep, gen, motiv, saat, zweck, extra=None):
    e = {"outline": "single color black outline", "shading": "detailed shading", "detail": "highly detailed", "no_background": False}
    if ep.endswith("pixflux"):
        e["isometric"] = True
    else:
        e["view"] = "high top-down"
        e.pop("shading")
    e.update(extra or {})
    A[name] = dict(ep=ep, gen=gen, prompt=motiv + ", " + STIL, saat=saat, zweck=zweck, extra=e)


szene("hoelle_szene_flux", "/create-image-pixflux", (400, 300),
      "isometric 3/4 view diorama of a hellish volcanic crater race course: a winding cracked basalt path curving through the middle, "
      "rivers of glowing lava beside it, jagged black rock cliffs rising at the back, a giant horned demon skull gate as landmark at the far end, "
      "bone piles and rusty chains and burning braziers along the path, red-orange lava glow and floating embers, dark smoky red background",
      4100, "Hoelle Szene, Versuch 1 pixflux isometric 400x300")

HOELLE = ("hellish volcanic crater race course seen in isometric 3/4 view: a winding cracked basalt path through ash-black ground with glowing lava veins, "
          "rivers and pools of lava, jagged black cliffs and rock spires at the back, a giant horned demon skull gate landmark, bone piles, rusty chains, "
          "burning braziers, red-orange lava glow and drifting embers, depth with foreground rocks, midground path and distant smoking volcano")
szene("hoelle_szene_pixen", "/create-image-pixen", (512, 384), HOELLE, 4101, "Hoelle Szene, Versuch 2 pixen 512x384")


# ---- Hoelle in drei Fassungen (13.12.): Mittelweg und handgemacht, nur pixen (1 Generation je Bild) ----
def pixen(name, gen, prompt, saat, zweck, **extra):
    e = {"outline": "single color black outline", "detail": "highly detailed", "view": "high top-down", "no_background": False}
    e.update(extra)
    A[name] = dict(ep="/create-image-pixen", gen=gen, prompt=prompt, saat=saat, zweck=zweck, extra=e)


STIL3 = ("beautifully hand painted chunky 16-bit pixel art, dark fantasy hell, cute chibi proportions but grimy and dirty, "
         "rich mottled ground detail, soft dithered shading, glowing red-orange lava light, no text, no letters, no characters, no people")
WEG3 = ("a clearly visible lighter pale-grey ash and gravel racing path, about 60 pixels wide, with worn edges, that stands out in contrast from the black ash ground")

pixen("v3_links_a", (384, 432),
      "left half of a hellish volcanic race route in oblique top-down view: " + WEG3 + " starts at a bone and iron starting arch at the left edge, "
      "winds across black ash ground, climbs a short stone ramp onto a basalt ledge, and leaves the picture exactly at the middle of the right edge; "
      "glowing lava cracks and lava streams beside the path, jagged black rock walls at the top, burning braziers, bone piles, rusty chains, drifting embers, "
      "dark red smoky sky at the very top, " + STIL3, 5201, "V3 handgemacht, linkes Stueck, Versuch a")

pixen("v3_links_b", (384, 384),
      "hellish volcanic race route, oblique top-down map view, the racing path runs HORIZONTALLY straight across the picture from the left edge to the right edge: "
      + WEG3 + ", entering at the middle of the left edge, curving gently, climbing a short stone ramp onto a basalt ledge, and leaving at the middle of the right edge; "
      "black ash ground above and below the path with glowing lava cracks, a lava stream, jagged black rock spires at the top edge, burning braziers, bone piles, rusty chains, "
      "dark red smoky sky at the very top, " + STIL3, 5202, "V3 handgemacht, linkes Stueck, Versuch b (horizontaler Weg)")

V3 = ("hellish volcanic race route, oblique top-down map view, the racing path runs HORIZONTALLY across the whole picture from the left edge to the right edge: "
      + WEG3 + ", starting at a bone and iron starting arch at the left, winding in two gentle curves, climbing a short stone staircase up onto a basalt ledge, "
      "crossing a river of lava on a narrow stone bridge, and ending at a giant horned demon skull gate at the right; "
      "black ash ground with glowing lava cracks, jagged black rock spires and cliffs at the top edge, burning braziers, bone piles, rusty chains, "
      "dark red smoky sky at the very top, " + STIL3)
pixen("v3_ganz_a", (512, 384), V3, 5203, "V3 handgemacht, ganze Szene 512x384, Versuch a")
pixen("v3_ganz_b", (512, 384), V3, 5204, "V3 handgemacht, ganze Szene 512x384, Versuch b (andere Saat)")

V3S = ("hellish volcanic race route, oblique top-down map view, the racing path runs HORIZONTALLY across the whole picture from the left edge to the right edge: "
       + WEG3 + ", starting at a bone and iron starting arch at the left, winding in two gentle curves across black ash ground, and leaving the picture at the right edge "
       "as a straight horizontal path, at about two thirds of the picture height; no bridge, no stairs, no skull; "
       "black ash ground with glowing lava cracks, jagged black rock spires and cliffs at the top edge, burning braziers, bone piles, rusty chains, "
       "dark red smoky sky at the very top, " + STIL3)
pixen("v3_start_a", (512, 384), V3S, 5211, "V3 handgemacht, Startstueck links von v3_ganz_a, Versuch a")
pixen("v3_start_b", (512, 384), V3S, 5212, "V3 handgemacht, Startstueck links von v3_ganz_a, Versuch b")

# ---- Mittelweg: Streckenabschnitte 256x256 (Weg waagerecht durch die Mitte), Boden, Requisiten, Wahrzeichen ----
SEGM = ("hellish volcanic race route segment, oblique top-down map view, " + WEG3 + " runs HORIZONTALLY through the exact vertical middle of the picture, ")
SEGE = (", black ash ground with glowing lava cracks, burning braziers, bone piles, rusty chains, jagged black rocks at the edges, " + STIL3)
pixen("m_gerade_a", (256, 256), SEGM + "entering at the middle of the left edge and leaving at the middle of the right edge as a perfectly straight path" + SEGE, 6301, "Mittelweg Abschnitt gerade a")
pixen("m_gerade_b", (256, 256), SEGM + "entering at the middle of the left edge and leaving at the middle of the right edge as a perfectly straight path" + SEGE, 6302, "Mittelweg Abschnitt gerade b")
pixen("m_kurve_a", (256, 256), SEGM + "entering at the middle of the left edge horizontally, making one smooth S-curve up and down, and leaving at the middle of the right edge horizontally" + SEGE, 6303, "Mittelweg Abschnitt Kurve a")
pixen("m_kurve_b", (256, 256), SEGM + "entering at the middle of the left edge horizontally, making one smooth S-curve up and down, and leaving at the middle of the right edge horizontally" + SEGE, 6304, "Mittelweg Abschnitt Kurve b")
pixen("m_treppe_a", (256, 256), SEGM + "entering at the middle of the left edge, a short wide stone staircase climbs up onto a raised basalt ledge in the middle, then the path continues straight to the middle of the right edge" + SEGE, 6305, "Mittelweg Abschnitt Anstieg a")
pixen("m_treppe_b", (256, 256), SEGM + "entering at the middle of the left edge, a short wide stone staircase climbs up onto a raised basalt ledge in the middle, then the path continues straight to the middle of the right edge" + SEGE, 6306, "Mittelweg Abschnitt Anstieg b")
pixen("m_steg_a", (256, 256), SEGM + "entering at the middle of the left edge, crossing a glowing lava river that flows from top to bottom through the middle on a narrow stone bridge, and leaving at the middle of the right edge" + SEGE, 6307, "Mittelweg Abschnitt Lavasteg a")
pixen("m_boden", (512, 512), "seamless top-down ground texture of a hellish volcanic plain: black ash and cracked basalt with thin glowing orange lava cracks, scattered small stones and bone fragments, evenly distributed detail everywhere, no objects, no path, flat even lighting, " + STIL3,
      6308, "Mittelweg Boden (nahtlos nachbearbeitet)", view="high top-down")

# ---- Requisiten-Blaetter (transparent, werden in Einzelteile geschnitten), Hindernisse, Wahrzeichen ----
BLATT = ("game sprite sheet on a transparent background, separate objects arranged in a grid with plenty of empty space between them, nothing touching, oblique top-down game view, ")
pixen("p_felsen", (256, 256), BLATT + "six hellish rock objects: two tall jagged black basalt spires with glowing lava cracks, a stack of black rock slabs, a horned demon skull on a stone pillar, "
      "a big jagged boulder, a broken stone column; " + STIL3, 6401, "Requisiten Felsen und Schaedel", no_background=True, view=None)
pixen("p_deko", (256, 256), BLATT + "six small hellish props: an iron brazier with a burning fire, a pile of bones and skulls, a post with hanging rusty chains, a dead twisted black tree, "
      "a spiked stake with an impaled skull, a cracked cauldron with glowing lava; " + STIL3, 6402, "Requisiten Fackel Knochen Ketten", no_background=True, view=None)
pixen("p_hindernis", (256, 256), BLATT + "three race course obstacles: a big square grey stone block with a carved rune, a rusty iron spiked barrier fence, a round stone vent in the ground "
      "erupting a tall column of fire; " + STIL3, 6403, "Hindernisse Block Zaun Feuerduese", no_background=True, view=None)
pixen("p_wahrzeichen", (256, 256), "giant horned demon skull gate landmark with two thick stone pillars and rusty chains, wide open gate in the middle for a path to pass, oblique top-down game view, " + STIL3,
      6404, "Wahrzeichen Daemonenschaedel-Tor", no_background=True, view=None)

# ---- Mittelweg, zweite Fassung: Abschnitte 384x256 quer (die 256x256-Quadrate malten den Weg senkrecht und als Kreuzung) ----
SEG2 = ("hellish volcanic race route segment, oblique top-down map view, the racing path runs HORIZONTALLY across the whole picture from the left edge to the right edge, "
        "and at both the left edge and the right edge the path is horizontal and exactly at the vertical middle of the picture; ")
SEG2E = (", black ash ground with glowing lava cracks, burning braziers, bone piles, rusty chains, jagged black rocks at the top and bottom edge, " + WEG3 + ", " + STIL3)
pixen("m2_gerade_a", (384, 256), SEG2 + "the path is a perfectly straight horizontal road with a few cracks and bones on it" + SEG2E, 6311, "Mittelweg Abschnitt gerade (384x256) a")
pixen("m2_kurve_a", (384, 256), SEG2 + "in between the path makes one smooth S-curve, first up then down, then returns to the middle" + SEG2E, 6312, "Mittelweg Abschnitt Kurve (384x256) a")
pixen("m2_treppe_a", (384, 256), SEG2 + "in the middle of the picture a short wide stone staircase climbs up onto a raised basalt ledge, the path continues straight on the ledge" + SEG2E, 6313, "Mittelweg Abschnitt Anstieg (384x256) a")
pixen("m2_steg_a", (384, 256), SEG2 + "in the middle of the picture a glowing lava river flows from the top edge to the bottom edge and the path crosses it on a short narrow stone bridge" + SEG2E, 6314, "Mittelweg Abschnitt Lavasteg (384x256) a")
pixen("m2_gerade_b", (384, 256), SEG2 + "the path is a perfectly straight horizontal road with a few cracks and bones on it" + SEG2E, 6315, "Mittelweg Abschnitt gerade (384x256) b")
pixen("m2_kurve_b", (384, 256), SEG2 + "the road is a single road without branches or loops: in the middle of the picture it bends gently upward in one smooth wide bend of about sixty pixels and bends back down again before the right edge" + SEG2E, 6316, "Mittelweg Abschnitt Kurve (384x256) b, Wellenform")

# ---- Mittelweg, dritte Fassung: Wegstuecke freigestellt (transparenter Grund), Anschlusszeilen messbar an der Alpha-Kante ----
ROAD = ("a single hellish racing road piece on a transparent background, oblique top-down game view, a grey cobblestone road with white lane dashes and stone curbs, "
        "about 50 pixels wide, nothing else around it, no ground, no decorations, no characters, " + STIL3)
pixen("r_gerade", (384, 128), ROAD + "the road is perfectly straight and horizontal, entering at the middle of the left edge and leaving at the middle of the right edge", 6321,
      "Mittelweg Wegstueck gerade (freigestellt)", no_background=True, view=None)
pixen("r_kurve_a", (384, 192), ROAD + "the road enters at the middle of the left edge horizontally, makes one smooth S-curve first up then down, and leaves at the right edge horizontally", 6322,
      "Mittelweg Wegstueck S-Kurve a (freigestellt)", no_background=True, view=None)
pixen("r_rampe", (384, 192), ROAD + "the road enters at the left edge horizontally, climbs a wide stone staircase up onto a raised stone road deck with a visible front wall, and leaves at the right edge on the raised deck", 6323,
      "Mittelweg Wegstueck Treppe und Hochweg (freigestellt)", no_background=True, view=None)
pixen("r_bruecke", (256, 256), ROAD.replace("a single hellish racing road piece", "a single hellish lava canal with a stone bridge piece") + "a short canal of glowing lava with round pond ends flows from the top to the bottom, and an arched stone bridge with the grey road crosses it horizontally from the left edge to the right edge", 6324,
      "Mittelweg Lavasteg (freigestellt)", no_background=True, view=None)

pixen("m2_kurve_c", (384, 256), SEG2 + "the road is a single road without branches or loops: in the middle of the picture it bends gently downward in one smooth wide bend of about sixty pixels and bends back up again before the right edge, a lava pool lies inside the bend" + SEG2E, 6317, "Mittelweg Abschnitt Kurve (384x256) c, Wellenform abwaerts")
pixen("m2_steg_b", (384, 256), SEG2 + "in the middle of the picture a glowing lava river flows from the top edge to the bottom edge and the path crosses it on a short narrow stone bridge" + SEG2E, 6318, "Mittelweg Abschnitt Lavasteg (384x256) b")
pixen("m2_treppe_b", (384, 256), SEG2 + "the road is a straight horizontal road that crosses a raised stone deck in the middle of the picture: three stone steps lead up onto the deck, the road runs along the deck, and three stone steps lead down on the other side, the deck has a visible front wall" + SEG2E, 6331, "Mittelweg Abschnitt Hochweg mit Stufen (384x256) b")
pixen("m2_treppe_c", (384, 256), SEG2 + "the road is a straight horizontal road with a wide stone stair crossing it in the middle of the picture, the road climbs five stone steps from left to right and continues straight on the higher level to the right edge" + SEG2E, 6332, "Mittelweg Abschnitt Hochweg mit Stufen (384x256) c")
