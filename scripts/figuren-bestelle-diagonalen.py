#!/usr/bin/env python3
"""Bestellt die fehlenden Diagonal-Animationen (Suedost, Nordost) bestehender Figuren (12.12., Freigabe Chris: 300 Generationen).

    python3 -I scripts/figuren-bestelle-diagonalen.py <slug> <art> <richtung> [--trocken]
    python3 -I scripts/figuren-bestelle-diagonalen.py --pruefe

Je Aufruf GENAU EIN POST (ein Figur, eine Animationsart, eine Richtung) an die bestehende Gruppe (animation_group_id),
Modus pixminimax, Framezahl wie die Gruppe (16 bzw. 8 + Startbild). Keine Wiederholung. Nur ein 429 mit "job slots"
(Auftrag wurde nicht angenommen) wartet und sendet erneut. Der Aufruf laeuft unter flock /tmp/pixellab-bestell.lock
(fcntl, wie flock(1)) nur waehrend des POST. Texte: scripts/figuren-diagonalen-texte.json (SO: Vorderansicht-Text, NO: Nord-Text).
Protokoll: data/generated/figuren-diagonalen-bestellung.json (Gruppe, Jobs, Guthaben vorher/nachher, usage).
"""
import fcntl, json, os, sys, time, urllib.error, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
API = "https://api.pixellab.ai/v2"
INDEX = os.path.join(ROOT, "data", "generated", "figuren-sprites.json")
TEXTE = os.path.join(ROOT, "scripts", "figuren-diagonalen-texte.json")
TEXTE206 = os.path.join(ROOT, "scripts", "figuren-diagonalen-texte-206.json")  # 14.12.: nur Lauf, Plan aus figuren-diagonalen-plan-206.py
LOG = os.path.join(ROOT, "data", "generated", "figuren-diagonalen-bestellung.json")
LOCK = "/tmp/pixellab-bestell.lock"
RICHTUNGEN = ("south-east", "north-east")


def kopf():
    return {"Authorization": "Bearer " + os.environ.get("PIXELLAB_API_KEY", "platzhalter"), "Content-Type": "application/json"}


def einmal(method, pfad, body=None):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(API + pfad, data=data, method=method, headers=kopf())
    with urllib.request.urlopen(req, timeout=180) as r:
        return json.loads(r.read())


def guthaben():
    return einmal("GET", "/balance")["subscription"]["generations"]


def protokoll(eintrag):
    log = json.load(open(LOG)) if os.path.exists(LOG) else []
    log.append(eintrag)
    json.dump(log, open(LOG, "w"), indent=1, ensure_ascii=False)


def baue(slug, art, richtung):
    idx = json.load(open(INDEX))[slug]
    texte = json.load(open(TEXTE))
    if os.path.exists(TEXTE206):
        texte = {**json.load(open(TEXTE206)), **texte}
    t = texte[slug]
    g = next(a for a in idx["animationen"] if a["kind"] == art)
    var = "text" if richtung == "south-east" else "nord"
    subj = (t["subjekt"] if richtung == "south-east" else t["subjekt_ruecken"])[:300]
    modus = next((x.split("=", 1)[1] for x in sys.argv if x.startswith("--mode=")), "pixminimax")  # Gruppe aus anderem Modus: --mode=v3
    body = {
        "character_id": idx["pixellabId"], "mode": modus, "frame_count": g["frames"] - 1,
        "action_description": t[art][var], "animation_name": art, "subject_description": subj,
        "directions": [richtung], "animation_group_id": g["gid"],
    }
    if modus != "pixminimax":
        del body["subject_description"]  # nur pixminimax
    return idx["pixellabId"], g, body


def main():
    a = sys.argv[1:]
    if a and a[0] == "--pruefe":
        print(guthaben())
        return
    slug, art, richtung = a[:3]
    assert richtung in RICHTUNGEN
    cid, g, body = baue(slug, art, richtung)
    if "--trocken" in a:
        print(json.dumps(body, indent=1, ensure_ascii=False))
        return
    with open(LOCK, "w") as lk:
        fcntl.flock(lk, fcntl.LOCK_EX)
        vorher = guthaben()
        antwort = None
        while antwort is None:
            try:
                antwort = einmal("POST", "/characters/animations", body)  # genau ein POST
            except urllib.error.HTTPError as e:
                txt = e.read().decode(errors="replace")[:500]
                if e.code == 429 and "job slots" in txt:
                    print("  keine Job-Slots frei (Auftrag nicht angenommen), warte 40 s", flush=True)
                    time.sleep(40)
                    continue
                protokoll({"slug": slug, "art": art, "richtung": richtung, "fehler": f"HTTP {e.code}", "text": txt, "zeit": time.strftime("%H:%M:%S")})
                sys.exit(f"HTTP {e.code} {slug}/{art}/{richtung}: {txt}")
        nachher = guthaben()
        fcntl.flock(lk, fcntl.LOCK_UN)
    protokoll({"slug": slug, "art": art, "richtung": richtung, "gid": g["gid"], "jobs": antwort.get("background_job_ids"),
               "status": antwort.get("status"), "note": antwort.get("note"), "guthaben_vorher": round(vorher, 3),
               "guthaben_nachher": round(nachher, 3), "diff": round(vorher - nachher, 3), "zeit": time.strftime("%H:%M:%S"),
               "action_description": body["action_description"]})
    print(json.dumps({"slug": slug, "art": art, "richtung": richtung, "jobs": antwort.get("background_job_ids"), "note": antwort.get("note"),
                      "diff": round(vorher - nachher, 3), "nachher": round(nachher, 2)}), flush=True)


main()
