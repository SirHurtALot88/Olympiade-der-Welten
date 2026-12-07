#!/usr/bin/env python3
"""Ersetzt bei PixelLab EINE fehlerhafte Richtung einer bestehenden Animationsgruppe (Reparatur,
keine neue Animationsart): Richtung loeschen, mit derselben Framezahl an DIESELBE Gruppe neu
bestellen (pixminimax), auf die Jobs warten und `usage.generations` je Job ausgeben.

    PIXELLAB_API_KEY=dummy flock /tmp/pixellab-bestell.lock \
        python3 -I scripts/figuren-repariere-richtung.py <auftraege.json> [--trocken] [--protokoll <datei.json>]

<auftraege.json>: Liste von
    {"slug": "conan", "art": "treffer", "richtung": "north",
     "text": "<Aktionstext>", "subjekt": "<Nominalphrase, max. 300 Zeichen>", "pose": "<Startpose, optional>",
     "name": "<Gruppenname im Index, optional, z. B. walk2>"}

Gruppe (07.12.): mit "name" genau diese Index-Gruppe, sonst die Gruppe, die der Motor fuer Art UND Richtung
zeigt (erste Gruppe der Art, die diese Richtung hat; s. scripts/baue-arena-figuren.mjs). Frueher war es die
erste Gruppe der Art ohne Blick auf die Richtung -- bei Figuren mit "walk2"/"angriff2" traf das die falsche.

--lock <datei> (07.12.): haelt den Bestell-Lock nur um DELETE+POST je Auftrag statt um den ganzen Lauf, damit
parallele Besteller (z. B. die Blut-QS) zwischen zwei Bestellungen drankommen; vor jedem POST wird
GET /balance gelesen und ins Protokoll geschrieben. Das Protokoll wird nach jedem POST fortgeschrieben.

Freigabe (Chris, 21.11.): "wenn die Figuren von hinten sich nach vorne drehen ist das IMMER ein Grund
es zu fixen ... fuer Fixes hast du immer ne Freigabe". Gilt fuer Reparaturen bestehender Animationen,
NICHT fuer neue Figuren oder neue Animationsarten.

Regeln: jeder POST geht genau EINMAL raus (kein Wiederholen bei Fehler; nur das Warten auf freie
Job-Slots, bei dem PixelLab nichts angenommen hat, laeuft in der Schleife). Vor dem Loeschen wird der
alte Streifen NICHT gesichert -- er liegt im Repo (public/sprites/figuren/<slug>/<art>-<richtung>.png)
und laesst sich mit `POST /save-to-asset` (kostenlos) zurueckschreiben.
Fuer Nord-Richtungen gehoert in Text UND Subjekt ausdruecklich die Rueckenansicht ("seen from behind,
back to the camera the whole time, never turns around"): ein Subjekt, das Gesicht, Brille oder Brust
beschreibt, zieht pixminimax zur Vorderseite.
"""
import argparse, contextlib, fcntl, json, os, sys, time, urllib.request, urllib.error

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
API = "https://api.pixellab.ai/v2"


def key():
    k = os.environ.get("PIXELLAB_API_KEY")
    if not k:
        sys.exit("PIXELLAB_API_KEY fehlt")
    return k


def api(method, path, body=None):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(API + path, data=data, method=method,
                                 headers={"Authorization": f"Bearer {key()}", "Content-Type": "application/json"})
    t0, i = time.time(), -1
    while True:
        i += 1
        try:
            with urllib.request.urlopen(req, timeout=120) as r:
                raw = r.read()
                return json.loads(raw) if raw.strip() else {}
        except urllib.error.HTTPError as e:
            txt = e.read().decode(errors="replace")[:500]
            if e.code == 429 and "job slots" in txt and time.time() - t0 < 45 * 60:
                print("    ... keine Job-Slots frei, warte 30 s", flush=True)
                time.sleep(30)
                continue
            if method == "GET" and e.code in (429, 500, 502, 503, 504) and i < 4:
                time.sleep(10 * (i + 1))
                continue
            raise SystemExit(f"HTTP {e.code} {method} {path}: {txt}")
        except Exception:  # noqa
            if method == "GET" and i < 4:
                time.sleep(5 * (i + 1))
                continue
            raise


@contextlib.contextmanager
def bestell_lock(pfad):
    if not pfad:
        yield
        return
    with open(pfad, "a") as f:
        fcntl.flock(f, fcntl.LOCK_EX)
        try:
            yield
        finally:
            fcntl.flock(f, fcntl.LOCK_UN)


def gruppe_fuer(e, a):
    if a.get("name"):
        grp = next(g for g in e["animationen"] if g["name"] == a["name"])
    else:
        grp = next(g for g in e["animationen"] if g["kind"] == a["art"] and a["richtung"] in g["dirs"])
    if grp["kind"] != a["art"] or a["richtung"] not in grp["dirs"]:
        sys.exit(f"{a['slug']}: Gruppe {grp['name']} passt nicht zu {a['art']}/{a['richtung']}")
    return grp


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("auftraege")
    ap.add_argument("--trocken", action="store_true")
    ap.add_argument("--protokoll")
    ap.add_argument("--lock", help="Bestell-Lock nur um DELETE+POST je Auftrag halten (z. B. /tmp/pixellab-bestell.lock)")
    args = ap.parse_args()
    key()
    idx = json.load(open(os.path.join(ROOT, "data/generated/figuren-sprites.json")))
    alt = json.load(open(args.protokoll)) if args.protokoll and os.path.exists(args.protokoll) else []
    laufend = []

    def schreibe():
        if args.protokoll and laufend:
            json.dump(alt + laufend, open(args.protokoll, "w"), ensure_ascii=False, indent=1)

    for a in json.load(open(args.auftraege)):
        e = idx[a["slug"]]
        cid = e["pixellabId"]
        grp = gruppe_fuer(e, a)
        gid, frames = grp["gid"], grp["frames"] - 1  # Index zaehlt das Startbild mit
        body = {"character_id": cid, "mode": a.get("mode", "pixminimax"), "frame_count": frames,
                "action_description": a["text"], "animation_name": a["text"],
                "subject_description": a["subjekt"][:300], "directions": [a["richtung"]],
                "animation_group_id": gid}
        if a.get("pose"):
            body["initial_pose"] = a["pose"][:300]
        if body["mode"] != "pixminimax":
            # v3-Gruppen (z. B. king-garawall) nehmen weder Subjekt noch Startpose (HTTP 422).
            body.pop("subject_description", None)
            body.pop("initial_pose", None)
        if a.get("keep_first_frame") is not None:
            body["keep_first_frame"] = a["keep_first_frame"]
        print(f"{a['slug']}: {grp['name']}-{a['richtung']} frames={frames} gid={gid}", flush=True)
        if args.trocken:
            print("   ", json.dumps(body, ensure_ascii=False)[:900])
            continue
        with bestell_lock(args.lock):
            stand = api("GET", "/balance")
            vorher = ((stand.get("subscription") or {}).get("generations"))
            try:
                api("DELETE", f"/characters/{cid}/animations/{gid}/directions/{a['richtung']}")
            except SystemExit as fehler:
                if "has no" not in str(fehler):  # schon geloescht (z. B. nach einem abgebrochenen Lauf): weiter
                    raise
            try:
                r = api("POST", "/characters/animations", body)
            except SystemExit as fehler:
                # Kein Wiederholen (Bestellregel). Die Richtung ist bei PixelLab geloescht, der Streifen liegt
                # weiter im Repo; der Fehler (z. B. 409: Gruppe mit mode='v3' erzeugt) kommt ins Protokoll.
                print(f"    FEHLER {fehler}", flush=True)
                laufend.append({"slug": a["slug"], "art": a["art"], "name": grp["name"], "richtung": a["richtung"], "gid": gid,
                                "frames": frames, "jobs": [], "guthaben_vorher": vorher, "fehler": str(fehler)[:400]})
                schreibe()
                continue
        jobs = r.get("background_job_ids") or []
        print(f"    -> status={r.get('status')} jobs={jobs} guthaben_vorher={vorher}", flush=True)
        laufend.append({"slug": a["slug"], "art": a["art"], "name": grp["name"], "richtung": a["richtung"], "gid": gid,
                        "frames": frames, "jobs": jobs, "guthaben_vorher": vorher, "text": a["text"],
                        "subjekt": a["subjekt"][:300], "pose": a.get("pose")})
        schreibe()
    summe = 0.0
    for l in laufend:
        l["generations"] = 0.0
        for j in l["jobs"]:
            t0 = time.time()
            while True:
                s = api("GET", f"/background-jobs/{j}")
                if s.get("status") in ("completed", "failed") or time.time() - t0 > 3600:
                    break
                time.sleep(20)
            g = ((s.get("usage") or {}).get("generations")) or 0
            l["generations"] += g
            l["status"] = s.get("status")
        summe += l["generations"]
        print(f"{l['slug']}/{l['name']}-{l['richtung']}: {l.get('status')} generations={l['generations']}", flush=True)
        schreibe()
    if laufend:
        print(f"SUMME generations={summe}")


if __name__ == "__main__":
    main()
