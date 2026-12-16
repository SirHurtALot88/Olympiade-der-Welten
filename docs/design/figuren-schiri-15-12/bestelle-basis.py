#!/usr/bin/env python3
"""Schiri-Grundfigur ohne Animationen (Chris 15.12.: "Schiris genauso generieren wie alle bisherigen Figuren", Kopie von docs/design/figuren-basis-07-12/bestelle-basis.py).
Kanon-Weg wie alle Bestandsfiguren: POST /create-character-pro, 80x80, create_from_concept mit dem Originalbild
(Schiri-Portraet public/portraits/schiedsrichter/<id>.png), template_id custom, view low top-down, kein Stil-Anker. 8 Richtungen.
Genau EIN POST je Figur: <slug>/bestellung.json wird VOR dem POST angelegt und sperrt einen zweiten Lauf.
Keine Animation. Aufruf aus der Repo-Wurzel:
  flock /tmp/pixellab-bestell.lock python3 -I docs/design/figuren-schiri-15-12/bestelle-basis.py <slug> [--zweit]
--zweit: die eine erlaubte Zweitbestellung mit 'beschreibung_2', Bilder nach <slug>/zweitbestellung/, Protokoll <slug>/bestellung-2.json."""
import base64, json, os, subprocess, sys, time, urllib.request, urllib.error

API = "https://api.pixellab.ai/v2"
HIER = os.path.dirname(os.path.abspath(__file__))
ERWARTET = 10


def kopf():
    h = {"Content-Type": "application/json"}
    if os.environ.get("PIXELLAB_API_KEY"):
        h["Authorization"] = "Bearer " + os.environ["PIXELLAB_API_KEY"]
    return h  # sonst setzt der Proxy den Schluessel ein


def ruf(method, path, body=None):
    req = urllib.request.Request(API + path, data=json.dumps(body).encode() if body is not None else None,
                                 method=method, headers=kopf())
    with urllib.request.urlopen(req, timeout=300) as r:
        return json.loads(r.read())


def get(path):
    for i in range(6):
        try:
            return ruf("GET", path)
        except Exception:  # nur GET wird wiederholt
            if i == 5:
                raise
            time.sleep(10)


def ohne_bilder(x):
    if isinstance(x, dict):
        return {k: (f"<base64 {len(v)} Zeichen>" if k == "base64" and isinstance(v, str) else ohne_bilder(v)) for k, v in x.items()}
    if isinstance(x, list):
        return [ohne_bilder(v) for v in x]
    return x


def main():
    slug = sys.argv[1]
    zweit = "--zweit" in sys.argv  # die eine erlaubte Zweitbestellung (Chris 07.12.), Text aus 'beschreibung_2'
    s = json.load(open(os.path.join(HIER, "subjekte.json")))[slug]
    if zweit:
        s = dict(s, beschreibung=s["beschreibung_2"])
    ordner = os.path.join(HIER, slug, "zweitbestellung") if zweit else os.path.join(HIER, slug)
    os.makedirs(ordner, exist_ok=True)
    ziel = os.path.join(HIER, slug, "bestellung-2.json" if zweit else "bestellung.json")
    if os.path.exists(ziel):
        sys.exit(f"{ziel} existiert: schon bestellt, kein zweiter POST")
    body = {"description": s["beschreibung"], "image_size": {"width": 80, "height": 80}, "method": "create_from_concept",
            "concept_image": {"type": "base64", "format": "png" if s["konzeptbild"].endswith(".png") else "jpeg",
                              "base64": base64.b64encode(open(s["konzeptbild"], "rb").read()).decode()},
            "template_id": "custom", "view": "low top-down"}
    log = {"slug": slug, "spieler_id": s["spieler_id"], "endpoint": "/create-character-pro", "body_ohne_bild": ohne_bilder(body),
           "konzeptbild": s["konzeptbild"], "erwartet_generationen": ERWARTET,
           "balance_vorher": get("/balance")["subscription"]["generations"]}
    json.dump(log, open(ziel, "w"), indent=1, ensure_ascii=False)  # Sperrdatei VOR dem POST
    try:
        r = ruf("POST", "/create-character-pro", body)  # der eine POST
    except urllib.error.HTTPError as e:
        log["post_fehler"] = f"HTTP {e.code}: {e.read().decode(errors='replace')[:1500]}"
        json.dump(log, open(ziel, "w"), indent=1, ensure_ascii=False)
        sys.exit(log["post_fehler"])
    log["post_antwort"] = ohne_bilder(r)
    json.dump(log, open(ziel, "w"), indent=1, ensure_ascii=False)
    print("POST ok:", json.dumps(ohne_bilder(r))[:400], flush=True)
    cid = r["character_id"]
    try:
        ruf("PATCH", f"/characters/{cid}/tags", {"tags": [slug]})
        log["tag"] = slug
    except Exception as e:  # noqa
        log["tag_fehler"] = str(e)[:300]
    job = r.get("background_job_id")
    j = {}
    t0 = time.time()
    while job and time.time() - t0 < 25 * 60:
        j = get(f"/background-jobs/{job}")
        if j.get("status") in ("completed", "failed"):
            break
        time.sleep(8)
    log["job"] = ohne_bilder(j)
    log["usage_generations"] = (j.get("usage") or {}).get("generations")
    c = {}
    t0 = time.time()
    while time.time() - t0 < 20 * 60:
        c = get(f"/characters/{cid}")
        if c.get("status") in ("completed", "failed"):
            break
        time.sleep(10)
    log["character"] = {k: v for k, v in c.items() if k != "animations"}
    for richtung, url in (c.get("rotation_urls") or {}).items():
        if url:
            subprocess.run(["curl", "-sS", "-A", "oly-figuren-export", "-o", os.path.join(ordner, richtung + ".png"), url], check=True)
    log["balance_nachher"] = get("/balance")["subscription"]["generations"]
    json.dump(log, open(ziel, "w"), indent=1, ensure_ascii=False)
    print(slug, "cid", cid, "size", c.get("size"), "usage:", log["usage_generations"],
          "balance:", log["balance_vorher"], "->", log["balance_nachher"], flush=True)


main()
