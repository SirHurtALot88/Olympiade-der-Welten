#!/usr/bin/env python3
"""Gebaeude-Stadt (21.12.): je Gebaeude und Stufe ein freigestelltes Iso-Bild, damit die Gebaeude-Seite unten eine kleine Stadt zeigt.

    flock /tmp/pixellab-bestell.lock python3 -I scripts/pixellab-gebaeude-stadt-21-12.py bestelle <gebaeude>_<stufe>
    flock /tmp/pixellab-bestell.lock python3 -I scripts/pixellab-gebaeude-stadt-21-12.py gebaeude <gebaeude>   (alle 5 Stufen, je Stufe ein POST)
    python3 -I scripts/pixellab-gebaeude-stadt-21-12.py summe | liste | guthaben

Je Name genau EIN POST, nie eine Wiederholung (ein Name im Protokoll wird nie ein zweites Mal bestellt; Neubestellung = neue Namensendung von Hand).
Probe (5 Gen., training_center_1 bis _5) und Serie zusammen: HARTES LIMIT 55 Generationen laut Protokoll (PM-Ok 21.12.). Bildgroesse waechst mit der Stufe
(ca. 40 px je Meter). create-image-pixflux (Iso, freigestellt, ohne Sockel). Rohbilder data/generated/gebaeude-stadt-roh/,
Protokoll data/generated/gebaeude-stadt-bestellung.json. Der Netzwerk-Proxy setzt den Schluessel (Platzhalter-Header). Keine Figuren, keine Animationen.
"""
import base64, io, json, os, sys, time, urllib.error, urllib.request
from PIL import Image

WURZEL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
API = "https://api.pixellab.ai/v2"
ROH = os.path.join(WURZEL, "data", "generated", "gebaeude-stadt-roh")
PROTOKOLL = os.path.join(WURZEL, "data", "generated", "gebaeude-stadt-bestellung.json")
OBERGRENZE = 55.0   # PM-Ok 21.12.: Probe 5 + Serie, insgesamt hoechstens 55 Generationen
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


# Stufe 3 der Probe sah wie ein Wohnhaus aus: Neubestellung mit Hallentor und Hantel-Schild (PM-Ok 21.12.)
A["training_center_3b"] = dict(
    endpunkt="/create-image-pixflux", gen=GROESSE[3], saat=21103,
    zweck="Gebaeude-Stadt Trainingszentrum Stufe 3, zweiter Versuch (Hallentor, Hantel-Schild)",
    prompt=("a wide solid brick and steel training hall, two storeys high, a big arched hall gate at the front, a huge dumbbell shaped sign above the gate, "
            "large windows showing weight racks inside, a flat roof with a team banner and a small chimney, " + STIL), extra=EXTRA)

SERIE = {
    "recovery_center": [
        "a tiny wooden recovery hut with a green medical cross sign, a hammock and a small wooden bench, a bucket of water beside it",
        "a small white plaster clinic with a green door and a green cross sign, a round wooden hot tub with steam next to the wall",
        "a two storey sanatorium with a green tiled roof, a covered porch with deck chairs, a small steaming hot spring pool at the side, a green cross sign",
        "a large modern rehabilitation clinic with a glass front wing, a heated outdoor pool with steam, wheelchair ramps, a green cross on a tall sign, a rooftop garden",
        "a grand spa and rehabilitation palace with a big glass atrium, a domed roof with green copper tiles, a steaming hot spring fountain at the entrance, banners and a large green cross emblem on the tower",
    ],
    "scouting_office": [
        "a tiny wooden scout hut with a brass telescope on a tripod on the porch and a cork pin board with maps",
        "a small stone office with a little round tower on one corner holding a spyglass, a map table visible in the window, a pair of binoculars shaped signboard",
        "a two storey scouting office with a wooden observation tower, a rooftop antenna, big maps in the windows and a binoculars shaped signboard",
        "a large scouting office building with a tall observation tower, two satellite dishes, a glass front showing maps and screens, a searchlight",
        "a huge scouting headquarters with a very tall observation tower, a rotating radar dish, a glowing glass globe on the roof, searchlight beams, flags and a big binoculars emblem",
    ],
    "analytics_room": [
        "a tiny concrete shed with one glowing monitor in the window, a short antenna mast and a few cables",
        "a small concrete control room with a satellite dish on the roof, a row of small blinking lights and one big window with a screen",
        "a two storey control centre with large screens visible through big windows, a radar dish on the roof, a thin antenna mast",
        "a large operations centre with several satellite dishes, a glass front full of glowing screens and graphs, a tall mast with red lights",
        "a grand mission control complex with a large radar array, a glowing blue holographic globe floating above the roof, tall antenna towers, curved glass front full of screens",
    ],
    "fan_shop": [
        "a tiny wooden market stall with a striped red and white awning, a few scarves and small jerseys hanging on a line",
        "a small fan shop with a striped awning, a display window with jerseys and little flags, a hanging sign shaped like a scarf",
        "a two storey merchandise store with big windows full of jerseys and banners, colourful bunting, a giant foam finger on the roof",
        "a big fan megastore with a large glass front, a giant scarf banner over the entrance, a mascot statue at the door, glowing neon sign without letters",
        "an enormous fan palace with a huge golden mascot statue on the roof, rows of banners and flags, colourful bunting, a giant trophy shaped sign, grand entrance",
    ],
    "academy": [
        "a tiny old schoolhouse hut with a small bell hanging on a wooden post and a chalkboard leaning at the wall",
        "a small brick schoolhouse with a little bell tower, arched windows and wooden double doors",
        "a two storey school building with a clock tower, stone entrance steps, a slate roof and tall windows",
        "a large academy with two wings, a clock tower and a round library dome, a flag on the tower, ivy on the walls",
        "a grand university palace with a very tall clock tower, a golden dome, stone columns at the entrance, rich banners and a golden globe on top",
    ],
    "specialist_wing": [
        "a small round roofed workshop shed with mixed training gear outside: an anvil, a balance beam, a chess board on a table",
        "a small hall with four differently coloured doors, red green blue and yellow, and a small weathervane",
        "a hexagonal hall with four coloured annexes, a red gym, a green obstacle course, a blue laboratory with a glass dome, a yellow stage with curtains",
        "a larger pavilion with four colourful wings, red green blue and yellow, around a central tower, flags on each wing",
        "a grand four wing pavilion around a big central glass dome, one red wing with a weights roof, one green wing with an obstacle course, one blue wing with a lab dome, one yellow wing with a stage, golden roof trim and banners",
    ],
    "marketing_center": [
        "a tiny wooden kiosk office with a megaphone on the roof and a poster board leaning at the wall",
        "a small office with a billboard on the roof, two loudspeakers, a colourful poster window",
        "a two storey advertising agency with a large billboard on the roof, spotlights, a long banner on the facade",
        "a large media building with a big glowing LED billboard screen, a camera crane on the side, rows of banners and loudspeakers",
        "a grand media tower with a huge glowing billboard, searchlight beams, a small blimp airship moored on the roof, banners and a golden megaphone emblem",
    ],
}
for gid, texte in SERIE.items():
    for s_, t in enumerate(texte, 1):
        w, h = GROESSE[s_]
        A[f"{gid}_{s_}"] = dict(
            endpunkt="/create-image-pixflux", gen=(w, h), saat=21100 + s_ + 10 * (list(SERIE).index(gid) + 1),
            zweck=f"Gebaeude-Stadt {gid} Stufe {s_}", prompt=t + ", " + STIL, extra=EXTRA)

# Nachbestellungen nach der Sichtung 21.12.: specialist_wing_3 kam als aufgeschnittener Innenraum, fan_shop_4 mit Schriftzug
A["specialist_wing_3b"] = dict(
    endpunkt="/create-image-pixflux", gen=GROESSE[3], saat=21153,
    zweck="Gebaeude-Stadt Spezialtrakt Stufe 3, zweiter Versuch (Aussenansicht, geschlossene Waende)",
    prompt=("the closed outside of a hexagonal training hall with solid walls and a roof, four coloured annexes attached to its sides, a red gym annex, a green annex with an obstacle course on the roof, "
            "a blue annex with a glass lab dome, a yellow annex with a stage canopy, exterior view only, no interior visible, " + STIL), extra=EXTRA)
A["fan_shop_4b"] = dict(
    endpunkt="/create-image-pixflux", gen=GROESSE[4], saat=21144,
    zweck="Gebaeude-Stadt Fanartikel Stufe 4, zweiter Versuch (ohne Schriftzug)",
    prompt=("a big fan megastore with a large glass front, a giant striped scarf banner over the entrance, a mascot statue at the door, a plain glowing neon sign with no letters, "
            "jerseys and flags in the windows, " + STIL), extra=EXTRA)

A["specialist_wing_3c"] = dict(
    endpunkt="/create-image-pixflux", gen=GROESSE[3], saat=21163,
    zweck="Gebaeude-Stadt Spezialtrakt Stufe 3, dritter Versuch (Vorbild Stufe 4: Dach in vier Farben)",
    prompt=("a medium sized pavilion building with a solid roof divided into four coloured sections, red green blue and yellow, a central small tower with a flag, "
            "windows and a double door on the walls, intact closed walls, " + STIL), extra=EXTRA)

A["stadion"] = dict(
    endpunkt="/create-image-pixflux", gen=(320, 256), saat=21199,
    zweck="Gebaeude-Stadt Stadion als Mittelpunkt der Stadt",
    prompt=("a huge football stadium, oval bowl with tall double tier stands in team colours, four tall floodlight towers, rows of flags on the rim, "
            "a glimpse of the green pitch inside, a big arched main gate with banners, grand and colourful, " + STIL), extra=EXTRA)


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
    elif k == "gebaeude":
        for st in range(1, 6): bestelle(f"{sys.argv[2]}_{st}")
