#!/usr/bin/env python3
"""PixelLab-Assets fuer die Zeitfahren-Iso-Darstellung (12.12.): Bodenkacheln, Hoehen-Bausteine, Requisiten je Strecken-Typ.

    flock /tmp/pixellab-bestell.lock python3.13 -I scripts/pixellab-zeitfahren-assets-12-12.py bestelle <name> [<name> ...]
    python3.13 -I scripts/pixellab-zeitfahren-assets-12-12.py guthaben
    python3.13 -I scripts/pixellab-zeitfahren-assets-12-12.py liste
    python3.13 -I scripts/pixellab-zeitfahren-assets-12-12.py summe

Je Auftrag genau EIN POST, KEINE Wiederholung: jeder Fehler bricht ab. Ein Name, zu dem schon ein Protokolleintrag
steht, wird uebersprungen (auch nach Fehler: der POST ist dann schon hinaus). Obergrenze 300 Generationen laut Chris
(12.12.), bei 280 wird gestoppt (SCHRANKE). Keine Figuren, keine Animationen. Rohbilder: data/generated/zeitfahren-assets-roh/,
Protokoll: data/generated/zeitfahren-assets-bestellung.json (Prompt, Saat, Endpunkt, usage.generations, Guthaben vorher/nachher).
Der Schluessel kommt vom Netzwerk-Proxy (Platzhalter-Header).
"""
import base64
import io
import json
import os
import sys
import time
import urllib.error
import urllib.request

from PIL import Image

WURZEL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
API = "https://api.pixellab.ai/v2"
ROH = os.path.join(WURZEL, "data", "generated", "zeitfahren-assets-roh")
PROTOKOLL = os.path.join(WURZEL, "data", "generated", "zeitfahren-assets-bestellung.json")
STARTGUTHABEN = 2700.046  # /balance am 12.12. vor der ersten Bestellung
OBERGRENZE, SCHRANKE = 300.0, 280.0

# Prompt-Bausteine nach docs/design/iso-alle-20-konzept-12-12.md, 3.1
ANSICHT = "isometric view, 2:1 dimetric projection, seen from the south, object standing on the ground plane"
RASTER = "pixel art game asset, same pixel density as an 80x80 chibi character sprite, crisp hard pixels, no anti-aliasing, no gradients, no blur"
STIL = "cute chibi proportions, chunky and stubby shapes, oversized details, rounded corners, clean single color dark outline, at most three shades per material, saturated colors"
DRECK = "slightly grimy dark fantasy, worn, weathered, dirt stains"
TECHNIK = "transparent background, no ground shadow baked in, no text, no logo, single object centered"

A = {}


def tiles(name, beschreibung, saat, zweck, size=48, feature=None, **extra):
    A[name] = dict(art="tiles", prompt=beschreibung, saat=saat, zweck=zweck, size=size, feature=feature, extra=extra)


def objekt(name, art, w, h, motiv, saat, zweck, dreck=True, extra=None):
    prompt = f"{motiv}, {ANSICHT}, {RASTER}, {STIL}, {DRECK if dreck else ''}, {TECHNIK}".replace(", ,", ",")
    A[name] = dict(art=art, gen=(w, h), prompt=prompt, saat=saat, zweck=zweck, extra=extra or {})


# ---------------------------------------------------------------- Stilprobe
tiles("probe_boden", "1). grass meadow 2). packed brown dirt path 3). yellow beach sand 4). grey cobblestone", 1201,
      "Stilprobe: vier Iso-Bodenkacheln (Wiese, Erdweg, Sand, Pflaster) 48 breit",
      tile_view_angle=30, tile_depth_ratio=0.0)
objekt("probe_palme_flux", "pixflux", 64, 96, "short stubby chibi palm tree with a fat curved trunk and a few big drooping green leaves, coconuts", 1211,
       "Stilprobe: Palme, pixflux", extra={"isometric": True})
objekt("probe_palme_pixen", "pixen", 64, 96, "short stubby chibi palm tree with a fat curved trunk and a few big drooping green leaves, coconuts", 1211,
       "Stilprobe: Palme, pixen", extra={"view": "high top-down", "direction": "south"})

NOBASE = "isolated object only, no ground patch, no base, no grass or dirt under it"
PX = {"view": "high top-down", "direction": "south"}
objekt("probe_palme_b", "pixen", 64, 96, "short stubby chibi palm tree with a fat curved trunk and a few big drooping green leaves, coconuts, " + NOBASE, 1212,
       "Stilprobe: Palme ohne Sockel, pixen", extra=PX)
objekt("probe_stein_pfeiler", "pixen", 48, 80, "short fat chibi hell obelisk of black basalt with glowing orange lava cracks and a small horned skull on top, " + NOBASE, 1213,
       "Stilprobe Dark-Fantasy: Hoellen-Pfeiler", extra=PX)
objekt("probe_station_kiste", "pixen", 64, 64, "chunky chibi sci-fi cargo crate of dented dark steel with yellow hazard stripes, glowing cyan lights, one oversized bolt on each corner, " + NOBASE, 1214,
       "Stilprobe Dark-Fantasy-SciFi: Stations-Kiste", extra=PX)
objekt("probe_wolkenbaum", "pixen", 64, 96, "chubby chibi heaven cloud pillar with a broken marble column on top, gold trim, a small cracked halo leaning on it, " + NOBASE, 1215,
       "Stilprobe Himmel: Wolkensaeule", extra=PX)
objekt("probe_zuschauer", "pixen", 96, 64, "group of three chunky chibi cartoon undead and demon spectators standing side by side cheering with raised arms, one zombie, one little red imp holding a flag, one skeleton, " + NOBASE, 1216,
       "Stilprobe Dark-Fantasy: Zuschauergruppe", dreck=False, extra=PX)
tiles("probe_boden_dark", "1). black basalt with glowing orange lava cracks 2). fluffy white and pink heaven cloud floor 3). riveted dark steel grating of a space station with cyan light strips 4). poisonous green swamp mud with bone fragments", 1222,
      "Stilprobe Dark-Fantasy: vier Iso-Bodenkacheln (Hoelle, Himmel, Station, Untoten-Sumpf) 48 breit",
      tile_view_angle=30, tile_depth_ratio=0.0)
# tiles-pro tileset mit elevation scheitert fuer 48er Kacheln (API: elevation nur 0-6 Punkte, 422, nicht berechnet) -> Hoehenblock als Objekt
objekt("probe_block", "pixen", 48, 48, "raised isometric terrain block of black basalt, one meter high, flat top with glowing orange lava cracks, visible front left and front right cliff faces of rough dark rock, same material on top, fills the whole 48 pixel wide diamond footprint", 1224,
       "Stilprobe: Hoehenblock 1 m (Deckel 48x24 plus Wand 24), Basalt", extra={"view": "high top-down", "direction": "south"})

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


def warte(job):
    t0 = time.time()
    while True:
        time.sleep(6)
        j = einmal("GET", f"/background-jobs/{job}", timeout=120)
        if j.get("status") in ("completed", "succeeded", "done"):
            return j
        if j.get("status") in ("failed", "error", "cancelled"):
            raise RuntimeError(f"Job {job}: {json.dumps(j)[:400]}")
        if time.time() - t0 > 900:
            raise RuntimeError(f"Job {job} nach 900 s nicht fertig (nur GET wiederholen, nie den POST)")


def lade(url):
    """Download (GET, darf wiederholt werden; nie der POST)."""
    for v in range(6):
        try:
            return urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"}), timeout=60).read()
        except Exception:
            time.sleep(5 * (v + 1))
    raise RuntimeError("Download nach 6 Versuchen fehlgeschlagen: " + url)


def holen(name):
    """Nur Download eines schon bezahlten Tiles-Auftrags (kein POST)."""
    p = protokoll()
    e = p[name]
    tj = einmal("GET", f"/tiles-pro/{e['tile_id']}", timeout=120)
    for i, k in enumerate(sorted(tj["storage_urls"], key=lambda x: int("".join(c for c in x if c.isdigit()) or 0))):
        Image.open(io.BytesIO(lade(tj["storage_urls"][k]))).convert("RGBA").save(os.path.join(ROH, f"{name}_{i:02d}.png"), "PNG", optimize=True)
    e.update(status="ok", generationen=e.get("generationen") or 10.0, dateien=[f"{name}_{i:02d}.png" for i in range(len(tj["storage_urls"]))],
             hinweis="Download beim ersten Lauf mit 503 gescheitert, Auftrag war bezahlt; Bilder per GET nachgeholt")
    schreibe(p)
    print(name, "geholt", len(tj["storage_urls"]))


def bestelle(name):
    a = A[name]
    p = protokoll()
    if name in p:
        print(f"{name}: steht schon im Protokoll ({p[name].get('status')}), uebersprungen")
        return
    if verbraucht(p) >= SCHRANKE:
        sys.exit(f"STOPP: {verbraucht(p):.1f} Generationen verbraucht, Schranke {SCHRANKE}. Melden.")
    os.makedirs(ROH, exist_ok=True)
    vorher = guthaben()
    ep = {"tiles": "/create-tiles-pro", "pixflux": "/create-image-pixflux", "pixen": "/create-image-pixen"}[a["art"]]
    eintrag = {"endpunkt": "/v2" + ep, "prompt": a["prompt"], "saat": a["saat"], "zweck": a["zweck"],
               "datum": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), "gen_vorher": round(vorher, 3), "status": "POST gesendet"}
    if a["art"] == "tiles":
        body = {"description": a["prompt"], "tile_type": "isometric", "tile_size": a["size"], "seed": a["saat"]}
        if a["feature"]:
            body["tile_feature"] = a["feature"]
        body.update(a["extra"])
    else:
        w, h = a["gen"]
        eintrag["gen"] = [w, h]
        body = {"description": a["prompt"], "image_size": {"width": w, "height": h}, "no_background": True, "seed": a["saat"]}
        body.update(a["extra"])
    eintrag["body"] = {k: v for k, v in body.items() if k != "description"}
    p[name] = eintrag
    schreibe(p)  # vor dem POST: ein Abbruch danach darf nie zu einem zweiten POST fuehren
    try:
        r = einmal("POST", ep, body)
        usage = r.get("usage")
        if a["art"] == "tiles":
            job, tid = r["background_job_id"], r["tile_id"]
            eintrag.update(job=job, tile_id=tid, usage_post=usage)
            schreibe(p)
            j = warte(job)
            usage = j.get("usage") or usage
            tj = einmal("GET", f"/tiles-pro/{tid}", timeout=120)
            eintrag["tile_kind"] = tj.get("kind")
            eintrag["tile_rules"] = tj.get("tile_rules")
            bilder = []
            for k in sorted(tj["storage_urls"], key=lambda x: int("".join(c for c in x if c.isdigit()) or 0)):
                roh = lade(tj["storage_urls"][k])
                bilder.append(Image.open(io.BytesIO(roh)).convert("RGBA"))
        else:
            bilder = [bild_aus(r["image"])]
    except Exception as e:  # kein zweiter Versuch
        eintrag["status"] = f"FEHLER: {e}"
        try:
            eintrag["gen_nachher"] = round(guthaben(), 3)
        except Exception:
            pass
        schreibe(p)
        sys.exit(f"{name}: {e}")
    dateien = []
    for i, im in enumerate(bilder):
        d = f"{name}.png" if len(bilder) == 1 else f"{name}_{i:02d}.png"
        im.save(os.path.join(ROH, d), "PNG", optimize=True)
        dateien.append(d)
    nachher = guthaben()
    gen = (usage or {}).get("generations")
    eintrag.update(status="ok", usage=usage, generationen=gen, gen_nachher=round(nachher, 3), dateien=dateien,
                   groesse=[list(b.size) for b in bilder][:1])
    schreibe(p)
    print(f"{name}: ok, {gen} Generationen (Konto {vorher:.2f} -> {nachher:.2f}), {len(bilder)} Bild(er) {bilder[0].size}, "
          f"gesamt {verbraucht(p):.1f}")


if __name__ == "__main__":
    kmd = sys.argv[1] if len(sys.argv) > 1 else "liste"
    if kmd == "guthaben":
        print(guthaben())
    elif kmd == "summe":
        p = protokoll()
        print(f"verbraucht laut Protokoll: {verbraucht(p):.2f} von {OBERGRENZE} (Schranke {SCHRANKE}); Konto jetzt {guthaben():.2f}, Start {STARTGUTHABEN}")
    elif kmd == "liste":
        p = protokoll()
        for n, a in A.items():
            print(f"{n:28s} {'ok' if n in p else '--'}  {a['zweck']}")
    elif kmd == "holen":
        holen(sys.argv[2])
    elif kmd == "bestelle":
        for n in sys.argv[2:]:
            bestelle(n)
    else:
        sys.exit("unbekannter Befehl")
