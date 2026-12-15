#!/usr/bin/env python3
"""Hindernis-Kern Probe (15.12.): Mauer (Takeshi O04), optional Fass (G5) und Pappwand (G6). Gebaut/zugeschnitten wird mit scripts/baue-hindernis-kern-probe.py.

    flock /tmp/pixellab-bestell.lock python3 -I scripts/pixellab-hindernis-kern-probe-15-12.py bestelle <name>
    python3 -I scripts/pixellab-hindernis-kern-probe-15-12.py summe | liste | guthaben

Je Name genau EIN POST, nie eine Wiederholung (ein Name im Protokoll wird nie ein zweites Mal bestellt; Neubestellung = neue Namensendung von Hand).
HARTES LIMIT: Probe 5 Generationen (3 verbraucht), Freigabe Schritt 2 max. 8 weitere (Koordinator 15.12. 13:28), Gesamt 11, dann Pflicht-Halt. Bildgroesse ca. 40 px je Meter (Figur 1,8 m = 119 px, Spiel zeichnet Requisiten x1,6). create-image-pixflux (Iso, freigestellt). Rohbilder
data/generated/hindernis-kern-probe-roh/, Protokoll data/generated/hindernis-kern-probe-bestellung.json. Der Netzwerk-Proxy setzt den Schluessel (Platzhalter-Header).
Keine Figuren, keine Animationen.
"""
import base64, io, json, os, sys, time, urllib.error, urllib.request
from PIL import Image

WURZEL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
API = "https://api.pixellab.ai/v2"
ROH = os.path.join(WURZEL, "data", "generated", "hindernis-kern-probe-roh")
PROTOKOLL = os.path.join(WURZEL, "data", "generated", "hindernis-kern-probe-bestellung.json")
OBERGRENZE = 15.0   # Probe 5 + Schritt 2 (max. 8) + Schritt 3 (max. 4, Koordinator 15.12. 13:31): Gesamt 15
A = {}

STIL = ("grimy, dark fantasy, gritty, chunky 16-bit pixel art, soft shading, isometric view, a single isolated object cut out on a fully transparent background, "
        "natural free standing silhouette with a ragged irregular bottom edge, no text, no characters")
EXTRA = {"outline": "single color black outline", "detail": "highly detailed", "view": "low top-down", "no_background": True, "isometric": True}

A["t_mauer"] = dict(
    endpunkt="/create-image-pixflux", gen=(320, 240), saat=15401, zweck="Takeshi O04 Burgmauer, gerades Stueck, Laufrichtung links oben nach rechts unten",
    prompt=("a long straight grey stone castle wall seen diagonally from a corner, running from the upper left to the lower right, "
            "weathered grey stone bricks, a flat walkway on top with a row of square battlement blocks along the top edge, "
            "both the long front face and the short end face visible, the wall is tall and plain, "
            "small moss patches near the bottom, " + STIL),
    extra=EXTRA)

A["t_fass"] = dict(
    endpunkt="/create-image-pixflux", gen=(160, 160), saat=15402, zweck="G5 Fass-Familie, Sprengfass heil (Zustaende brennt/geplatzt erst nach Freigabe)",
    prompt=("a single squat wooden powder keg barrel standing upright, seen diagonally from above, dark brown planks, thick black iron bands, "
            "a short unlit fuse rope on the lid, a red painted skull mark on the side, " + STIL),
    extra=EXTRA)
A["t_pappwand"] = dict(
    endpunkt="/create-image-pixflux", gen=(320, 240), saat=15403, zweck="G6 Pappwand heil (durchbrechbar), Laufrichtung links oben nach rechts unten",
    prompt=("a tall thin freestanding wall made of beige cardboard panels held up by a rough wooden frame and wooden back supports, seen diagonally from a corner, "
            "running from the upper left to the lower right, a crude painted stone brick pattern on the cardboard, slightly crooked, frayed torn paper edges along the top, "
            "both the long front face and the short end face visible, " + STIL),
    extra=EXTRA)

_BASIS = ("grimy, dark fantasy, gritty, chunky 16-bit pixel art, soft shading, isometric view, a single isolated object cut out on a fully transparent background, "
          "natural free standing silhouette, no text, no characters")
A["t_pappwand2"] = dict(
    endpunkt="/create-image-pixflux", gen=(192, 160), saat=15411, zweck="G6 Pappwand neu, heil, ohne Pfosten (ca. 3 m x 2 m), Laufrichtung links oben nach rechts unten",
    prompt=("one big flat sheet of beige corrugated cardboard standing upright like a stage prop, seen diagonally from a corner, running from the upper left to the lower right, "
            "a crude printed stone brick pattern on its front, thin cardboard thickness visible at the edge, two small wooden triangle braces at its back, "
            "crumpled frayed paper edges along the top, " + _BASIS),
    extra=EXTRA)
A["t_pappwand2_riss"] = dict(
    endpunkt="/create-image-pixflux", gen=(192, 160), saat=15412, zweck="G6 Pappwand Riss-Zustand (durchgebrochen), gleiche Grundform",
    prompt=("one big flat sheet of beige corrugated cardboard standing upright like a stage prop, seen diagonally from a corner, running from the upper left to the lower right, "
            "a crude printed stone brick pattern on its front, a large jagged person sized hole torn through the middle with ripped flaps of paper bent outward, "
            "two small wooden triangle braces at its back, the sheet and the braces are the only things in the picture, the bottom edge of the sheet is a straight line, crumpled frayed paper edges, " + _BASIS),
    extra=EXTRA)
A["t_tor"] = dict(
    endpunkt="/create-image-pixflux", gen=(224, 208), saat=15413, zweck="G4 Tor mit Fallgitter, zu (ca. 3 m breit, 3 m hoch), Laufrichtung links oben nach rechts unten",
    prompt=("a grey stone castle gate arch set in a short stone wall, seen diagonally from a corner, running from the upper left to the lower right, "
            "a heavy black iron portcullis grid closed across the arched opening, weathered grey stone bricks, small moss patches, " + _BASIS),
    extra=EXTRA)
A["t_hebel"] = dict(
    endpunkt="/create-image-pixflux", gen=(80, 80), saat=15414, zweck="G3 Hebel, oben (ca. 1 m hoch)",
    prompt=("a small waist high stone pedestal with a long iron lever handle with a red knob sticking up from a slot in a worn metal plate, seen diagonally from above, " + _BASIS),
    extra=EXTRA)
A["t_seil"] = dict(
    endpunkt="/create-image-pixflux", gen=(96, 160), saat=15415, zweck="G7 Kletterseil, haengend (ca. 2,6 m)",
    prompt=("a thick braided hemp climbing rope with big knots hanging straight down from a sturdy wooden beam bracket, seen diagonally from the front, "
            "the rope end lies coiled on the ground, " + _BASIS),
    extra=EXTRA)

A["t_pappwand3"] = dict(
    endpunkt="/create-image-pixflux", gen=(160, 128), saat=15421, zweck="G6 Pappwand Schritt 3, einzelne freistehende Pappplatte, heil",
    prompt=("a single large flat rectangular panel of beige cardboard with a crude printed grey brick pattern, standing upright and tilted slightly, seen diagonally from a corner, "
            "the thin cardboard edge visible on the side, the bottom edge of the panel is the lowest thing in the picture, nothing below it, " + _BASIS),
    extra=EXTRA)
A["t_pappwand3_riss"] = dict(
    endpunkt="/create-image-pixflux", gen=(160, 128), saat=15422, zweck="G6 Pappwand Schritt 3, Riss-Zustand mit Loch in Figurform",
    prompt=("a single large flat rectangular panel of beige cardboard with a crude printed grey brick pattern, standing upright and tilted slightly, seen diagonally from a corner, "
            "a big ragged hole in the shape of a running person punched clean through the middle so the transparent background shows through the hole, torn paper flaps around the hole, "
            "the bottom edge of the panel is the lowest thing in the picture, nothing below it, " + _BASIS),
    extra=EXTRA)
A["t_seil2"] = dict(
    endpunkt="/create-image-pixflux", gen=(80, 128), saat=15423, zweck="G7 Kletterseil an Mauerkante, ohne Schlaufe",
    prompt=("a thick straight braided hemp rope with evenly spaced knots hanging down the face of a grey stone wall corner, its top end tied to an iron ring on the top edge of the wall, "
            "the lower end is a short frayed tail, a vertical strip of stone wall behind the rope, " + _BASIS),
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
