#!/usr/bin/env python3
"""Animierte Hindernis-/Fallen-Assets (I-Spy, Takeshi) per PixelLab pixminimax, 16.12.

    flock /tmp/pixellab-bestell.lock python3 -I scripts/pixellab-anim-assets-16-12.py bestelle <name>
    python3 -I scripts/pixellab-anim-assets-16-12.py bauen <name>

Je Aufruf genau EIN POST (/animate-pixminimax), nie wiederholt. Gesamtlimit der Probe: 5 Generationen
(Protokoll data/generated/anim-assets-bestellung.json, Feld usage.generations / Kontodifferenz).
Das Startbild ist ein vorhandenes, freigestelltes Iso-Bild (I-Spy final/, Takeshi t_*.png). Bewegung wird
beschrieben, nicht das Aussehen (Doku /animate-pixminimax). Rueckwaerts-Probe: Ist das Startbild der AKTIVE
Zustand, wird "versinkt" bestellt und die Bildfolge im Bau umgedreht ("schnappt hoch").

Ausgaben: data/generated/anim-assets-roh/<name>-f00..fNN.png (Rohbilder), bauen -> Einzelbilder, Streifen und GIF
unter /mnt/project-files/anim-assets/<name>/.
"""
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "scripts", "lib"))
import pixellab_api as P  # noqa: E402
from PIL import Image, ImageChops  # noqa: E402

ROH = os.path.join(ROOT, "data", "generated", "anim-assets-roh")
LOG = os.path.join(ROOT, "data", "generated", "anim-assets-bestellung.json")
AUS = "/mnt/project-files/anim-assets"
LIMIT = 30.0  # Probe 5, nach Sichtung (16.12.) harte Grenze 30 Generationen insgesamt
ISPY = "/mnt/project-files/ispy-assets/final/"

# name -> Startbild, Bewegung, Bildzahl (Vielfaches von 4), Beschreibung des Startbilds, umdrehen?
TK = "/mnt/project-files/takeshi-assets/"
# Neue Startbilder (Welle 2, Freigabe Chris 16.12.: bis 100 Generationen insgesamt): ein pixflux-Bild je Name, dann die Animation
STIL = ("grimy, dark fantasy, gritty, chunky 16-bit pixel art, soft shading, isometric view, a single isolated object cut out on a fully transparent background, "
        "natural free standing silhouette, no floor, no ground plate, no base, no text, no characters")
EXTRA = {"outline": "single color black outline", "detail": "highly detailed", "view": "low top-down", "no_background": True, "isometric": True}
NEU = {}
def neu(name, size, seed, was):
    NEU[name] = {"size": size, "seed": seed, "prompt": was + ", " + STIL}
    return os.path.join(ROH, "start-" + name + ".png")

AUFTRAEGE = {
    # Probe (1 Gen, gesichtet): Startbild ist der Aktiv-Zustand, bestellt wird die Gegenbewegung, Folge wird umgedreht.
    "spitzenfeld": {
        "start": ISPY + "fund_spitzen.png",
        "description": "all the tall steel spikes sink straight down smoothly and evenly into the stone floor plate until the plate is almost flat with only small dark holes, nothing else moves",
        "frames": 16,
        "subject": "a square stone floor plate trap covered with a grid of tall dark steel spikes",
        "pose": "all spikes fully extended upright",
        "umdrehen": True,
    },
    # Dauerschleifen: last_frame = Startbild, damit die Folge sich schliesst (loop).
    "fackel": {
        "start": ISPY + "deko_fackel.png", "frames": 8, "loop": True,
        "description": "the flame flickers and dances, tongues of fire lick upward and sway from side to side, a few sparks drift up, the iron pole stays perfectly still",
        "subject": "a tall iron standing torch with a burning flame", "pose": "burning steadily",
    },
    "waage": {
        "start": ISPY + "fund_waage.png", "frames": 8, "loop": True,
        "description": "the balance beam tilts gently to one side and swings back past the middle to the other side, both pans swing along, then settles level, the stone base stays still",
        "subject": "a brass balance scale with two pans on a stone pedestal", "pose": "level and still",
    },
    "mimic": {
        "start": ISPY + "fund_truhe1.png", "frames": 16,
        "description": "the chest shudders, the lid flips wide open into a monstrous mouth with rows of sharp teeth and a long red tongue, the chest hops up on small stubby legs and snaps its jaws",
        "subject": "a closed wooden treasure chest with iron fittings", "pose": "closed and still",
    },
    # Fortsetzung der Mimic-Verwandlung: Startbild = letztes Rohbild von "mimic", Schleife mit geschlossenem Kreis
    "mimic-beissen": {
        "start": os.path.join(ROH, "mimic-f16.png"), "frames": 8, "loop": True,
        "description": "the jaws snap shut with a hard bite and open wide again, the red tongue lashes from side to side, the whole chest bobs up and down and hops slightly",
        "subject": "a monstrous mimic treasure chest with an open mouth full of sharp teeth and a long red tongue", "pose": "mouth wide open",
    },
    # Zweitversuche (erster Versuch zu schwach / Effekt falsch herum): pad = Leerrand in px um das Startbild, damit Effekte nicht abgeschnitten werden
    "kanone-b": {
        "start": TK + "t_kanone.png", "frames": 12, "pad": 40,
        "description": "the cannon fires: a burst of fire and thick smoke shoots out of the long muzzle at the upper right end of the barrel, the whole cannon jolts back down-left on its wheels with a strong recoil, then slowly rolls forward to rest, smoke drifts away",
        "subject": "a black iron cannon on a wooden carriage with its barrel pointing up and to the right", "pose": "aimed and still",
    },
    "rammbock-b": {
        "start": ISPY + "fund_rammbock.png", "frames": 12, "pad": 24,
        "description": "the whole heavy log slides far backward along its two brick stands, pauses, then rams forward hard past its resting place with a strong jolt and settles back, the brick stands stay still",
        "subject": "a long battering ram log with an iron head lying on two brick stands", "pose": "at rest",
    },
    "raetseltor-b": {
        "start": TK + "t_raetseltor_zugeschnitten.png", "frames": 8, "pad": 8,
        "description": "the glowing orange symbols on the three round discs flicker and pulse brighter one after another, small sparks fly from the discs, the stone wall and the wooden door stay completely still",
        "subject": "a stone wall corner with an arched wooden door and three round discs with glowing orange symbols", "pose": "discs dim",
    },
    "hebel-b": {
        "start": "/mnt/project-files/asset-probe/t_hebel.png", "frames": 8, "pad": 16,
        "description": "the long lever swings over to the right in a big arc and clicks into its other end position, the stone drum stays still",
        "subject": "a round stone drum with a long metal lever with a red knob standing upright on top", "pose": "lever upright",
    },
    "hebel": {
        "start": "/mnt/project-files/asset-probe/t_hebel.png", "frames": 8,
        "description": "the lever is pulled firmly down from upright to the lowered position with a small jolt, the stone drum stays still",
        "subject": "a round stone drum with a red-knobbed metal lever on top", "pose": "lever upright",
    },
    "rammbock": {
        "start": ISPY + "fund_rammbock.png", "frames": 16,
        "description": "the heavy battering ram log swings back on its stands then thrusts forward hard in a strong ramming blow, then rocks back to rest",
        "subject": "a battering ram log with an iron head resting on wooden stands", "pose": "at rest",
    },
    "sternenuhr": {
        "start": ISPY + "fund_sternenuhr.png", "frames": 8, "loop": True,
        "description": "the large dial ring turns slowly clockwise and the small brass wheel at the side spins, the beam of light in the centre pulses brighter and dimmer, the stone base stays still",
        "subject": "an astronomical star clock with a dial ring and a beam of blue light on a round stone platform", "pose": "still",
    },
    "fegearm": {
        "start": TK + "t_fegearm.png", "frames": 16, "loop": True,
        "description": "the long wooden beam sweeps around the stone pillar in one full smooth circle at constant speed, the pillar stays still",
        "subject": "a stone pillar with a long wooden sweeping beam mounted across it", "pose": "beam at rest",
    },
    "kanone": {
        "start": TK + "t_kanone.png", "frames": 12,
        "description": "the cannon fires: it jolts and rolls back on its wheels with a strong recoil, a puff of smoke leaves the muzzle, then it rolls slowly forward to rest",
        "subject": "a black iron cannon on a wooden carriage with a pile of cannonballs", "pose": "aimed and still",
    },
    "band": {
        "start": TK + "t_band.png", "frames": 8, "loop": True,
        "description": "the conveyor belt runs along its length, the dark belt surface moves steadily while the wooden frame and the bolts stay still",
        "subject": "a long wooden conveyor belt frame with a dark rubber belt", "pose": "still",
    },
    "raetseltor": {
        "start": TK + "t_raetseltor_zugeschnitten.png", "frames": 12,
        "description": "the three glowing orange round discs in the wall rotate one after another, each flashes brighter, then all three glow steadily, the stone wall stays still",
        "subject": "a stone wall corner with an arched wooden door and three round glowing orange symbol discs", "pose": "discs dim",
    },
}


# ---- Welle 2 (PR 2): Fallen/Hindernisse aus dem Takeshi-Mockup, allgemeine Tore/Tueren, Zieltor, Fans ----
# Bestehende Takeshi-Bilder animieren
AUFTRAEGE.update({
    "pappwand": {
        "start": TK + "t_pappwand_iso_zugeschnitten.png", "frames": 12, "pad": 32,
        "description": "the cardboard wall is hit and bursts apart: the panels rip, crumple and fall over in pieces, torn pieces of cardboard fly outward and drift down, leaving a few ragged scraps on the ground",
        "subject": "a tall wall made of beige cardboard panels", "pose": "standing intact",
    },
    "zielband": {
        "start": TK + "t_zielband_iso.png", "frames": 12, "pad": 24,
        "description": "the black and white finish tape snaps in the middle as if a runner breaks through, the two halves of the tape whip back and flutter down toward the two posts, the flags wave, the posts stay standing",
        "subject": "two wooden posts with red flags and a black and white checkered finish tape stretched between them", "pose": "tape stretched tight",
    },
    "schlamm": {
        "start": TK + "t_schlamm.png", "frames": 8, "loop": True,
        "description": "big sticky bubbles slowly rise in the mud pit and burst, the mud surface ripples and wobbles, the stone rim stays still",
        "subject": "an oval mud pit with a stone rim", "pose": "calm",
    },
    "bogen-fahne": {
        "start": TK + "t_bogen.png", "frames": 8, "loop": True,
        "description": "the red cloth banner hanging between the two posts billows and flutters in the wind, its torn lower edge waves, the posts and stone bases stay still",
        "subject": "a wooden gate with two posts on stone bases and a red cloth banner hanging between them", "pose": "banner hanging still",
    },
    "wippe": {
        "start": TK + "t_wippe_ohne_schatten.png", "frames": 12, "pad": 16,
        "description": "the long wooden plank tips over its stone pivot: the left end drops down and the right end with the hanging weight swings up, the weight swings on its rope, then it rocks back and forth and settles",
        "subject": "a long wooden seesaw plank on a stone pivot block with a rope and iron weight hanging from one end", "pose": "balanced level",
    },
    "platten": {
        "start": TK + "t_platten2_bereinigt.png", "frames": 12, "pad": 16,
        "description": "the nine grey stone tiles light up one after another from the back corner to the front corner with a warm orange glow, each tile glows then fades, the tiles themselves stay still",
        "subject": "a three by three patch of flat grey stone floor tiles", "pose": "dark",
    },
})
# Neue Startbilder (je 1 Gen) und ihre Animationen
AUFTRAEGE.update({
    "walze": {
        "start": neu("walze", (160, 96), 16101, "a heavy wooden roller log lying on its side on two low iron brackets, studded with rows of short sharp iron spikes, running from the lower left to the upper right, seen diagonally from a corner"),
        "frames": 8, "loop": True,
        "description": "the spiked roller log turns steadily around its long axis, the rows of spikes roll past, the iron brackets stay still",
        "subject": "a spiked wooden roller log on two iron brackets", "pose": "still",
    },
    "rollstein": {
        "start": neu("rollstein", (96, 96), 16102, "a huge round grey boulder with cracks and patches of moss, seen diagonally from above"),
        "frames": 8, "loop": True, "pad": 16,
        "description": "the boulder rolls forward turning around itself, cracks and moss patches rotate past, small dust puffs trail behind it",
        "subject": "a huge round grey boulder", "pose": "still",
    },
    "bruecke": {
        "start": neu("bruecke", (192, 112), 16103, "a short rickety rope plank bridge, wooden planks hanging between two thick rope rails with wooden posts at both ends, running from the lower left to the upper right, seen diagonally from a corner, no water"),
        "frames": 8, "loop": True,
        "description": "the whole rope bridge sways and wobbles side to side, the planks and ropes swing, the end posts stay still",
        "subject": "a rope plank bridge between two wooden posts", "pose": "still",
    },
    "pendelaxt": {
        "start": neu("pendelaxt", (128, 160), 16104, "a pendulum axe trap, a tall wooden gallows frame with a long iron rod hanging from the top beam and a large heavy crescent shaped steel axe blade at its lower end, seen diagonally from a corner"),
        "frames": 12, "loop": True, "pad": 16,
        "description": "the heavy axe blade swings like a pendulum far to one side and back past the middle to the other side, the frame stays still",
        "subject": "a wooden gallows frame with a hanging crescent axe blade", "pose": "hanging still",
    },
    "hammer": {
        "start": neu("hammer", (128, 144), 16105, "a giant iron sledgehammer trap, a huge square iron hammer head on a long wooden handle mounted on a thick stone pillar with a pivot, the hammer raised high, seen diagonally from a corner"),
        "frames": 12, "pad": 24,
        "description": "the giant hammer slams down hard onto the ground with a heavy blow, dust and small stone chips burst outward, then the hammer slowly rises again",
        "subject": "a giant iron hammer on a stone pillar pivot", "pose": "raised",
    },
    "flammen": {
        "start": neu("flammen", (96, 96), 16106, "a square grey stone floor slab with a rusty iron gas nozzle pipe in the middle pointing up, small soot marks around it, seen diagonally from above"),
        "frames": 8, "pad": 40,
        "description": "a tall jet of fire roars out of the nozzle straight up, flickering and wide, then the flame shrinks and dies out leaving a little smoke, the slab stays still",
        "subject": "a stone floor slab with an iron flame nozzle", "pose": "quiet",
    },
    "saege": {
        "start": neu("saege", (128, 96), 16107, "a large round steel saw blade with sharp teeth standing half sunk in a long narrow slot in a grey stone floor slab, seen diagonally from above"),
        "frames": 8, "loop": True,
        "description": "the circular saw blade spins fast and slides back and forth along the slot, sparks fly from the teeth",
        "subject": "a spinning circular saw blade in a slot in a stone slab", "pose": "still",
    },
    "pfeilwand": {
        "start": neu("pfeilwand", (160, 128), 16108, "a stone wall segment with a row of small dark square holes, a few arrow tips poking out of the holes, running from the lower left to the upper right, seen diagonally from a corner"),
        "frames": 8, "pad": 24,
        "description": "arrows shoot out of the holes in the wall one after another to the front and right with a quick snap, then slide back into the holes, the wall stays still",
        "subject": "a stone wall with a row of arrow holes", "pose": "quiet",
    },
    "falltuer": {
        "start": neu("falltuer", (112, 96), 16109, "a square wooden trapdoor with iron hinges and an iron ring handle set flush in a grey stone floor slab, closed, seen diagonally from above"),
        "frames": 8,
        "description": "the two halves of the trapdoor drop open downward on their hinges revealing a dark pit, then hang open",
        "subject": "a wooden trapdoor set in a stone floor", "pose": "closed",
    },
    "bodenbalken": {
        "start": neu("bodenbalken", (192, 112), 16110, "a long low spinning floor sweeper bar, a thick wooden bar with iron end caps lying flat close to the ground on a round iron hub in the middle on a small round stone disc, seen diagonally from above"),
        "frames": 16, "loop": True,
        "description": "the long flat bar turns around its central hub in one full circle at constant speed, staying close to the ground, the hub and stone disc stay still",
        "subject": "a flat wooden sweeper bar on a central iron hub", "pose": "still",
    },
    "band-b": {
        "start": neu("band-b", (192, 128), 16111, "a short wooden conveyor treadmill in a low wooden frame, the belt covered in light wooden cross slats with clear gaps and dark stripes in between, thick rollers at both ends, running from the lower left to the upper right, seen diagonally from a corner"),
        "frames": 8, "loop": True,
        "description": "the belt runs along its length, the cross slats move steadily in one direction, the wooden frame stays still",
        "subject": "a conveyor belt with wooden cross slats in a wooden frame", "pose": "still",
    },
})


def guthaben():
    return P.api("GET", "/balance")["subscription"]["generations"]


def log_laden():
    return json.load(open(LOG)) if os.path.exists(LOG) else []


def bestelle(name):
    a = AUFTRAEGE[name]
    log = log_laden()
    if any(e["name"] == name for e in log):
        sys.exit(f"{name}: schon bestellt, kein zweiter POST")
    schon = sum(e.get("generationen") or 0 for e in log)
    if schon >= LIMIT:
        sys.exit(f"Limit {LIMIT} erreicht ({schon})")
    start = Image.open(a["start"]).convert("RGBA")
    if a.get("pad"):
        gross = Image.new("RGBA", (start.width + 2 * a["pad"], start.height + 2 * a["pad"]), (0, 0, 0, 0))
        gross.alpha_composite(start, (a["pad"], a["pad"]))
        start = gross
    body = {
        "first_frame": P.bild_an(start), "description": a["description"], "frame_count": a["frames"],
        "no_background": True, "subject_description": a["subject"], "initial_pose": a["pose"],
        "view": "high top-down", "direction": "south",
    }
    if a.get("loop"):
        body["last_frame"] = P.bild_an(start)
    vorher = guthaben()
    r = P.api("POST", "/animate-pixminimax", body)
    print("Antwort:", json.dumps(r)[:300], flush=True)
    job = r.get("background_job_id") or (r.get("background_job_ids") or [None])[0]
    j = P.warte_job(job, max_s=900)
    lr = j.get("last_response") or {}
    bilder = lr.get("images") or []
    os.makedirs(ROH, exist_ok=True)
    for i, b in enumerate(bilder):
        P.bild_aus(b).save(os.path.join(ROH, f"{name}-f{i:02d}.png"))
    nachher = guthaben()
    log.append({"name": name, "job": job, "bilder": len(bilder), "start": os.path.basename(a["start"]),
                "description": a["description"], "frame_count": a["frames"], "quoted": r.get("quoted_generations"),
                "usage": j.get("usage") or lr.get("usage"),
                "generationen": ((j.get("usage") or lr.get("usage") or {}).get("generations")) or round(vorher - nachher, 3)})
    json.dump(log, open(LOG, "w"), indent=1, ensure_ascii=False)
    print(name, "Bilder:", len(bilder), "Generationen:", round(vorher - nachher, 3), "quoted:", r.get("quoted_generations"))


def startbild(name):
    """Ein pixflux-Bild (1 Generation) als Startbild fuer die Animation. Nie zweimal je Name (Neuversuch = neuer Name mit -b)."""
    n = NEU[name]
    log = log_laden()
    if any(e["name"] == "start-" + name for e in log):
        sys.exit(f"{name}: Startbild schon bestellt")
    if sum(e.get("generationen") or 0 for e in log) >= LIMIT:
        sys.exit("Limit erreicht")
    vorher = guthaben()
    r = P.api("POST", "/create-image-pixflux", dict(description=n["prompt"], image_size={"width": n["size"][0], "height": n["size"][1]}, seed=n["seed"], **EXTRA))
    im = P.bild_aus(r["image"])
    os.makedirs(ROH, exist_ok=True)
    bb = im.split()[3].getbbox()
    if bb:
        im = im.crop(bb)
    im.save(os.path.join(ROH, "start-" + name + ".png"))
    log.append({"name": "start-" + name, "art": "startbild", "prompt": n["prompt"], "groesse": n["size"], "seed": n["seed"],
                "usage": r.get("usage"), "generationen": (r.get("usage") or {}).get("generations") or 1.0})
    json.dump(log, open(LOG, "w"), indent=1, ensure_ascii=False)
    print(name, "Startbild", im.size, "usage", r.get("usage"))


def bauen(name):
    a = AUFTRAEGE[name]
    dat = sorted(f for f in os.listdir(ROH) if f.startswith(name + "-f"))
    bilder = [Image.open(os.path.join(ROH, f)).convert("RGBA") for f in dat]
    if a.get("umdrehen"):
        bilder = bilder[::-1]
    # Aufeinanderfolgende (fast) gleiche Bilder fallen weg: PixelLab haelt Ruhe und Endpose mehrere Bilder lang,
    # das Spiel haelt selbst (Standbild so lange wie noetig).
    kurz = [bilder[0]]
    for b in bilder[1:]:
        dif = ImageChops.difference(b, kurz[-1]).convert("RGBA")
        # Anzahl deutlich geaenderter Pixel (duenne Teile wie Hebel aendern nur wenige Pixel)
        geaendert = sum(1 for px in dif.get_flattened_data() if max(px) > 40)
        if geaendert > 10:
            kurz.append(b)
    print("nach Bereinigung:", len(kurz), "von", len(bilder))
    bilder = kurz
    ziel = os.path.join(AUS, name)
    if os.path.isdir(ziel):
        for f in os.listdir(ziel):
            os.remove(os.path.join(ziel, f))
    os.makedirs(ziel, exist_ok=True)
    for i, b in enumerate(bilder):
        b.save(os.path.join(ziel, f"{name}-{i:02d}.png"))
    w, h = bilder[0].size
    S = 3 if w <= 120 else 2
    bg = (58, 50, 44, 255)
    streifen = Image.new("RGBA", (w * S * 6, h * S * ((len(bilder) + 5) // 6)), bg)
    for i, b in enumerate(bilder):
        streifen.alpha_composite(b.resize((w * S, h * S), Image.NEAREST), ((i % 6) * w * S, (i // 6) * h * S))
    streifen.convert("RGB").save(os.path.join(ziel, f"{name}-streifen.png"))
    gifs = []
    folge = bilder if a.get("loop") else bilder[:1] * 10 + bilder[1:] + bilder[-1:] * 12 + bilder[::-1][1:] + bilder[:1] * 6
    for b in folge:
        f = Image.new("RGBA", (w * S, h * S), bg)
        f.alpha_composite(b.resize((w * S, h * S), Image.NEAREST))
        gifs.append(f.convert("P", palette=Image.ADAPTIVE))
    gifs[0].save(os.path.join(ziel, f"{name}.gif"), save_all=True, append_images=gifs[1:], duration=(70 if a.get("loop") else 80), loop=0, disposal=2)
    print(ziel, len(bilder), "Bilder", (w, h))


def kontakt(ausgabe, *namen):
    """Kontaktbogen: je Asset eine Zeile mit bis zu 8 gleichmaessig gewaehlten Bildern (Ruhe links, Endpose rechts)."""
    zeilen = []
    for n in namen:
        d = os.path.join(AUS, n)
        dat = sorted(f for f in os.listdir(d) if f.startswith(n + "-") and f[len(n) + 1:len(n) + 3].isdigit())
        bs = [Image.open(os.path.join(d, f)).convert("RGBA") for f in dat]
        pick = [bs[round(i * (len(bs) - 1) / 7)] for i in range(8)] if len(bs) > 8 else bs
        zeilen.append((n, pick))
    zw = max(b.width for _, pk in zeilen for b in pk) + 8
    zh = max(b.height for _, pk in zeilen for b in pk) + 8
    bg = Image.new("RGBA", (zw * 8 + 150, zh * len(zeilen)), (58, 50, 44, 255))
    from PIL import ImageDraw
    dr = ImageDraw.Draw(bg)
    for r, (n, pk) in enumerate(zeilen):
        dr.text((6, r * zh + 6), n, fill=(240, 230, 200, 255))
        for i, b in enumerate(pk):
            bg.alpha_composite(b, (150 + i * zw + 4, r * zh + 4))
    bg.convert("RGB").save(os.path.join(AUS, ausgabe))
    print(os.path.join(AUS, ausgabe))


if __name__ == "__main__":
    if sys.argv[1] == "kontakt":
        kontakt(sys.argv[2], *sys.argv[3:])
    else:
        {"bestelle": bestelle, "bauen": bauen, "startbild": startbild}[sys.argv[1]](sys.argv[2])
