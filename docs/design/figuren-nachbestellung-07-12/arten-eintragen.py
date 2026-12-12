#!/usr/bin/env python3
"""Traegt die Gruppen-IDs aus <slug>/animationen-bestellung.json mit ihrer Art in
data/generated/figuren-sprites-animationsarten.json ein (Quelle im Index dann 'gespeichert').
Aufruf aus der Repo-Wurzel: python3 -I docs/design/figuren-nachbestellung-07-12/arten-eintragen.py <slug> [...]"""
import json, os, sys
HIER = os.path.dirname(os.path.abspath(__file__))
ARTEN = os.path.join(HIER, "..", "..", "..", "data", "generated", "figuren-sprites-animationsarten.json")
arten = json.load(open(ARTEN))
for slug in sys.argv[1:]:
    log = json.load(open(os.path.join(HIER, slug, "animationen-bestellung.json")))
    for s in log["schritte"]:
        if s.get("gid"):
            arten[s["gid"]] = s["art"]
with open(ARTEN, "w") as f:
    f.write("{\n" + ",\n".join(f"{json.dumps(k)}: {json.dumps(v)}" for k, v in sorted(arten.items())) + "\n}")
print(len(arten))
