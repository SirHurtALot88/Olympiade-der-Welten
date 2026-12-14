#!/usr/bin/env python3
"""Treiber (14.12.): bestellt alle in figuren-diagonalen-texte-206.json fehlenden Lauf-Richtungen, je Auftrag ein Aufruf von
figuren-bestelle-diagonalen.py (genau ein POST, keine Wiederholung). Ueberspringt, was im Protokoll schon ohne Fehler steht.
Bricht beim ersten Fehler ab oder wenn das Guthaben unter MINDEST faellt.

    python3 -I scripts/figuren-bestelle-diagonalen-lauf-206.py
"""
import json, os, subprocess, sys, time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LOG = os.path.join(ROOT, "data", "generated", "figuren-diagonalen-bestellung.json")
MINDEST = 1700
plan = json.load(open(os.path.join(ROOT, "scripts", "figuren-diagonalen-texte-206.json")))
fertig = {(e["slug"], e["art"], e["richtung"]) for e in json.load(open(LOG)) if "fehler" not in e and e.get("art") == "walk"}
auftraege = [(s, r) for s, v in sorted(plan.items()) for r in v["fehlt"] if (s, "walk", r) not in fertig]
print(len(auftraege), "Auftraege offen", flush=True)
for i, (s, r) in enumerate(auftraege, 1):
    prog = [sys.executable, "-I", os.path.join(ROOT, "scripts", "figuren-bestelle-diagonalen.py"), s, "walk", r]
    p = subprocess.run(prog, capture_output=True, text=True)
    if p.returncode and "was made with mode='v3'" in p.stderr:  # Auftrag wurde abgelehnt (nicht angenommen): Gruppe stammt aus v3
        p = subprocess.run(prog + ["--mode=v3"], capture_output=True, text=True)
    print(i, s, r, (p.stdout.strip().splitlines() or [""])[-1][:160], flush=True)
    if p.returncode:
        sys.exit(f"ABBRUCH bei {s} {r}: {p.stderr[-300:]}")
    nachher = json.loads(p.stdout.strip().splitlines()[-1]).get("nachher", 9999)
    if nachher < MINDEST:
        sys.exit(f"Guthaben {nachher} unter {MINDEST}")
    time.sleep(1)
