#!/usr/bin/env python3
"""Logos der 160 Auslandsklubs (21.12., Freigabe Chris: bis 2 Generationen je Logo, also hoechstens 320).

    flock /tmp/pixellab-bestell.lock python3 -I scripts/pixellab-ausland-logos-21-12.py bestelle <klubId> [<klubId> ...]
    flock /tmp/pixellab-bestell.lock python3 -I scripts/pixellab-ausland-logos-21-12.py ersetze <klubId>   (bewusster Zweitauftrag von Hand)
    python3 -I scripts/pixellab-ausland-logos-21-12.py guthaben
    python3 -I scripts/pixellab-ausland-logos-21-12.py liste

Stil wie die Team-Logos: Maskottchen-Wappen (E-Sport-Crest) mit dicker Kontur, Sinnbild aus Name und Geschichte des Klubs,
Farben aus den Klubfarben. KEINE Schrift im Bild: der Klubname steht in der App als Text daneben, so kann auf dem Logo nie
ein anderer Name stehen als im Spiel (wie bei den Sponsor-Wappen). Endpunkt /v2/create-image-pixflux, no_background.

Je Logo genau EIN POST, keine automatische Wiederholung (jede Ausnahme bricht den Lauf ab). Pro Aufruf hoechstens
MAX_JE_AUFRUF Klubs, keine Schleife ueber alle 160. Ein Ziel, das schon existiert, wird uebersprungen. Reserve 150
Generationen. Herkunft je Datei: public/sprites/ausland-logos/quellen.json. Schluessel kommt aus dem Netzwerk-Proxy.
Requisiten/UI-Bilder, keine Figuren und keine Animationen.
"""
import base64
import io
import json
import os
import sys
import urllib.request

from PIL import Image

WURZEL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
API = "https://api.pixellab.ai/v2"
RESERVE = 150
MAX_JE_AUFRUF = 10
GROESSE = int(os.environ.get("AUSLAND_LOGO_GROESSE", "400"))
ZIEL = os.path.join(WURZEL, "public", "sprites", "ausland-logos")
DATEN = os.path.join(WURZEL, "data", "source", "schatten-teams.json")

STIL_VORN = "esports mascot crest logo of "
STIL_HINTEN = ("inside a bold shield shaped badge with a thick {farbe} outline, the mascot large and filling the whole badge, dramatic aggressive pose, flat bold shapes, "
               "strong dark outline, centered, whole badge visible, pixel art, 16-bit style, no text, no letters, no banner")

# Klub-ID -> Sinnbild (englisch, von Hand aus Name und Geschichte); Farben kommen aus den Klubfarben der Datendatei.
MOTIVE = json.load(open(os.path.join(WURZEL, "scripts", "daten", "ausland-logo-motive.json")))
# Zweiter Versuch von Hand (ersetze): Klub-ID -> Versatz der Saat. Falcons: klarer Raubvogel, bildfuellend (PM-Sichtung 21.12.).
ERSETZ = {"BRU-1-02": 1, "SOL-1-11": 2, "BRU-2-13": 2, "VES-1-16": 2, "VES-1-18": 2, "VES-1-19": 2, "VES-2-10": 2}


def farbwort(hexfarbe):
    """Klubfarbe (#rrggbb) als englisches Farbwort fuer den Prompt."""
    r, g, b = (int(hexfarbe[i:i + 2], 16) / 255 for i in (1, 3, 5))
    mx, mn = max(r, g, b), min(r, g, b)
    if mx - mn < 0.12:
        return "silver" if mx > 0.6 else "grey"
    if mx == r:
        h = ((g - b) / (mx - mn)) % 6
    elif mx == g:
        h = (b - r) / (mx - mn) + 2
    else:
        h = (r - g) / (mx - mn) + 4
    h *= 60
    for grenze, name in ((15, "red"), (40, "orange"), (65, "yellow"), (150, "green"), (190, "turquoise"), (255, "blue"), (290, "purple"), (335, "magenta"), (361, "red")):
        if h < grenze:
            return name


def kopf():
    h = {"Content-Type": "application/json"}
    k = os.environ.get("PIXELLAB_API_KEY")
    if k:
        h["Authorization"] = f"Bearer {k}"
    return h


def einmal(method, pfad, body=None):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(API + pfad, data=data, method=method, headers=kopf())
    with urllib.request.urlopen(req, timeout=240) as r:
        return json.loads(r.read())


def guthaben():
    return einmal("GET", "/balance")["subscription"]["generations"]


def klubs():
    return {t["id"]: t for t in json.load(open(DATEN))["teams"]}


def bestelle(klub_id, alle, ersetzen=False):
    if klub_id not in alle:
        sys.exit(f"{klub_id}: unbekannter Klub")
    if klub_id not in MOTIVE:
        sys.exit(f"{klub_id}: kein Sinnbild in MOTIVE, Abbruch")
    sinnbild = MOTIVE[klub_id]
    farbe = f"{farbwort(alle[klub_id]['farben'][0])} and dark"
    datei = klub_id + ".png"
    ziel = os.path.join(ZIEL, datei)
    if os.path.exists(ziel) != ersetzen:
        print(f"{datei}: {'fehlt, nichts zu ersetzen' if ersetzen else 'existiert schon'}, uebersprungen")
        return
    vorher = guthaben()
    if vorher - 2 < RESERVE:
        sys.exit(f"Guthaben {vorher:.1f}: Reserve {RESERVE} waere beruehrt, Abbruch")
    prompt = f"{STIL_VORN}{sinnbild}, {STIL_HINTEN.format(farbe=farbe)}"
    saat = 21000 + sorted(alle).index(klub_id) + (500 * ERSETZ.get(klub_id, 1) if ersetzen else 0)
    body = {"description": prompt, "image_size": {"width": GROESSE, "height": GROESSE}, "no_background": True, "seed": saat}
    r = einmal("POST", "/create-image-pixflux", body)  # genau ein POST; jede Ausnahme bricht den Lauf ab
    b = r["image"]["base64"]
    if "," in b[:40]:
        b = b.split(",", 1)[1]
    os.makedirs(ZIEL, exist_ok=True)
    Image.open(io.BytesIO(base64.b64decode(b))).convert("RGBA").save(ziel, "PNG")
    gen = (r.get("usage") or {}).get("generations")
    nachher = guthaben()
    qpfad = os.path.join(ZIEL, "quellen.json")
    q = json.load(open(qpfad)) if os.path.exists(qpfad) else {}
    alt = q.get(datei) if ersetzen else None
    q[datei] = {"paket": "PixelLab", "endpunkt": "/create-image-pixflux", "groesse": f"{GROESSE}x{GROESSE}",
                "bezug": f"Auslandsklub {klub_id} ({alle[klub_id]['name']})", "saat": saat, "generationen": gen,
                "guthaben_vorher": round(vorher, 2), "guthaben_nachher": round(nachher, 2), "prompt": prompt}
    if alt:
        q[datei]["ersetzt"] = [*alt.pop("ersetzt", []), alt]
    json.dump(q, open(qpfad, "w"), indent=1, ensure_ascii=False)
    print(json.dumps({"datei": datei, "usage": r.get("usage"), "vorher": round(vorher, 2), "nachher": round(nachher, 2)}), flush=True)


def main():
    art = sys.argv[1] if len(sys.argv) > 1 else ""
    if art == "guthaben":
        print(guthaben())
    elif art == "liste":
        alle = klubs()
        for k, t in alle.items():
            print(k, "|", t["name"], "|", "da" if os.path.exists(os.path.join(ZIEL, k + ".png")) else "fehlt", "|", "Sinnbild" if k in MOTIVE else "-")
    elif art in ("bestelle", "ersetze"):
        ids = sys.argv[2:]
        if not ids or len(ids) > MAX_JE_AUFRUF:
            sys.exit(f"1 bis {MAX_JE_AUFRUF} Klub-IDs je Aufruf")
        alle = klubs()
        for k in ids:
            bestelle(k, alle, ersetzen=art == "ersetze")
    else:
        sys.exit("bestelle <klubId> ... | ersetze <klubId> ... | guthaben | liste")


if __name__ == "__main__":
    main()
