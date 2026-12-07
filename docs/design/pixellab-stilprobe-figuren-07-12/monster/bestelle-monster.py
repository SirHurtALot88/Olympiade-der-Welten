#!/usr/bin/env python3
"""Monster-Probe 07.12.: Leviathan (Kanon-Figur 33555e39-...) ueber create-character-v3 im
REFERENZMODUS (Kanon-Sued als reference_image, v3 dreht nur) und danach GENAU EINE Animation
(walk, Sued, pixminimax, 16 Bilder) auf der v3-Figur, um die Gesamtkosten zu messen.
Genau EIN POST je Schritt, nie wiederholt (jeder Fehler beim POST beendet das Skript; die
Protokolldatei wird VOR dem POST angelegt und sperrt einen zweiten Lauf).
Zusatz (Chris, 07.12.: "v3 aber ggf. mit 60x60"): basis60 = dasselbe Monster im TEXTWEG mit image_size 60x60
(der Referenzmodus nimmt die Groesse der Vorlage, die Kanon-Sued ist 80x80 und 76 px breit). basis60 wurde
bestellt (2,0 Gen.), dann zog Chris die 60er-Probe zurueck ("80x80 geht auf jeden Fall"): walk60 wurde NIE
bestellt und ist unten gesperrt.
Zweiter Zusatz (Chris, 07.12.: "128x128 mit v3 ... kreaturen die keine beine haben und was eine animation
kostet"): basis128 = Abyssalfin (Kanon 4a011ffc-..., Meermann mit Flossenschwanz statt Beinen) im Textweg mit
image_size 128x128, walk128 = eine Fortbewegungs-Animation Sued (pixminimax, 16 Bilder) darauf.
Dritter Zusatz (Chris, 07.12.: "nur das haupt bild von einem 168x und 256x charakter ... wichtig ist nur dass die
animationen pro richtung immer 1 kosten"): basis168 / basis256 = dieselbe Kreatur im Textweg in 168x168 und
256x256 (v3 liefert immer alle 8 Rotationen), walk256 = dieselbe eine Animation auf der 256er-Figur.
Vierter Zusatz (Chris, 07.12.: "bei 168x sind bis 12 frames nur 1 generation"): walk168 = Bestaetigung der
Vorschau der Oberflaeche, dieselbe Animation auf der 168er-Figur mit frame_count 12.
Aufruf: PIXELLAB_API_KEY=... flock /tmp/pixellab-bestell.lock python3 -I bestelle-monster.py <basis|walk|basis60|basis128|walk128|basis168|basis256|walk256|walk168>
Schreibt bestellung-v3-<schritt>.json, v3/ bzw. v3-60/<richtung>.png, v3-walk-south/ bzw. v3-60-walk-south/<nn>.png."""
import base64, json, os, subprocess, sys, time, urllib.request, urllib.error

API = "https://api.pixellab.ai/v2"
HIER = os.path.dirname(os.path.abspath(__file__))
KEY = os.environ.get("PIXELLAB_API_KEY") or sys.exit("PIXELLAB_API_KEY fehlt")
KANON_ID = "33555e39-5a59-455e-bdfe-ab31a5722cde"
# Wortgleich der Erzeugungs-Prompt der Kanon-Figur (GET /characters/<KANON_ID>, Feld prompt).
BESCHREIBUNG = ("Leviathan, a Charger of race Dragon. NOT a human and NOT humanoid: a huge eastern sea serpent dragon "
                "with a long coiling dark blue-teal scaly serpentine body and golden belly scales, a golden flowing mane "
                "and spiky golden fins along its back, a fierce dragon head with open fanged jaws, glowing eyes and long "
                "whiskers, two clawed forelegs, large dark bat-like wings, and broken rusty iron chains hanging from its "
                "body. No clothes. Full body pixel art character.")
SUBJEKT = ("a huge eastern sea serpent dragon with a long coiling dark blue-teal scaly body, golden belly scales, "
           "golden mane and fins, large dark bat-like wings and two clawed forelegs")
WALK = ("The sea serpent dragon slithers forward, its coiled body undulating in smooth waves and its wings "
        "beating slowly, then returns to the starting pose")
MAX_GEN = {"basis": 1, "walk": 2, "basis60": 2, "walk60": 2, "basis128": 3, "walk128": 2, "basis168": 5, "basis256": 9, "walk256": 2, "walk168": 2}
# Abyssalfin: wortgleich der Erzeugungs-Prompt der Kanon-Figur (GET /characters/4a011ffc-2424-4d8d-84d4-0ce99f0de3df).
BESCHREIBUNG_128 = ("A deep-sea humanoid merman creature with a long finned tail instead of legs, translucent fins, "
                    "bioluminescent skin, full body pixel art character.")
SUBJEKT_128 = "a deep-sea merman creature with a long finned tail instead of legs, translucent fins and bioluminescent skin"
WALK_128 = ("glides forward on its long finned tail, the tail undulating from side to side and the arms swinging "
            "naturally, then returns to the starting pose")  # Erwartung laut Doku-Formel; mehr als 15 gesamt ist ausgeschlossen


def ruf(method, path, body=None):
    req = urllib.request.Request(API + path, data=json.dumps(body).encode() if body is not None else None,
                                 method=method, headers={"Authorization": f"Bearer {KEY}", "Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=180) as r:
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
    """Job-Antworten tragen die Bilder als base64; im Protokoll bleiben nur Groesse und Laenge."""
    if isinstance(x, dict):
        return {k: (f"<base64 {len(v)} Zeichen>" if k == "base64" and isinstance(v, str) else ohne_bilder(v)) for k, v in x.items()}
    if isinstance(x, list):
        return [ohne_bilder(v) for v in x]
    return x


def main():
    schritt = sys.argv[1]
    if schritt == "walk60":
        sys.exit("walk60 ist gesperrt: Chris hat die 60x60-Probe am 07.12. zurueckgezogen")
    ziel = os.path.join(HIER, f"bestellung-v3-{schritt}.json")
    if os.path.exists(ziel):
        sys.exit(f"{ziel} existiert: dieser Schritt wurde schon bestellt, kein zweiter POST")
    if schritt == "basis":
        b64 = base64.b64encode(open(os.path.join(HIER, "kanon", "south.png"), "rb").read()).decode()
        endpoint = "/create-character-v3"
        body = {"description": BESCHREIBUNG, "name": "Leviathan v3-Probe 07.12.",
                "reference_image": {"type": "base64", "format": "png", "base64": b64},
                "n_directions": 8, "image_size": {"width": 80, "height": 80},
                "view": "low top-down", "template_id": "custom"}
        zeig = json.loads(json.dumps(body).replace(b64, "<base64 kanon/south.png, 80x80>"))
    elif schritt == "basis60":
        endpoint = "/create-character-v3"
        body = {"description": BESCHREIBUNG, "name": "Leviathan v3-Probe 60x60 07.12.",
                "image_size": {"width": 60, "height": 60}, "view": "low top-down", "template_id": "custom"}
        zeig = body
    elif schritt in ("basis128", "basis168", "basis256"):
        g = int(schritt[5:])
        endpoint = "/create-character-v3"
        body = {"description": BESCHREIBUNG_128, "name": f"Abyssalfin v3-Probe {g}x{g} 07.12.",
                "image_size": {"width": g, "height": g}, "view": "low top-down", "template_id": "custom"}
        zeig = body
    elif schritt in ("walk", "walk128", "walk256", "walk168"):
        quelle = "bestellung-v3-basis" + schritt[4:] + ".json"
        cid = json.load(open(os.path.join(HIER, quelle)))["post_antwort"]["character_id"]
        endpoint = "/characters/animations"
        body = {"character_id": cid, "mode": "pixminimax", "frame_count": 12 if schritt == "walk168" else 16,
                "action_description": WALK if schritt == "walk" else WALK_128,
                "animation_name": WALK if schritt == "walk" else WALK_128,
                "subject_description": SUBJEKT if schritt == "walk" else SUBJEKT_128, "directions": ["south"]}
        zeig = body
    else:
        sys.exit("schritt: basis | walk | basis60 | basis128 | walk128 | basis168 | basis256 | walk256")
    log = {"schritt": schritt, "endpoint": endpoint, "body_ohne_bild": zeig, "erwartet_generationen_hoechstens": MAX_GEN[schritt],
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
    print("POST ok:", json.dumps(r)[:800], flush=True)
    jobs = [r["background_job_id"]] if r.get("background_job_id") else list(r.get("background_job_ids") or [])
    log["jobs"] = [ohne_bilder(warte_job(j)) for j in jobs]
    log["usage_generations"] = [(j.get("usage") or {}).get("generations") for j in log["jobs"]]
    cid = r.get("character_id") or body.get("character_id")
    c = {}
    t0 = time.time()
    while time.time() - t0 < 20 * 60:
        c = get(f"/characters/{cid}")
        if schritt.startswith("basis") and c.get("status") in ("completed", "failed"):
            break
        if schritt.startswith("walk") and any(d.get("frames") for a in c.get("animations", []) for d in a["directions"]):
            break
        time.sleep(10)
    log["character"] = c
    log["balance_nachher"] = get("/balance")["subscription"]["generations"]
    json.dump(log, open(ziel, "w"), indent=1, ensure_ascii=False)
    ordner = "v3" if schritt in ("basis", "walk") else "v3-" + schritt.replace("basis", "").replace("walk", "")
    if schritt.startswith("basis"):
        os.makedirs(os.path.join(HIER, ordner), exist_ok=True)
        for richtung, url in (c.get("rotation_urls") or {}).items():
            if url:
                lade(url, os.path.join(HIER, ordner, richtung + ".png"))
    else:
        os.makedirs(os.path.join(HIER, ordner + "-walk-south"), exist_ok=True)
        for a in c.get("animations", []):
            for d in a["directions"]:
                for i, url in enumerate(d.get("frames") or []):
                    lade(url, os.path.join(HIER, ordner + "-walk-south", f"{i:02d}.png"))
    print("jobs:", [j.get("status") for j in log["jobs"]], "usage:", log["usage_generations"],
          "size:", c.get("size"), "balance:", log["balance_vorher"], "->", log["balance_nachher"])


main()
