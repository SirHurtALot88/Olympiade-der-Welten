#!/usr/bin/env python3
"""Bestellt Jolias Kanon-Animationsset (walk/angriff/treffer/tod, 16/16/8/16 Aktionsbilder) auf der
neuen Grundfigur 9fcae0d6 (07.12., Chris-Freigabe). Je Gruppe zwei POSTs: Sued+Ost mit der
Vorderseiten-Beschreibung, dann Nord mit eigener Rueckenfassung (Text, Subjekt, Startpose) an
DIESELBE Gruppe (animation_group_id) -- Rezept aus docs/design/figuren-kader-dp-21-11.md, Reparatur.

    PIXELLAB_API_KEY=dummy flock /tmp/pixellab-bestell.lock \
        python3 -I bestelle-animationen.py <animationen.json> <protokoll.json> [--nur art ...] [--trocken]

Jeder POST geht genau EINMAL raus; nur das Warten auf freie Job-Slots (HTTP 429 "job slots", bei dem
PixelLab nichts angenommen hat) laeuft in einer Schleife. Danach wird auf alle Jobs gewartet und
usage.generations je Job protokolliert. Der Schluessel setzt der Proxy ein, er wird nie ausgegeben.
"""
import argparse, json, os, sys, time, urllib.request, urllib.error

API = "https://api.pixellab.ai/v2"


def api(method, path, body=None):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(API + path, data=data, method=method, headers={
        "Authorization": "Bearer " + os.environ.get("PIXELLAB_API_KEY", "dummy"), "Content-Type": "application/json"})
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


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("spec")
    ap.add_argument("protokoll")
    ap.add_argument("--nur", nargs="+")
    ap.add_argument("--trocken", action="store_true")
    a = ap.parse_args()
    spec = json.load(open(a.spec))
    cid = spec["character_id"]
    log = json.load(open(a.protokoll)) if os.path.exists(a.protokoll) else []
    neu = []
    print("balance vorher:", json.dumps(api("GET", "/balance").get("subscription", {}).get("generations")), flush=True)
    for g in spec["gruppen"]:
        if a.nur and g["art"] not in a.nur:
            continue
        gid = None
        for teil in g["teile"]:
            body = {"character_id": cid, "mode": "pixminimax", "frame_count": g["frames"],
                    "action_description": teil["text"], "animation_name": g["name"],
                    "subject_description": teil["subjekt"][:300], "directions": teil["richtungen"]}
            if teil.get("pose"):
                body["initial_pose"] = teil["pose"][:300]
            if gid:
                body["animation_group_id"] = gid
            print(f"{g['art']} {teil['richtungen']} frames={g['frames']} gid={gid}", flush=True)
            if a.trocken:
                print("   ", json.dumps(body, ensure_ascii=False)[:700])
                continue
            r = api("POST", "/characters/animations", body)
            gid = gid or r.get("animation_group_id")
            jobs = r.get("background_job_ids") or []
            print(f"    -> gid={r.get('animation_group_id')} status={r.get('status')} jobs={jobs}", flush=True)
            neu.append({"art": g["art"], "richtungen": teil["richtungen"], "gid": gid, "jobs": jobs, "text": teil["text"]})
    summe = 0.0
    for e in neu:
        e["generations"], e["status"] = 0.0, []
        for j in e["jobs"]:
            t0 = time.time()
            while True:
                s = api("GET", f"/background-jobs/{j}")
                if s.get("status") in ("completed", "failed") or time.time() - t0 > 3600:
                    break
                time.sleep(15)
            e["generations"] += ((s.get("usage") or {}).get("generations")) or 0
            e["status"].append(s.get("status"))
        summe += e["generations"]
        print(f"{e['art']} {e['richtungen']}: {e['status']} generations={e['generations']}", flush=True)
    if neu:
        print(f"SUMME generations={summe}")
        print("balance nachher:", json.dumps(api("GET", "/balance").get("subscription", {}).get("generations")), flush=True)
        json.dump(log + neu, open(a.protokoll, "w"), ensure_ascii=False, indent=1)


if __name__ == "__main__":
    main()
