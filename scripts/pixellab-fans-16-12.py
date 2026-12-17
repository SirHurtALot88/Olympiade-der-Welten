#!/usr/bin/env python3
"""Animierte Fans je Setting (16.12., Chris: 4 bis 5 Fan-Typen je Setting, die jubeln, buhen, mitfiebern).

    flock /tmp/pixellab-bestell.lock python3 -I scripts/pixellab-fans-16-12.py stand <name>
    flock /tmp/pixellab-bestell.lock python3 -I scripts/pixellab-fans-16-12.py anim <name> <jubel|buhen|mitfiebern>
    python3 -I scripts/pixellab-fans-16-12.py summe | liste | guthaben | bauen <name>

Weg: Standfigur ueber /create-image-pixflux (80x80, freigestellt, ohne Sockel, 1 Generation), Animation ueber /animate-pixminimax
(dasselbe Modell wie bei den Figuren, Startbild = Standfigur, 8 Bilder bei 80x80 = 1 Generation, nur Richtung Sued, die andere Seite wird im Spiel gespiegelt).
Je Name und je Animation genau EIN POST, nie wiederholt (Eintrag im Protokoll = schon bestellt; Neubestellung nur von Hand mit neuer Namensendung).
HARTES LIMIT: Probe 5 Generationen, danach Pflicht-Halt; Gesamtlimit 60 (Koordinator 16.12.). Rohbilder data/generated/fans-roh/,
Protokoll data/generated/fans-bestellung.json. Keine Figuren des Kaders, nichts im Spiel verdrahtet. Der Netzwerk-Proxy setzt den Schluessel (Platzhalter-Header).
"""
import base64, io, json, os, sys, time, urllib.error, urllib.request
from PIL import Image

WURZEL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
API = "https://api.pixellab.ai/v2"
ROH = os.path.join(WURZEL, "data", "generated", "fans-roh")
PROTOKOLL = os.path.join(WURZEL, "data", "generated", "fans-bestellung.json")
AUSGABE = "/mnt/project-files/fans"
OBERGRENZE = 60.0   # Probe (5) fertig; Rest freigegeben: Chris 16.12. 23:01/23:02 (rund 100 Generationen fuer bewegte Assets), Koordinator-Grenze fuer die Fans 60
A = {}

STIL = ("Full body pixel art character, cute chibi proportions: a very big head that is one third of the whole body height, short stubby legs, small hands, "
        "standing upright facing the viewer (south), arms hanging relaxed at the sides, feet together, clean single color black outline, chunky 16-bit pixel art, "
        "grimy dark fantasy, isolated figure only, no ground patch, no base, no shadow on the floor, no text, no weapon, nothing in the hands")
EXTRA = {"outline": "single color black outline", "shading": "medium shading", "detail": "medium detail", "view": "low top-down", "direction": "south",
         "no_background": True, "isometric": True}

# ---- Hoelle ----
A["hoelle_imp"] = dict(
    saat=16701, setting="hoelle",
    zweck="Hoelle-Fan 1: kleiner roter Imp (Bestand zuschauer_b zeigt einen Imp mit Fahne, hier als eigene Figur)",
    prompt=("a tiny chubby red imp demon spectator, bright red skin, two short curved black horns, big pointy ears, small bat wings folded on the back, "
            "a thin tail with a heart-shaped tip, a big toothy mischievous grin, glowing yellow eyes, a ragged dark scarf around the neck. " + STIL))

A["hoelle_golem"] = dict(
    saat=16702, setting="hoelle",
    zweck="Hoelle-Fan 2: kleiner Lavabrocken-Golem",
    prompt=("a tiny chubby lava rock golem spectator, body made of round black basalt boulders with glowing orange lava cracks, a big round boulder head with two glowing yellow eyes "
            "and a wide stony grin with a few chipped teeth, small stubby rock arms, tiny glowing embers on the shoulders. " + STIL))
A["hoelle_schaedel"] = dict(
    saat=16703, setting="hoelle",
    zweck="Hoelle-Fan 3: Skelett mit brennendem Schaedel",
    prompt=("a tiny chubby skeleton spectator, bone white ribcage and stubby bone arms and legs, the head is a big grinning skull engulfed in orange and yellow flames, "
            "a small tattered black cloth tied around the waist. " + STIL))
A["hoelle_teufelin"] = dict(
    saat=16704, setting="hoelle",
    zweck="Hoelle-Fan 4: Succubus-Teufelin, violett, mit Schwanz und Fluegeln",
    prompt=("a tiny chubby she-demon spectator, purple skin, two small curved pink horns, long messy black ponytail, small purple bat wings on the back, "
            "a thin tail with a spade tip, a black and magenta ragged crop top and short pants, a cheeky confident smile with a small fang, glowing pink eyes. " + STIL))
A["hoelle_hund"] = dict(
    saat=16705, setting="hoelle",
    zweck="Hoelle-Fan 5: Hoellenhund-Welpe, sitzt aufrecht und schaut zum Feld",
    prompt=("a tiny chubby hellhound puppy spectator sitting upright on its hind legs like a dog begging, charcoal black fur with glowing orange cracks along the body, "
            "a big round head with floppy burning ears, big glowing yellow eyes, a pink tongue hanging out of a happy open mouth with small fangs, a spiked leather collar, "
            "a short wagging tail with a flame tip. Full body pixel art character, cute chibi proportions: a very big head that is one third of the whole body height, "
            "facing the viewer (south), front paws held in front of the chest, clean single color black outline, chunky 16-bit pixel art, grimy dark fantasy, "
            "isolated figure only, no ground patch, no base, no shadow on the floor, no text, nothing in the paws"))

STIL_HIMMEL = STIL.replace("grimy dark fantasy", "bright heavenly fantasy, white marble and gold")
STIL_ORBITAL = STIL.replace("grimy dark fantasy", "grimy dark sci-fi space station")
STIL_FROST = STIL.replace("grimy dark fantasy", "frozen arctic fantasy")


def fan(name, saat, setting, zweck, motiv, stil):
    A[name] = dict(saat=saat, setting=setting, zweck=zweck, prompt=motiv + " " + stil)


# ---- Himmel ----
fan("himmel_putto", 16711, "himmel", "Himmel-Fan 1: Putto mit Heiligenschein",
    "a tiny chubby cherub spectator, rosy cheeks, curly golden hair, a glowing golden halo floating above the head, small white feathered wings, a white toga with gold trim, a big happy smile.", STIL_HIMMEL)
fan("himmel_chorengel", 16712, "himmel", "Himmel-Fan 2: Chorengel mit grossen Fluegeln",
    "a tiny chubby choir angel spectator, long wavy blond hair, a golden halo above the head, large white feathered wings spread slightly, a long white robe with a gold sash, a serene kind smile.", STIL_HIMMEL)
fan("himmel_wolkenschaf", 16713, "himmel", "Himmel-Fan 3: Wolkenschaf",
    "a tiny chubby cloud sheep spectator standing upright on two stubby legs, a body of fluffy white and pale pink cloud wool, a round cute face with big sparkling eyes, tiny golden horns, a small gold bell on a ribbon.", STIL_HIMMEL)
fan("himmel_sonnenwisp", 16714, "himmel", "Himmel-Fan 4: kleiner Sonnengeist",
    "a tiny chubby sun spirit spectator, a round glowing golden body like a little sun with short stubby arms and legs, soft rays around the head, a smiling face with big eyes, a halo of light.", STIL_HIMMEL)

# ---- Orbital ----
fan("orbital_alien", 16721, "orbital", "Orbital-Fan 1: kleiner grauer Alien",
    "a tiny chubby grey-green alien spectator, an oversized bald head with huge glossy black almond eyes, a small slit mouth, thin little arms, a worn dark jumpsuit with a glowing cyan stripe.", STIL_ORBITAL)
fan("orbital_droide", 16722, "orbital", "Orbital-Fan 2: Wartungsdroide",
    "a tiny chubby maintenance robot spectator, a boxy dented steel body with yellow hazard stripes, a round head with one big glowing cyan lens eye, a little antenna, stubby hose arms and short wheeled legs.", STIL_ORBITAL)
fan("orbital_astronaut", 16723, "orbital", "Orbital-Fan 3: Raumanzug-Techniker",
    "a tiny chubby space station worker spectator, a scuffed orange spacesuit with a big round glass helmet showing a cheerful human face, a small oxygen tank on the back, grey boots and gloves.", STIL_ORBITAL)
fan("orbital_tentakel", 16724, "orbital", "Orbital-Fan 4: einaugiger Tentakel-Alien",
    "a tiny chubby one-eyed tentacle alien spectator, a round purple body with one big glowing green eye, two short tentacle arms and two stubby tentacle legs, small suction cups, a wide goofy mouth.", STIL_ORBITAL)

# ---- Frostpass ----
fan("frost_yeti", 16731, "frost", "Frostpass-Fan 1: Yeti-Baby",
    "a tiny chubby baby yeti spectator, shaggy white and pale blue fur, a little blue face with big dark eyes and small fangs, big furry hands and feet, a tiny knitted red hat.", STIL_FROST)
fan("frost_schneemann", 16732, "frost", "Frostpass-Fan 2: Schneemann",
    "a tiny chubby snowman spectator, three stacked round snowballs, coal eyes, a carrot nose, a crooked wide smile made of pebbles, a striped scarf, twig arms, a battered old top hat.", STIL_FROST)
fan("frost_eisfee", 16733, "frost", "Frostpass-Fan 3: Eisfee",
    "a tiny chubby frost fairy spectator, pale blue skin, icy white hair in a pointed shape, transparent crystal ice wings, a dress of white and light blue frost, cheeky smile, glittering snowflakes around.", STIL_FROST)
fan("frost_pinguin", 16734, "frost", "Frostpass-Fan 4: Pinguin",
    "a tiny chubby penguin spectator standing upright, black back and white belly, an orange beak and orange feet, small flippers, a tiny blue knitted scarf, a scar over one eye.", STIL_FROST)


ANIM = {
    "jubel": ("cheering wildly: both arms thrown up over the head with fists clenched, jumping up and down on the spot with a small hop, wings flapping, "
              "mouth wide open shouting, then landing and repeating"),
    "buhen": ("booing angrily: leaning forward, both thumbs pointing down, shaking the head, stamping one foot, mouth open shouting, then repeating"),
    "mitfiebern": ("nervously watching: hands clenched at the chest, shifting weight from foot to foot, biting the lip, flinching, then repeating"),
}


def protokoll():
    return json.load(open(PROTOKOLL)) if os.path.exists(PROTOKOLL) else {}


def schreibe(p):
    os.makedirs(os.path.dirname(PROTOKOLL), exist_ok=True)
    json.dump(p, open(PROTOKOLL, "w"), indent=1, ensure_ascii=False)


def einmal(method, pfad, body=None, timeout=300):
    kopf = {"Content-Type": "application/json", "Authorization": "Bearer platzhalter"}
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


def b64(im):
    buf = io.BytesIO(); im.save(buf, "PNG")
    return {"type": "base64", "base64": base64.b64encode(buf.getvalue()).decode(), "format": "png"}


def verbraucht(p):
    return sum((e.get("generationen") or 0) for e in p.values())


def pruefe(p, name):
    if name in p:
        print(f"{name}: steht schon im Protokoll ({p[name].get('status')}), uebersprungen"); return False
    if verbraucht(p) >= OBERGRENZE:
        sys.exit(f"STOPP: {verbraucht(p):.1f} von {OBERGRENZE} Generationen verbraucht. Pflicht-Halt, melden.")
    return True


def stand(name):
    a = A[name]; p = protokoll()
    if not pruefe(p, name): return
    os.makedirs(ROH, exist_ok=True)
    vorher = guthaben()
    body = {"description": a["prompt"], "image_size": {"width": 80, "height": 80}, "seed": a["saat"]}; body.update(EXTRA)
    e = {"endpunkt": "/v2/create-image-pixflux", "extra": EXTRA, "prompt": a["prompt"], "saat": a["saat"], "zweck": a["zweck"], "gen": [80, 80],
         "datum": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), "gen_vorher": round(vorher, 3), "status": "POST gesendet"}
    p[name] = e; schreibe(p)   # vor dem POST: ein Abbruch fuehrt nie zu einem zweiten POST
    try:
        r = einmal("POST", "/create-image-pixflux", body)
        im = bild_aus(r["image"]); usage = r.get("usage")
    except Exception as ex:
        e["status"] = f"FEHLER: {ex}"; schreibe(p); sys.exit(f"{name}: {ex}")
    im.save(os.path.join(ROH, f"{name}.png"), "PNG")
    nachher = guthaben(); gen = (usage or {}).get("generations")
    if gen is None: gen = round(vorher - nachher, 3)
    e.update(status="ok", usage=usage, generationen=gen, gen_nachher=round(nachher, 3), dateien=[f"{name}.png"])
    schreibe(p)
    print(f"{name}: ok, {gen} Generationen (Konto {vorher:.2f} -> {nachher:.2f}), gesamt {verbraucht(p):.2f}")


def anim(name, art):
    a = A[name]; schluessel = f"{name}__{art}"; p = protokoll()
    if not pruefe(p, schluessel): return
    start = Image.open(os.path.join(ROH, f"{name}.png")).convert("RGBA")
    vorher = guthaben()
    body = {"first_frame": b64(start), "description": ANIM[art], "frame_count": 8, "seed": a["saat"], "no_background": True,
            "enhance_prompt": False, "view": "low top-down", "direction": "south",
            "subject_description": a["prompt"].split(". Full body")[0][:300],
            "initial_pose": "standing upright facing the viewer with arms hanging relaxed at the sides"}
    e = {"endpunkt": "/v2/animate-pixminimax", "beschreibung": ANIM[art], "saat": a["saat"], "frame_count": 8, "zweck": f"{a['zweck']} / {art}",
         "datum": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), "gen_vorher": round(vorher, 3), "status": "POST gesendet"}
    p[schluessel] = e; schreibe(p)
    try:
        r = einmal("POST", "/animate-pixminimax", body)
        jid = r["background_job_id"]; e["job"] = jid; schreibe(p)
        for _ in range(120):
            time.sleep(4)
            j = einmal("GET", f"/background-jobs/{jid}", timeout=60)
            if j.get("status") == "completed": break
            if j.get("status") in ("failed", "error"): raise RuntimeError(f"Job {j.get('status')}: {str(j)[:400]}")
        else:
            raise RuntimeError("Zeitueberschreitung beim Warten auf den Job")
        lr = j["last_response"]; frames = [bild_aus(i) for i in lr["images"]]; usage = j.get("usage") or lr.get("usage")
    except Exception as ex:
        e["status"] = f"FEHLER: {ex}"; schreibe(p); sys.exit(f"{schluessel}: {ex}")
    os.makedirs(ROH, exist_ok=True)
    dateien = []
    for i, f in enumerate(frames):
        d = f"{name}__{art}-{i:02d}.png"; f.save(os.path.join(ROH, d), "PNG"); dateien.append(d)
    nachher = guthaben(); gen = (usage or {}).get("generations")
    if gen is None: gen = round(vorher - nachher, 3)
    e.update(status="ok", usage=usage, generationen=gen, gen_nachher=round(nachher, 3), dateien=dateien, bilder=len(frames))
    schreibe(p)
    print(f"{schluessel}: ok, {len(frames)} Bilder, {gen} Generationen (Konto {vorher:.2f} -> {nachher:.2f}), gesamt {verbraucht(p):.2f}")


def gleich(a, b):
    return list(a.getdata()) == list(b.getdata())


# Bodenschatten, den pixflux/pixminimax trotz "no shadow" einbacken (nur Farben, nur unterer Bildrand), werden beim Bauen entfernt
SCHATTEN = {
    "hoelle_hund": ({(116, 113, 122), (94, 88, 103), (74, 69, 84)}, 64),
    "himmel_sonnenwisp": ({(190, 156, 129)}, 62),
    "hoelle_schaedel": ({(31, 15, 35), (33, 18, 36), (37, 19, 39), (35, 18, 32)}, 66),
}


def ohne_schatten(name, im):
    if name not in SCHATTEN: return im
    farben, ab = SCHATTEN[name]; im = im.copy(); px = im.load()
    for y in range(ab, im.height):
        for x in range(im.width):
            if px[x, y][3] and px[x, y][:3] in farben: px[x, y] = (0, 0, 0, 0)
    return im


def bauen(name):
    """Kontaktstreifen, GIF und bereinigte Einzelbilder (aufeinanderfolgende Gleiche weg) nach /mnt/project-files/fans/<name>/."""
    p = protokoll(); d = os.path.join(AUSGABE, name); os.makedirs(d, exist_ok=True)
    stehend = ohne_schatten(name, Image.open(os.path.join(ROH, f"{name}.png")).convert("RGBA")); stehend.save(os.path.join(d, f"{name}-stand.png"))
    for art in ANIM:
        e = p.get(f"{name}__{art}")
        if not e or e.get("status") != "ok": continue
        fr = [ohne_schatten(name, Image.open(os.path.join(ROH, f)).convert("RGBA")) for f in e["dateien"]]
        sauber = [fr[0]]
        for f in fr[1:]:
            if not gleich(f, sauber[-1]): sauber.append(f)
        w, h = sauber[0].size
        streifen = Image.new("RGBA", (w * len(sauber), h), (0, 0, 0, 0))
        for i, f in enumerate(sauber):
            f.save(os.path.join(d, f"{name}-{art}-{i:02d}.png")); streifen.paste(f, (i * w, 0))
        streifen.save(os.path.join(d, f"{name}-{art}-streifen.png"))
        gif = []
        for f in sauber:
            bg = Image.new("RGBA", (w, h), (58, 26, 22, 255)); bg.alpha_composite(f)
            gif.append(bg.resize((w * 4, h * 4), Image.NEAREST).convert("P", palette=Image.ADAPTIVE))
        gif[0].save(os.path.join(d, f"{name}-{art}.gif"), save_all=True, append_images=gif[1:], duration=110, loop=0)
        print(f"{name}/{art}: {len(fr)} Bilder roh, {len(sauber)} nach Bereinigung -> {d}")


if __name__ == "__main__":
    k = sys.argv[1] if len(sys.argv) > 1 else "liste"
    if k == "guthaben": print(guthaben())
    elif k == "summe": print(f"verbraucht laut Protokoll: {verbraucht(protokoll()):.2f} von {OBERGRENZE}; Konto {guthaben():.3f}")
    elif k == "liste":
        p = protokoll()
        for n, a in A.items(): print(f"{n:14s} {'ok' if n in p else '--'}  {a['zweck']}")
    elif k == "stand": stand(sys.argv[2])
    elif k == "anim": anim(sys.argv[2], sys.argv[3])
    elif k == "bauen": bauen(sys.argv[2])
