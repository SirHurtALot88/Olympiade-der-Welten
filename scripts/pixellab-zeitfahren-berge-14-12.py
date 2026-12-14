#!/usr/bin/env python3
"""Zeitfahren-Berge (14.12.): Kulissen fuer echte Berge der Rundfahrt (Bergwertungs-Bogen, Gipfelmarke, Felsnadeln) je Gebiet.

    flock /tmp/pixellab-bestell.lock python3 -I scripts/pixellab-zeitfahren-berge-14-12.py bestelle <name>
    python3 -I scripts/pixellab-zeitfahren-berge-14-12.py guthaben | summe | liste

Je Name genau EIN POST (create-image-pixen, 1 Generation), keine Wiederholung (ein Name im Protokoll wird nie ein zweites Mal bestellt; eine Neubestellung
heisst eine neue Namensendung, z. B. f_gipfel2, von Hand). Obergrenze 60 Generationen. Der Netzwerk-Proxy setzt den Schluessel (Platzhalter-Header).
Keine Figuren, keine Animationen: nur Requisiten. Rohbilder data/generated/zeitfahren-berge-roh/, Protokoll data/generated/zeitfahren-berge-bestellung.json.
Nachbereiten (Zuschnitt, Normieren): scripts/baue-zeitfahren-berge.py
"""
import base64, io, json, os, sys, time, urllib.error, urllib.request
from PIL import Image

WURZEL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
API = "https://api.pixellab.ai/v2"
ROH = os.path.join(WURZEL, "data", "generated", "zeitfahren-berge-roh")
PROTOKOLL = os.path.join(WURZEL, "data", "generated", "zeitfahren-berge-bestellung.json")
OBERGRENZE, SCHRANKE = 60.0, 58.0
A = {}


def pixen(name, gen, prompt, saat, zweck, **extra):
    e = {"outline": "single color black outline", "detail": "highly detailed", "view": "low top-down", "no_background": True}
    e.update(extra)
    A[name] = dict(gen=gen, prompt=prompt, saat=saat, zweck=zweck, extra={k: v for k, v in e.items() if v is not None})


def gebiet(p, stil, bogen, gipfel, fels, saat0):
    STILP = ("isometric pixel art game prop, chunky 16-bit pixel art, " + stil + ", grimy, soft dithered shading, small sprite on transparent background, "
             "no text, no letters, no characters, no people, nothing else around it, no ground scene")
    pixen(p + "_bergwertung", (96, 96), bogen + ", a banner arch spanning a mountain pass road with a pennant for the king of the mountain prize, wide enough for runners to pass through, " + STILP, saat0 + 1, "Bergwertungs-Bogen am Gipfel")
    pixen(p + "_gipfel", (64, 96), gipfel + ", a summit marker standing at the top of a mountain, " + STILP, saat0 + 2, "Gipfelmarke")
    pixen(p + "_fels2", (96, 96), fels + ", a cluster of tall jagged rock spires and boulders standing on a small plain square slab of natural ground, no road, no path, no asphalt, no markings, " + STILP, saat0 + 3, "Felsnadeln am Hang (zweite Fassung ohne Strasse)")


gebiet("h", "dark fantasy hellish volcano, black basalt, glowing orange lava veins, ash and embers",
       "two tall black basalt pillars with glowing lava cracks joined by a beam with a tattered red banner and skull ornaments",
       "a tall black basalt stone pole with a tattered red flag and a small glowing ember bowl and a pile of rocks at its foot",
       "black basalt spires with glowing orange cracks and a few skulls", 9400)
gebiet("f", "dark fantasy frozen glacier pass, pale blue, white and slate grey, cold blue light",
       "two tall frost covered stone pillars joined by a wooden beam with a blue banner and hanging icicles",
       "a snow capped stone cairn with a pole and a small blue flag, ice crystals at its foot",
       "tall pale blue ice and slate grey rock spires with snow caps", 9410)
gebiet("w", "dark fantasy desert of bleached bones and ruins, warm gold, ochre and terracotta, hot sunlight with turquoise accents",
       "two tall carved sandstone pillars joined by a heavy beam with a turquoise cloth banner",
       "a sandstone cairn with a wooden pole and a torn turquoise flag, bleached bones at its foot",
       "tall golden and terracotta sandstone rock spires and mesas with bleached bones", 9420)
gebiet("m", "dark fantasy undead swamp forest, murky green and deep purple, glowing green mist",
       "two tall mossy dead tree trunks joined by a beam with a purple banner and hanging lanterns",
       "a mossy stone cairn with a crooked wooden pole and a small purple flag, glowing mushrooms at its foot",
       "tall dark mossy rock spires with twisted roots and glowing green fungus", 9430)

# w_gipfel hatte Berge im Hintergrund und Knochen daneben: zweite Fassung nur mit der Marke
pixen("w_gipfel2", (64, 96), "a sandstone cairn with a wooden pole and a torn turquoise flag on a small plain square sandstone slab, a summit marker standing at the top of a mountain, isometric pixel art game prop, chunky 16-bit pixel art, dark fantasy desert, warm gold, ochre and terracotta, grimy, soft dithered shading, small sprite on transparent background, no mountains in the background, no distant scenery, no bones around it, no text, no letters, no characters, no people, nothing else around it", 9425, "Gipfelmarke Wuestenpfad, zweite Fassung (ohne Hintergrund)")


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
    if verbraucht(p) >= SCHRANKE:
        sys.exit(f"STOPP: {verbraucht(p):.1f} Generationen verbraucht, Schranke {SCHRANKE}. Melden.")
    os.makedirs(ROH, exist_ok=True)
    vorher = guthaben()
    w, h = a["gen"]
    body = {"description": a["prompt"], "image_size": {"width": w, "height": h}, "seed": a["saat"]}
    body.update(a["extra"])
    e = {"endpunkt": "/v2/create-image-pixen", "prompt": a["prompt"], "saat": a["saat"], "zweck": a["zweck"], "gen": [w, h],
         "datum": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), "gen_vorher": round(vorher, 3), "status": "POST gesendet"}
    p[name] = e; schreibe(p)  # vor dem POST: ein Abbruch darf nie zu einem zweiten POST fuehren
    try:
        r = einmal("POST", "/create-image-pixen", body)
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
        print(f"verbraucht laut Protokoll: {verbraucht(protokoll()):.2f} von {OBERGRENZE} (Schranke {SCHRANKE}); Konto {guthaben():.3f}")
    elif k == "liste":
        p = protokoll()
        for n, a in A.items(): print(f"{n:16s} {'ok' if n in p else '--'}  {a['zweck']}")
    elif k == "bestelle":
        bestelle(sys.argv[2])
