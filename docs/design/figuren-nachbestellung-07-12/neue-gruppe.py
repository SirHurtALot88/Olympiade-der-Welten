#!/usr/bin/env python3
"""Nord-Streifen, deren Einzelrichtungs-Gruppe nach dem Loeschen bei PixelLab nicht mehr existiert (404 'unknown animation_group_id',
nichts angenommen, nichts berechnet): derselbe Auftrag als NEUE Gruppe (ohne animation_group_id), ein POST je Eintrag.
    python3 -I docs/design/figuren-nachbestellung-07-12/neue-gruppe.py <klein-protokoll.json> <ausgabe-protokoll.json>
Nimmt die Eintraege des ersten Protokolls mit Fehler 404 und holt Text/Subjekt/Pose aus klein-auftraege.json."""
import contextlib, fcntl, json, os, sys, time, urllib.request, urllib.error
HIER = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HIER, "..", "..", ".."))
API = "https://api.pixellab.ai/v2"
def ruf(m, p, b=None):
    h = {"Content-Type": "application/json"}
    if os.environ.get("PIXELLAB_API_KEY"): h["Authorization"] = "Bearer " + os.environ["PIXELLAB_API_KEY"]
    r = urllib.request.Request(API + p, data=json.dumps(b).encode() if b is not None else None, method=m, headers=h)
    with urllib.request.urlopen(r, timeout=300) as x: return json.loads(x.read())
prot = json.load(open(sys.argv[1])); ziel = sys.argv[2]
auf = {(a["slug"], a["art"], a["richtung"]): a for a in json.load(open(os.path.join(HIER, "klein-auftraege.json")))}
idx = json.load(open(os.path.join(ROOT, "data/generated/figuren-sprites.json")))
neu = json.load(open(ziel)) if os.path.exists(ziel) else []
for e in prot:
    if "404" not in (e.get("fehler") or ""): continue
    if any(n["slug"] == e["slug"] and n["richtung"] == e["richtung"] for n in neu): continue  # nie ein zweiter POST
    a = auf[(e["slug"], e["art"], e["richtung"])]
    body = {"character_id": idx[e["slug"]]["pixellabId"], "mode": "pixminimax", "frame_count": e["frames"], "action_description": a["text"],
            "animation_name": a["text"], "subject_description": a["subjekt"][:300], "directions": [a["richtung"]], "initial_pose": a["pose"][:300]}
    eintrag = {"slug": e["slug"], "art": a.get("name", a["art"]), "richtung": a["richtung"], "frames": e["frames"], "jobs": [], "text": a["text"],
               "subjekt": a["subjekt"][:300], "pose": a["pose"], "neue_gruppe": True}
    neu.append(eintrag); json.dump(neu, open(ziel, "w"), indent=1, ensure_ascii=False)  # Sperre VOR dem POST
    t0 = time.time()
    while True:
        with open("/tmp/pixellab-bestell.lock", "a") as f:
            fcntl.flock(f, fcntl.LOCK_EX)
            try:
                eintrag["guthaben_vorher"] = ruf("GET", "/balance")["subscription"]["generations"]
                r = ruf("POST", "/characters/animations", body); break
            except urllib.error.HTTPError as x:
                txt = x.read().decode(errors="replace")[:500]
                if not (x.code == 429 and time.time() - t0 < 45 * 60):
                    eintrag["fehler"] = f"HTTP {x.code}: {txt}"; r = None; break
            finally:
                fcntl.flock(f, fcntl.LOCK_UN)
        time.sleep(30)
    if r:
        eintrag["jobs"] = r.get("background_job_ids") or []; eintrag["gid"] = r.get("animation_group_id")
    json.dump(neu, open(ziel, "w"), indent=1, ensure_ascii=False)
    print(e["slug"], eintrag.get("gid"), eintrag.get("fehler", ""), flush=True)
