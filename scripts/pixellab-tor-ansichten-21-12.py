#!/usr/bin/env python3
"""Zeitfahren: weitere Iso-Ansichten des Moorwald-Tors (21.12.), Probe: frontal (Pfostenachse waagerecht im Bild) und von der Seite (Achse senkrecht im Bild).

    flock /tmp/pixellab-bestell.lock python3 -B -I scripts/pixellab-tor-ansichten-21-12.py bestelle <name>
    python3 -B -I scripts/pixellab-tor-ansichten-21-12.py guthaben | summe | liste

Je Name genau EIN POST (create-image-pixflux), nie eine Wiederholung (Protokoll vor dem POST). Eigene Obergrenze 5 Generationen (Auftrag 21.12.), dann Halt und melden.
Hintergrund: die vorhandene Ansicht tor_8 hat die Achse schraeg (26,6 Grad); der Setzer (arena-engine/61-09, zfHTorWahl) schert sie auf jede Wegrichtung, braucht
aber fuer Wege, die im Bild waagerecht laufen, eine Seitenansicht, und fuer senkrechte Wege eine Frontalansicht. Rohbilder data/generated/zeitfahren-tor-ansichten-roh/.
"""
import base64, io, json, os, sys, time, urllib.error, urllib.request
from PIL import Image

WURZEL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
API = "https://api.pixellab.ai/v2"
ROH = os.path.join(WURZEL, "data", "generated", "zeitfahren-tor-ansichten-roh")
PROTOKOLL = os.path.join(WURZEL, "data", "generated", "zeitfahren-tor-ansichten-bestellung.json")
OBERGRENZE = 5.0

GRIMY = ("grimy, dark fantasy, gritty, chunky 16-bit pixel art, soft dithered shading, isometric view, a single isolated object cut out on a fully "
         "transparent background, natural free standing silhouette with a ragged irregular bottom edge, no text, no characters")
MOOR = "dark fantasy undead swamp forest, murky green and deep purple, glowing green mist"
BASIS = ("two thick twisted living tree trunk pillars with cracked mossy stone caps and a glowing green gem lantern on each, joined by a long straight heavy wooden top beam, "
         "a purple cloth banner hanging below the beam, thick moss and hanging vines, roots spreading softly into the mud around the pillar feet")
A = {
    "m_tor_front": dict(gen=(384, 256), direction="south", saat=9800 + 11,
        text="a very wide gnarled swamp archway gate seen straight from the front, facing the viewer, symmetric, the two pillars stand far apart at the left and right edge with a huge open gap between them, " + BASIS),
    "m_tor_seite": dict(gen=(256, 320), direction="east", saat=9800 + 12,
        text="a gnarled swamp archway gate seen exactly from its side, turned so that the two pillars stand one behind the other, the near pillar low in the picture and the far pillar higher up, "
             "the long wooden beam runs from the near pillar up and away to the far pillar, " + BASIS),
}
EXTRA = {"outline": "single color black outline", "detail": "highly detailed", "view": "low top-down", "no_background": True, "isometric": True}


def protokoll():
    return json.load(open(PROTOKOLL)) if os.path.exists(PROTOKOLL) else {}


def schreibe(p):
    os.makedirs(os.path.dirname(PROTOKOLL), exist_ok=True)
    json.dump(p, open(PROTOKOLL, "w"), indent=1, ensure_ascii=False)


def einmal(method, pfad, body=None, timeout=300):
    kopf = {"Content-Type": "application/json", "Authorization": "Bearer platzhalter"}   # der Netzwerk-Proxy setzt den echten Schluessel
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
    if verbraucht(p) >= OBERGRENZE - 2:
        sys.exit(f"STOPP: {verbraucht(p):.1f} Generationen verbraucht, Obergrenze {OBERGRENZE}. Melden.")
    os.makedirs(ROH, exist_ok=True)
    vorher = guthaben()
    w, h = a["gen"]
    prompt = a["text"] + ", " + GRIMY + ", " + MOOR
    body = {"description": prompt, "image_size": {"width": w, "height": h}, "seed": a["saat"], "direction": a["direction"]}
    body.update(EXTRA)
    e = {"endpunkt": "/v2/create-image-pixflux", "prompt": prompt, "saat": a["saat"], "richtung": a["direction"], "gen": [w, h],
         "datum": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), "gen_vorher": round(vorher, 3), "status": "POST gesendet"}
    p[name] = e; schreibe(p)   # vor dem POST: ein Abbruch darf nie zu einem zweiten POST fuehren
    try:
        r = einmal("POST", "/create-image-pixflux", body)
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
        for n in A: print(f"{n:14s} {'ok' if n in p else '--'}")
    elif k == "bestelle": bestelle(sys.argv[2])
