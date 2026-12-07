#!/usr/bin/env python3
"""Amarie in 168x168 ueber den Kanon-Weg (Chris, 07.12.: "das mit amarie auch noch mal machen"), wie der Pro-168-Abyssalfin:
  pro-basis  /create-character-pro 168x168, create_from_concept mit dem Originalbild (portraet.jpg =
             public/portraits/amarie.jpg), Beschreibung wortgleich der Kanon-Amarie
             (docs/design/figuren-kader-dp-21-11/subjekte.json), template custom, view low top-down, kein Stil-Anker.
  walk-pro   eine pixminimax-Animation Sued, 12 Bilder, Kanon-Walk-Text; NUR nach bestandener QS der Standfigur.
Genau EIN POST je Schritt, nie wiederholt: die Protokolldatei wird VOR dem POST angelegt und sperrt einen zweiten Lauf.
Aufruf: PIXELLAB_API_KEY=... flock /tmp/pixellab-bestell.lock python3 -I bestelle-amarie.py <pro-basis|walk-pro>"""
import base64, json, os, subprocess, sys, time, urllib.request, urllib.error

API = "https://api.pixellab.ai/v2"
HIER = os.path.dirname(os.path.abspath(__file__))
KEY = os.environ.get("PIXELLAB_API_KEY") or sys.exit("PIXELLAB_API_KEY fehlt")
KOERPER_PRO = ("Amarie, a Charger of race Divine. Slender female dark winged warrior with very long straight black hair, "
               "pale skin, pointed ears, two large black curved horns, big dark bat-like wings with red-tinted membranes, "
               "a thin black tail, sleek black spiked plate armor with small red glowing accents, black thigh-high armored "
               "boots, holding a long jagged black spear. Full body pixel art character.")
SUBJEKT_PRO = ("a slender female dark winged warrior with very long straight black hair, pale skin, large black curved "
               "horns, big dark bat-like wings, sleek black spiked armor with red accents, holding a long jagged black spear")
WALK = "walks forward with a steady stride, arms swinging naturally, then returns to the starting pose"
MAX_GEN = {"pro-basis": 25, "walk-pro": 2}


def ruf(method, path, body=None):
    req = urllib.request.Request(API + path, data=json.dumps(body).encode() if body is not None else None,
                                 method=method, headers={"Authorization": f"Bearer {KEY}", "Content-Type": "application/json"})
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


def lade(url, ziel):
    subprocess.run(["curl", "-sS", "-A", "oly-figuren-export", "-o", ziel, url], check=True)


def b64datei(*teile):
    return base64.b64encode(open(os.path.join(HIER, *teile), "rb").read()).decode()


def bild(*teile):
    return {"type": "base64", "format": "png", "base64": b64datei(*teile)}


def warte_job(job, minuten=25):
    t0 = time.time()
    j = {}
    while time.time() - t0 < minuten * 60:
        j = get(f"/background-jobs/{job}")
        if j.get("status") in ("completed", "failed"):
            break
        time.sleep(8)
    return j


def ohne_bilder(x):
    if isinstance(x, dict):
        return {k: (f"<base64 {len(v)} Zeichen>" if k == "base64" and isinstance(v, str) else ohne_bilder(v)) for k, v in x.items()}
    if isinstance(x, list):
        return [ohne_bilder(v) for v in x]
    return x


def speichere_b64(b, ziel):
    if "," in b[:40]:
        b = b.split(",", 1)[1]
    open(ziel, "wb").write(base64.b64decode(b))


def main():
    schritt = sys.argv[1]
    if schritt not in MAX_GEN:
        sys.exit("schritt: " + " | ".join(MAX_GEN))
    ziel = os.path.join(HIER, f"bestellung-{schritt}.json")
    if os.path.exists(ziel):
        sys.exit(f"{ziel} existiert: dieser Schritt wurde schon bestellt, kein zweiter POST")
    weg = schritt.split("-")[1] if schritt.startswith("walk") else schritt.split("-")[0]
    if schritt == "pro-basis":
        endpoint = "/create-character-pro"
        body = {"description": KOERPER_PRO, "image_size": {"width": 168, "height": 168}, "method": "create_from_concept",
                "concept_image": {"type": "base64", "format": "jpeg", "base64": b64datei("portraet.jpg")},
                "template_id": "custom", "view": "low top-down"}
    else:
        cid = json.load(open(os.path.join(HIER, f"bestellung-{weg}-basis.json")))["post_antwort"]["character_id"]
        endpoint = "/characters/animations"
        body = {"character_id": cid, "mode": "pixminimax", "frame_count": 12, "action_description": WALK,
                "animation_name": WALK, "subject_description": SUBJEKT_PRO, "directions": ["south"]}
    log = {"schritt": schritt, "endpoint": endpoint, "body_ohne_bild": ohne_bilder(body),
           "erwartet_generationen_hoechstens": MAX_GEN[schritt], "balance_vorher": get("/balance")["subscription"]["generations"]}
    json.dump(log, open(ziel, "w"), indent=1, ensure_ascii=False)  # Sperrdatei VOR dem POST
    try:
        r = ruf("POST", endpoint, body)  # der eine POST
    except urllib.error.HTTPError as e:
        log["post_fehler"] = f"HTTP {e.code}: {e.read().decode(errors='replace')[:1500]}"
        json.dump(log, open(ziel, "w"), indent=1, ensure_ascii=False)
        sys.exit(log["post_fehler"])
    log["post_antwort"] = ohne_bilder(r)
    json.dump(log, open(ziel, "w"), indent=1, ensure_ascii=False)
    print("POST ok:", json.dumps(ohne_bilder(r))[:600], flush=True)
    if schritt == "c-sued":  # synchron: Bild und usage stehen in der Antwort
        os.makedirs(os.path.join(HIER, "c-sued"), exist_ok=True)
        speichere_b64(r["image"]["base64"], os.path.join(HIER, "c-sued", "south.png"))
        log["usage_generations"] = [(r.get("usage") or {}).get("generations")]
    else:
        jobs = [r["background_job_id"]] if r.get("background_job_id") else list(r.get("background_job_ids") or [])
        roh = [warte_job(j) for j in jobs]
        log["jobs"] = [ohne_bilder(j) for j in roh]
        log["usage_generations"] = [(j.get("usage") or {}).get("generations") for j in roh]
        json.dump(log, open(ziel, "w"), indent=1, ensure_ascii=False)
        if schritt == "b-sued":
            os.makedirs(os.path.join(HIER, "b-sued"), exist_ok=True)
            for i, im in enumerate(((roh[0].get("last_response") or {}).get("images")) or []):
                speichere_b64(im["base64"], os.path.join(HIER, "b-sued", f"kandidat-{i + 1}.png"))
        else:
            cid = r.get("character_id") or body.get("character_id")
            c = {}
            t0 = time.time()
            while time.time() - t0 < 20 * 60:
                c = get(f"/characters/{cid}")
                if schritt.endswith("basis") and c.get("status") in ("completed", "failed"):
                    break
                if schritt.startswith("walk") and any(d.get("frames") for a in c.get("animations", []) for d in a["directions"]):
                    break
                time.sleep(10)
            log["character"] = c
            if schritt.endswith("basis"):
                os.makedirs(os.path.join(HIER, weg), exist_ok=True)
                for richtung, url in (c.get("rotation_urls") or {}).items():
                    if url:
                        lade(url, os.path.join(HIER, weg, richtung + ".png"))
            else:
                os.makedirs(os.path.join(HIER, weg + "-walk-south"), exist_ok=True)
                for a in c.get("animations", []):
                    for d in a["directions"]:
                        for i, url in enumerate(d.get("frames") or []):
                            lade(url, os.path.join(HIER, weg + "-walk-south", f"{i:02d}.png"))
    log["balance_nachher"] = get("/balance")["subscription"]["generations"]
    json.dump(log, open(ziel, "w"), indent=1, ensure_ascii=False)
    print("usage:", log["usage_generations"], "balance:", log["balance_vorher"], "->", log["balance_nachher"])


main()
