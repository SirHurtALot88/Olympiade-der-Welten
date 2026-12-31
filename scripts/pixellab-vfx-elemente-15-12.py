#!/usr/bin/env python3
"""Effekt-Paket 15.12.: Geschoss und Einschlag je Element (VFX, lite = 1 Generation je Effekt).

    flock /tmp/pixellab-bestell.lock python3 -I scripts/pixellab-vfx-elemente-15-12.py bestelle <gruppe>
    python3 -I scripts/pixellab-vfx-elemente-15-12.py bogen <gruppe>

Gruppen: eis blitz gift schatten licht arkan (je 2 Generationen: Geschoss + Einschlag) und waffen (Bolzen, Kugel, Kanonenkugel).
Je Effekt genau ein POST ueber scripts/pixellab-vfx.py (keine Wiederholung; Neubestellung = neuer Name mit Endung -b).
Gesamtbudget des Pakets 40 Generationen. Einschlaege: offene Form, KEIN Ring- oder Kugel-Umriss (PM-Sichtung 15.12.).
Rohdaten: data/generated/pixellab-vfx/roh/, Prompts: data/generated/pixellab-vfx/prompts-effekte/.
"""
import json, os, subprocess, sys
from PIL import Image

W = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ROH = os.path.join(W, "data", "generated", "pixellab-vfx", "roh")
PRO = os.path.join(W, "data", "generated", "pixellab-vfx", "prompts-effekte")
KOPF = "chunky 16-bit pixel art effect, dark fantasy arena game, transparent background, "
G = KOPF + "seamless loop, no text. "
E = KOPF + "plays once, no text. "

def geschoss(was, kern):
    return G + f"{was} flying to the right: {kern}, about 64 pixels wide and 24 pixels tall, the trail and sparks animate and change shape in every frame."
def einschlag(kern):
    return E + f"{kern}, seen in 2:1 isometric perspective, ragged shapes only without any ring or circle outline, centered, about 64 pixels wide and 56 pixels tall."

P = {
 "eis": {
  "fx-eis-geschoss": geschoss("An ice shard", "a sharp pointed icicle spear with a white core, pale cyan and blue crystal body and a short trail of frost sparkles and snow dust behind it"),
  "fx-eis-einschlag": einschlag("An ice shatter burst: a white flash, jagged pale blue ice crystals and shards burst outward with frost sparkles, then the pieces fall and fade to a little mist")},
 "eis-b": {
  "fx-eis-geschoss-b": G + "An ice shard flying to the right: a glowing pointed spear of pale cyan and white ice crystal with a bright white core, a flickering trail of frost sparkles and snowflakes, the trail and sparkles animate and shimmer in every frame, about 64 pixels wide and 24 pixels tall.",
  "fx-eis-einschlag-b": E + "An open ice explosion seen in 2:1 isometric perspective: a bright white-blue flash bursts into irregular jagged ice crystal shards and snowflakes flying outward in all directions with frost sparkles, then collapses into drifting pale blue mist, ragged crystal shapes only, centered, about 64 pixels wide and 56 pixels tall."},
 "nach": {
  "fx-blitz-geschoss-b": G + "A lightning bolt projectile flying to the right: a bright white and yellow glowing spark head at the front and a thin jagged zigzag lightning tail behind it with blue electric arcs branching off, the zigzag shape changes every frame, about 64 pixels wide and 24 pixels tall.",
  "fx-gift-geschoss-b": G + "A glob of toxic green slime flying to the right: a teardrop shape with a rounded bright lime head and a tapering dripping tail, bubbles popping on its surface and green droplets flying off behind it, dark outline, about 64 pixels wide and 24 pixels tall."},
 "nach2": {
  "fx-schatten-einschlag-b": E + "An open shadow explosion seen in 2:1 isometric perspective: a dark purple flash bursts into irregular billowing clouds and ragged tongues of black and violet smoke flying outward in all directions with violet sparks, then dissolves into thin dark smoke, ragged cloud shapes only, centered, about 64 pixels wide and 56 pixels tall.",
  "fx-arkan-einschlag-b": E + "An open arcane explosion seen in 2:1 isometric perspective: a white and magenta flash bursts into irregular jagged shards of violet and pink magic energy and glowing sparks flying outward in all directions, then collapses into drifting violet sparkles, ragged crystal shapes only, centered, about 64 pixels wide and 56 pixels tall.",
  "fx-arkan-geschoss-b": G + "An arcane bolt flying to the right: a glowing round orb of violet and magenta magic energy with a bright white core and swirling shine, and a long comet tail of violet light with glowing rune-like sparks behind it, the tail and sparks animate and change shape in every frame, about 64 pixels wide and 24 pixels tall."},
 "nach3": {
  "fx-arkan-einschlag-c": E + "A dense arcane explosion seen in 2:1 isometric perspective: a bright white and magenta flash bursts into a large cluster of many glowing violet and pink energy shards, sparks and small star shapes flying outward in all directions, then fades into drifting violet sparkles, no ring, no circle, no grey, solid bright shapes, centered, about 64 pixels wide and 56 pixels tall.",
  "fx-kugel-geschoss-b": G + "A large round lead musket ball flying to the right: a big shiny grey sphere with a bright white highlight and a dark outline, a thin trail of grey smoke puffs and a few orange sparks behind it, about 48 pixels wide and 24 pixels tall, the smoke animates in every frame.",
  "fx-kanonenkugel-geschoss-b": G + "A heavy cannonball flying to the right: a big dark iron sphere with a shiny highlight and a dark outline, no fuse, no spark on top, a trail of brown dust and grey smoke puffs behind it, about 64 pixels wide and 32 pixels tall, the dust animates in every frame."},
 "blitz": {
  "fx-blitz-geschoss": geschoss("A lightning bolt", "a jagged crackling bolt of electricity with a white core and yellow and electric blue edges, small arcs branching off and flickering sparks"),
  "fx-blitz-einschlag": einschlag("A lightning strike burst: a blinding white flash with jagged yellow and blue lightning arcs shooting out in all directions and crackling sparks, then it fades to a few flickering sparks and thin smoke")},
 "gift": {
  "fx-gift-geschoss": geschoss("A poison glob", "a lump of bubbling toxic green slime with a bright lime core, dark green body and dripping trail of droplets and small bubbles behind it"),
  "fx-gift-einschlag": einschlag("A poison splash burst: a bright lime flash, then a splash of toxic green slime splatters outward with droplets and bubbles, then a small greenish cloud of vapor rises and fades")},
 "schatten": {
  "fx-schatten-geschoss": geschoss("A shadow bolt", "a swirling dark purple and black energy bolt with a violet glowing core and a wispy trail of dark smoke and a few violet sparks"),
  "fx-schatten-einschlag": einschlag("A shadow burst: a dark purple flash, then wisps and tendrils of black and violet smoke whip outward with a few violet sparks, then dissolve into thin dark smoke")},
 "licht": {
  "fx-licht-geschoss": geschoss("A holy light bolt", "a radiant dart of golden and white light with a bright white core, soft yellow glow and a trail of small golden sparkles"),
  "fx-licht-einschlag": einschlag("A holy light burst: a bright white flash with golden rays and star-shaped sparkles bursting outward, then it fades to drifting golden sparkles")},
 "arkan": {
  "fx-arkan-geschoss": geschoss("An arcane bolt", "a pointed dart of violet and magenta magic energy with a white core, glowing rune-like sparks and a short comet tail of violet light"),
  "fx-arkan-einschlag": einschlag("An arcane burst: a white and magenta flash, violet energy shards and glowing rune-like sparks burst outward, then it fades to drifting violet sparkles")},
 "natur": {
  "fx-natur-geschoss": G + "A nature magic bolt flying to the right: a sharp brown wooden thorn spike wrapped in curling green vines at the front, with a trail of fluttering green leaves and a few small pink blossom petals behind it, dark outline, no slime, no glow ball, about 64 pixels wide and 24 pixels tall, the leaves tumble and change shape in every frame.",
  "fx-natur-einschlag": einschlag("A nature magic burst: brown thorny roots and curling green vines lash outward from the center, green leaves, wood splinters and a few pink petals fly off, then the leaves drift down and fade")},
 "natur-b": {
  "fx-natur-geschoss-b": G + "A thorn arrow of nature magic flying to the right: a long slender very sharp wooden thorn with a needle point at the front, three large fresh green leaves fanning out behind it like the fletching of an arrow, a thin curling vine wrapped around the shaft and a few small leaves trailing behind, dark outline, clearly pointed and thin, not a blob, about 64 pixels wide and 24 pixels tall, the leaves flutter in every frame."},
 "natur-c": {
  "fx-natur-geschoss-c": G + "A big ball of twisted living vines flying to the right: a thick bulky bright green bramble bolt as large as a fireball, braided thick green tendrils with brown thorns spiralling around a glowing yellow-green core, a pointed tip at the front, a fat tail of many large tumbling leaves behind it, dark outline, big solid shapes, no thin lines, no arrow, about 64 pixels wide and 24 pixels tall, the vines twist and the leaves flutter in every frame."},
 "waffen": {
  "fx-bolzen-geschoss": geschoss("A crossbow bolt", "a short thick iron-tipped bolt with a dark wooden shaft and small wooden fins and a short motion streak behind it"),
  "fx-kugel-geschoss": geschoss("A musket bullet", "a small round lead bullet with a bright glint and a thin grey smoke trail and a few sparks behind it"),
  "fx-kanonenkugel-geschoss": geschoss("A cannonball", "a big round black iron cannonball with a shiny highlight, a burning fuse spark and a trail of grey smoke and embers behind it"),
  "fx-geschoss-einschlag": einschlag("A small weapon impact burst: a white flash, a puff of dust and grey smoke, flying sparks and small stone and splinter chips, then it settles")},
}

def sheet(name, S=4):
    im = Image.open(os.path.join(ROH, name + ".png")).convert("RGBA"); j = json.load(open(os.path.join(ROH, name + ".json")))
    return [im.crop((f["frame"]["x"], f["frame"]["y"], f["frame"]["x"] + f["frame"]["w"], f["frame"]["y"] + f["frame"]["h"])) for f in j["frames"]]

def main():
    cmd, gr = sys.argv[1], sys.argv[2]
    if cmd == "bestelle":
        os.makedirs(PRO, exist_ok=True)
        for name, text in P[gr].items():
            pf = os.path.join(PRO, name + ".txt"); open(pf, "w").write(text + "\n")
            if os.path.exists(os.path.join(ROH, name + ".auftrag.json")):
                print("schon bestellt, uebersprungen:", name); continue
            r = subprocess.run([sys.executable, "-I", os.path.join(W, "scripts", "pixellab-vfx.py"), name, "lite", pf], capture_output=True, text=True)
            print(name, (r.stdout.strip().splitlines() or [r.stderr[-300:]])[-1][:260])
    else:
        S = 4; reihen = [sheet(n) for n in P[gr]]
        cw = max(f.width for r in reihen for f in r) * S + 8; ch = max(f.height for r in reihen for f in r) * S + 8
        spalten = 6; zeilen = sum((len(r) + spalten - 1) // spalten for r in reihen)
        bg = Image.new("RGBA", (cw * spalten, ch * zeilen), (60, 52, 44, 255)); z = 0
        for r in reihen:
            for i, f in enumerate(r): bg.alpha_composite(f.resize((f.width * S, f.height * S), Image.NEAREST), ((i % spalten) * cw + 4, (z + i // spalten) * ch + 4))
            z += (len(r) + spalten - 1) // spalten
        out = f"/mnt/project-files/vfx-probe/{gr}-kontaktbogen.png"; bg.convert("RGB").save(out); print(out)

main()
