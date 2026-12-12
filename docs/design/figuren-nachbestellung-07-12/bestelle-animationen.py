#!/usr/bin/env python3
"""Kanon-Animationsset fuer eine Grundfigur nach bestandener QS (Chris 07.12.: Animationen erst, wenn die Standfigur
die Vorlage trifft; Freigabe eigener Kader Chris 21.11.). Je Art (walk/angriff/treffer/tod, 16/16/8/16 Aktionsbilder, pixminimax):
  POST 1: Sued + Ost mit dem Vorderseiten-Subjekt und dem Eigenheiten-Text aus animationen.json,
  POST 2: Nord an DIESELBE Gruppe (animation_group_id) mit Ruecken-Subjekt, Ruecken-Startpose und Ruecken-Text
          (Lehre aus der Nord-Reparatur 21.11.: Subjekt ohne Gesicht/Brust, sonst dreht pixminimax zur Kamera).
Jeder POST genau EINMAL: <slug>/animationen-bestellung.json traegt jeden Schritt VOR dem POST ein; ein zweiter Lauf
ueberspringt alles, was dort steht. Danach Warten auf die Jobs und usage.generations je Job.
Aufruf aus der Repo-Wurzel (bestellen unter dem Lock, warten ohne Lock):
  python3 -I docs/design/figuren-nachbestellung-07-12/bestelle-animationen.py <slug> --ohne-warten
  python3 -I docs/design/figuren-nachbestellung-07-12/bestelle-animationen.py <slug> --nur-warten"""
import contextlib, fcntl, json, os, sys, time, urllib.request, urllib.error

API = "https://api.pixellab.ai/v2"
HIER = os.path.dirname(os.path.abspath(__file__))
FRAMES = {"walk": 16, "angriff": 16, "treffer": 8, "tod": 16}
DECKEL_JE_FIGUR = 35
NORD_VOR = "seen from behind, back to the camera the whole time, never turns around, face never visible: "


def kopf():
    h = {"Content-Type": "application/json"}
    if os.environ.get("PIXELLAB_API_KEY"):
        h["Authorization"] = "Bearer " + os.environ["PIXELLAB_API_KEY"]
    return h


def ruf(method, path, body=None):
    req = urllib.request.Request(API + path, data=json.dumps(body).encode() if body is not None else None,
                                 method=method, headers=kopf())
    with urllib.request.urlopen(req, timeout=300) as r:
        raw = r.read()
        return json.loads(raw) if raw.strip() else {}


def get(path):
    for i in range(6):
        try:
            return ruf("GET", path)
        except Exception:
            if i == 5:
                raise
            time.sleep(10)


@contextlib.contextmanager
def bestell_lock():
    with open("/tmp/pixellab-bestell.lock", "a") as f:
        fcntl.flock(f, fcntl.LOCK_EX)
        try:
            yield
        finally:
            fcntl.flock(f, fcntl.LOCK_UN)


def post_einmal(body):
    """Ein POST unter dem Bestell-Lock; nur HTTP 429 'job slots' (nichts angenommen) wird abgewartet."""
    t0 = time.time()
    while True:
        with bestell_lock():
            try:
                return ruf("POST", "/characters/animations", body)
            except urllib.error.HTTPError as e:
                txt = e.read().decode(errors="replace")[:800]
                if not (e.code == 429 and time.time() - t0 < 45 * 60):
                    return {"fehler": f"HTTP {e.code}: {txt}"}
        print("    429, warte 30 s", flush=True)
        time.sleep(30)


def main():
    slug = sys.argv[1]
    plan = json.load(open(os.path.join(HIER, "animationen.json")))[slug]
    basis = json.load(open(os.path.join(HIER, slug, "bestellung.json")))
    if os.path.exists(os.path.join(HIER, slug, "bestellung-2.json")):
        basis = json.load(open(os.path.join(HIER, slug, "bestellung-2.json")))
    cid = plan.get("character_id") or basis["post_antwort"]["character_id"]
    ziel = os.path.join(HIER, slug, "animationen-bestellung.json")
    log = json.load(open(ziel)) if os.path.exists(ziel) else {"slug": slug, "character_id": cid, "schritte": []}
    log["balance_vorher"] = log.get("balance_vorher") or get("/balance")["subscription"]["generations"]
    erledigt = {(s["art"], s["teil"]) for s in log["schritte"]}
    gids = {s["art"]: s.get("gid") for s in log["schritte"] if s["teil"] == "vorn" and s.get("gid")}
    nur_warten = "--nur-warten" in sys.argv
    for art in (() if nur_warten else ("walk", "angriff", "treffer", "tod")):
        a = plan[art]
        for teil in ("vorn", "nord"):
            if (art, teil) in erledigt:
                continue
            if teil == "vorn":
                body = {"character_id": cid, "mode": "pixminimax", "frame_count": FRAMES[art],
                        "action_description": a["text"], "animation_name": art,
                        "subject_description": plan["subjekt"][:300], "directions": ["south", "east"]}
            else:
                if not gids.get(art):
                    print(f"{art}: keine Gruppe aus dem Vorn-Teil, Nord ausgelassen", flush=True)
                    continue
                body = {"character_id": cid, "mode": "pixminimax", "frame_count": FRAMES[art],
                        "action_description": NORD_VOR + a["nord"], "animation_name": art,
                        "subject_description": plan["subjekt_ruecken"][:300], "directions": ["north"],
                        "initial_pose": plan["pose_ruecken"][:300], "animation_group_id": gids[art]}
            schritt = {"art": art, "teil": teil, "body": body, "gesendet": time.strftime("%H:%M:%S")}
            log["schritte"].append(schritt)
            json.dump(log, open(ziel, "w"), indent=1, ensure_ascii=False)  # Sperre VOR dem POST
            r = post_einmal(body)
            schritt["antwort"] = r
            if r.get("animation_group_id"):
                schritt["gid"] = r["animation_group_id"]
                if teil == "vorn":
                    gids[art] = r["animation_group_id"]
            schritt["jobs"] = r.get("background_job_ids") or []
            json.dump(log, open(ziel, "w"), indent=1, ensure_ascii=False)
            print(f"{slug} {art}/{teil}: gid={schritt.get('gid')} jobs={len(schritt['jobs'])} {r.get('fehler', '')}", flush=True)
    if "--ohne-warten" in sys.argv:
        json.dump(log, open(ziel, "w"), indent=1, ensure_ascii=False)
        return
    summe = 0.0
    for s in log["schritte"]:
        if s.get("generations") is not None:
            summe += s["generations"]
            continue
        g = 0.0
        st = []
        for j in s.get("jobs", []):
            t0 = time.time()
            while True:
                jj = get(f"/background-jobs/{j}")
                if jj.get("status") in ("completed", "failed") or time.time() - t0 > 3600:
                    break
                time.sleep(15)
            g += ((jj.get("usage") or {}).get("generations")) or 0
            st.append(jj.get("status"))
        s["generations"], s["job_status"] = g, st
        summe += g
        json.dump(log, open(ziel, "w"), indent=1, ensure_ascii=False)
        print(f"{slug} {s['art']}/{s['teil']}: {st} generations={g}", flush=True)
    log["summe_animationen"] = summe
    log["balance_nachher"] = get("/balance")["subscription"]["generations"]
    json.dump(log, open(ziel, "w"), indent=1, ensure_ascii=False)
    print(f"{slug}: Animationen {summe} Generationen", flush=True)


main()
