#!/usr/bin/env python3
"""Takeshi Probe Torwaechter (19.12.): O07 Wächter am Tor (Requisit, keine Animation).

    flock /tmp/pixellab-bestell.lock python3 -I scripts/pixellab-takeshi-waechter-19-12.py bestelle <name>
    python3 -I scripts/pixellab-takeshi-waechter-19-12.py summe | liste | guthaben

Je Name genau EIN POST, nie eine Wiederholung (ein Name im Protokoll wird nie ein zweites Mal bestellt; Neubestellung = neue Namensendung von Hand).
HARTES LIMIT: hoechstens 5 Generationen in dieser Probe (19.12.), danach Pflicht-Halt. Bildgroesse nach echter Groesse (ca. 40 px je Meter, Spiel zeichnet Requisiten x1,6). create-image-pixflux (Iso, freigestellt).
Rohbilder data/generated/takeshi-waechter-roh/, Protokoll data/generated/takeshi-waechter-bestellung.json. Der Netzwerk-Proxy setzt den Schluessel (Platzhalter-Header). Keine Figuren, keine Animationen.
"""
import base64, io, json, os, sys, time, urllib.error, urllib.request
from PIL import Image

WURZEL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
API = "https://api.pixellab.ai/v2"
ROH = os.path.join(WURZEL, "data", "generated", "takeshi-waechter-roh")
PROTOKOLL = os.path.join(WURZEL, "data", "generated", "takeshi-waechter-bestellung.json")
OBERGRENZE = 5.0   # Probe Torwaechter 19.12.: hoechstens 5 Generationen
A = {}

STIL = ("grimy, dark fantasy, gritty, chunky 16-bit pixel art, soft shading, isometric view, a single isolated object cut out on a fully transparent background, "
        "natural free standing silhouette with a ragged irregular bottom edge, no floor, no ground plate, no base, no text, no characters")
EXTRA = {"outline": "single color black outline", "detail": "highly detailed", "view": "low top-down", "no_background": True, "isometric": True}

A["t_waechter"] = dict(
    endpunkt="/create-image-pixflux", gen=(96, 128), saat=19701, zweck="O07 Torwaechter: stehender gepanzerter Wachposten mit Hellebarde neben einem Steinpfosten mit Sanduhr, ca. 2,2 m",
    prompt=("a single big burly armored gate guard troll standing upright, heavy dented iron helmet and breastplate, holding a long halberd, a small stone post beside him with a large hourglass on top, "
            "seen diagonally from a corner, " + STIL),
    extra=EXTRA)

A["t_waechter2"] = dict(
    endpunkt="/create-image-pixflux", gen=(96, 128), saat=19702, zweck="O07 Torwaechter, zweiter Versuch ohne Bodenplatte und ohne Pfosten (Sanduhr wird im Spiel gezeichnet)",
    prompt=("a single big burly armored gate guard troll standing upright holding a long halberd, heavy dented iron helmet and breastplate, full body, the boots stand directly on nothing, "
            "no stone tile, no floor tile, no platform, no pedestal, no grass, no post, " + STIL),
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
