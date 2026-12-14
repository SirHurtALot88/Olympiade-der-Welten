#!/usr/bin/env python3
"""Strecken-Assets Probe Frostpass (14.12.): breites Start-/Ziel-Tor und Belag-Streifen (gebaut wird mit scripts/baue-strecken-assets-probe.py).

    flock /tmp/pixellab-bestell.lock python3 -I scripts/pixellab-strecken-assets-probe-14-12.py bestelle <name>
    python3 -I scripts/pixellab-strecken-assets-probe-14-12.py summe | liste | guthaben

Je Name genau EIN POST, nie eine Wiederholung (ein Name im Protokoll wird nie ein zweites Mal bestellt; Neubestellung = neue Namensendung von Hand).
Limit: Probe Frostpass 5 Generationen (Chris 14.12.), Gesamtlimit des Threads 12 (Koordinator). Tor: create-image-pixflux (Iso, freigestellt). Belaege sind nicht freigegeben. Rohbilder data/generated/strecken-assets-probe-roh/,
Protokoll data/generated/strecken-assets-probe-bestellung.json. Der Netzwerk-Proxy setzt den Schluessel (Platzhalter-Header). Keine Figuren, keine Animationen.
"""
import base64, io, json, os, sys, time, urllib.error, urllib.request
from PIL import Image

WURZEL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
API = "https://api.pixellab.ai/v2"
ROH = os.path.join(WURZEL, "data", "generated", "strecken-assets-probe-roh")
PROTOKOLL = os.path.join(WURZEL, "data", "generated", "strecken-assets-probe-bestellung.json")
OBERGRENZE = 12.0   # Probe 5 (14.12.), Koordinator-Freigabe weiterer Tore: Gesamtlimit des Threads 12
A = {}

STIL_ISO = ("grimy, dark fantasy, gritty, chunky 16-bit pixel art, soft shading, isometric view, a single isolated object cut out on a fully transparent background, "
            "natural free standing silhouette with a ragged irregular bottom edge, no text, no characters, frozen glacier pass, pale blue, white and slate grey, cold blue light")
A["f_tor_breit"] = dict(
    endpunkt="/create-image-pixflux", gen=(320, 300), saat=14201, zweck="breites Start-/Ziel-Tor Frostpass (6 Spuren), Bauskript schneidet Pfeiler + Mittelstueck",
    prompt=("a very wide frost covered stone gate turned 45 degrees and seen diagonally from a corner, two massive cracked stone pillars far apart with both side faces visible, "
            "joined by one long straight heavy stone beam, a long plain pale blue cloth banner hanging evenly under the whole beam, the same thickness all along, "
            "thick snow and ice crusts and short icicles on the beam, a burning iron lantern with blue flame on each pillar, snow drifting softly around the pillar feet, "
            "an open wide passage between the pillars, the gate is much wider than the runners, " + STIL_ISO),
    extra={"outline": "single color black outline", "detail": "highly detailed", "view": "low top-down", "no_background": True, "isometric": True})
TOR_HOCH = ("very tall slender pillars and a very high open passage under the beam, the whole gate is tall and imposing, "
            "the passage is about one and a half times as high as a normal doorway, ")


def tor(k, gebiet_stil, text, saat):
    A[k + "_tor_breit"] = dict(
        endpunkt="/create-image-pixflux", gen=(320, 400), saat=saat, zweck="breites Start-/Ziel-Tor 1,4x hoch (6 Spuren), Bauskript schneidet Pfeiler + Mittelstueck",
        prompt=text + ", " + TOR_HOCH + "grimy, dark fantasy, gritty, chunky 16-bit pixel art, soft shading, isometric view, a single isolated object cut out on a fully transparent background, "
               "natural free standing silhouette with a ragged irregular bottom edge, no text, no characters, " + gebiet_stil,
        extra={"outline": "single color black outline", "detail": "highly detailed", "view": "low top-down", "no_background": True, "isometric": True})


# Frostpass nachbestellt: das erste Tor (f_tor_breit) war niedrig (Durchfahrt ca. 120 px), jetzt mit dem hohen Prompt (Ziel 165 px) wie die anderen
tor("f2", "frozen glacier pass, pale blue, white and slate grey, cold blue light",
    "a very wide frost covered stone gate turned 45 degrees and seen diagonally from a corner, two massive cracked stone pillars far apart with both side faces visible, "
    "joined by one long straight heavy stone beam, a long plain pale blue cloth banner hanging evenly under the whole beam, the same thickness all along, "
    "thick snow and ice crusts and short icicles on the beam, a burning iron lantern with blue flame on each pillar, snow drifting softly around the pillar feet, "
    "an open wide passage between the pillars, the gate is much wider than the runners", 14304)

# f2_tor_breit: Balken komplett hinter dem Tuch versteckt (nur Wand aus Tuch), deshalb Versuch 2 von 2 fuer Frostpass: kurzes schmales Tuch, schwerer Steinbalken sichtbar
tor("f3", "frozen glacier pass, pale blue, white and slate grey, cold blue light",
    "a very wide frost covered stone gate turned 45 degrees and seen diagonally from a corner, two massive cracked stone pillars far apart with both side faces visible, "
    "joined by one very long straight heavy thick stone beam with a snow covered top, the whole long stone beam clearly visible from end to end, "
    "a small short narrow pale blue cloth banner hanging from the middle of the beam, covering only a small part of the beam, "
    "short icicles on the beam, a burning iron lantern with blue flame on each pillar, snow drifting softly around the pillar feet, "
    "an open wide passage between the pillars, the gate is much wider than the runners", 14305)

tor("w", "dark fantasy desert of bleached bones and ruins, warm gold, ochre and terracotta, turquoise accents",
    "a very wide weathered sandstone gate turned 45 degrees and seen diagonally from a corner, two massive cracked carved sandstone pillars far apart with both side faces visible, "
    "joined by one long straight heavy sandstone beam, a long plain turquoise cloth banner hanging evenly under the whole beam, the same thickness all along, "
    "bleached skulls on the beam, a burning iron brazier with orange flame at the foot of each pillar, sand drifting softly around the pillar feet, "
    "an open wide passage between the pillars, the gate is much wider than the runners", 14301)
tor("m", "dark fantasy undead swamp forest, murky green and deep purple, glowing green mist",
    "a very wide mossy stone gate turned 45 degrees and seen diagonally from a corner, two massive cracked mossy stone pillars wrapped in twisted tree roots far apart with both side faces visible, "
    "joined by one long straight heavy gnarled beam of mossy stone and roots, a long plain purple cloth banner hanging evenly under the whole beam, the same thickness all along, "
    "glowing green lanterns on each pillar, roots sinking softly into the mud around the pillar feet, "
    "an open wide passage between the pillars, the gate is much wider than the runners", 14302)
tor("h", "dark fantasy hellish volcano, black basalt, glowing orange lava veins, ash and embers",
    "a very wide black basalt gate turned 45 degrees and seen diagonally from a corner, two massive cracked basalt pillars with glowing orange lava cracks far apart with both side faces visible, "
    "joined by one long straight heavy basalt beam, a long plain tattered red cloth banner hanging evenly under the whole beam, the same thickness all along, "
    "horned skull ornaments, a burning iron brazier at the foot of each pillar, rough broken rocks and ash heaped around the pillar feet, "
    "an open wide passage between the pillars, the gate is much wider than the runners", 14303)

# Beispiel Belaege: in der Probe (14.12.) mit "road" als Asphalt, Wegkreuz und Autos gescheitert und vom Koordinator nicht freigegeben, daher nicht mehr bestellbar
# (Protokoll behaelt die vier Bestellungen f_b_*, sie zaehlen zu den 5 Generationen der Probe).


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
