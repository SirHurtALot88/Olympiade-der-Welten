#!/usr/bin/env python3
"""Takeshi Welle 1 (15.12.): Pappwand Iso-Schraege plus drei fehlende Hindernisse (O09 Dornenhecke, O11 Gegenlauf-Band, O08 Leuchtplattenfeld).

    flock /tmp/pixellab-bestell.lock python3 -I scripts/pixellab-takeshi-welle1-15-12.py bestelle <name>
    python3 -I scripts/pixellab-takeshi-welle1-15-12.py summe | liste | guthaben

Je Name genau EIN POST, nie eine Wiederholung (ein Name im Protokoll wird nie ein zweites Mal bestellt; Neubestellung = neue Namensendung von Hand).
HARTES LIMIT: Welle 1 max. 6 (5 verbraucht), Welle 2 max. 8 weitere, Welle 3 max. 10 weitere, Gesamt 21, danach Pflicht-Halt. Bildgroesse nach echter Groesse (ca. 40 px je Meter, Spiel zeichnet Requisiten x1,6). create-image-pixflux (Iso, freigestellt).
Rohbilder data/generated/takeshi-welle1-roh/, Protokoll data/generated/takeshi-welle1-bestellung.json. Der Netzwerk-Proxy setzt den Schluessel (Platzhalter-Header). Keine Figuren, keine Animationen.
"""
import base64, io, json, os, sys, time, urllib.error, urllib.request
from PIL import Image

WURZEL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
API = "https://api.pixellab.ai/v2"
ROH = os.path.join(WURZEL, "data", "generated", "takeshi-welle1-roh")
PROTOKOLL = os.path.join(WURZEL, "data", "generated", "takeshi-welle1-bestellung.json")
OBERGRENZE = 21.0   # Welle 1: 6, Welle 2 (Freigabe 13:40): max. 8 weitere, Welle 3 (Freigabe 13:44): max. 10 weitere
A = {}

STIL = ("grimy, dark fantasy, gritty, chunky 16-bit pixel art, soft shading, isometric view, a single isolated object cut out on a fully transparent background, "
        "natural free standing silhouette with a ragged irregular bottom edge, no floor, no ground plate, no base, no text, no characters")
EXTRA = {"outline": "single color black outline", "detail": "highly detailed", "view": "low top-down", "no_background": True, "isometric": True}

# Pappwand: der Mauer-Prompt (kam sauber in der Iso-Achse, links unten nach rechts oben) wird fuer Pappe umgeschrieben
A["t_pappwand_iso"] = dict(
    endpunkt="/create-image-pixflux", gen=(256, 192), saat=15501, zweck="G6 Pappwand heil, Iso-Schraege (Laufrichtung links unten nach rechts oben, im Spiel spiegelbar)",
    prompt=("a long straight stage prop wall made of beige cardboard panels, seen diagonally from a corner, running from the lower left to the upper right, "
            "a crude painted grey stone brick pattern on the cardboard, a flat top edge with frayed torn paper, "
            "both the long front face and the short thin end face visible, small wooden triangle braces at the back, the wall is tall and plain, " + STIL),
    extra=EXTRA)
A["t_dornen"] = dict(
    endpunkt="/create-image-pixflux", gen=(160, 112), saat=15502, zweck="O09/G9 Dornenhecke, gerades Stueck ca. 3 m breit und 1 m hoch",
    prompt=("a long low hedge of thick dark thorny bramble with sharp long spikes and a few dead red leaves, seen diagonally from a corner, running from the lower left to the upper right, "
            "a dense tangled wall of thorns about waist high, " + STIL),
    extra=EXTRA)
A["t_dornen2"] = dict(
    endpunkt="/create-image-pixflux", gen=(160, 112), saat=15505, zweck="O09/G9 Dornenhecke, zweiter Versuch (erster war Pflanzkasten mit Gras und Bluete)",
    prompt=("a thick tangle of dead leafless black twisted thorn branches with many long sharp pale yellow thorns pointing in all directions, a barbed thicket barrier about waist high, "
            "no leaves, no flowers, no grass, no planter box, seen diagonally from a corner, running from the lower left to the upper right, " + STIL),
    extra=EXTRA)
A["t_band"] = dict(
    endpunkt="/create-image-pixflux", gen=(192, 128), saat=15503, zweck="O11 Gegenlauf-Band, Laufband mit Rollen ca. 3 m lang",
    prompt=("a short wooden and iron treadmill conveyor belt, a flat dark leather belt with cross slats stretched over thick wooden rollers in a low wooden frame with iron gears at the ends, "
            "seen diagonally from a corner, running from the lower left to the upper right, " + STIL),
    extra=EXTRA)
A["t_platten"] = dict(
    endpunkt="/create-image-pixflux", gen=(160, 128), saat=15504, zweck="O08 Leuchtplattenfeld, 3x3 Steinplatten, einige leuchten",
    prompt=("a small square patch of nine square grey stone floor slabs in three rows, three of the slabs glow with a warm orange light and carved runes, the others are dark and worn, "
            "thin dark gaps between the slabs, seen diagonally from above, " + STIL.replace("no floor, no ground plate, no base, ", "")),
    extra=EXTRA)

# ---- Welle 2 ----
A["t_platten2"] = dict(
    endpunkt="/create-image-pixflux", gen=(160, 112), saat=15511, zweck="O08 Leuchtplattenfeld v2: flache Bodenplatten, buendig im Pflaster",
    prompt=("nine perfectly flat square grey stone floor tiles in a three by three grid laid flush with the ground, completely flat with no height, no thickness, no blocks, "
            "thin dark gaps between the tiles, faint carved runes on each tile, seen diagonally from above, a flat floor patch with a slightly ragged edge, "
            "grimy, dark fantasy, gritty, chunky 16-bit pixel art, soft shading, isometric view, cut out on a fully transparent background, no text, no characters"),
    extra=EXTRA)
A["t_tuerenwand"] = dict(
    endpunkt="/create-image-pixflux", gen=(256, 160), saat=15512, zweck="O03 Gabelung: Tuerenwand, drei Holztueren nebeneinander in einer Wand, Laufrichtung links unten nach rechts oben",
    prompt=("a long straight low stone wall with three closed wooden doors side by side in a row, one door plain brown, one door painted with a red cross, one door with iron bands, "
            "seen diagonally from a corner, running from the lower left to the upper right, both the long front face and the short end face visible, weathered grey stone, " + STIL),
    extra=EXTRA)
A["t_schlamm"] = dict(
    endpunkt="/create-image-pixflux", gen=(192, 112), saat=15513, zweck="O05 Schlammgrube Iso, flaches Schlammfeld mit tiefen Spuren",
    prompt=("a flat oval patch of thick wet dark brown mud lying on the ground, deep boot tracks and a few puddles in it, a few small stones at the muddy rim, "
            "seen diagonally from above, flat with no height, grimy, dark fantasy, gritty, chunky 16-bit pixel art, soft shading, isometric view, cut out on a fully transparent background, "
            "ragged organic edge, no text, no characters"),
    extra=EXTRA)
A["t_raetseltor"] = dict(
    endpunkt="/create-image-pixflux", gen=(192, 192), saat=15514, zweck="O06 Raetseltor mit drehbaren Scheiben, geschlossen",
    prompt=("a small closed stone gate in a short stone wall, the closed door covered by three big round carved stone discs with glowing orange rune symbols that can be turned, "
            "seen diagonally from a corner, running from the lower left to the upper right, weathered grey stone, small moss patches, " + STIL),
    extra=EXTRA)
A["t_bogen"] = dict(
    endpunkt="/create-image-pixflux", gen=(256, 192), saat=15515, zweck="Start-/Zielbogen Takeshi, breit (mehrere Spuren), Banner oben",
    prompt=("a wide wooden and stone start and finish arch gate for a race, two thick wooden posts on stone bases joined by a heavy wooden crossbeam with a red cloth banner hanging from it, "
            "seen diagonally from a corner, running from the lower left to the upper right, the opening between the posts is empty, " + STIL),
    extra=EXTRA)
A["t_wegweiser"] = dict(
    endpunkt="/create-image-pixflux", gen=(96, 128), saat=15516, zweck="O03 Wegweiser, drei Holzschilder an Pfosten (Text ist Code, Schilder leer)",
    prompt=("a rough wooden signpost with three blank plank signs pointing in three directions, stuck in the ground, seen diagonally from above, the signs are blank without any writing, " + STIL),
    extra=EXTRA)

# ---- Welle 3 ----
A["t_fegearm"] = dict(
    endpunkt="/create-image-pixflux", gen=(224, 176), saat=15521, zweck="O01 Fegearm: schwerer Balken auf Nabe (Dreh-Achse), Takt-Falle",
    prompt=("a heavy wooden sweeping arm trap: a thick iron-banded wooden beam attached at its middle to a short stout stone hub post with a big iron cap, the long beam sticks out straight to both sides at knee height, "
            "a red painted wedge marking at one end of the beam, seen diagonally from a corner, " + STIL),
    extra=EXTRA)
A["t_kanone"] = dict(
    endpunkt="/create-image-pixflux", gen=(160, 128), saat=15522, zweck="O02 Kanone auf Steinplattform, Takt-Falle",
    prompt=("a squat black iron cannon on a small wooden wheeled carriage standing on a low round stone platform, the barrel points to the lower right, a stack of three round cannonballs next to it, "
            "seen diagonally from a corner, " + STIL),
    extra=EXTRA)
A["t_wippe"] = dict(
    endpunkt="/create-image-pixflux", gen=(224, 144), saat=15523, zweck="O10 Balken-Wippe mit Gegengewicht, Laufrichtung links unten nach rechts oben",
    prompt=("a long narrow wooden plank balance beam seesaw resting tilted on a stone fulcrum block in the middle, a heavy stone counterweight hanging from a rope at the low end, "
            "seen diagonally from a corner, running from the lower left to the upper right, " + STIL),
    extra=EXTRA)
A["t_zielband"] = dict(
    endpunkt="/create-image-pixflux", gen=(256, 160), saat=15524, zweck="Zielband: zwei Pfosten mit gespanntem Zielband (Schachbrett), Spur frei",
    prompt=("two short wooden posts with a taut black and white checkered finish line ribbon stretched between them at chest height, a small flag on top of each post, "
            "seen diagonally from a corner, running from the lower left to the upper right, the space between the posts is empty, " + STIL),
    extra=EXTRA)
A["t_bank"] = dict(
    endpunkt="/create-image-pixflux", gen=(128, 80), saat=15525, zweck="Wartebank (statt Aus-Bank, kein Ausscheiden): einfache Holzbank am Rand",
    prompt=("a simple rough wooden bench with a back rest, weathered dark planks, seen diagonally from a corner, running from the lower left to the upper right, " + STIL),
    extra=EXTRA)
A["t_startgatter"] = dict(
    endpunkt="/create-image-pixflux", gen=(256, 160), saat=15526, zweck="Startgatter: Holzgatter mit vier Boxen/Spuren, vorne offen",
    prompt=("a wooden race starting gate with four narrow lanes separated by short wooden fences, a heavy wooden crossbar across the front that can drop, open at the back, "
            "seen diagonally from a corner, running from the lower left to the upper right, " + STIL),
    extra=EXTRA)

A["t_startgatter2"] = dict(
    endpunkt="/create-image-pixflux", gen=(256, 160), saat=15527, zweck="Startgatter zweiter Versuch (erster war ein Pferch mit Bodenplatte): Reihe aus vier Startboxen, nur Holzrahmen",
    prompt=("a straight row of four narrow side by side wooden starting stalls like a horse race starting gate, built only from thin wooden posts and rails, "
            "each stall is an open frame with a heavy wooden front bar that can drop, there is no floor inside the stalls, seen diagonally from a corner, running from the lower left to the upper right, " + STIL),
    extra=EXTRA)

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
