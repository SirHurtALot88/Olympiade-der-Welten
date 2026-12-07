#!/usr/bin/env python3
"""Stilprobe 07.12.: EINE Figur (Amarie) ueber zwei guenstigere Wege, nur Rotationen.
Genau EIN POST je Weg, nie wiederholt (jeder Fehler beim POST beendet das Skript).
Aufruf: PIXELLAB_API_KEY=... flock /tmp/pixellab-bestell.lock python3 -I bestelle-stilprobe.py <v3|proflash>
Schreibt bestellung-<weg>.json und die Rotationen nach <weg>/ neben dieses Skript."""
import base64, json, os, subprocess, sys, time, urllib.request, urllib.error

API = "https://api.pixellab.ai/v2"
HIER = os.path.dirname(os.path.abspath(__file__))
WURZEL = os.path.abspath(os.path.join(HIER, "..", "..", ".."))
KEY = os.environ.get("PIXELLAB_API_KEY") or sys.exit("PIXELLAB_API_KEY fehlt")
SUBJ = json.load(open(os.path.join(WURZEL, "docs/design/figuren-kader-dp-21-11/subjekte.json")))["amarie"]
STILANKER = "public/sprites/figuren/zyra/south.png"


def ruf(method, path, body=None):
    req = urllib.request.Request(API + path, data=json.dumps(body).encode() if body is not None else None,
                                 method=method, headers={"Authorization": f"Bearer {KEY}", "Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=180) as r:
        return json.loads(r.read())


def get(path):
    for i in range(6):
        try:
            return ruf("GET", path)
        except Exception as e:  # nur GET wird wiederholt
            if i == 5:
                raise
            time.sleep(10)


def main():
    weg = sys.argv[1]
    ziel = os.path.join(HIER, f"bestellung-{weg}.json")
    if os.path.exists(ziel):
        sys.exit(f"{ziel} existiert: dieser Weg wurde schon bestellt, kein zweiter POST")
    if weg == "v3":
        endpoint = "/create-character-v3"
        body = {"description": SUBJ["beschreibung"], "image_size": {"width": 80, "height": 80},
                "view": "low top-down", "template_id": "custom"}
    elif weg == "proflash":
        endpoint = "/create-character-pro-flash"
        b64 = base64.b64encode(open(os.path.join(WURZEL, STILANKER), "rb").read()).decode()
        body = {"description": SUBJ["beschreibung"], "image_size": {"width": 80, "height": 80},
                "view": "low top-down", "template_id": "custom", "n_directions": 8,
                "style_image": {"image": {"type": "base64", "format": "png", "base64": b64},
                                "size": {"width": 80, "height": 80},
                                "usage_description": "Style reference only: match the outline, shading and level of detail of this pixel art sprite. Do not copy the character, its colours or its weapon."},
                "style_options": {"color_palette": False, "outline": True, "detail": True, "shading": True}}
    else:
        sys.exit("weg: v3 | proflash")
    log = {"weg": weg, "endpoint": endpoint,
           "body_ohne_bild": json.loads(json.dumps(body, default=str).replace(body.get("style_image", {}).get("image", {}).get("base64", "\0"), "<base64 " + STILANKER + ">")),
           "balance_vorher": get("/balance")["subscription"]["generations"]}
    json.dump(log, open(ziel, "w"), indent=1, ensure_ascii=False)  # Sperrdatei VOR dem POST
    try:
        r = ruf("POST", endpoint, body)  # der eine POST
    except urllib.error.HTTPError as e:
        log["post_fehler"] = f"HTTP {e.code}: {e.read().decode(errors='replace')[:1500]}"
        json.dump(log, open(ziel, "w"), indent=1, ensure_ascii=False)
        sys.exit(log["post_fehler"])
    log["post_antwort"] = r
    json.dump(log, open(ziel, "w"), indent=1, ensure_ascii=False)
    print("POST ok:", json.dumps(r)[:600], flush=True)
    cid, job = r["character_id"], r["background_job_id"]
    t0 = time.time()
    while time.time() - t0 < 25 * 60:
        j = get(f"/background-jobs/{job}")
        if j.get("status") in ("completed", "failed"):
            break
        time.sleep(10)
    log["job"] = j
    log["usage_generations"] = (j.get("usage") or {}).get("generations")
    c = None
    while time.time() - t0 < 25 * 60:
        c = get(f"/characters/{cid}")
        if c.get("status") in ("completed", "failed"):
            break
        time.sleep(10)
    log["character"] = {k: v for k, v in (c or {}).items() if k != "animations"}
    log["balance_nachher"] = get("/balance")["subscription"]["generations"]
    json.dump(log, open(ziel, "w"), indent=1, ensure_ascii=False)
    os.makedirs(os.path.join(HIER, weg), exist_ok=True)
    for richtung, url in ((c or {}).get("rotation_urls") or {}).items():
        if url:
            subprocess.run(["curl", "-sS", "-A", "oly-figuren-export", "-o", os.path.join(HIER, weg, richtung + ".png"), url], check=True)
    print("job:", j.get("status"), "usage:", j.get("usage"), "size:", (c or {}).get("size"), "balance:", log["balance_vorher"], "->", log["balance_nachher"])


main()
