#!/usr/bin/env python3
"""Traegt die Herkunft der Nachbestellungen (Tode, Blutfarben, Reparaturen) als Schluessel 'nachbestellung_07_12' in
public/sprites/figuren/<slug>/quellen.json ein (legt die Datei an, wenn es sie nicht gab). Aufruf aus der Repo-Wurzel:
python3 -I docs/design/figuren-nachbestellung-07-12/quellen-ergaenzen.py"""
import json, os
HIER = os.path.dirname(os.path.abspath(__file__)); W = os.path.abspath(os.path.join(HIER, "..", "..", ".."))
alle = {}
for name in ("tode-protokoll", "klein-protokoll", "klein-protokoll-neue-gruppe", "zweit-protokoll", "nord-protokoll", "nord2-protokoll", "lauf-protokoll"):
    for e in json.load(open(os.path.join(HIER, name + ".json"))):
        if e.get("status") != "completed": continue
        alle.setdefault(e["slug"], {})[f"{e['art']}-{e['richtung']}"] = {
            "paket": "PixelLab", "quelle": "api.pixellab.ai /v2/characters/animations (mode pixminimax, Richtung neu bestellt)",
            "animation_group_id": e.get("gid"), "neue_gruppe": bool(e.get("neue_gruppe")), "jobs": e["jobs"], "generationen": e.get("generations"),
            "action_description": e["text"], "subject_description": e["subjekt"]}
for slug, d in alle.items():
    p = os.path.join(W, "public", "sprites", "figuren", slug, "quellen.json")
    q = json.load(open(p)) if os.path.exists(p) else {}
    q["nachbestellung_07_12"] = {"_hinweis": "Chris 07.12.: 'generische animationen bitte neu machen ja + blutfarben'. Doku docs/design/figuren-nachbestellung-07-12.md, Protokolle docs/design/figuren-nachbestellung-07-12/*-protokoll.json", **d}
    json.dump(q, open(p, "w"), indent=1, ensure_ascii=False)
print(len(alle), "Figuren")
