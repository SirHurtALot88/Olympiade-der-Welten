#!/usr/bin/env python3
"""Zeitfahren: Zuschauer-Gruppen in Iso-Blickrichtungen (21.12.), Probe: eine Frostpass-Gruppe in zwei Ansichten (SO und NO; SW und NW entstehen durch Spiegeln).

    flock /tmp/pixellab-bestell.lock python3 -B -I scripts/pixellab-zuschauer-ansichten-21-12.py bestelle <name>
    python3 -B -I scripts/pixellab-zuschauer-ansichten-21-12.py guthaben | summe | liste

Je Name genau EIN POST (create-image-pixflux), nie eine Wiederholung (Protokoll vor dem POST). Obergrenze laut Auftrag 21.12.: Probe 4 Generationen, dann HALT und melden.
Hintergrund: Zuschauer blicken zur Strecke; der Setzer (arena-engine/61-09) waehlt die Ansicht nach der Wegnormale. Rohbilder data/generated/zeitfahren-zuschauer-roh/.
"""
import base64, io, json, os, sys, time, urllib.error, urllib.request
from PIL import Image

WURZEL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
API = "https://api.pixellab.ai/v2"
ROH = os.path.join(WURZEL, "data", "generated", "zeitfahren-zuschauer-roh")
PROTOKOLL = os.path.join(WURZEL, "data", "generated", "zeitfahren-zuschauer-bestellung.json")
OBERGRENZE = 10.0   # 21.12.: Probe max. 4 (2 verbraucht), nach PM-Sichtung weitere 6 fuer die anderen drei Gebiete (Limit 6, ohne Neubestellung)

GRIMY = ("grimy, dark fantasy, gritty, chunky 16-bit pixel art, soft dithered shading, isometric view, a single isolated object cut out on a fully "
         "transparent background, natural free standing silhouette with a ragged irregular bottom edge, no text")
FROST = "dark fantasy frozen glacier pass, pale blue, white and slate grey, cold blue light"
GRUPPE = ("three small cheering people in thick grey fur coats with pale blue scarves and white fur hats standing close together side by side, raising their arms, "
          "one of them holds a blue flag on a pole")
A = {
    "f_zusch_so": dict(gen=(96, 64), direction="south-east", saat=9600 + 41, text=GRUPPE + ", all three look towards the lower right"),
    "f_zusch_no": dict(gen=(96, 64), direction="north-east", saat=9600 + 42, text=GRUPPE + ", all three look towards the upper right, seen from behind"),
}
GEB = {
    "w": ("dark fantasy desert of bleached bones and ruins, warm gold, ochre and terracotta, turquoise accents",
          "three small cheering desert nomads in sand coloured robes and turbans with turquoise sashes standing close together side by side, raising their arms, one of them holds a turquoise flag on a pole"),
    "h": ("dark fantasy hellish volcano, black basalt, glowing orange lava veins, ash and embers",
          "three small cheering horned demons with dark skin and glowing orange eyes standing close together side by side, raising their arms, one of them holds a tattered red flag on a pole"),
    "m": ("dark fantasy undead swamp forest, murky green and deep purple, glowing green mist",
          "three small cheering swamp folk in ragged hooded purple cloaks standing close together side by side, raising their arms, one of them holds a glowing green lantern on a pole"),
}
for _k, (_stil, _gr) in GEB.items():
    A[_k + "_zusch_so"] = dict(gen=(96, 64), direction="south-east", saat=9600 + 51 + 2 * len(A), gebiet=_k, text=_gr + ", all three look towards the lower right")
    A[_k + "_zusch_no"] = dict(gen=(96, 64), direction="north-east", saat=9600 + 52 + 2 * len(A), gebiet=_k, text=_gr + ", all three look towards the upper right, seen from behind")
# PM 21.12.: zugewandte Hoellen-Ansicht neu (2 Generationen frei). Der Stil-Text der ersten Fassung nannte "volcano": das Modell setzte einen Vulkan hinter die Daemonen.
HSTIL = "dark fantasy hell, black basalt rock, smouldering embers and ash, glowing orange cracks"
A["h_zusch_so2"] = dict(gen=(96, 64), direction="south-east", saat=9600 + 71, gebiet="h2",
    text="three small cheering horned demons with dark purple skin and glowing orange eyes standing close together side by side in a row, raising their arms, one of them holds a tattered red flag on a pole, all three look towards the lower right, plain empty background")
A["h_zusch_so3"] = dict(gen=(96, 64), direction="south-east", saat=9600 + 72, gebiet="h2",
    text="a row of three small cheering horned imps with dark skin and glowing orange eyes, arms raised, one holds a red banner on a pole, facing the viewer slightly to the right, no scenery")
GEB["h2"] = (HSTIL, "")
NEGATIV = "ground, grass patch, base plate, platform, diorama, floor tile, island"
EXTRA = {"outline": "single color black outline", "detail": "highly detailed", "view": "low top-down", "no_background": True, "isometric": True}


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
    if verbraucht(p) > OBERGRENZE - 1:
        sys.exit(f"STOPP: {verbraucht(p):.1f} Generationen verbraucht, Obergrenze {OBERGRENZE}. Melden.")
    os.makedirs(ROH, exist_ok=True)
    vorher = guthaben()
    w, h = a["gen"]
    prompt = a["text"] + ", " + GRIMY + ", " + (GEB[a["gebiet"]][0] if a.get("gebiet") else FROST)
    body = {"description": prompt, "image_size": {"width": w, "height": h}, "seed": a["saat"], "direction": a["direction"]}
    body.update(EXTRA)
    if a.get("negativ", True): body["negative_description"] = NEGATIV
    e = {"endpunkt": "/v2/create-image-pixflux", "prompt": prompt, "saat": a["saat"], "richtung": a["direction"], "gen": [w, h],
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
    elif k == "summe": print(f"verbraucht laut Protokoll: {verbraucht(protokoll()):.2f} von {OBERGRENZE}; Konto {guthaben():.3f}")
    elif k == "liste":
        p = protokoll()
        for n in A: print(f"{n:14s} {'ok' if n in p else '--'}")
    elif k == "bestelle": bestelle(sys.argv[2])
