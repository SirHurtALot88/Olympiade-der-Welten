#!/usr/bin/env python3
"""PixelLab-Kernsatz fuer die drei Pilot-Welten (12.12.): Liga-Schicht, Orbitalring Kranz-7, Himmelsfeste, Hoellenschlund.

    flock /tmp/pixellab-bestell.lock python3.13 -I scripts/pixellab-pilot-welten-12-12.py bestelle <name> [<name> ...]
    python3.13 -I scripts/pixellab-pilot-welten-12-12.py guthaben | liste | summe

Je Auftrag genau EIN POST, KEINE Wiederholung (nur Downloads per GET werden wiederholt). Ein Name mit Protokolleintrag wird
uebersprungen. Rahmen laut Chris (12.12.): hoechstens 272 Generationen, bei 260 wird gestoppt (SCHRANKE). Keine Figuren, keine
Animationen. Rohbilder: data/generated/pilot-welten-roh/, Protokoll: data/generated/pilot-welten-bestellung.json.
Der Schluessel kommt vom Netzwerk-Proxy (Platzhalter-Header). Teileliste: scripts/pilot-welten-teile.py.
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

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
WURZEL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
API = "https://api.pixellab.ai/v2"
ROH = os.path.join(WURZEL, "data", "generated", "pilot-welten-roh")
PROTOKOLL = os.path.join(WURZEL, "data", "generated", "pilot-welten-bestellung.json")
STARTGUTHABEN = 2672.046  # /balance am 12.12. vor der ersten Bestellung dieses Auftrags
OBERGRENZE, SCHRANKE = 272.0, 260.0

import importlib.util
_spec = importlib.util.spec_from_file_location("teile", os.path.join(os.path.dirname(os.path.abspath(__file__)), "pilot-welten-teile.py"))
_teile = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(_teile)
A = _teile.A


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
    elif kmd == "neu":
        # bewusste Nachbestellung eines misslungenen Teils (Prompt in der Teileliste ggf. vorher geaendert) oder eines Auftrags, der
        # nachweislich nichts gekostet hat (FEHLER und Konto unveraendert). Alter Eintrag bleibt als <name>@vN im Protokoll.
        n = sys.argv[2]
        p = protokoll()
        alt = p.get(n)
        if alt is None:
            sys.exit("kein Eintrag, nimm bestelle")
        if str(alt.get("status", "")).startswith("FEHLER") and alt.get("gen_nachher") != alt.get("gen_vorher"):
            sys.exit("FEHLER mit Kontoaenderung: moeglicherweise bezahlt, nicht neu bestellen")
        v = 1
        while f"{n}@v{v}" in p:
            v += 1
        p[f"{n}@v{v}"] = p.pop(n)
        if len(sys.argv) > 3:
            A[n]["saat"] = int(sys.argv[3])
        schreibe(p)
        bestelle(n)
    elif kmd == "bestelle":
        for n in sys.argv[2:]:
            bestelle(n)
    else:
        sys.exit("unbekannter Befehl")
