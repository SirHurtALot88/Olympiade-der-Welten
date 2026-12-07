#!/usr/bin/env python3
"""Export nach einer Richtungs-Reparatur, ohne fremde Aenderungen mitzunehmen (07.12.).

    PIXELLAB_API_KEY=dummy python3 -I scripts/figuren-export-nur-reparatur.py <auftraege.json> [<auftraege.json> ...]

Hintergrund (docs/design/figuren-vollstaendig-07-12.md): `figuren-sprites-export.py --nur <slug>` zieht die GANZE
Figur neu von PixelLab. Laeuft parallel eine andere Reparatur (z. B. die Blut-QS), kommen deren Streifen mit, und
PixelLab ordnet die Gruppen je nach Bearbeitungszeit um (Index-Reihenfolge, bei gleichnamigen Arten sogar die Namen
walk/walk2). Dieses Skript exportiert die Slugs der Auftraege und setzt danach alles ausser den bestellten
Streifen (`<name>-<richtung>.png` je Auftrag) auf den Stand von HEAD zurueck: Index, Arten-Datei und alle anderen
Bilder bleiben unberuehrt. Voraussetzung: Name und Bildzahl der reparierten Gruppen aendern sich nicht (Reparatur
an dieselbe Gruppe mit derselben Bildzahl, scripts/figuren-repariere-richtung.py).
"""
import json, os, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def git(*a):
    return subprocess.run(["git", *a], cwd=ROOT, capture_output=True, text=True, check=True).stdout


def main():
    auftraege = [a for p in sys.argv[1:] for a in json.load(open(p))]
    if not auftraege:
        sys.exit("keine Auftraege")
    behalten = {f"public/sprites/figuren/{a['slug']}/{a.get('name', a['art'])}-{a['richtung']}.png" for a in auftraege}
    slugs = sorted({a["slug"] for a in auftraege})
    vorher = set(git("status", "--porcelain", "--", "public/sprites/figuren", "data/generated").splitlines())
    subprocess.run([sys.executable, "-I", os.path.join(ROOT, "scripts/figuren-sprites-export.py"), "--nur", *slugs], cwd=ROOT, check=True)
    zurueck, weg = [], []
    for zeile in git("status", "--porcelain", "--", "public/sprites/figuren", "data/generated").splitlines():
        if zeile in vorher:
            continue
        pfad = zeile[3:]
        if pfad in behalten:
            continue
        if zeile.startswith("??"):
            weg.append(pfad)
        else:
            zurueck.append(pfad)
    if zurueck:
        git("checkout", "HEAD", "--", *zurueck)
    for p in weg:
        os.remove(os.path.join(ROOT, p))
    print(f"behalten: {len(behalten)} Streifen; zurueckgesetzt: {len(zurueck)}, entfernt: {len(weg)}")
    for p in zurueck + weg:
        print("  fremd:", p)


if __name__ == "__main__":
    main()
