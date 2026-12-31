#!/usr/bin/env python3
"""Reparatur sichtbarer Fehler an Kader-Figuren (31.12., Freigabe Chris 30.12./Koordinator 31.12., hoechstens 11 Gen.).

    PIXELLAB_API_KEY=dummy python3 -I scripts/figuren-reparatur-31-12.py <slug> [--trocken]

Wie figuren-repariere-richtung.py (DELETE + genau ein POST je Richtung an dieselbe Gruppe), aber auch fuer die
Diagonalen. Protokoll: data/generated/figuren-reparatur-31-12.json. Auftraege: scripts/figuren-reparatur-31-12.json.
"""
import importlib.util
import json
import os
import sys

HIER = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HIER)
spec = importlib.util.spec_from_file_location("rep", os.path.join(HIER, "figuren-repariere-richtung.py"))
r = importlib.util.module_from_spec(spec)
spec.loader.exec_module(r)

PLAN = os.path.join(HIER, "figuren-reparatur-31-12.json")
LOG = os.path.join(ROOT, "data", "generated", "figuren-reparatur-31-12.json")


def main():
    slug, trocken = sys.argv[1], "--trocken" in sys.argv
    idx = json.load(open(os.path.join(ROOT, "data", "generated", "figuren-sprites.json")))
    log = json.load(open(LOG)) if os.path.exists(LOG) else []
    for a in json.load(open(PLAN)):
        if a["slug"] != slug:
            continue
        e = idx[slug]
        g = next(g for g in e["animationen"] if g["name"] == a["art"] and a["richtung"] in g["dirs"] + g.get("diagonalDirs", []))
        if any(x["slug"] == slug and x["art"] == a["art"] and x["richtung"] == a["richtung"] for x in log):
            print("schon bestellt:", slug, a["art"], a["richtung"])
            continue
        body = {"character_id": e["pixellabId"], "mode": "pixminimax", "frame_count": g["frames"] - 1,
                "action_description": a["text"], "animation_name": a["art"], "subject_description": a["subjekt"][:300],
                "directions": [a["richtung"]], "animation_group_id": g["gid"]}
        if trocken:
            print(json.dumps(body))
            continue
        with r.bestell_lock("/tmp/pixellab-bestell.lock"):
            r.api("DELETE", f"/characters/{e['pixellabId']}/animations/{g['gid']}/directions/{a['richtung']}")
            antwort = r.api("POST", "/characters/animations", body)
        log.append({"slug": slug, "art": a["art"], "richtung": a["richtung"], "gid": g["gid"],
                    "jobs": antwort.get("background_job_ids") or [], "text": a["text"]})
        json.dump(log, open(LOG, "w"), indent=1, ensure_ascii=False)
        print(slug, a["richtung"], antwort.get("status"), antwort.get("background_job_ids"))
    if not trocken:
        r.warte(LOG)


if __name__ == "__main__":
    main()
