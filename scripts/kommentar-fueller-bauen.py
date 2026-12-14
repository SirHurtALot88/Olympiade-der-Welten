#!/usr/bin/env python3
"""Fueller- und Hallensprecher-Bibliothek (13.12.): vertont data/kommentar/bausteine-fueller.json und traegt die Saetze in
public/audio/kommentar/saetze/index.json ein.

Aufruf:  python3 scripts/kommentar-fueller-bauen.py [--parallel 6] [--neu] [--nur-index]
- Ohne --neu werden vorhandene Aufnahmen uebersprungen (Wiederaufnahme nach Abbruch).
- Vertont wird mit scripts/kommentar-vertonen.py (Fish Audio, Lautheit -19 LUFS). Tempo 1,15, Spott (Marke deadpan) 1,0.
- --nur-index: keine Vertonung, nur Index aus den vorhandenen Dateien neu schreiben (Dauer per ffprobe).
- Setzt ausserdem `paar` und `folge` an die Wechselreden des Zeitfahrens (der Abspieler spielt ein Paar immer ganz).
"""
import argparse, json, os, re, subprocess, sys, tempfile

WURZEL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BAUSTEINE = os.path.join(WURZEL, "data/kommentar/bausteine-fueller.json")
ZF_BAUSTEINE = os.path.join(WURZEL, "data/kommentar/bausteine-zeitfahren.json")
INDEX = os.path.join(WURZEL, "public/audio/kommentar/saetze/index.json")
ABLAGE = os.path.join(WURZEL, "public/audio/kommentar/saetze")


def sprechtext(z):
    t = z["text"]
    m = re.match(r"^\{(\w+)\}[.!]?\s*", t)
    if m:
        t = t[m.end():]
    else:
        m = re.search(r"\s*\{(\w+)\}[.!]?$", t)
        if m:
            t = t[:m.start()]
    marken = "".join(f"({e}) " for e in (z.get("emotion") or "").split())
    return marken + t.strip()


def dauer_ms(pfad):
    r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", pfad],
                       capture_output=True, text=True)
    return int(round(float(r.stdout.strip()) * 1000))


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--parallel", type=int, default=6)
    p.add_argument("--neu", action="store_true")
    p.add_argument("--nur-index", action="store_true")
    a = p.parse_args()
    d = json.load(open(BAUSTEINE))
    zeilen = d["bausteine"] + d["wechselreden"]
    if not a.nur_index:
        jobs = []
        for z in zeilen:
            tempo = 1.0 if "deadpan" in (z.get("emotion") or "") else 1.15
            jobs.append({"datei": os.path.join(ABLAGE, z["sprecher"], z["id"] + ".ogg"), "text": sprechtext(z),
                         "stimme": z["sprecher"], "tempo": tempo})
        auf = tempfile.mktemp(suffix=".json")
        json.dump(jobs, open(auf, "w"), ensure_ascii=False)
        cmd = [sys.executable, os.path.join(WURZEL, "scripts/kommentar-vertonen.py"), auf, "--parallel", str(a.parallel)]
        if a.neu:
            cmd.append("--neu")
        rc = subprocess.run(cmd).returncode
        if rc:
            print("Vertonung mit Fehlern, Index nicht geschrieben", file=sys.stderr)
            sys.exit(rc)
    idx = json.load(open(INDEX))
    nach_id = {s["id"]: s for s in idx["saetze"]}
    for z in zeilen:
        datei = f'{z["sprecher"]}/{z["id"]}.ogg'
        e = {"id": z["id"], "sprecher": z["sprecher"], "datei": datei, "text": z["text"], "emotion": z.get("emotion"),
             "quelle": "fueller", "ereignis": z["ereignis"]}
        m = re.search(r"\{(\w+)\}", z["text"])
        if m:
            e["platzhalter"] = m.group(1)
            e["position"] = "anfang" if z["text"].startswith("{") else "ende"
            e["text_ohne_platzhalter"] = sprechtext({**z, "emotion": None})
        e["dauer_ms"] = dauer_ms(os.path.join(ABLAGE, datei))
        e["stimmung"] = z["stimmung"]
        e["name_fassung"] = z.get("name_fassung")
        if "paar" in z:
            e["paar"], e["folge"] = z["paar"], z["folge"]
        if z["id"] in nach_id:
            nach_id[z["id"]].update(e)
        else:
            idx["saetze"].append(e)
    # Wechselreden des Zeitfahrens: Paar und Folge ergaenzen
    for z in json.load(open(ZF_BAUSTEINE))["wechselreden"]:
        s = nach_id.get(z["id"])
        if s:
            s["paar"], s["folge"] = z["paar"], z["folge"]
    json.dump(idx, open(INDEX, "w"), ensure_ascii=False, indent=1)
    print(f"Index: {len(idx['saetze'])} Saetze")


if __name__ == "__main__":
    main()
