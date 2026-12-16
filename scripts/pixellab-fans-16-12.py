#!/usr/bin/env python3
"""Animierte Fans je Setting (16.12., Chris: 4 bis 5 Fan-Typen je Setting, die jubeln, buhen, mitfiebern).

    flock /tmp/pixellab-bestell.lock python3 -I scripts/pixellab-fans-16-12.py stand <name>
    flock /tmp/pixellab-bestell.lock python3 -I scripts/pixellab-fans-16-12.py anim <name> <jubel|buhen|mitfiebern>
    python3 -I scripts/pixellab-fans-16-12.py summe | liste | guthaben | bauen <name>

Weg: Standfigur ueber /create-image-pixflux (80x80, freigestellt, ohne Sockel, 1 Generation), Animation ueber /animate-pixminimax
(dasselbe Modell wie bei den Figuren, Startbild = Standfigur, 8 Bilder bei 80x80 = 1 Generation, nur Richtung Sued, die andere Seite wird im Spiel gespiegelt).
Je Name und je Animation genau EIN POST, nie wiederholt (Eintrag im Protokoll = schon bestellt; Neubestellung nur von Hand mit neuer Namensendung).
HARTES LIMIT: Probe 5 Generationen, danach Pflicht-Halt; Gesamtlimit 60 (Koordinator 16.12.). Rohbilder data/generated/fans-roh/,
Protokoll data/generated/fans-bestellung.json. Keine Figuren des Kaders, nichts im Spiel verdrahtet. Der Netzwerk-Proxy setzt den Schluessel (Platzhalter-Header).
"""
import base64, io, json, os, sys, time, urllib.error, urllib.request
from PIL import Image

WURZEL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
API = "https://api.pixellab.ai/v2"
ROH = os.path.join(WURZEL, "data", "generated", "fans-roh")
PROTOKOLL = os.path.join(WURZEL, "data", "generated", "fans-bestellung.json")
AUSGABE = "/mnt/project-files/fans"
OBERGRENZE = 5.0   # Probe; nach PM-Sichtung auf 60 gesamt anheben (von Hand, hier ueberschreiben)
A = {}

STIL = ("Full body pixel art character, cute chibi proportions: a very big head that is one third of the whole body height, short stubby legs, small hands, "
        "standing upright facing the viewer (south), arms hanging relaxed at the sides, feet together, clean single color black outline, chunky 16-bit pixel art, "
        "grimy dark fantasy, isolated figure only, no ground patch, no base, no shadow on the floor, no text, no weapon, nothing in the hands")
EXTRA = {"outline": "single color black outline", "shading": "medium shading", "detail": "medium detail", "view": "low top-down", "direction": "south",
         "no_background": True, "isometric": True}

# ---- Hoelle ----
A["hoelle_imp"] = dict(
    saat=16701, setting="hoelle",
    zweck="Hoelle-Fan 1: kleiner roter Imp (Bestand zuschauer_b zeigt einen Imp mit Fahne, hier als eigene Figur)",
    prompt=("a tiny chubby red imp demon spectator, bright red skin, two short curved black horns, big pointy ears, small bat wings folded on the back, "
            "a thin tail with a heart-shaped tip, a big toothy mischievous grin, glowing yellow eyes, a ragged dark scarf around the neck. " + STIL))

ANIM = {
    "jubel": ("cheering wildly: both arms thrown up over the head with fists clenched, jumping up and down on the spot with a small hop, wings flapping, "
              "mouth wide open shouting, then landing and repeating"),
    "buhen": ("booing angrily: leaning forward, both thumbs pointing down, shaking the head, stamping one foot, mouth open shouting, then repeating"),
    "mitfiebern": ("nervously watching: hands clenched at the chest, shifting weight from foot to foot, biting the lip, flinching, then repeating"),
}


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


def b64(im):
    buf = io.BytesIO(); im.save(buf, "PNG")
    return {"type": "base64", "base64": base64.b64encode(buf.getvalue()).decode(), "format": "png"}


def verbraucht(p):
    return sum((e.get("generationen") or 0) for e in p.values())


def pruefe(p, name):
    if name in p:
        print(f"{name}: steht schon im Protokoll ({p[name].get('status')}), uebersprungen"); return False
    if verbraucht(p) >= OBERGRENZE:
        sys.exit(f"STOPP: {verbraucht(p):.1f} von {OBERGRENZE} Generationen verbraucht. Pflicht-Halt, melden.")
    return True


def stand(name):
    a = A[name]; p = protokoll()
    if not pruefe(p, name): return
    os.makedirs(ROH, exist_ok=True)
    vorher = guthaben()
    body = {"description": a["prompt"], "image_size": {"width": 80, "height": 80}, "seed": a["saat"]}; body.update(EXTRA)
    e = {"endpunkt": "/v2/create-image-pixflux", "extra": EXTRA, "prompt": a["prompt"], "saat": a["saat"], "zweck": a["zweck"], "gen": [80, 80],
         "datum": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), "gen_vorher": round(vorher, 3), "status": "POST gesendet"}
    p[name] = e; schreibe(p)   # vor dem POST: ein Abbruch fuehrt nie zu einem zweiten POST
    try:
        r = einmal("POST", "/create-image-pixflux", body)
        im = bild_aus(r["image"]); usage = r.get("usage")
    except Exception as ex:
        e["status"] = f"FEHLER: {ex}"; schreibe(p); sys.exit(f"{name}: {ex}")
    im.save(os.path.join(ROH, f"{name}.png"), "PNG")
    nachher = guthaben(); gen = (usage or {}).get("generations")
    if gen is None: gen = round(vorher - nachher, 3)
    e.update(status="ok", usage=usage, generationen=gen, gen_nachher=round(nachher, 3), dateien=[f"{name}.png"])
    schreibe(p)
    print(f"{name}: ok, {gen} Generationen (Konto {vorher:.2f} -> {nachher:.2f}), gesamt {verbraucht(p):.2f}")


def anim(name, art):
    a = A[name]; schluessel = f"{name}__{art}"; p = protokoll()
    if not pruefe(p, schluessel): return
    start = Image.open(os.path.join(ROH, f"{name}.png")).convert("RGBA")
    vorher = guthaben()
    body = {"first_frame": b64(start), "description": ANIM[art], "frame_count": 8, "seed": a["saat"], "no_background": True,
            "enhance_prompt": False, "view": "low top-down", "direction": "south",
            "subject_description": a["prompt"].split(". Full body")[0][:300],
            "initial_pose": "standing upright facing the viewer with arms hanging relaxed at the sides"}
    e = {"endpunkt": "/v2/animate-pixminimax", "beschreibung": ANIM[art], "saat": a["saat"], "frame_count": 8, "zweck": f"{a['zweck']} / {art}",
         "datum": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), "gen_vorher": round(vorher, 3), "status": "POST gesendet"}
    p[schluessel] = e; schreibe(p)
    try:
        r = einmal("POST", "/animate-pixminimax", body)
        jid = r["background_job_id"]; e["job"] = jid; schreibe(p)
        for _ in range(120):
            time.sleep(4)
            j = einmal("GET", f"/background-jobs/{jid}", timeout=60)
            if j.get("status") == "completed": break
            if j.get("status") in ("failed", "error"): raise RuntimeError(f"Job {j.get('status')}: {str(j)[:400]}")
        else:
            raise RuntimeError("Zeitueberschreitung beim Warten auf den Job")
        lr = j["last_response"]; frames = [bild_aus(i) for i in lr["images"]]; usage = j.get("usage") or lr.get("usage")
    except Exception as ex:
        e["status"] = f"FEHLER: {ex}"; schreibe(p); sys.exit(f"{schluessel}: {ex}")
    os.makedirs(ROH, exist_ok=True)
    dateien = []
    for i, f in enumerate(frames):
        d = f"{name}__{art}-{i:02d}.png"; f.save(os.path.join(ROH, d), "PNG"); dateien.append(d)
    nachher = guthaben(); gen = (usage or {}).get("generations")
    if gen is None: gen = round(vorher - nachher, 3)
    e.update(status="ok", usage=usage, generationen=gen, gen_nachher=round(nachher, 3), dateien=dateien, bilder=len(frames))
    schreibe(p)
    print(f"{schluessel}: ok, {len(frames)} Bilder, {gen} Generationen (Konto {vorher:.2f} -> {nachher:.2f}), gesamt {verbraucht(p):.2f}")


def gleich(a, b):
    return list(a.getdata()) == list(b.getdata())


def bauen(name):
    """Kontaktstreifen, GIF und bereinigte Einzelbilder (aufeinanderfolgende Gleiche weg) nach /mnt/project-files/fans/<name>/."""
    p = protokoll(); d = os.path.join(AUSGABE, name); os.makedirs(d, exist_ok=True)
    stehend = Image.open(os.path.join(ROH, f"{name}.png")).convert("RGBA"); stehend.save(os.path.join(d, f"{name}-stand.png"))
    for art in ANIM:
        e = p.get(f"{name}__{art}")
        if not e or e.get("status") != "ok": continue
        fr = [Image.open(os.path.join(ROH, f)).convert("RGBA") for f in e["dateien"]]
        sauber = [fr[0]]
        for f in fr[1:]:
            if not gleich(f, sauber[-1]): sauber.append(f)
        w, h = sauber[0].size
        streifen = Image.new("RGBA", (w * len(sauber), h), (0, 0, 0, 0))
        for i, f in enumerate(sauber):
            f.save(os.path.join(d, f"{name}-{art}-{i:02d}.png")); streifen.paste(f, (i * w, 0))
        streifen.save(os.path.join(d, f"{name}-{art}-streifen.png"))
        gif = []
        for f in sauber:
            bg = Image.new("RGBA", (w, h), (58, 26, 22, 255)); bg.alpha_composite(f)
            gif.append(bg.resize((w * 4, h * 4), Image.NEAREST).convert("P", palette=Image.ADAPTIVE))
        gif[0].save(os.path.join(d, f"{name}-{art}.gif"), save_all=True, append_images=gif[1:], duration=110, loop=0)
        print(f"{name}/{art}: {len(fr)} Bilder roh, {len(sauber)} nach Bereinigung -> {d}")


if __name__ == "__main__":
    k = sys.argv[1] if len(sys.argv) > 1 else "liste"
    if k == "guthaben": print(guthaben())
    elif k == "summe": print(f"verbraucht laut Protokoll: {verbraucht(protokoll()):.2f} von {OBERGRENZE}; Konto {guthaben():.3f}")
    elif k == "liste":
        p = protokoll()
        for n, a in A.items(): print(f"{n:14s} {'ok' if n in p else '--'}  {a['zweck']}")
    elif k == "stand": stand(sys.argv[2])
    elif k == "anim": anim(sys.argv[2], sys.argv[3])
    elif k == "bauen": bauen(sys.argv[2])
