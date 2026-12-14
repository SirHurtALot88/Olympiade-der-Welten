#!/usr/bin/env python3
"""Zeitfahren: Start-/Ziel-Tor, Zwischenzeit-Tafel und Zentrum (Wahrzeichen) ohne Sockel, isometrisch (14.12.).

    flock /tmp/pixellab-bestell.lock python3 -I scripts/pixellab-zeitfahren-tor-tafel-zentrum-14-12.py bestelle <name>
    python3 -I scripts/pixellab-zeitfahren-tor-tafel-zentrum-14-12.py guthaben | summe | liste

Je Name genau EIN POST (create-image-pixflux, 1 Generation je Bild bis 92 px Hoehe, sonst 2), nie eine Wiederholung: ein Name im Protokoll wird nie ein
zweites Mal bestellt, eine Neubestellung heisst eine neue Namensendung (z. B. f_tor2) und wird hier von Hand eingetragen. Eigene Obergrenze 40 Generationen
(Auftrag 14.12.), Haltepunkte: erst Probe f_tor, dann je Gebiet nach Freigabe. Lehren aus docs/design/zeitfahren-requisiten-14-12.md: pixflux statt pixen, isometric=true,
view low top-down, ein Gegenstand je Bild, nur positive Beschreibung, Stil "grimy, dark fantasy, gritty". Rohbilder data/generated/zeitfahren-tor-roh/,
Protokoll data/generated/zeitfahren-tor-bestellung.json, Nachbereitung scripts/baue-zeitfahren-tor-tafel-zentrum.py. Keine Figuren, keine Animationen.
"""
import base64, io, json, os, sys, time, urllib.error, urllib.request
from PIL import Image

WURZEL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
API = "https://api.pixellab.ai/v2"
ROH = os.path.join(WURZEL, "data", "generated", "zeitfahren-tor-roh")
PROTOKOLL = os.path.join(WURZEL, "data", "generated", "zeitfahren-tor-bestellung.json")
OBERGRENZE = 40.0
A = {}

GRIMY = ("grimy, dark fantasy, gritty, chunky 16-bit pixel art, soft dithered shading, isometric view, a single isolated object cut out on a fully "
         "transparent background, natural free standing silhouette with a ragged irregular bottom edge, no text, no characters")
EXTRA = {"outline": "single color black outline", "detail": "highly detailed", "view": "low top-down", "no_background": True, "isometric": True}
GROESSE = {"tor": (128, 96), "tafel": (64, 96), "zentrum": (128, 128)}
GEBIET = {
    "f": "dark fantasy frozen glacier pass, pale blue, white and slate grey, cold blue light",
    "w": "dark fantasy desert of bleached bones and ruins, warm gold, ochre and terracotta, turquoise accents",
    "m": "dark fantasy undead swamp forest, murky green and deep purple, glowing green mist",
    "h": "dark fantasy hellish volcano, black basalt, glowing orange lava veins, ash and embers",
}
TEXT = {
    "f_tor": "a tall frost covered stone archway gate, two thick stone pillars joined by a heavy arched top, a wide blue and white checkered start and finish banner hanging across the top, "
             "glowing blue crystal lanterns on the pillars and hanging icicles, the pillar feet end in rough uneven rock, wide enough for runners to pass through",
}
# f_tor kam frontal und flach (wie ein Pappaufsteller). f_tor2: um 45 Grad gedreht, Seitenflaechen der Pfeiler sichtbar, mehr Einzelheiten (Koordinator 14.12.)
TEXT["f_tor2"] = ("a tall frost covered stone archway gate turned 45 degrees and seen diagonally from a corner, two thick cracked stone pillars with both side faces visible, "
                  "a heavy arched top beam with a blue and white checkered start and finish banner hanging below it, thick ice crusts and long icicles, "
                  "a burning iron lantern with blue flame on one pillar, snow drifting softly around the pillar feet, wide enough for runners to pass through")
# Tafel und Zentrum Frostpass: gleich von Anfang an um 45 Grad gedreht bzw. schraeg von oben, mit Einzelheiten (Koordinator 14.12.)
TEXT["f_tafel"] = ("a frost covered stone timing tablet standing on two thick posts, turned 45 degrees and seen diagonally with its side face visible, "
                   "a glowing blue rune clock dial in the middle of the slab, cracked stone, ice crusts and icicles on top, a small burning lantern with blue flame beside it")
TEXT["f_zentrum"] = ("a towering frozen mountain peak landmark, jagged slate grey cliffs with thick snow and ice crusts, a ring of glowing blue ice crystals crowning the summit, "
                     "frozen waterfalls of glowing blue ice running down its sides, a cave mouth at the foot, seen diagonally from above")
# f_zentrum kam auf einem eckigen Felsblock (Diorama-Sockel). f_zentrum2: Berg mit auslaufenden Vorbergen und unregelmaessigem Fuss, kein Wuerfel (Versuch 2 von 2)
TEXT["f_zentrum2"] = ("a lone towering frozen mountain with a steep snowy peak, gentle snow covered foothills spreading out at its base and fading into the snow, "
                      "a ring of glowing blue ice crystals on the summit, frozen glowing blue waterfalls running down its sides, jagged slate grey rock ridges")
# Wuestenpfad (gleiche Regeln: 45 Grad gedreht, Einzelheiten, Fuss im Boden)
TEXT["w_tor"] = ("a tall weathered sandstone archway gate turned 45 degrees and seen diagonally from a corner, two thick cracked carved sandstone pillars with both side faces visible, "
                 "a heavy arched top beam with a turquoise cloth banner hanging below it and bleached skulls as ornaments, a burning iron brazier with orange flame on a pillar, "
                 "sand drifting softly around the pillar feet, wide enough for runners to pass through")
TEXT["w_tafel"] = ("a weathered sandstone timing tablet standing on two thick posts, turned 45 degrees and seen diagonally with its side face visible, "
                   "a glowing turquoise glyph clock dial in the middle of the slab, cracked stone, bleached bones and a torn turquoise cloth, a small burning lantern beside it")
TEXT["w_zentrum"] = ("a huge ancient sandstone pyramid with a giant carved stone pharaoh head at one side, ruined broken pillars, weathered blocks and cracks, "
                     "rising straight out of rolling sand dunes with its base buried in drifting sand, seen diagonally from above")
# Moorwald
TEXT["m_tor"] = ("a tall gnarled dead wood and mossy stone archway gate turned 45 degrees and seen diagonally from a corner, two thick twisted trunk pillars with both side faces visible, "
                 "a heavy arched top beam with a purple cloth banner hanging below it, glowing green lanterns hanging from it, thick moss and hanging vines, "
                 "roots spreading softly into the mud around the pillar feet, wide enough for runners to pass through")
TEXT["m_tafel"] = ("a mossy stone timing tablet standing on two gnarled wooden posts, turned 45 degrees and seen diagonally with its side face visible, "
                   "a glowing green rune clock dial in the middle of the slab, cracked stone, hanging vines and small glowing mushrooms, a small hanging green lantern beside it")
TEXT["m_zentrum"] = ("a gigantic ancient gnarled swamp tree with a huge twisted trunk and a glowing orange hollow in it, thick roots spreading out and sinking into the mud, "
                     "hanging moss and glowing green lanterns on its branches, seen diagonally from above")
# m_tor kam frontal mit gerader Schnittkante, m_zentrum mit blauer flacher Krone und "Karotten"-Hoehle: je Versuch 2 (Koordinator 14.12.)
TEXT["m_tor2"] = ("a tall mossy stone archway gate turned 45 degrees and seen diagonally from a corner, two thick cracked mossy stone pillars wrapped in twisted tree roots with both side faces visible, "
                  "the roots spreading out and sinking into the mud at the pillar feet, a heavy arched top beam of gnarled roots with a purple cloth banner hanging below it, "
                  "glowing green lanterns, hanging vines, wide enough for runners to pass through")
TEXT["m_zentrum2"] = ("a gigantic gnarled ancient swamp tree with a dark twisted mossy trunk, a drooping canopy of dark murky green and purple leaves with long hanging vines and moss, "
                      "a deep hollow in the trunk glowing toxic green, huge roots sinking into the black mud, seen diagonally from above")
# m_zentrum2: Giftglut-Hoehle sass am Fuss und fiel mit dem Schnitt weg; Versuch 2 von 2: Hoehle hoch in der Stammmitte, tuerhoch
TEXT["m_zentrum3"] = ("a gigantic gnarled ancient swamp tree with a dark twisted mossy trunk, a large door sized hollow in the middle of the front of the trunk glowing toxic green from inside, "
                      "a drooping canopy of dark murky green and purple leaves with long hanging vines and moss, huge roots sinking into the black mud, seen diagonally from above")
# Hoellenschlund
TEXT["h_tor"] = ("a tall black basalt archway gate turned 45 degrees and seen diagonally from a corner, two thick cracked basalt pillars with both side faces visible and glowing orange lava cracks, "
                 "a heavy arched top beam with a tattered red banner and horned skull ornaments, hanging iron chains and drifting embers, rough broken rocks and ash heaped around the pillar feet, "
                 "wide enough for runners to pass through")
TEXT["h_tafel"] = ("a cracked black basalt timing tablet standing on two thick basalt posts, turned 45 degrees and seen diagonally with its side face visible, "
                   "a glowing orange rune clock dial in the middle of the slab, lava glowing in its cracks, a horned skull on top and a small burning iron brazier beside it")
TEXT["h_zentrum"] = ("a lone towering black basalt volcano landmark with a smoking crater and glowing embers at the summit, glowing orange lava rivers running down its jagged sides, "
                     "ash covered foothills spreading out and fading into the ground at its base, seen diagonally from above")
# h_zentrum wirkte wie ein Vorhang (lange Lavastreifen) und trug einen grauen Rauchklumpen; Versuch 2 von 2: massiger Kegel, zerklueftete Flanken, kurze Rinnen, kein Rauch
TEXT["h_zentrum2"] = ("a massive squat cone shaped black basalt volcano with rugged jagged cracked basalt cliffs on its flanks, a few short glowing orange lava channels, "
                      "a wide glowing orange lava crater at the top, big broken boulders around its base, no smoke, no clouds, seen diagonally from above")
GROESSE["zentrum"] = (160, 160)
SAAT = {"f_tor": 9600 + 301, "f_tor2": 9600 + 411, "f_tafel": 9600 + 421, "f_zentrum": 9600 + 431, "f_zentrum2": 9600 + 441, "w_tor": 9700 + 451, "w_tafel": 9700 + 461, "w_zentrum": 9700 + 471, "m_tor": 9800 + 481, "m_tafel": 9800 + 491, "m_zentrum": 9800 + 501, "m_tor2": 9800 + 511, "m_zentrum2": 9800 + 521, "m_zentrum3": 9800 + 531, "h_tor": 9500 + 541, "h_tafel": 9500 + 551, "h_zentrum": 9500 + 561, "h_zentrum2": 9500 + 571}
ZWECK = {"tor": "Start-/Ziel-Tor", "tafel": "Zwischenzeit-Tafel", "zentrum": "Zentrum (Wahrzeichen)"}


def eintragen(name, text, saat=None, **extra):
    k, art = name.split("_", 1)
    art = art.rstrip("0123456789")
    e = dict(EXTRA); e.update(extra)
    A[name] = dict(gen=GROESSE[art], prompt=text + ", " + GRIMY + ", " + GEBIET[k], saat=saat or SAAT[name], zweck=ZWECK[art] + " Iso ohne Sockel", extra=e)


for _n, _t in TEXT.items():
    eintragen(_n, _t)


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
    body = {"description": a["prompt"], "image_size": {"width": w, "height": h}, "seed": a["saat"]}
    body.update(a["extra"])
    e = {"endpunkt": "/v2/create-image-pixflux", "extra": a["extra"], "prompt": a["prompt"], "saat": a["saat"], "zweck": a["zweck"], "gen": [w, h],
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
    elif k == "summe":
        print(f"verbraucht laut Protokoll: {verbraucht(protokoll()):.2f} von {OBERGRENZE}; Konto {guthaben():.3f}")
    elif k == "liste":
        p = protokoll()
        for n, a in A.items(): print(f"{n:12s} {'ok' if n in p else '--'}  {a['zweck']}")
    elif k == "bestelle":
        bestelle(sys.argv[2])
