#!/usr/bin/env python3
"""Schreibt public/sprites/figuren/<slug>/quellen.json (Herkunft) aus den Bestellprotokollen unter
docs/design/figuren-nachbestellung-07-12/<slug>/. Aufruf aus der Repo-Wurzel:
  python3 -I docs/design/figuren-nachbestellung-07-12/quellen-schreiben.py <slug> [...]"""
import json, os, sys
HIER = os.path.dirname(os.path.abspath(__file__))
WURZEL = os.path.abspath(os.path.join(HIER, "..", "..", ".."))
for slug in sys.argv[1:]:
    d = os.path.join(HIER, slug)
    b = json.load(open(os.path.join(d, "bestellung.json")))
    zweit = os.path.exists(os.path.join(d, "bestellung-2.json"))
    gew = json.load(open(os.path.join(d, "bestellung-2.json"))) if zweit else b
    an = json.load(open(os.path.join(d, "animationen-bestellung.json")))
    rep = []  # Reparaturprotokolle liegen fuer alle Figuren gemeinsam neben dem Skript (reparatur-protokoll*.json)
    for name in sorted(os.listdir(HIER)):
        if name.startswith("reparatur-protokoll") and name.endswith(".json"):
            rep += [x for x in json.load(open(os.path.join(HIER, name))) if x.get("slug") == slug]
    q = {"_hinweis": f"Figur fuer {gew['spieler_id']} im Kader der Death Peaches (Chris 21.11.: 'mein Kader sollte auf jeden Fall immer alle Figuren generiert haben + die Basis-Animationen'). "
                     f"Protokolle und QS: docs/design/figuren-nachbestellung-07-12.md, docs/design/figuren-nachbestellung-07-12/{slug}/. "
                     f"Neu exportieren: PIXELLAB_API_KEY=dummy python3 -I scripts/figuren-sprites-export.py --nur {slug}",
         "figur": {"paket": "PixelLab",
                   "quelle": "api.pixellab.ai /v2/create-character-pro (method create_from_concept, template custom, view low top-down, 80x80)",
                   "character_id": gew["post_antwort"]["character_id"], "job": gew["post_antwort"]["background_job_id"],
                   "generationen": gew.get("usage_generations"), "konzeptbild": gew["konzeptbild"],
                   "prompt": gew["body_ohne_bild"]["description"], "tag": slug,
                   "dateien": ["south.png", "east.png", "west.png", "north.png"]}}
    if zweit:
        q["figur"]["verworfen"] = {"character_id": b["post_antwort"]["character_id"], "generationen": b.get("usage_generations"),
                                   "tag": slug + "-superseded", "grund": json.load(open(os.path.join(HIER, "subjekte.json")))[slug].get("grund_2")}
    for art in ("walk", "angriff", "treffer", "tod"):
        sch = [s for s in an["schritte"] if s["art"] == art]
        jobs = {}
        for s in sch:
            for r, j in zip(s["body"]["directions"], s.get("jobs", [])):
                jobs[r] = j
        e = {"paket": "PixelLab", "quelle": "api.pixellab.ai /v2/characters/animations (mode pixminimax, Startbild + %d Bilder)" % sch[0]["body"]["frame_count"],
             "animation_group_id": sch[0].get("gid"), "jobs": jobs,
             "generationen": sum(s.get("generations") or 0 for s in sch),
             "action_description": {s["teil"]: s["body"]["action_description"] for s in sch},
             "dateien": [f"{art}-south.png", f"{art}-east.png", f"{art}-north.png"]}
        r = [x for x in rep if x["art"] == art]
        if r:
            e["reparaturen"] = [{"richtung": x["richtung"], "jobs": x["jobs"], "generationen": x.get("generations"), "text": x["text"]} for x in r]
            e["generationen"] += sum(x.get("generations") or 0 for x in r)
        q[art] = e
    ziel = os.path.join(WURZEL, "public", "sprites", "figuren", slug, "quellen.json")
    json.dump(q, open(ziel, "w"), indent=1, ensure_ascii=False)
    print(ziel, "summe", (q["figur"]["generationen"] or 0) + (q["figur"].get("verworfen", {}).get("generationen") or 0) + sum(q[a]["generationen"] for a in ("walk", "angriff", "treffer", "tod")))
