#!/usr/bin/env python3
"""Zeitfahren-Gebiete (13.12.): Bilder fuer drei neue gemalte Iso-Welten (Frostpass, Wuestenpfad, Moorwald), wie der Hoellenschlund.

    flock /tmp/pixellab-bestell.lock python3 -I scripts/pixellab-zeitfahren-gebiete-13-12.py bestelle <name>
    python3 -I scripts/pixellab-zeitfahren-gebiete-13-12.py guthaben | summe | liste

Je Name genau EIN POST (create-image-pixen, 1 Generation), keine Wiederholung (ein Name im Protokoll wird nie ein zweites Mal bestellt;
eine Neubestellung heisst eine neue Namensendung, z. B. f_boden2, von Hand). Obergrenze 90 Generationen. Der Netzwerk-Proxy setzt den
Schluessel (Platzhalter-Header). Keine Figuren, keine Animationen: Boden, Weg, Bruecke, Gefahr, Klippe, Horizont, Wahrzeichen, Tor, Tafel,
Requisiten und ruhende Zuschauer-Gruppen (Requisiten wie in den Pilot-Welten).
Rohbilder data/generated/zeitfahren-gebiete-roh/, Protokoll data/generated/zeitfahren-gebiete-bestellung.json.
Nachbereiten (Zuschnitt, Normieren): scripts/baue-zeitfahren-gebiete.py
"""
import base64, io, json, os, sys, time, urllib.error, urllib.request
from PIL import Image

WURZEL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
API = "https://api.pixellab.ai/v2"
ROH = os.path.join(WURZEL, "data", "generated", "zeitfahren-gebiete-roh")
PROTOKOLL = os.path.join(WURZEL, "data", "generated", "zeitfahren-gebiete-bestellung.json")
OBERGRENZE, SCHRANKE = 90.0, 88.0
A = {}


def pixen(name, gen, prompt, saat, zweck, **extra):
    e = {"outline": "single color black outline", "detail": "highly detailed", "view": "high top-down", "no_background": False}
    e.update(extra)
    A[name] = dict(gen=gen, prompt=prompt, saat=saat, zweck=zweck, extra={k: v for k, v in e.items() if v is not None})


# gemeinsame Bausteine
OBEN = "flat top-down map view straight from above with no perspective, even flat lighting, no text, no letters, no characters, no people, no creatures"
STROH = ("hellish" )
RICHTUNG = ("race route ground segment, oblique top-down map view, the racing road runs HORIZONTALLY across the whole picture from the left edge to the right edge, "
            "at both edges the road is horizontal and exactly at the vertical middle of the picture; the road is a perfectly straight horizontal road with a few cracks on it, ")


def gebiet(praefix, stil, boden, weg, steg, gefahr, klippe, horizont, zentrum, tor, tafel, props, zuschauer, saat0):
    s = saat0
    STILP = ("isometric pixel art game prop, chunky 16-bit pixel art, " + stil + ", grimy, soft dithered shading, small sprite on transparent background, "
             "no text, no letters, no characters, no people")
    pixen(praefix + "_boden", (512, 512), "seamless tiling natural terrain texture, " + boden + ", organic irregular shapes, no bricks, no tiles, no grid, no square slabs, no straight lines, beautifully hand painted chunky 16-bit pixel art, " + stil + ", " + OBEN, s + 1, "Boden (nahtlos, gespiegelt gekachelt)")
    pixen(praefix + "_weg", (384, 256), RICHTUNG + weg + ", the ground around the road is " + boden + ", beautifully hand painted chunky 16-bit pixel art, " + stil + ", no text, no letters, no characters, no people", s + 2, "Wegstreifen (waagerecht, Band in der Mitte)")
    pixen(praefix + "_steg", (384, 256), RICHTUNG + steg + ", the bridge deck fills the exact middle band of the picture over its whole width, with nothing but the plain deck surface and its low side rails, about 100 pixels wide, beautifully hand painted chunky 16-bit pixel art, " + stil + ", no text, no letters, no characters, no people", s + 3, "Bruecken-Deck (waagerecht)")
    pixen(praefix + "_gefahr", (256, 256), "seamless tiling top-down texture of " + gefahr + ", beautifully hand painted chunky 16-bit pixel art, " + stil + ", " + OBEN, s + 4, "Gefahren-Flaeche (See und Schlund-Grund)")
    pixen(praefix + "_klippe", (256, 128), "seamless horizontally tiling vertical cliff wall texture seen from the front: " + klippe + ", flat even lighting, hand painted chunky 16-bit pixel art, " + stil + ", no text, no characters", s + 5, "Klippenwand-Textur", view="side")
    pixen(praefix + "_horizont", (512, 192), "horizon panorama seen from the side: " + horizont + ", hand painted chunky 16-bit pixel art, " + stil + ", no text, no characters", s + 6, "Horizont-Kulisse", view="side")
    pixen(praefix + "_zentrum", (256, 256), zentrum + ", a single isolated landmark with soft faded edges at its base, front side view, no frame, no border, no vignette, no ground around it, hand painted chunky 16-bit pixel art, " + stil + ", no text, no characters", s + 7, "Wahrzeichen im Hintergrund", no_background=True, view="side")
    pixen(praefix + "_tor", (96, 96), tor + ", wide enough for runners to pass through, " + STILP, s + 8, "Tor fuer Start, Ziel", no_background=True, view="low top-down")
    pixen(praefix + "_tafel", (64, 64), tafel + ", " + STILP, s + 9, "Tafel fuer Zwischenzeit", no_background=True, view="low top-down")
    for i, (n, b) in enumerate(props):
        pixen(praefix + "_" + n, (64, 64), b + ", " + STILP, s + 10 + i, "Requisit " + n, no_background=True, view="low top-down")
    for i, (n, b) in enumerate(zuschauer):
        pixen(praefix + "_" + n, (96, 64), b + ", " + STILP, s + 20 + i, "Zuschauer-Gruppe " + n + " (ruhend)", no_background=True, view="low top-down")


# ---- Eis: Frostpass ----
gebiet("f", "dark fantasy frozen glacier pass, pale blue, white and slate grey, cold blue light",
       "a field of deep snow with wind blown drifts, irregular patches of blue glacier ice with thin cracks, scattered small dark rocks and frost crystals",
       "a clearly visible darker slate blue-grey cobblestone racing road with pale frosted curbs and worn cracks, about 100 pixels wide, that stands out in contrast from the white snow ground",
       "a short bridge of dark frosted wooden planks with rope rails",
       "dark teal freezing water between broken floating ice floes with white cracks and a few frozen bubbles",
       "glacier ice wall with pale blue ice layers and dark rock bands and hanging icicles",
       "pale pink and blue arctic sky with a faint green aurora, snow covered jagged mountain peaks and ice spires on the horizon, seamless left and right edges",
       "a huge frozen glacier peak with a glowing blue ice cave, tall blue crystal spires and drifting snow",
       "a gate arch made of two tall ice covered stone pillars joined by a frozen wooden beam with hanging icicles and two blue flame bowls on top",
       "a standing slate stone tablet covered in frost with glowing cyan carved runes and a small blue flame brazier at its foot",
       [("tanne", "a dead snow covered black pine tree"), ("kristall", "a cluster of tall blue ice crystal spires"),
        ("knochen", "a snow mound with a frozen skeleton and a rusty broken sword"), ("fackel", "an iron torch post with a blue flame"),
        ("statue", "a frozen warrior statue covered in ice")],
       [("zuschauer_a", "a group of small cheering creatures wrapped in furs and scarves standing behind a rope barrier in the snow, flags waving"),
        ("zuschauer_b", "a wooden stand covered with snow, with a crowd of small cheering fur wrapped creatures and colorful pennants")], 9100)

# erste Probe f_boden war zu gitterartig (graue Steinplatten): zweite Fassung mit neuem Namen
pixen("f_boden2", A["f_boden"]["gen"], A["f_boden"]["prompt"], 9111, "Boden Frostpass, zweite Fassung (ohne Platten)")

# ---- Wueste: Wuestenpfad ----
gebiet("w", "dark fantasy desert of bleached bones and ruins, warm gold, ochre and terracotta, hot sunlight with turquoise accents",
       "sun baked golden sand with soft wind ripples and dunes, scattered pebbles, irregular cracked dry clay patches and bone fragments",
       "a clearly visible darker terracotta red-brown sandstone brick caravan road with pale sandstone curbs and worn cracks, about 100 pixels wide, that stands out in contrast from the golden sand ground",
       "a short bridge of sandstone slabs with low carved stone rails",
       "dark golden quicksand with swirling spiral ripples, a few bleached bones sinking in it",
       "layered red and orange sandstone cliff wall with dark crevices and wind carved holes",
       "orange and purple desert sky with a huge low sun, golden dunes, flat topped mesas and ruined temple silhouettes on the horizon, seamless left and right edges",
       "a giant weathered sandstone pyramid with a ruined colossal statue head half buried in the sand",
       "a gate arch made of two tall carved sandstone pillars joined by a heavy beam with a hanging cloth banner and two flame bowls on top",
       "a standing sandstone tablet with glowing turquoise carved glyphs and a small flame brazier at its foot",
       [("kaktus", "a twisted thorny desert cactus with a bleached skull at its base"), ("rippen", "a giant bleached ribcage skeleton half buried in sand"),
        ("obelisk", "a broken sandstone obelisk with carved glyphs"), ("fels", "a wind carved sandstone rock arch"),
        ("palme", "a withered dead palm tree")],
       [("zuschauer_a", "a group of small cheering nomad creatures in turbans and cloaks standing behind a rope barrier in the sand, flags waving"),
        ("zuschauer_b", "a striped cloth awning with a crowd of small cheering nomad creatures and colorful pennants")], 9200)

# ---- Wald: Moorwald ----
gebiet("m", "dark fantasy undead swamp forest, murky green, deep purple and rotten brown, glowing green light and fog",
       "dark mossy forest floor with winding roots, fallen leaves, irregular mud patches and small glowing mushrooms",
       "a clearly visible lighter grey-green mossy cobblestone road with dark overgrown curbs and worn cracks, about 100 pixels wide, that stands out in contrast from the dark forest ground",
       "a short bridge of rotting wooden planks with moss and rope rails",
       "toxic bright green swamp water with algae, rising bubbles, lily pads and a few bones",
       "dark earth cliff wall covered in moss with twisted tree roots hanging down",
       "misty swamp forest panorama in purple green twilight with a giant pale moon, crooked dead tree silhouettes and low fog, seamless left and right edges",
       "a gigantic ancient gnarled dead tree with a glowing hollow trunk and hanging lanterns",
       "a gate arch made of two twisted tree trunks joined by a mossy beam with hanging moss and two glowing green lanterns",
       "a standing mossy gravestone slab with glowing green runes and a small candle at its foot",
       [("baum", "a twisted dead swamp tree with hanging moss"), ("pilz", "a cluster of giant glowing toadstool mushrooms"),
        ("grab", "a leaning mossy gravestone with a rusty cross"), ("laterne", "a crooked wooden lantern post with a glowing green lantern"),
        ("wurzel", "a tangled pile of gnarled roots with a small skull")],
       [("zuschauer_a", "a group of small cheering swamp creatures and ghostly will-o-wisps holding lanterns behind a rope barrier, flags waving"),
        ("zuschauer_b", "a rotten wooden stand with a crowd of small cheering gnomes and ghosts and colorful pennants")], 9300)

# m_boden war eine Waldszene mit stehenden Staemmen (keine Bodenflaeche): zweite Fassung nur Waldboden von oben
pixen("m_boden2", (512, 512), "seamless tiling flat ground texture of a dark swamp forest floor seen from directly above, soft green moss patches, wet brown mud, scattered fallen leaves, small roots lying flat on the ground and a few tiny glowing mushrooms, no trees, no tree trunks, no standing objects, "
      "organic irregular shapes, no bricks, no tiles, no grid, beautifully hand painted chunky 16-bit pixel art, dark fantasy undead swamp forest, murky green, deep purple and rotten brown, " + OBEN, 9311, "Boden Moorwald, zweite Fassung (nur Boden)")

# f_zentrum hatte einen dunklen Rahmen um den Berg: zweite Fassung nach dem Muster des Vulkans
pixen("f_zentrum2", (256, 256), "a huge snow covered mountain with glowing blue ice rivers running down its slopes and a crater full of blue ice crystals, pale blue rock, a snow cloud above, front side view, hand painted chunky 16-bit pixel art, dark fantasy frozen glacier pass, no text, no characters", 9108, "Wahrzeichen Frostpass, zweite Fassung", no_background=True, view="side")

# w_tor hatte Truemmer neben dem Tor: zweite Fassung, einzeln auf einer kleinen Sockelplatte
_STILW = ("isometric pixel art game prop, chunky 16-bit pixel art, dark fantasy desert of bleached bones and ruins, warm gold, ochre and terracotta, grimy, soft dithered shading, small sprite on transparent background, no text, no letters, no characters, no people")
pixen("w_tor2", (96, 96), "a single isolated gate arch made of two tall carved sandstone pillars joined by a heavy beam with a hanging cloth banner and two flame bowls on top, standing on a small square sandstone slab, nothing else around it, wide enough for runners to pass through, " + _STILW, 9208, "Tor Wuestenpfad, zweite Fassung", no_background=True, view="low top-down")

# m_gefahr war eine Sumpf-Szene mit Staemmen (keine Flaeche) und m_zentrum hatte einen dunklen Rahmen: zweite Fassungen
pixen("m_gefahr2", (256, 256), "seamless tiling flat top-down texture of toxic bright green swamp water seen from directly above, algae swirls, rising bubbles, a few lily pads and small bones, no trees, no tree trunks, no roots, no frame, no border, beautifully hand painted chunky 16-bit pixel art, dark fantasy undead swamp forest, murky green and deep purple, " + OBEN, 9314, "Gefahren-Flaeche Moorwald, zweite Fassung (nur Wasser)")
pixen("m_zentrum2", (256, 256), "a huge gnarled ancient dead tree with a glowing orange hollow in its trunk and several hanging lanterns, twisted bare branches, mossy roots, front side view, a single isolated landmark with soft faded edges at its base, no frame, no border, no vignette, no ground around it, hand painted chunky 16-bit pixel art, dark fantasy undead swamp forest, no text, no characters", 9317, "Wahrzeichen Moorwald, zweite Fassung", no_background=True, view="side")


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
