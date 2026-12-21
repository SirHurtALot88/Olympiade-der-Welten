#!/usr/bin/env python3
"""Gebaeude-Stadt (21.12.): je Gebaeude und Stufe ein freigestelltes Iso-Bild, damit die Gebaeude-Seite unten eine kleine Stadt zeigt.

    flock /tmp/pixellab-bestell.lock python3 -I scripts/pixellab-gebaeude-stadt-21-12.py bestelle <gebaeude>_<stufe>
    python3 -I scripts/pixellab-gebaeude-stadt-21-12.py summe | liste | guthaben

Je Name genau EIN POST, nie eine Wiederholung (ein Name im Protokoll wird nie ein zweites Mal bestellt; Neubestellung = neue Namensendung von Hand).
Probe: HARTES LIMIT 5 Generationen (nur training_center_1 bis _5), danach Pflicht-Halt und PM-Sichtung. Bildgroesse waechst mit der Stufe
(ca. 40 px je Meter). create-image-pixflux (Iso, freigestellt, ohne Sockel). Rohbilder data/generated/gebaeude-stadt-roh/,
Protokoll data/generated/gebaeude-stadt-bestellung.json. Der Netzwerk-Proxy setzt den Schluessel (Platzhalter-Header). Keine Figuren, keine Animationen.
"""
import base64, io, json, os, sys, time, urllib.error, urllib.request
from PIL import Image

WURZEL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
API = "https://api.pixellab.ai/v2"
ROH = os.path.join(WURZEL, "data", "generated", "gebaeude-stadt-roh")
PROTOKOLL = os.path.join(WURZEL, "data", "generated", "gebaeude-stadt-bestellung.json")
OBERGRENZE = 5.0   # Probe 21.12.: hoechstens 5 Generationen
A = {}

STIL = ("16-bit pixel art, black outline, soft shading, warm lit, isometric view seen diagonally from a corner, "
        "a single isolated building cut out on a fully transparent background, free standing silhouette, "
        "no ground plate, no base, no pavement slab, no landscaping, no text, no characters")
EXTRA = {"outline": "single color black outline", "detail": "highly detailed", "view": "low top-down", "no_background": True, "isometric": True}

# Groesse je Stufe: das Gebaeude waechst auch im Bild (ca. 40 px je Meter, Spiel zeichnet x1,5 bis x2)
GROESSE = {1: (96, 96), 2: (112, 112), 3: (128, 128), 4: (160, 144), 5: (192, 160)}

TRAINING = {
    1: "a tiny rickety wooden training shed with a sagging tin roof, one hanging punching bag and a rack of old dumbbells next to the door, a hand painted wooden sign board without letters",
    2: "a small brick gym hall with a flat roof, a metal roll-up door, two small windows, a stack of weight plates by the wall and a small flag on the roof",
    3: "a solid two storey training hall made of brick and wood with large windows, a gabled slate roof, a covered side porch with a wooden training dummy and a banner above the entrance",
    4: "a large modern training complex, a wide hall with a glass front, a second wing with a running track on the roof, two tall floodlight masts, team banners and a trophy shelf visible through the windows",
    5: "a grand champion training campus, a huge glass domed main hall with golden roof trim, two side wings, a tall tower with a big flag, floodlight masts, a golden statue of an athlete on top of the entrance, rich colourful banners",
}
for s, t in TRAINING.items():
    w, h = GROESSE[s]
    A[f"training_center_{s}"] = dict(
        endpunkt="/create-image-pixflux", gen=(w, h), saat=21100 + s,
        zweck=f"Gebaeude-Stadt Trainingszentrum Stufe {s}",
        prompt=t + ", " + STIL, extra=EXTRA)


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
        for n, a in A.items(): print(f"{n:20s} {'ok' if n in p else '--'}  {a['zweck']}")
    elif k == "bestelle": bestelle(sys.argv[2])
