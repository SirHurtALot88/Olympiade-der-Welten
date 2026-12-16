#!/usr/bin/env python3
"""Animierte Hindernis-/Fallen-Assets (I-Spy, Takeshi) per PixelLab pixminimax, 16.12.

    flock /tmp/pixellab-bestell.lock python3 -I scripts/pixellab-anim-assets-16-12.py bestelle <name>
    python3 -I scripts/pixellab-anim-assets-16-12.py bauen <name>

Je Aufruf genau EIN POST (/animate-pixminimax), nie wiederholt. Gesamtlimit der Probe: 5 Generationen
(Protokoll data/generated/anim-assets-bestellung.json, Feld usage.generations / Kontodifferenz).
Das Startbild ist ein vorhandenes, freigestelltes Iso-Bild (I-Spy final/, Takeshi t_*.png). Bewegung wird
beschrieben, nicht das Aussehen (Doku /animate-pixminimax). Rueckwaerts-Probe: Ist das Startbild der AKTIVE
Zustand, wird "versinkt" bestellt und die Bildfolge im Bau umgedreht ("schnappt hoch").

Ausgaben: data/generated/anim-assets-roh/<name>-f00..fNN.png (Rohbilder), bauen -> Einzelbilder, Streifen und GIF
unter /mnt/project-files/anim-assets/<name>/.
"""
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "scripts", "lib"))
import pixellab_api as P  # noqa: E402
from PIL import Image  # noqa: E402

ROH = os.path.join(ROOT, "data", "generated", "anim-assets-roh")
LOG = os.path.join(ROOT, "data", "generated", "anim-assets-bestellung.json")
AUS = "/mnt/project-files/anim-assets"
LIMIT = 5.0
ISPY = "/mnt/project-files/ispy-assets/final/"

# name -> Startbild, Bewegung, Bildzahl (Vielfaches von 4), Beschreibung des Startbilds, umdrehen?
AUFTRAEGE = {
    "spitzenfeld": {
        "start": ISPY + "fund_spitzen.png",
        "description": "all the tall steel spikes sink straight down smoothly and evenly into the stone floor plate until the plate is almost flat with only small dark holes, nothing else moves",
        "frames": 16,
        "subject": "a square stone floor plate trap covered with a grid of tall dark steel spikes",
        "pose": "all spikes fully extended upright",
        "umdrehen": True,
    },
}


def guthaben():
    return P.api("GET", "/balance")["subscription"]["generations"]


def log_laden():
    return json.load(open(LOG)) if os.path.exists(LOG) else []


def bestelle(name):
    a = AUFTRAEGE[name]
    log = log_laden()
    if any(e["name"] == name for e in log):
        sys.exit(f"{name}: schon bestellt, kein zweiter POST")
    schon = sum(e.get("generationen") or 0 for e in log)
    if schon >= LIMIT:
        sys.exit(f"Limit {LIMIT} erreicht ({schon})")
    start = Image.open(a["start"]).convert("RGBA")
    body = {
        "first_frame": P.bild_an(start), "description": a["description"], "frame_count": a["frames"],
        "no_background": True, "subject_description": a["subject"], "initial_pose": a["pose"],
        "view": "high top-down", "direction": "south",
    }
    vorher = guthaben()
    r = P.api("POST", "/animate-pixminimax", body)
    print("Antwort:", json.dumps(r)[:300], flush=True)
    job = r.get("background_job_id") or (r.get("background_job_ids") or [None])[0]
    j = P.warte_job(job, max_s=900)
    lr = j.get("last_response") or {}
    bilder = lr.get("images") or []
    os.makedirs(ROH, exist_ok=True)
    for i, b in enumerate(bilder):
        P.bild_aus(b).save(os.path.join(ROH, f"{name}-f{i:02d}.png"))
    nachher = guthaben()
    log.append({"name": name, "job": job, "bilder": len(bilder), "start": os.path.basename(a["start"]),
                "description": a["description"], "frame_count": a["frames"], "quoted": r.get("quoted_generations"),
                "usage": j.get("usage") or lr.get("usage"), "generationen": round(vorher - nachher, 3)})
    json.dump(log, open(LOG, "w"), indent=1, ensure_ascii=False)
    print(name, "Bilder:", len(bilder), "Generationen:", round(vorher - nachher, 3), "quoted:", r.get("quoted_generations"))


def bauen(name):
    a = AUFTRAEGE[name]
    dat = sorted(f for f in os.listdir(ROH) if f.startswith(name + "-f"))
    bilder = [Image.open(os.path.join(ROH, f)).convert("RGBA") for f in dat]
    if a.get("umdrehen"):
        bilder = bilder[::-1]
    # Aufeinanderfolgende (fast) gleiche Bilder fallen weg: PixelLab haelt Ruhe und Endpose mehrere Bilder lang,
    # das Spiel haelt selbst (Standbild so lange wie noetig).
    kurz = [bilder[0]]
    for b in bilder[1:]:
        d = sum(abs(x - y) for x, y in zip(b.tobytes()[::97], kurz[-1].tobytes()[::97]))
        if d > 200:
            kurz.append(b)
    print("nach Bereinigung:", len(kurz), "von", len(bilder))
    bilder = kurz
    ziel = os.path.join(AUS, name)
    os.makedirs(ziel, exist_ok=True)
    for i, b in enumerate(bilder):
        b.save(os.path.join(ziel, f"{name}-{i:02d}.png"))
    w, h = bilder[0].size
    S = 3
    bg = (58, 50, 44, 255)
    streifen = Image.new("RGBA", (w * S * 6, h * S * ((len(bilder) + 5) // 6)), bg)
    for i, b in enumerate(bilder):
        streifen.alpha_composite(b.resize((w * S, h * S), Image.NEAREST), ((i % 6) * w * S, (i // 6) * h * S))
    streifen.convert("RGB").save(os.path.join(ziel, f"{name}-streifen.png"))
    gifs = []
    for b in bilder[:1] * 10 + bilder[1:] + bilder[-1:] * 12 + bilder[::-1][1:] + bilder[:1] * 6:
        f = Image.new("RGBA", (w * S, h * S), bg)
        f.alpha_composite(b.resize((w * S, h * S), Image.NEAREST))
        gifs.append(f.convert("P", palette=Image.ADAPTIVE))
    gifs[0].save(os.path.join(ziel, f"{name}.gif"), save_all=True, append_images=gifs[1:], duration=80, loop=0, disposal=2)
    print(ziel, len(bilder), "Bilder", (w, h))


if __name__ == "__main__":
    {"bestelle": bestelle, "bauen": bauen}[sys.argv[1]](sys.argv[2])
