# Kontaktbogen zur Laufrichtung (13.12.): schneidet aus den Bildern von scripts/aufnahme-laufrichtung-app-13-12.mjs je Laeufer einen Ausschnitt um die
# Figur und legt die Bilder einer Kurve nebeneinander, mit Sektor (O/SO/S/SW/W/NW/N/NO) und gezeigter Richtung als Beschriftung.
#   python3 -I scripts/laufrichtung-kontaktbogen.py <ordner> <praefix> <laeufer-name> <erstes-bild> <letztes-bild> <ausgabe.png> [schritt] [seite]
import json, sys, os
from PIL import Image, ImageDraw, ImageFont
ordner, praefix, name, a, b, aus = sys.argv[1:7]
schritt = int(sys.argv[7]) if len(sys.argv) > 7 else 1
seite = int(sys.argv[8]) if len(sys.argv) > 8 else 300
j = json.load(open(os.path.join(ordner, praefix + ".json")))
SEKTOR = ["O", "SO", "S", "SW", "W", "NW", "N", "NO"]
bilder = j["bilder"][int(a):int(b) + 1:schritt]
if name == "auto":   # der Laeufer mit den meisten verschiedenen Sektoren in sichtbaren Bildern
    zaehl = {}
    for f in bilder:
        r = f["rect"]; cv = f.get("cv") or [1240, 470]
        for q in f["bild"]:
            px = r[0] + q["x"] * r[2] / float(cv[0]); py = r[1] + q["y"] * r[3] / float(cv[1])
            k = next((y for y in f["blick"] if y["id"] == q["id"]), None)
            if k and 360 < px < 1920 - 360 and 140 < py < 1080 - 160:
                zaehl.setdefault(k["n"], set()).add(k["k"])
    name = max(zaehl, key=lambda n: len(zaehl[n])) if zaehl else name
    print("gewaehlt:", name, sorted(zaehl.get(name, [])))
kacheln = []
try:
    font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 16)
except Exception:
    font = ImageFont.load_default()
for f in bilder:
    q = next((x for x in f["bild"] if any(y["id"] == x["id"] and y["n"] == name for y in f["blick"])), None)
    k = next((y for y in f["blick"] if y["n"] == name), None)
    if not q or not k:
        continue
    r = f["rect"]
    bild = Image.open(os.path.join(ordner, f["name"])).convert("RGB")
    bild_breite, bild_hoehe = bild.size
    cv = f.get("cv") or [1240, 470]   # Leinwandpunkte -> Bildschirmpunkte (aeltere Aufnahmen ohne "cv": 1240x470)
    px = r[0] + q["x"] * r[2] / float(cv[0])
    py = r[1] + q["y"] * r[3] / float(cv[1])
    if not (360 < px < bild_breite - 360 and 140 < py < bild_hoehe - 160):   # nicht hinter den Spielerleisten und der Leiste unten
        continue
    x0 = int(px - seite / 2); y0 = int(py - seite * 0.62)
    kachel = bild.crop((x0, y0, x0 + seite, y0 + seite)).copy()
    d = ImageDraw.Draw(kachel)
    d.rectangle((0, 0, seite, 24), fill=(0, 0, 0))
    d.text((6, 3), f"t={f['rennT']:.0f}s  Weg: {SEKTOR[k['k']]}  {'8 Richtungen' if k['diag'] else '4 Richtungen'}", fill=(255, 220, 120), font=font)
    kacheln.append(kachel)
if not kacheln:
    sys.exit("keine Bilder fuer " + name)
spalten = min(len(kacheln), 5)
zeilen = (len(kacheln) + spalten - 1) // spalten
bogen = Image.new("RGB", (spalten * seite, zeilen * seite), (0, 0, 0))
for i, kachel in enumerate(kacheln):
    bogen.paste(kachel, ((i % spalten) * seite, (i // spalten) * seite))
bogen.save(aus)
print(aus, len(kacheln), "Kacheln")
