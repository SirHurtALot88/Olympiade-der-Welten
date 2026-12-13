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
