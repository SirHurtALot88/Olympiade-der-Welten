#!/usr/bin/env python3
"""Strecken-Assets Probe Frostpass (14.12.): breites Start-/Ziel-Tor und Belag-Streifen (gebaut wird mit scripts/baue-strecken-assets-probe.py).

    flock /tmp/pixellab-bestell.lock python3 -I scripts/pixellab-strecken-assets-probe-14-12.py bestelle <name>
    python3 -I scripts/pixellab-strecken-assets-probe-14-12.py summe | liste | guthaben

Je Name genau EIN POST, nie eine Wiederholung (ein Name im Protokoll wird nie ein zweites Mal bestellt; Neubestellung = neue Namensendung von Hand).
HARTES Limit 5 Generationen fuer die ganze Probe (Chris 14.12.), danach Pflicht-Halt. Tor: create-image-pixflux (Iso, freigestellt), Belaege:
create-image-pixen (wie die Streckentypen, 384x256, danach in der Mitte als Streifen geschnitten). Rohbilder data/generated/strecken-assets-probe-roh/,
Protokoll data/generated/strecken-assets-probe-bestellung.json. Der Netzwerk-Proxy setzt den Schluessel (Platzhalter-Header). Keine Figuren, keine Animationen.
"""
import base64, io, json, os, sys, time, urllib.error, urllib.request
from PIL import Image

WURZEL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
API = "https://api.pixellab.ai/v2"
ROH = os.path.join(WURZEL, "data", "generated", "strecken-assets-probe-roh")
PROTOKOLL = os.path.join(WURZEL, "data", "generated", "strecken-assets-probe-bestellung.json")
OBERGRENZE = 5.0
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

STIL_BELAG = "beautifully hand painted chunky 16-bit pixel art, dark fantasy frozen glacier pass, pale blue, white and slate grey, cold light, grimy"
RICHTUNG = ("race route ground segment, oblique top-down map view, the racing road runs HORIZONTALLY across the whole picture from the left edge to the right edge, "
            "at both edges the road is horizontal and exactly at the vertical middle of the picture, about 100 pixels wide, a perfectly straight horizontal road, ")
RAND = ", the ground left and right of the road is soft untouched deep snow, no text, no letters, no characters, no people, no creatures, no grid, no tiles, no bricks, "
EXTRA_BELAG = {"outline": "single color black outline", "detail": "highly detailed", "view": "high top-down", "no_background": False}


def belag(name, saat, text, zweck):
    A[name] = dict(endpunkt="/create-image-pixen", gen=(384, 256), saat=saat, zweck=zweck, prompt=RICHTUNG + text + RAND + STIL_BELAG, extra=EXTRA_BELAG)


belag("f_b_geraeumt", 14211, "a freshly cleared path of dark wet slate grey packed frozen earth and flattened grit, smooth and even, with low piled snow banks along both sides", "Belag geraeumter Weg Frostpass")
belag("f_b_schnee", 14212, "a road of deep soft white powder snow with gentle wind drifts, wavy ripples and a few boot tracks, one continuous soft snowy surface", "Belag Schnee Frostpass")
belag("f_b_eis", 14213, "a road of one smooth sheet of glossy blue black ice with fine white scratches, soft frost patches and a few thin hairline cracks, shiny reflections", "Belag Eis Frostpass")

# Die drei ersten Belaege kamen als Asphaltstrasse mit Mittelstrich (Wegkreuz, bei Eis dazu drei Autos): das Wort "road" zieht Strasse und Fahrzeuge. Letzte Generation der
# Probe: Eis als zugefrorener Fluss, ohne Strassenwortlaut (b_bergig3-Lehre: kein "Weg", keine "Kreuzung").
A["f_b_eis2"] = dict(endpunkt="/create-image-pixen", gen=(384, 256), saat=14214, zweck="Belag Eis Frostpass (zweiter Versuch, zugefrorener Fluss)", extra=EXTRA_BELAG,
    prompt=("oblique top-down map view of one single wide frozen river, a long band of one smooth sheet of glossy dark blue black ice, running HORIZONTALLY across the whole picture "
            "from the left edge to the right edge, exactly in the vertical middle of the picture, about 100 pixels wide, perfectly straight, empty ice surface with fine white scratches, "
            "soft pale frost patches and a few thin hairline cracks, the river banks left and right are soft deep white snow with small snow drifts, " + STIL_BELAG))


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
