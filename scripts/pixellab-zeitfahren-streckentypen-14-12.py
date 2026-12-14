#!/usr/bin/env python3
"""Zeitfahren-Streckentypen (14.12.): Wegbelag je Typ (flach, bergig, Kopfstein, Dirt) und Start-/Ziel-Requisiten fuer die Hoellenschlund-Welt.

    flock /tmp/pixellab-bestell.lock python3 -I scripts/pixellab-zeitfahren-streckentypen-14-12.py bestelle <name>
    python3 -I scripts/pixellab-zeitfahren-streckentypen-14-12.py guthaben | summe | liste

Je Name genau EIN POST (create-image-pixen, 1 Generation), keine Wiederholung (ein Name im Protokoll wird nie ein zweites Mal bestellt; eine
Neubestellung heisst eine neue Namensendung, z. B. b_kopf2, von Hand). Obergrenze 40 Generationen. Der Netzwerk-Proxy setzt den Schluessel
(Platzhalter-Header). Keine Figuren, keine Animationen: nur Boden-Streifen und Requisiten (frei bestellbar laut docs/regeln/pixellab.md).
Rohbilder data/generated/zeitfahren-streckentypen-roh/, Protokoll data/generated/zeitfahren-streckentypen-bestellung.json.
Nachbereiten (Zuschnitt, Normieren): scripts/baue-zeitfahren-streckentypen.py
"""
import base64, io, json, os, sys, time, urllib.error, urllib.request
from PIL import Image

WURZEL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
API = "https://api.pixellab.ai/v2"
ROH = os.path.join(WURZEL, "data", "generated", "zeitfahren-streckentypen-roh")
PROTOKOLL = os.path.join(WURZEL, "data", "generated", "zeitfahren-streckentypen-bestellung.json")
OBERGRENZE, SCHRANKE = 40.0, 38.0
A = {}


def pixen(name, gen, prompt, saat, zweck, **extra):
    e = {"outline": "single color black outline", "detail": "highly detailed", "view": "high top-down", "no_background": False}
    e.update(extra)
    A[name] = dict(gen=gen, prompt=prompt, saat=saat, zweck=zweck, extra={k: v for k, v in e.items() if v is not None})


STIL = "beautifully hand painted chunky 16-bit pixel art, dark fantasy hell, glowing lava cracks, charred basalt, bones and ash, grimy"
RICHTUNG = ("race route ground segment, oblique top-down map view, the racing road runs HORIZONTALLY across the whole picture from the left edge to the right edge, "
            "at both edges the road is horizontal and exactly at the vertical middle of the picture, about 100 pixels wide, a perfectly straight horizontal road, ")
RAND = ", the ground left and right of the road is dark charred basalt with glowing lava cracks, no text, no letters, no characters, no people, no creatures, "
STILP = ("isometric pixel art game prop, chunky 16-bit pixel art, dark fantasy hell, charred basalt, bones, glowing orange embers, grimy, soft dithered shading, "
         "small sprite on transparent background, no text, no letters, no characters, no people")

pixen("b_flach", (384, 256), RICHTUNG + "a perfectly smooth flat road of dark grey fused basalt with a thin glowing orange centre line and neat low curbs of black stone on both sides, no cracks, no cobbles, very even and fast looking" + RAND + STIL, 14101, "Belag flach: glatter Basaltweg")
pixen("b_bergig", (384, 256), RICHTUNG + "a rough steep mountain path of loose grey rock slabs and rubble with wooden plank steps and a rope line, uneven chunky rocks and gravel, dark rock edges on both sides" + RAND + STIL, 14102, "Belag bergig: Felspfad mit Stufen")
pixen("b_kopfstein", (384, 256), RICHTUNG + "a road paved with many small round bumpy cobblestones like a medieval cobblestone street, each cobble rounded and separate with dark gaps between them, some cobbles are skulls and bone ends, bumpy uneven surface, curbs of black stone on both sides" + RAND + STIL, 14103, "Belag Kopfstein: Knochenpflaster")
pixen("b_dirt", (384, 256), RICHTUNG + "a loose dirt road of brown and grey ash soil with two deep wheel ruts, small gravel and scattered pebbles, dusty churned earth with tufts of dead dry grass at the edges, no stones in a pattern, no bricks" + RAND + STIL, 14104, "Belag Dirt: Aschepfad mit Fahrrillen")
# b_bergig war ein Wegkreuz mit Stegen (kein einzelner Weg): zweite Fassung nur ein einzelner Felsweg
pixen("b_bergig2", (384, 256), RICHTUNG + "one single rough mountain road made of uneven grey rock slabs and rubble with a few wooden planks laid across it, chunky rocks and gravel on the road, no crossing roads, no bridge, no junction, no side paths, dark rock edges on both sides" + RAND + STIL, 14105, "Belag bergig, zweite Fassung (ein Weg)")
# b_bergig2 war wieder ein Wegkreuz: dritte Fassung als eine einzige breite Treppe (Steinstufen mit Holzbalken), ohne Wortlaut "Weg" und "Kreuzung"
pixen("b_bergig3", (384, 256), "oblique top-down map view of one single wide straight staircase running HORIZONTALLY across the whole picture from the left edge to the right edge, exactly in the vertical middle of the picture, about 100 pixels wide, steep stone steps each edged with a dark wooden beam, rough grey rock and gravel on the steps, a thin rope along both sides, the ground left and right of it is dark charred basalt with glowing lava cracks, nothing else, no text, no letters, no characters, no people, " + STIL, 14106, "Belag bergig, dritte Fassung (Treppe)")
pixen("p_startblock", (96, 96), "a stone starting platform for runners with a row of carved basalt starting blocks with foot rests, glowing orange rune lines on the platform edge, two small flame bowls at the sides, wide enough for a row of runners, standing on a small square basalt slab, nothing else around it, " + STILP, 14111, "Startblock: Startplattform", no_background=True, view="low top-down")
pixen("p_startbogen", (96, 96), "a start gate arch made of two tall black basalt pillars with skull ornaments joined by a heavy iron beam, a big red banner hanging from the beam with a white arrow pointing forward, two flame bowls on top, a single isolated gate on a small square basalt slab, nothing else around it, wide enough for runners to pass through, " + STILP, 14112, "Startbogen mit Banner", no_background=True, view="low top-down")
pixen("p_zielbogen", (96, 96), "a finish line gate arch made of two tall black basalt pillars joined by a heavy iron beam, a large black and white checkered finish banner hanging from the beam, two flame bowls on top, a single isolated gate on a small square basalt slab, nothing else around it, wide enough for runners to pass through, " + STILP, 14113, "Zielbogen mit Zielflagge", no_background=True, view="low top-down")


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
