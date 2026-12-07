#!/usr/bin/env python3
"""PixelLab-Kulissen 07.12., zweite Runde: I-Spy (zwei weitere Hallen) und Breaking (PixelLab-Folterkeller fuer Runde 1 und 2,
haertere Geraete und Ring-Requisiten fuer Runde 2). Breaking ist Folter, nicht Breakdance.

    flock /tmp/pixellab-bestell.lock python3 scripts/pixellab-kulissen-ispy-breaking-07-12.py bestelle <name> [<name> ...]
    python3 scripts/pixellab-kulissen-ispy-breaking-07-12.py guthaben
    python3 scripts/pixellab-kulissen-ispy-breaking-07-12.py liste

Je Auftrag genau EIN POST, KEINE Wiederholung: jeder Fehler bricht ab. Ein Name, zu dem schon ein Protokolleintrag steht, wird
uebersprungen (auch nach einem Fehler: der POST ist dann schon hinausgegangen). Keine Figuren, keine Animationen. Das Skript legt
nur Rohbilder ab (data/generated/pixellab-kulissen-ispy-breaking-07-12/roh/) und schreibt das Protokoll (protokoll.json: Prompt,
Saat, Endpunkt, usage.generations, Guthaben vorher/nachher); Zuschnitt und Einbau macht scripts/baue-kulissen-ispy-breaking-07-12.py
ohne Netz. Der Schluessel kommt aus PIXELLAB_API_KEY oder vom Netzwerk-Proxy. Bestelllogik wie scripts/pixellab-kulissen-07-12.py.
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
ORDNER = os.path.join(WURZEL, "data", "generated", "pixellab-kulissen-ispy-breaking-07-12")
ROH = os.path.join(ORDNER, "roh")
PROTOKOLL = os.path.join(ORDNER, "protokoll.json")

RPG = "pixel art game asset, 16-bit RPG style, clean single color dark outline"
DRAUF = "3/4 top-down view as in a classic top-down RPG"
HD = "16-bit HD-2D RPG, pixel art, no characters, no text"

# name -> dict(art="pixflux"|"v2", gen=(w,h), prompt, saat, frei=True/False, stil=<Pfad eines Stilbilds, nur v2>, zweck)
A = {}


def add(name, art, w, h, prompt, saat, zweck, frei=True, stil=None, extra=None):
    A[name] = dict(art=art, gen=(w, h), prompt=prompt, saat=saat, frei=frei, stil=stil, zweck=zweck, extra=extra or {})


# ---------------------------------------------------------------- I-Spy: zwei weitere Hallen (792x300, generate-image-v2, je 25 Gen.)
HALLE = "no furniture in the middle, no characters, no text, 16-bit RPG top-down map, pixel art"
add("ispy_halle_archiv", "v2", 792, 300,
    "top-down view of one single very wide empty hall of a secret spy archive in an old library, tall dark wooden bookshelves and filing cabinets with a few green banker lamps along the top edge only, "
    "the whole rest is open flat floor of warm brown herringbone parquet with a long faded dark red carpet runner, a few stacked paper boxes and a globe at the left and right borders, "
    "warm amber and dark red colours, even soft light, " + HALLE,
    811, "I-Spy: Halle Geheimarchiv", frei=False)
add("ispy_halle_museum", "v2", 792, 300,
    "top-down view of one single very wide empty exhibition hall of a museum at night, marble wall with gilded picture frames, glass display cases and two knight armours along the top edge only, "
    "the whole rest is open flat floor of polished dark blue and white checkered marble tiles with pale moonlight patches, red velvet rope barriers and a few potted palms at the left and right borders, "
    "cool blue and gold colours, even soft light, " + HALLE,
    812, "I-Spy: Halle Nachtmuseum", frei=False)

# ---------------------------------------------------------------- Breaking: Folterkeller (Seitenansicht, 792x300, je 25 Gen.)
KELLER = "no characters in the foreground, no text, 16-bit HD-2D RPG, pixel art"
add("breaking_keller_r1", "v2", 792, 300,
    "side view of the inside of one single very wide medieval torture cellar used as a fighting pit, the upper two thirds are a long back wall of big dark grey stone blocks with heavy wooden beams, "
    "iron rings, hanging chains and shackles and four burning wall torches, on top of the wall a wooden spectator gallery with a balustrade and a dark silhouetted crowd watching, "
    "the lower third is one flat empty floor of sand strewn stone slabs running from the left edge to the right edge, warm torch light in the middle, dark corners, " + KELLER,
    821, "Breaking: Folterkeller Runde 1 (ersetzt die alten Szenen-Hintergruende)", frei=False)
add("breaking_keller_r2", "v2", 792, 300,
    "the same medieval torture cellar fighting pit later in the night, escalated and much more brutal: side view, the upper two thirds are the long back wall of big dark stone blocks, now lit deep red by glowing forges, "
    "more hanging chains with meat hooks, iron cages with skeletons hanging from the beams, blood splatter and bloody hand prints on the wall, the silhouetted crowd on the wooden gallery raises fists and torches, "
    "the lower third is one flat empty floor of stone slabs with dark blood stains and drag marks running from the left edge to the right edge, red and orange fire light, black corners, " + KELLER,
    822, "Breaking: Folterkeller Runde 2 (Eskalation; Stilbild = Runde 1)", frei=False, stil="data/generated/pixellab-kulissen-ispy-breaking-07-12/roh/breaking_keller_r1.png")

# ---------------------------------------------------------------- Breaking: haertere Geraete fuer Runde 2 (64x64, wie die Geraete vom 24.11.)
LIEGT = "pixel art game prop, 2D HD remake look, 16-bit RPG style, clean dark outline, rich shading, no text, no letters, lying flat on the ground seen from a 3/4 top-down view"
for i, (n, was) in enumerate([
    ("strick", "thick hemp rope with a noose loop, knotted with rusty iron barbs and soaked dark red with blood"),
    ("rute", "bundle of thorny bramble rods tied together with barbed wire, blood on the thorns"),
    ("peitsche", "black braided leather scourge whip with nine lashes tipped with iron hooks and bone shards, blood stained, short wooden handle"),
    ("daumenschraube", "heavy rusty iron thumbscrew press with spiked jaws and a big screw handle, blood stained"),
    ("zange", "large blacksmith iron pincers with the jaws glowing bright orange red hot, a little smoke"),
    ("brandeisen", "long iron rod with a wooden handle and a large skull shaped branding head at the tip glowing white hot with small flames, no pan, no bowl"),
    ("nagelkeule", "heavy wooden club wrapped in barbed wire and studded with long rusty nails, blood dripping"),
    ("keil", "big rusty iron splitting wedge with jagged teeth and a heavy wooden mallet, blood stained"),
    ("saege", "large rusty lumber saw with huge jagged teeth and a wooden handle, blood smeared on the blade"),
    ("vorschlaghammer", "massive black iron war sledgehammer with a spiked head and an iron banded wooden handle, blood on the head"),
]):
    add("folter2_" + n, "pixflux", 64, 64, f"{was}, {LIEGT}", 831 + i, "Breaking Runde 2: haerteres Geraet " + n.upper())

# ---------------------------------------------------------------- Breaking: Requisiten im Ring (Seitenansicht wie die Figuren)
SEITE = "pixel art game prop, 2D HD remake look, 16-bit RPG style, clean dark outline, rich shading, no text, no letters, side view, standing on the ground, nothing else"
add("ring_eimer", "pixflux", 48, 48, f"old wooden water bucket with iron bands and a wet rag hanging over the rim, {SEITE}", 851, "Breaking Runde 1: Wassereimer am Ring")
add("ring_bock", "pixflux", 96, 64, f"low rough wooden bench with coiled hemp ropes and leather straps lying on it, medieval dungeon, {SEITE}", 852, "Breaking Runde 1: Holzbank mit Stricken")
add("ring_glutbecken", "pixflux", 64, 80, f"black iron brazier on three legs full of glowing orange coals with three branding irons sticking out of the fire, {SEITE}", 853, "Breaking Runde 2: Glutbecken mit Brandeisen")
add("ring_streckbank", "pixflux", 128, 80, f"medieval wooden torture rack table with a roller winch, ropes and iron shackles, dark blood stains on the wood, {SEITE}", 854, "Breaking Runde 2: Streckbank")
add("ring_jungfrau", "pixflux", 64, 104, f"iron maiden torture sarcophagus with one door half open showing long spikes inside, blood running down, {SEITE}", 855, "Breaking Runde 2: Eiserne Jungfrau")
add("ring_stachelstuhl", "pixflux", 64, 96, f"heavy wooden interrogation chair covered with iron spikes on seat and backrest, leather straps on the armrests, blood stains, {SEITE}", 856, "Breaking Runde 2: Stachelstuhl")
add("ring_kaefig", "pixflux", 64, 112, f"narrow iron gibbet cage hanging on a chain from above with a human skeleton inside, side view, nothing else, pixel art game prop, 2D HD remake look, 16-bit RPG style, clean dark outline, rich shading, no text, no letters", 857, "Breaking Runde 2: haengender Kaefig mit Skelett")
add("ring_richtblock", "pixflux", 80, 64, f"executioner's wooden chopping block with a big bloody axe stuck in it and a wicker basket next to it, {SEITE}", 858, "Breaking Runde 2: Richtblock mit Beil")
add("ring_blutlache", "pixflux", 96, 32, f"flat pool of dark red blood with splatters on the ground, seen from a 3/4 top-down view, nothing else, pixel art game prop, 2D HD remake look, 16-bit RPG style, clean dark outline, rich shading, no text, no letters", 859, "Breaking Runde 2: Blutlache am Boden")
add("ring_ketten", "pixflux", 64, 112, f"three rusty iron chains with sharp meat hooks hanging down from above, side view, nothing else, pixel art game prop, 2D HD remake look, 16-bit RPG style, clean dark outline, rich shading, no text, no letters", 860, "Breaking Runde 2: Ketten mit Haken")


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
