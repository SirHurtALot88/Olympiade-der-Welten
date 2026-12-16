#!/usr/bin/env python3
"""I-Spy-Assets (16.12.): Raetsel-Pool und drei neue Huellen, Iso, freigestellt (Chris 16.12.: alle Assets bauen, Probe vor Masse).

    flock /tmp/pixellab-bestell.lock python3 -I scripts/pixellab-ispy-assets-16-12.py bestelle <name>
    python3 -I scripts/pixellab-ispy-assets-16-12.py summe | liste | guthaben

Je Name genau EIN POST, nie eine Wiederholung (ein Name im Protokoll wird nie ein zweites Mal bestellt; Neubestellung = neue Namensendung von Hand).
HARTES LIMIT: Probe max. 5 Generationen, danach Pflicht-Halt bis der Koordinator sichtet. Aufruf je Name einzeln, keine Schleife.
Bildgroesse nach echter Groesse (ca. 40 px je Meter, Spiel zeichnet Requisiten x1,6). create-image-pixflux (Iso, freigestellt).
Rohbilder data/generated/ispy-assets-roh/, Protokoll data/generated/ispy-assets-bestellung.json. Der Netzwerk-Proxy setzt den Schluessel (Platzhalter-Header). Keine Figuren, keine Animationen.
"""
import base64, io, json, os, sys, time, urllib.error, urllib.request
from PIL import Image

WURZEL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
API = "https://api.pixellab.ai/v2"
ROH = os.path.join(WURZEL, "data", "generated", "ispy-assets-roh")
PROTOKOLL = os.path.join(WURZEL, "data", "generated", "ispy-assets-bestellung.json")
OBERGRENZE = 5.0   # Probe: max. 5 Generationen, danach Pflicht-Halt
A = {}

STIL = ("grimy, dark fantasy with a hint of sci-fi, chunky 16-bit pixel art, soft shading, isometric view, a single isolated object cut out on a fully transparent background, "
        "natural free standing silhouette with a ragged irregular bottom edge, no floor, no ground plate, no base, no text, no characters")
EXTRA = {"outline": "single color black outline", "detail": "highly detailed", "view": "low top-down", "no_background": True, "isometric": True}

# ---- Probe (max. 5): je Spielweise ein Typ plus ein Huellen-Teil ----
A["p_sternenuhr"] = dict(
    endpunkt="/create-image-pixflux", gen=(176, 192), saat=16601, zweck="Sternenuhr (Typ 11, Spielweise A): grosses Raetsel mit zwei Plaetzen, Lese-Pult und Raederwerk",
    prompt=("an astronomical star clock puzzle machine: a large vertical bronze ring with engraved constellation marks and a glowing blue star in its centre, "
            "mounted on a round stone pedestal, with a small reading lectern with an open star chart on one side and a large brass gear wheel with a hand crank on the other side, "
            "faint blue glowing runes, seen diagonally from a corner, " + STIL),
    extra=EXTRA)
A["p_torkammer"] = dict(
    endpunkt="/create-image-pixflux", gen=(192, 192), saat=16602, zweck="Tor-Kammer (Typ 6, Spielweise B): massives Holz-Eisen-Tor zum Auframmen oder Aufschliessen",
    prompt=("a heavy closed wooden gate with thick iron bands, a big iron lock plate and a keyhole in the middle, set into a short thick stone wall segment, "
            "the gate leaf is scratched and dented, seen diagonally from a corner, running from the lower left to the upper right, "
            "both the long front face and the short end face of the wall are visible, " + STIL),
    extra=EXTRA)
A["p_hinweiswand"] = dict(
    endpunkt="/create-image-pixflux", gen=(192, 160), saat=16603, zweck="Hinweiswand mit Tresor (Typ 9, Spielweise C): Korkwand mit Zetteln und roten Faeden, kleiner Tresor daneben",
    prompt=("a detective clue board: a tall wooden frame wall with many pinned paper notes, photos and red strings between pins, "
            "and a small squat iron safe with a round dial standing next to it, "
            "seen diagonally from a corner, running from the lower left to the upper right, both the long front face and the short end face visible, " + STIL),
    extra=EXTRA)
A["p_gewoelbe"] = dict(
    endpunkt="/create-image-pixflux", gen=(192, 160), saat=16604, zweck="Huelle Gewoelbekeller (neu): Wandstueck mit Rundbogen, Fackel und Fass-Nische",
    prompt=("a straight section of a dark cellar vault wall made of grey stone blocks with two deep round arch niches, a lit wall torch between them and a stack of barrels in one niche, "
            "seen diagonally from a corner, running from the lower left to the upper right, both the long front face and the short end face visible, " + STIL),
    extra=EXTRA)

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


def verbraucht(p):
    return sum((e.get("generationen") or 0) for e in p.values())


def bestelle(name):
    a = A[name]
    p = protokoll()
    if name in p:
        print(f"{name}: steht schon im Protokoll ({p[name].get('status')}), uebersprungen"); return
    if verbraucht(p) >= OBERGRENZE:
        sys.exit(f"STOPP: {verbraucht(p):.1f} von {OBERGRENZE} Generationen verbraucht. Pflicht-Halt, melden.")
    os.makedirs(ROH, exist_ok=True)
    vorher = guthaben()
    w, h = a["gen"]
    body = {"description": a["prompt"], "image_size": {"width": w, "height": h}, "seed": a["saat"]}
    body.update(a["extra"])
    e = {"endpunkt": "/v2" + a["endpunkt"], "extra": a["extra"], "prompt": a["prompt"], "saat": a["saat"], "zweck": a["zweck"], "gen": [w, h],
         "datum": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), "gen_vorher": round(vorher, 3), "status": "POST gesendet"}
    p[name] = e; schreibe(p)   # vor dem POST: ein Abbruch darf nie zu einem zweiten POST fuehren
    try:
        r = einmal("POST", a["endpunkt"], body)
        im = bild_aus(r["image"]); usage = r.get("usage")
    except Exception as ex:
        e["status"] = f"FEHLER: {ex}"
        try: e["gen_nachher"] = round(guthaben(), 3)
        except Exception: pass
        schreibe(p); sys.exit(f"{name}: {ex}")
    d = f"{name}.png"
    im.save(os.path.join(ROH, d), "PNG")
    nachher = guthaben()
    gen = (usage or {}).get("generations")
    if gen is None:
        gen = round(vorher - nachher, 3)
    e.update(status="ok", usage=usage, generationen=gen, gen_nachher=round(nachher, 3), dateien=[d], groesse=list(im.size))
    schreibe(p)
    print(f"{name}: ok, {gen} Generationen (Konto {vorher:.2f} -> {nachher:.2f}), {im.size}, gesamt {verbraucht(p):.2f}")


if __name__ == "__main__":
    k = sys.argv[1] if len(sys.argv) > 1 else "liste"
    if k == "guthaben": print(guthaben())
    elif k == "summe": print(f"verbraucht laut Protokoll: {verbraucht(protokoll()):.2f} von {OBERGRENZE}; Konto {guthaben():.3f}")
    elif k == "liste":
        p = protokoll()
        for n, a in A.items(): print(f"{n:14s} {'ok' if n in p else '--'}  {a['zweck']}")
    elif k == "bestelle": bestelle(sys.argv[2])
