#!/usr/bin/env python3
"""PixelLab-Kulissen 07.12.: Climbing (Gebiete Eisfall und Halle, Uebergaenge) und Takeshi (Burghof).

    flock /tmp/pixellab-bestell.lock python3 scripts/pixellab-kulissen-07-12.py bestelle <name> [<name> ...]
    python3 scripts/pixellab-kulissen-07-12.py guthaben
    python3 scripts/pixellab-kulissen-07-12.py liste

Je Auftrag genau EIN POST (/v2/create-image-pixflux bzw. /v2/generate-image-v2), KEINE Wiederholung: jeder Fehler
bricht ab. Ein Name, zu dem schon ein Protokolleintrag steht, wird uebersprungen (auch nach einem Fehler: der POST
ist dann schon hinausgegangen). Keine Figuren, keine Animationen. Das Skript legt nur Rohbilder ab
(data/generated/pixellab-kulissen-07-12/roh/) und schreibt das Protokoll (protokoll.json: Prompt, Saat, Endpunkt,
usage.generations, Guthaben vorher/nachher); Zuschnitt und Einbau macht scripts/baue-kulissen-07-12.py ohne Netz.
Der Schluessel kommt aus PIXELLAB_API_KEY oder vom Netzwerk-Proxy.
"""
import base64
import io
import json
import os
import sys
import time
import urllib.error
import urllib.request

from PIL import Image

WURZEL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
API = "https://api.pixellab.ai/v2"
ORDNER = os.path.join(WURZEL, "data", "generated", "pixellab-kulissen-07-12")
ROH = os.path.join(ORDNER, "roh")
PROTOKOLL = os.path.join(ORDNER, "protokoll.json")

RPG = "pixel art game asset, 16-bit RPG style, clean single color dark outline"
DRAUF = "3/4 top-down view as in a classic top-down RPG"
HD = "16-bit HD-2D RPG, pixel art, no characters, no text"

# name -> dict(art="pixflux"|"v2", gen=(w,h), prompt, saat, frei=True/False, stil=<Pfad eines Stilbilds, nur v2>, zweck)
A = {}


def add(name, art, w, h, prompt, saat, zweck, frei=True, stil=None, extra=None):
    A[name] = dict(art=art, gen=(w, h), prompt=prompt, saat=saat, frei=frei, stil=stil, zweck=zweck, extra=extra or {})


# ---------------------------------------------------------------- Takeshi, Burghof (Draufsicht-Karte, Bauten frontal)
add("hof_brunnen", "pixflux", 96, 96,
    f"round medieval stone fountain with a carved central pillar and clear blue water in the basin, moss on the grey stone rim, standing in a castle courtyard, {DRAUF}, {RPG}",
    701, "Takeshi Burghof: Brunnen in der Hofmitte")
add("hof_fackel", "pixflux", 48, 80,
    f"tall black wrought iron brazier torch on a tripod stand with a bright burning orange fire in the bowl, medieval castle, front view, {RPG}",
    702, "Takeshi Burghof: Fackel/Feuerkorb am Weg und an der Mauer")
add("hof_galerie", "pixflux", 160, 80,
    f"wide wooden spectator gallery balcony with a red tiled roof and red and gold cloth draped over the railing, a cheering medieval crowd standing behind the railing, built on top of a castle wall, front view, the gallery runs across the full width, {RPG}",
    703, "Takeshi Burghof: Zuschauergalerie auf der Zinnenmauer")
add("hof_boden", "pixflux", 64, 64,
    "seamless tileable texture of a castle courtyard floor made of large flat grey-beige stone slabs with thin dark joints and a little moss, seen straight from above, top-down, evenly lit, pixel art, 16-bit RPG tileset",
    704, "Takeshi Burghof: Hof-Boden (Platten statt Kopfsteinkachel)", frei=False)
add("hof_boden_kacheln", "tiles", 32, 32,
    "1). castle courtyard floor of large flat light grey-beige flagstone slabs with thin dark joints 2). castle courtyard floor of large flat grey flagstone slabs with moss in the joints "
    "3). worn dark grey square paving stones 4). red-brown brick paving in a herringbone pattern",
    712, "Takeshi Burghof: nahtlose Bodenkacheln (create-tiles-pro, Stilvorlage: boden_pflaster und boden_kies der Takeshi-Karte)", frei=False,
    stil=["public/sprites/arena/boden_pflaster.png", "public/sprites/arena/boden_kies.png", "public/sprites/arena/boden_pfad.png"])
add("hof_wappen", "pixflux", 128, 128,
    "large round stone floor mosaic medallion with a golden rampant lion on a red shield in the middle and a ring of grey and beige stone slabs around it, set into a castle courtyard floor, seen straight from above, top-down, pixel art game asset, 16-bit RPG style",
    705, "Takeshi Burghof: Wappen-Medaillon im Hof-Boden")
add("hof_tor", "pixflux", 176, 176,
    f"big medieval stone castle gatehouse with one wide open arched gateway, two large wooden double doors with iron bands swung wide open to both sides, a raised portcullis, two round guard towers with red flags left and right of the gateway, crenellated top, grey stone with ivy, front view, {RPG}",
    706, "Takeshi Burghof: Aussentor mit Doppelfluegel und Wachtuermen")
add("hof_standarte", "pixflux", 48, 96,
    f"tall medieval standing banner on a wooden pole with a stone base, long red cloth with a golden lion, front view, {RPG}",
    707, "Takeshi Burghof: Standarte im Hof")
add("hof_treppe", "pixflux", 80, 80,
    f"straight grey stone staircase with a low stone railing leading up onto a castle wall walk, front view, {RPG}",
    708, "Takeshi Burghof: Treppe zum Zinnengang")
add("hof_karren", "pixflux", 48, 64,
    f"wooden market stall cart with barrels, crates and a striped red and white awning, medieval castle courtyard prop, {DRAUF}, {RPG}",
    709, "Takeshi Burghof: Hof-Requisite (Karren mit Faessern)")

add("hof_tor_seite", "pixflux", 128, 208,
    f"medieval stone castle gate seen in {DRAUF}, the castle wall runs vertically from the top edge to the bottom edge of the image and a road passes through the gate from the left to the right, two round stone guard towers with red flags, one at the top and one at the bottom of the gateway, a crenellated stone bridge between the towers above the road, two big wooden door wings with iron bands standing wide open, grey stone with ivy, {RPG}",
    710, "Takeshi Burghof: Aussentor in Laufrichtung (Weg fuehrt von links nach rechts durch)")
add("hof_tor_seite_b", "pixflux", 128, 208,
    f"side view of an open medieval castle gate for a top-down RPG map where the road runs horizontally: a tall round grey stone guard tower with a red flag at the top of the image, a second identical guard tower at the bottom of the image, between them a stone arch walkway with battlements crossing over the road, two heavy wooden double door wings with iron bands opened towards the viewer, the middle of the image is the open passage, {RPG}",
    711, "Takeshi Burghof: Aussentor in Laufrichtung, zweite Fassung")

# ---------------------------------------------------------------- Climbing, Uebergaenge der langen Route (Seitenansicht)
add("uebergang_seilbruecke_canyon", "pixflux", 384, 64,
    f"one very long sagging rope suspension bridge with weathered wooden planks and hemp hand ropes, spanning the full width of the image from the left edge to the right edge, side view, nothing else, {RPG}",
    721, "Climbing lange Route: Seilbruecke Canyon -> Eisfall")
add("uebergang_seilbruecke_eis", "pixflux", 384, 64,
    f"one very long sagging rope suspension bridge with frozen wooden planks, steel cables and hanging icicles, snow on the planks, spanning the full width of the image from the left edge to the right edge, side view, nothing else, {RPG}",
    722, "Climbing lange Route: Seilbruecke Eisfall -> Halle")
add("uebergang_abseilstand_eis", "pixflux", 64, 64,
    f"mountaineering rappel anchor station: two ice screws and steel bolts in blue ice joined by an orange sling and a chain with a big carabiner, a red climbing rope running down from it, front view, {RPG}",
    723, "Climbing lange Route: Abseilstand am Kopf des Eisfalls")
add("uebergang_abseilstand_halle", "pixflux", 64, 64,
    f"indoor climbing gym top anchor: steel plate bolted to a grey wall with two chains, a big steel ring and an auto belay device, a blue climbing rope running down from it, front view, {RPG}",
    724, "Climbing lange Route: Abseilstand am Kopf der Halle")
add("uebergang_seil", "pixflux", 32, 128,
    f"one straight vertical thick braided climbing rope hanging down, running from the top edge to the bottom edge of the image, red with white flecks, front view, nothing else, {RPG}",
    725, "Climbing lange Route: Abseil-Seil (senkrecht kachelbar)")
add("uebergang_seilende", "pixflux", 64, 48,
    f"coiled red climbing rope lying on the ground next to a small open rope bag and two carabiners, side view, {RPG}",
    726, "Climbing lange Route: Seilende am Wandfuss")

# ---------------------------------------------------------------- Climbing, Waende (792x300, generate-image-v2, je 25 Gen.)
EIS_STIL = "public/sprites/kulissen/climbing-eisfall/wand_oben.png"
HALLE_STIL = "public/sprites/kulissen/climbing-halle/wand_oben.png"
add("eisfall_wand_oben", "v2", 792, 300,
    "front view of the upper half of one single very wide blue glacier ice cliff for an ice climbing game, the ice fills the image from the left edge to the right edge and from the bottom edge up to a jagged snowy summit ridge, dark night-blue sky above the ridge; "
    "in the exact middle a huge free-standing frozen waterfall pillar of pale blue ice columns rises from the bottom edge to the top, with a deep narrow dark vertical chimney crack running up right beside it; "
    "on the left third three broad stepped snow-covered ice terraces rise like a staircase towards the upper left; "
    "on the right third a long steep snow couloir ramp climbs diagonally from the lower right to the summit, beside it a bulging overhanging serac of cracked blue ice with a fringe of long icicles and a dark shadow below; "
    "a flat narrow snow ledge runs along the whole bottom edge; lit by cold morning light from the upper left with strong shadows for depth, no climbing holds, no plants, " + HD,
    731, "Climbing Eisfall: obere Wandhaelfte mit eigenem Gelaende (Eissaeule mit Kamin in der Mitte, Terrassen, Serac, Couloir)", frei=False, stil=EIS_STIL)
add("eisfall_wand_unten", "v2", 792, 300,
    "front view of the lower half of one single very wide blue glacier ice cliff for an ice climbing game, the ice fills the whole image from the left edge to the right edge and from the top edge to the bottom edge, no sky; "
    "in the exact middle the foot of a huge frozen waterfall pillar of pale blue ice columns runs from the top edge down to the ground, with a deep narrow dark vertical chimney crack right beside it; "
    "left of it a tall smooth steep wall of rippled blue ice with faint cracks, right of it a tall wall of blocky fractured ice with small bulges; "
    "a flat narrow snow ledge runs along the whole top edge, a strip of snow and ice rubble along the bottom edge; lit by cold morning light from the upper left, no climbing holds, no plants, " + HD,
    732, "Climbing Eisfall: untere Wandhaelfte (Einstiegswand, Kamin am Saeulenfuss in der Mitte)", frei=False, stil=EIS_STIL)
add("halle_wand_oben", "v2", 792, 300,
    "front view of the upper half of one single very wide indoor competition climbing wall for a climbing game, grey, sand and teal angular plywood panels with bolt hole grids, the wall fills the image from the left edge to the right edge and from the bottom edge up to an uneven top edge, dark hall background above; "
    "on the left third a group of four huge free-standing rounded boulder blocks in sand, teal and grey leans against the wall and forms a boulder passage with gaps between the blocks; "
    "in the middle a tall slender black steel truss tower with a narrow open gap behind it; "
    "on the right third a long wavy overhanging lead wall that leans far forward in three steps like a breaking wave, with a deep shadow below it, and at the far right edge a narrow vertical speed climbing lane; "
    "a flat narrow grey steel gallery walkway runs along the whole bottom edge; lit by warm spotlights from above with strong shadows for depth, no climbing holds, " + HD,
    741, "Climbing Halle: obere Wandhaelfte mit eigenem Gelaende (Boulderblock-Passage links, Stahlturm, Wellen-Ueberhang, Speed-Bahn)", frei=False, stil=HALLE_STIL)
add("halle_wand_unten", "v2", 792, 300,
    "front view of the lower half of one single very wide indoor competition climbing wall for a climbing game, grey, sand and teal angular plywood panels with bolt hole grids, the wall fills the whole image from the left edge to the right edge and from the top edge to the bottom edge; "
    "on the left a wide flat vertical slab of light panels, in the middle a narrow dark vertical corner chimney between two panels, on the right a slightly overhanging wall of big triangular facets with a few large sand-coloured volumes; "
    "a flat narrow grey steel gallery walkway runs along the whole top edge, blue crash mats along the bottom edge; lit by warm spotlights from above, no climbing holds, " + HD,
    742, "Climbing Halle: untere Wandhaelfte (Einstiegsplatte, Kamin, Matten)", frei=False, stil=HALLE_STIL)

# Zweite Fassung der Hallenwand: die erste (Stilbild = ganze alte Wand) kam als Kopie der alten Wand zurueck (verworfen). Jetzt nur ein
# Paneel-Ausschnitt ohne Wandaufbau als Stilbild (Ausschnitt 400..700 x 0..300 aus der alten wand_unten.png).
HALLE_STIL_B = "data/generated/pixellab-kulissen-07-12/stil/halle_paneele.png"
add("halle_wand_oben_b", "v2", 792, 300,
    "front view of the upper half of a very wide indoor bouldering and lead climbing wall in a sports hall, built from grey, sand and teal angular plywood panels with bolt hole grids, the wall fills the image from the left edge to the right edge and from the bottom edge up to an uneven top edge, dark hall with steel roof trusses above; "
    "LEFT THIRD: a huge rounded free-standing boulder block as big as a house, in front of the wall, with a second smaller boulder block leaning on it and a dark tunnel gap between the two blocks; "
    "MIDDLE: a smooth tall vertical wall section with a wide round arch shaped cave opening at the bottom and a long thin vertical crack above it; "
    "RIGHT THIRD: a wall that leans further and further forward in three big horizontal steps like a staircase turned upside down, each step casting a dark shadow, and at the far right edge a tall narrow straight vertical speed climbing lane in red; "
    "a flat narrow grey steel gallery walkway with a railing runs along the whole bottom edge; lit by warm spotlights from above with strong shadows for depth, no climbing holds, " + HD,
    751, "Climbing Halle: obere Wandhaelfte mit eigenem Gelaende, zweite Fassung (Boulderbloecke links, Bogen-Hoehle und Riss in der Mitte, Stufen-Ueberhang rechts, Speed-Bahn)", frei=False, stil=HALLE_STIL_B)
add("halle_wand_unten_b", "v2", 792, 300,
    "front view of the lower half of a very wide indoor climbing wall in a sports hall, built from grey, sand and teal angular plywood panels with bolt hole grids, the wall fills the whole image from the left edge to the right edge and from the top edge to the bottom edge, no ceiling, no sky; "
    "LEFT HALF: one very wide flat light grey vertical slab with a narrow dark vertical corner chimney at its left end; "
    "RIGHT HALF: a gently overhanging wall of large triangular facets in sand and teal with three big sand-coloured pyramid volumes bolted on; "
    "a flat narrow grey steel gallery walkway runs along the whole top edge, thick blue crash mats along the whole bottom edge; lit by warm spotlights from above, no climbing holds, " + HD,
    752, "Climbing Halle: untere Wandhaelfte, zweite Fassung (Einstiegsplatte mit Kamin links, Facetten mit Volumen rechts, Matten)", frei=False, stil=HALLE_STIL_B)

# Uebergangsstuecke fuer die Luecken zwischen den Gebieten (Nachtrag 07.12., Naht Eisfall -> Halle): 160x600, deckend, je 30 px ueber die
# Raender der beiden Waende. Stilbild nur fuer Pixelgroesse, Umriss und Schattierung (Palette aus dem Prompt).
EIS_STIL_B = "data/generated/pixellab-kulissen-07-12/stil/eisfall_fels.png"
OHNE_PALETTE = {"style_options": {"color_palette": False, "outline": True, "detail": True, "shading": True}}
add("uebergang_portal_halle", "v2", 160, 600,
    "front view of one tall narrow vertical strip of scenery for a climbing game, it fills the whole image from the top edge to the bottom edge: "
    "the left third is the rough edge of a blue glacier ice cliff with snow caps and hanging icicles; the right two thirds are the tall outer end wall of an indoor climbing hall, "
    "grey corrugated steel cladding with a strong dark vertical steel frame column, rivets, a small warm lit window and a red warning lamp; "
    "ice and snow have crept over the steel on the left, a big snow drift is piled against the steel wall at the bottom, flat snow covered ground along the bottom edge; "
    "cold light from the upper left, " + HD,
    761, "Climbing lange Route: Uebergangsstueck in der Luecke Eisfall -> Halle (Eiskante trifft Hallen-Aussenwand)", frei=False, stil=EIS_STIL_B, extra=OHNE_PALETTE)
add("uebergang_portal_eis", "v2", 160, 600,
    "front view of one tall narrow vertical strip of scenery for a climbing game, it fills the whole image from the top edge to the bottom edge: "
    "the left third is the edge of an orange-brown layered sandstone canyon cliff; the right two thirds are a blue glacier ice cliff with snow caps and icicles; "
    "in the middle frost, snow and ice creep over the sandstone, a narrow dark crevice runs down between rock and ice, "
    "at the bottom orange sand on the left changes into snow covered ground on the right; warm light from the upper left, " + HD,
    762, "Climbing lange Route: Uebergangsstueck in der Luecke Canyon -> Eisfall (Sandstein geht in Eis ueber)", frei=False, stil=EIS_STIL_B, extra=OHNE_PALETTE)


def einmal(method, pfad, body=None, timeout=300):
    """Genau eine Anfrage, keine Wiederholung."""
    kopf = {"Content-Type": "application/json"}
    k = os.environ.get("PIXELLAB_API_KEY")
    if k:
        kopf["Authorization"] = f"Bearer {k}"
    req = urllib.request.Request(API + pfad, data=json.dumps(body).encode() if body is not None else None, method=method, headers=kopf)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return json.loads(r.read())
    except urllib.error.HTTPError as e:
        raise RuntimeError(f"HTTP {e.code} {pfad}: {e.read().decode(errors='replace')[:600]}")


def guthaben():
    return einmal("GET", "/balance", timeout=60)["subscription"]["generations"]


def bild_aus(obj):
    if isinstance(obj, dict) and obj.get("type") == "rgba_bytes":
        return Image.frombytes("RGBA", (obj["width"], obj["height"]), base64.b64decode(obj["base64"]))
    b = obj["base64"] if isinstance(obj, dict) else obj
    if "," in b[:40]:
        b = b.split(",", 1)[1]
    return Image.open(io.BytesIO(base64.b64decode(b))).convert("RGBA")


def bild_an(pfad):
    im = Image.open(pfad).convert("RGBA")
    buf = io.BytesIO()
    im.save(buf, "PNG")
    return {"type": "base64", "base64": base64.b64encode(buf.getvalue()).decode()}, im.size


def plesen():
    return json.load(open(PROTOKOLL)) if os.path.exists(PROTOKOLL) else {}


def pschreiben(p):
    os.makedirs(ORDNER, exist_ok=True)
    json.dump(p, open(PROTOKOLL, "w"), indent=1, ensure_ascii=False)


def bestelle(name):
    a = A[name]
    p = plesen()
    if name in p:
        print(f"{name}: steht schon im Protokoll ({p[name].get('status')}), uebersprungen")
        return
    os.makedirs(ROH, exist_ok=True)
    w, h = a["gen"]
    vorher = guthaben()
    eintrag = {"endpunkt": {"pixflux": "/v2/create-image-pixflux", "v2": "/v2/generate-image-v2", "tiles": "/v2/create-tiles-pro"}[a["art"]], "gen": [w, h], "prompt": a["prompt"],
               "saat": a["saat"], "zweck": a["zweck"], "no_background": a["frei"], "datum": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
               "gen_vorher": round(vorher, 3), "status": "POST gesendet"}
    if a["stil"]:
        eintrag["stilbild"] = a["stil"]
    p[name] = eintrag
    pschreiben(p)  # vor dem POST: ein Abbruch danach darf nie zu einem zweiten POST fuehren
    try:
        if a["art"] == "pixflux":
            body = {"description": a["prompt"], "image_size": {"width": w, "height": h}, "no_background": a["frei"], "seed": a["saat"]}
            body.update(a["extra"])
            r = einmal("POST", "/create-image-pixflux", body)
            bilder = [bild_aus(r["image"])]
            usage = r.get("usage")
        elif a["art"] == "tiles":
            body = {"description": a["prompt"], "tile_type": "square_topdown", "tile_size": w, "tile_view": "top-down", "outline_mode": "segmentation", "seed": a["saat"]}
            body["style_images"] = []
            for sp in a["stil"] or []:
                bild, (sw, sh) = bild_an(os.path.join(WURZEL, sp))
                body["style_images"].append({"base64": bild["base64"], "width": sw, "height": sh})
            r = einmal("POST", "/create-tiles-pro", body)
            job, tid = r["background_job_id"], r["tile_id"]
            eintrag.update(job=job, tile_id=tid, usage_post=r.get("usage"))
            pschreiben(p)
            t0 = time.time()
            while True:
                time.sleep(6)
                j = einmal("GET", f"/background-jobs/{job}", timeout=120)
                if j.get("status") in ("completed", "succeeded", "done"):
                    break
                if j.get("status") in ("failed", "error", "cancelled"):
                    raise RuntimeError(f"Job {job}: {json.dumps(j)[:400]}")
                if time.time() - t0 > 900:
                    raise RuntimeError(f"Job {job} nach 900 s nicht fertig")
            tj = einmal("GET", f"/tiles-pro/{tid}", timeout=120)
            bilder = []
            for k in sorted(tj["storage_urls"], key=lambda x: int("".join(c for c in x if c.isdigit()) or 0)):
                roh = urllib.request.urlopen(urllib.request.Request(tj["storage_urls"][k], headers={"User-Agent": "Mozilla/5.0"}), timeout=60).read()
                bilder.append(Image.open(io.BytesIO(roh)).convert("RGBA"))
            usage = j.get("usage") or r.get("usage")
        else:
            body = {"description": a["prompt"], "image_size": {"width": w, "height": h}, "no_background": a["frei"], "seed": a["saat"]}
            if a["stil"]:
                bild, (sw, sh) = bild_an(os.path.join(WURZEL, a["stil"]))
                body["style_image"] = {"image": bild, "size": {"width": sw, "height": sh}}
            body.update(a["extra"])
            r = einmal("POST", "/generate-image-v2", body)
            job = r["background_job_id"]
            eintrag["job"] = job
            eintrag["usage_post"] = r.get("usage")
            pschreiben(p)
            t0 = time.time()
            while True:
                time.sleep(6)
                j = einmal("GET", f"/background-jobs/{job}", timeout=120)
                if j.get("status") in ("completed", "succeeded", "done"):
                    break
                if j.get("status") in ("failed", "error", "cancelled"):
                    raise RuntimeError(f"Job {job}: {json.dumps(j)[:400]}")
                if time.time() - t0 > 900:
                    raise RuntimeError(f"Job {job} nach 900 s nicht fertig (nur GET wiederholen, nie den POST)")
            bilder = [bild_aus(x) for x in j["last_response"]["images"]]
            usage = j.get("usage") or r.get("usage")
    except Exception as e:  # kein zweiter Versuch
        eintrag["status"] = f"FEHLER: {e}"
        try:
            eintrag["gen_nachher"] = round(guthaben(), 3)
        except Exception:
            pass
        pschreiben(p)
        sys.exit(f"{name}: {e}")
    dateien = []
    for i, im in enumerate(bilder):
        d = f"{name}.png" if len(bilder) == 1 else f"{name}_{i:02d}.png"
        im.save(os.path.join(ROH, d), "PNG", optimize=True)
        dateien.append(d)
    nachher = guthaben()
    eintrag.update(status="ok", usage=usage, generationen=(usage or {}).get("generations"), gen_nachher=round(nachher, 3), dateien=dateien)
    pschreiben(p)
    print(json.dumps({"name": name, "usage": usage, "vorher": round(vorher, 2), "nachher": round(nachher, 2), "dateien": dateien}), flush=True)


if __name__ == "__main__":
    if len(sys.argv) < 2 or sys.argv[1] == "liste":
        p = plesen()
        for n, a in A.items():
            print(f"{n:34s} {a['art']:8s} {a['gen'][0]}x{a['gen'][1]:<4d} {p.get(n, {}).get('status', '-'):14s} {a['zweck']}")
    elif sys.argv[1] == "guthaben":
        print(guthaben())
    elif sys.argv[1] == "bestelle":
        for n in sys.argv[2:]:
            if n not in A:
                sys.exit(f"unbekannt: {n}")
        for n in sys.argv[2:]:
            bestelle(n)
    else:
        sys.exit(__doc__)
