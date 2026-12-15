#!/usr/bin/env python3
"""TDM-Arena Eis (15.12.): die zweite gemalte TDM-Arena "Frost" -- drei Bodentexturen, eine Eissaeule, eine Eisbarrikade. HARTES LIMIT 5 Generationen.

    flock /tmp/pixellab-bestell.lock python3 -I scripts/pixellab-tdm-arena-eis-15-12.py bestelle <name>
    python3 -I scripts/pixellab-tdm-arena-eis-15-12.py guthaben | summe | liste

Je Name genau EIN POST (create-image-pixen), keine Schleife, keine Wiederholung (ein Eintrag im Protokoll sperrt eine zweite Bestellung). Schranke 5 Generationen
fuer diesen ganzen Schritt (Chris 14.12., Probe: "max. 5, dann Pflicht-Halt"). Keine Figuren, keine Animationen. Der Schluessel kommt vom Netzwerk-Proxy
(Platzhalter-Header). Rohbilder data/generated/tdm-arena-eis-roh/, Protokoll data/generated/tdm-arena-eis-bestellung.json.
"""
import base64, io, json, os, sys, time, urllib.error, urllib.request
from PIL import Image

WURZEL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
API = "https://api.pixellab.ai/v2"
ROH = os.path.join(WURZEL, "data", "generated", "tdm-arena-eis-roh")
PROTOKOLL = os.path.join(WURZEL, "data", "generated", "tdm-arena-eis-bestellung.json")
SCHRANKE = 5.0

A = {}


def pixen(name, gen, prompt, saat, zweck, **extra):
    e = {"outline": "single color black outline", "detail": "highly detailed", "view": "high top-down", "no_background": False}
    e.update(extra)
    A[name] = dict(gen=gen, prompt=prompt, saat=saat, zweck=zweck, extra={k: v for k, v in e.items() if v is not None})


# Boden: nur der bewaehrte Texturprompt (lineless, extreme close-up macro texture, no border/frame/tiles)
TEX = ("extreme close-up macro texture of ground, pixel art, the texture fills the whole frame completely edge to edge, seamless, flat even lighting, "
       "no border, no frame, no vignette, no walls, no objects, no tiles, no grid lines, no symbols, no skulls, no text")
pixen("boden_eis_a", (256, 256), "cracked clear blue glacier ice texture with fine white frost veins, tiny frozen air bubbles and shallow scratches, " + TEX, 9001,
      "Boden: klares Eis mit Rissen (Hauptflaeche)", outline="lineless", detail="medium detail")
pixen("boden_schnee_b", (256, 256), "fresh white powder snow texture with soft wind ripples, fine grain and faint pale blue shadows, " + TEX, 9002,
      "Boden: Pulverschnee, verweht (Rand)", outline="lineless", detail="medium detail")
pixen("boden_matsch_c", (256, 256), "trampled grey-blue slush and compacted snow texture with deep boot scuffs, drag marks and dark wet patches, " + TEX, 9003,
      "Boden: zertretener Schneematsch (Mitte)", outline="lineless", detail="medium detail")

# Props: Iso-Stil wie die Sand-Arena (transparent, 'low top-down'), freigestellt ohne Sockel/Platte
STILP = ("isometric 2:1 pixel art game prop, chunky 16-bit pixel art, frozen dark fantasy gladiator arena, pale blue ice and cold grey stone, "
         "snow dusting, soft dithered shading, small sprite on transparent background, no text, no letters, no characters, no people")
P = dict(no_background=True, view="low top-down")
pixen("eis_saeule", (64, 96), "a standing round column of frozen blue ice and pale stone with a square base and a capital on top, thick icicles hanging from the capital, "
      "snow piled at its base, frost cracks, a few old dark red blood stains on it, " + STILP, 9101, "Saeule aus Eis", **P)
pixen("eis_barrikade", (96, 64), "a low barricade made of stacked rough blocks of blue ice and snow-dusted wooden planks with sharpened frozen stakes on top, "
      "the barricade runs diagonally from the upper left to the lower right, snow drift at its foot, " + STILP, 9111, "Barrikade aus Eis und Holz", **P)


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
    return sum((e.get("generationen") or 1) for e in p.values() if e.get("status") != "FEHLER")


def bestelle(name):
    if name not in A:
        sys.exit(f"{name}: unbekannt, erlaubt: {', '.join(A)}")
    a = A[name]
    p = protokoll()
    if name in p:
        print(f"{name}: steht schon im Protokoll ({p[name].get('status')}), uebersprungen"); return
    if verbraucht(p) + 1 > SCHRANKE:
        sys.exit(f"STOPP: {verbraucht(p):.1f} Generationen verbraucht, Schranke {SCHRANKE}. Melden.")
    os.makedirs(ROH, exist_ok=True)
    vorher = guthaben()
    w, h = a["gen"]
    body = {"description": a["prompt"], "image_size": {"width": w, "height": h}, "seed": a["saat"]}
    body.update(a["extra"])
    e = {"endpunkt": "/v2/create-image-pixen", "prompt": a["prompt"], "saat": a["saat"], "zweck": a["zweck"], "gen": [w, h],
         "parameter": a["extra"], "datum": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), "gen_vorher": round(vorher, 3), "status": "POST gesendet"}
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
    kmd = sys.argv[1] if len(sys.argv) > 1 else "liste"
    if kmd == "bestelle" and len(sys.argv) == 3:
        bestelle(sys.argv[2])
    elif kmd == "guthaben":
        print(round(guthaben(), 3))
    elif kmd == "summe":
        print(verbraucht(protokoll()))
    else:
        for n, a in A.items():
            print(n, a["gen"], a["zweck"], "(bestellt)" if n in protokoll() else "")
