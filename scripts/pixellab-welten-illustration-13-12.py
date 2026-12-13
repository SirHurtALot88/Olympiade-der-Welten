#!/usr/bin/env python3
"""Selfmade-Welten-Vergleich (13.12.): Iso-Szenen und gitterlose Boeden je Welt per PixelLab.

    flock /tmp/pixellab-bestell.lock python3.13 -I scripts/pixellab-welten-illustration-13-12.py bestelle <name>
    python3.13 -I scripts/pixellab-welten-illustration-13-12.py guthaben | summe | liste

Je Name genau EIN POST, keine Wiederholung (nur Downloads per GET). Rahmen laut Chris (13.12.): hoechstens 40 Generationen, bei 36 stoppen.
Schluessel setzt der Netzwerk-Proxy (Platzhalter-Header). Keine Figuren, keine Animationen. Rohbilder data/generated/welten-illustration-roh/,
Protokoll data/generated/welten-illustration-vergleich.json, Auftraege in scripts/welten-illustration-auftraege.py.
"""
import base64, io, json, os, sys, time, urllib.error, urllib.request, importlib.util
from PIL import Image

HIER = os.path.dirname(os.path.abspath(__file__))
WURZEL = os.path.dirname(HIER)
API = "https://api.pixellab.ai/v2"
ROH = os.path.join(WURZEL, "data", "generated", "welten-illustration-roh")
PROTOKOLL = os.path.join(WURZEL, "data", "generated", "welten-illustration-vergleich.json")
OBERGRENZE, SCHRANKE = 40.0, 36.0
spec = importlib.util.spec_from_file_location("auftraege", os.path.join(HIER, "welten-illustration-auftraege.py"))
_m = importlib.util.module_from_spec(spec); spec.loader.exec_module(_m)
A = _m.A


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


def init_bild(pfad):
    im = Image.open(pfad).convert("RGBA")
    b = io.BytesIO(); im.save(b, "PNG")
    return {"type": "base64", "base64": base64.b64encode(b.getvalue()).decode(), "format": "png"}


def bestelle(name):
    a = A[name]
    p = protokoll()
    if name in p:
        print(f"{name}: steht schon im Protokoll ({p[name].get('status')}), uebersprungen"); return
    if verbraucht(p) >= SCHRANKE:
        sys.exit(f"STOPP: {verbraucht(p):.1f} Generationen verbraucht, Schranke {SCHRANKE}. Melden.")
    os.makedirs(ROH, exist_ok=True)
    vorher = guthaben()
    ep = a["ep"]
    w, h = a["gen"]
    body = {"description": a["prompt"], "image_size": {"width": w, "height": h}, "seed": a["saat"]}
    body.update(a.get("extra", {}))
    body = {k: v for k, v in body.items() if v is not None}
    if a.get("init"):
        body["init_image"] = init_bild(os.path.join(WURZEL, a["init"]))
    e = {"endpunkt": "/v2" + ep, "prompt": a["prompt"], "saat": a["saat"], "zweck": a["zweck"], "gen": [w, h],
         "body": {k: v for k, v in body.items() if k not in ("description", "init_image")},
         "datum": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), "gen_vorher": round(vorher, 3), "status": "POST gesendet"}
    p[name] = e; schreibe(p)  # vor dem POST: ein Abbruch darf nie zu einem zweiten POST fuehren
    try:
        r = einmal("POST", ep, body)
        im = bild_aus(r["image"]); usage = r.get("usage")
    except Exception as ex:
        e["status"] = f"FEHLER: {ex}"
        try: e["gen_nachher"] = round(guthaben(), 3)
        except Exception: pass
        schreibe(p); sys.exit(f"{name}: {ex}")
    d = f"{name}.png"
    im.save(os.path.join(ROH, d), "PNG", optimize=True)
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
        for n, a in A.items(): print(f"{n:24s} {'ok' if n in p else '--'}  {a['zweck']}")
    elif k == "bestelle":
        bestelle(sys.argv[2])
