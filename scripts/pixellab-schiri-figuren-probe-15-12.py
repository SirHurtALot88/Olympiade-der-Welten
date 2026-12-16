#!/usr/bin/env python3
"""Schiedsrichter-FIGUREN, Probe 15.12. (Chris: "1-2 Schiris generieren, nach der Vorlage fuer die Schiedsrichterbilder").

    flock /tmp/pixellab-bestell.lock python3 -I scripts/pixellab-schiri-figuren-probe-15-12.py bestelle <brando|okto>
    python3 -I scripts/pixellab-schiri-figuren-probe-15-12.py summe | liste | guthaben

Vorlage: Bestands-Schiri public/sprites/figuren/__schiri (80x80 Chibi, grosser Kopf, 'low top-down', Streifenhemd, Armbinde, Pfeife) und die zehn Schiri-Portraets
public/portraits/schiedsrichter/ (docs/design/schiedsrichter-figuren-12-12.md). Der kanonische Weg (create-character-pro, 10 Generationen je Standfigur, 8 Richtungen) ueberschreitet
das Probe-Limit; die Probe zeigt deshalb nur die Sued-Standfigur ueber /create-image-pixflux (80x80, freigestellt, ohne Sockel, 1 Generation). Je Name genau EIN POST, nie wiederholt.
HARTES LIMIT: 3 Generationen (Koordinator 15.12.), dann Pflicht-Halt und PM-Sichtung. Keine Animationen, nichts im Spiel verdrahtet.
Ausgabe /mnt/project-files/schiri-probe/<name>.png, Protokoll data/generated/schiri-figuren-probe-bestellung.json. Der Netzwerk-Proxy setzt den Schluessel (Platzhalter-Header).
"""
import base64, io, json, os, sys, time, urllib.error, urllib.request
from PIL import Image

WURZEL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
API = "https://api.pixellab.ai/v2"
AUSGABE = "/mnt/project-files/schiri-probe"
PROTOKOLL = os.path.join(WURZEL, "data", "generated", "schiri-figuren-probe-bestellung.json")
OBERGRENZE = 3.0

STIL = ("Full body pixel art character, cute chibi proportions: a very big head that is one third of the whole body height, short stubby legs, small hands, standing upright facing the viewer (south), arms relaxed, "
        "feet shoulder-width apart, clean single color black outline, same look as a small 2D RPG sports official sprite")
EXTRA = {"outline": "single color black outline", "shading": "medium shading", "detail": "medium detail", "view": "low top-down", "direction": "south", "no_background": True}

A = {
    "brando": dict(saat=15501, zweck="Brando Bizeps (Mensch, Showman), Sued-Standfigur nach Portrait brando-bizeps.png",
        prompt=("Referee, a sports official of race Human. A very muscular shirtless adult man with short slicked-back dark hair, a square chiseled jaw and a confident grin. "
                "Bare broad chest and huge arms. He wears only a black and white striped armband on his upper arm, a silver whistle on a black cord around his neck, "
                "black trousers with a black belt and black sneakers. One hand holds up a yellow card. No hat, no weapon, no armour, no cape. " + STIL)),
    "brando2": dict(saat=15503, zweck="Brando Bizeps, zweiter Versuch: Chibi-Proportionen wie der Bestands-Schiri (brando war zu realistisch gestreckt)",
        prompt=("Referee, a sports official of race Human. A very muscular shirtless adult man with short slicked-back dark hair, a square chiseled jaw and a confident grin. "
                "Bare broad chest and thick arms. He wears only a black and white striped armband on his upper arm, a shiny silver whistle on a black cord around his neck, "
                "black trousers with a black belt and black sneakers. One hand holds up a yellow card. No hat, no weapon, no armour, no cape. " + STIL)),
    "okto": dict(saat=15502, zweck="Okto Binde (Halbriese, blind), Sued-Standfigur nach Portrait okto-binde.png",
        prompt=("Referee, a sports official of race Half-giant. A huge broad bald adult man with pale blue-grey skin, a lumpy head and stubbled jaw. "
                "A wide white cloth blindfold is wrapped around his head over BOTH eyes. He wears a short-sleeved referee shirt with bold vertical black and white stripes, "
                "a yellow armband with three black dots on the upper arm, a tin whistle on a cord around his neck, black trousers and black boots. "
                "No hat, no weapon, no armour, no cape. " + STIL)),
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


def verbraucht(p):
    return sum((e.get("generationen") or 0) for e in p.values())


def bestelle(name):
    a = A[name]
    p = protokoll()
    if name in p:
        print(f"{name}: steht schon im Protokoll ({p[name].get('status')}), uebersprungen"); return
    if verbraucht(p) >= OBERGRENZE:
        sys.exit(f"STOPP: {verbraucht(p):.1f} von {OBERGRENZE} Generationen verbraucht. Pflicht-Halt, melden.")
    os.makedirs(AUSGABE, exist_ok=True)
    vorher = guthaben()
    body = {"description": a["prompt"], "image_size": {"width": 80, "height": 80}, "seed": a["saat"]}
    body.update(EXTRA)
    e = {"endpunkt": "/v2/create-image-pixflux", "extra": EXTRA, "prompt": a["prompt"], "saat": a["saat"], "zweck": a["zweck"], "gen": [80, 80],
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
    im.save(os.path.join(AUSGABE, d), "PNG")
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
        for n, a in A.items(): print(f"{n:8s} {'ok' if n in p else '--'}  {a['zweck']}")
    elif k == "bestelle": bestelle(sys.argv[2])
