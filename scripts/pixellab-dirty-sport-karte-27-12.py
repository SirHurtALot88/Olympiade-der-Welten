#!/usr/bin/env python3
"""Schiri-Karte fuer den Dirty-Sport-Baustein (27.12.): genau EIN Requisit, die gelbe Karte, die der Schiri hochhaelt. Rot entsteht daraus durch Umfaerben.

    flock /tmp/pixellab-bestell.lock python3 -I scripts/pixellab-dirty-sport-karte-27-12.py

Genau ein POST (create-image-pixflux, 1 Generation), keine Wiederholung: steht die Bestellung im Protokoll, bestellt das Skript nicht noch einmal.
Der Netzwerk-Proxy setzt den Schluessel (Platzhalter-Header). Keine Figur, keine Animation.
"""
import base64, io, json, os, sys, urllib.request
from PIL import Image

WURZEL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
API = "https://api.pixellab.ai/v2"
ZIEL = os.path.join(WURZEL, "public", "sprites", "dirty-sport")
PROTOKOLL = os.path.join(WURZEL, "data", "generated", "dirty-sport-karte-bestellung.json")
AUFTRAG = {
    "description": "one single yellow referee penalty card, a plain upright rectangle of bright yellow card stock with rounded corners, flat front view, nothing on it",
    "image_size": {"width": 32, "height": 32},
    "no_background": True,
    "outline": "single color black outline",
    "view": "side",
    "seed": 2712,
}


def anfrage(method, pfad, body=None):
    req = urllib.request.Request(API + pfad, data=json.dumps(body).encode() if body is not None else None, method=method,
                                 headers={"Content-Type": "application/json", "Authorization": "Bearer platzhalter"})
    with urllib.request.urlopen(req, timeout=300) as r:
        return json.loads(r.read())


if os.path.exists(PROTOKOLL):
    sys.exit("Schon bestellt, siehe " + PROTOKOLL)
vorher = anfrage("GET", "/balance")["subscription"]["generations"]
json.dump({"auftrag": AUFTRAG, "status": "gesendet", "guthaben_vorher": vorher}, open(PROTOKOLL, "w"), indent=1)
antwort = anfrage("POST", "/create-image-pixflux", AUFTRAG)
daten = antwort["image"]["base64"]
bild = Image.open(io.BytesIO(base64.b64decode(daten.split(",", 1)[-1]))).convert("RGBA")
os.makedirs(ZIEL, exist_ok=True)
bild.save(os.path.join(ZIEL, "karte-gelb-roh.png"))
json.dump({"auftrag": AUFTRAG, "status": "fertig", "guthaben_vorher": vorher, "usage": antwort.get("usage"),
           "guthaben_nachher": anfrage("GET", "/balance")["subscription"]["generations"]}, open(PROTOKOLL, "w"), indent=1)
print(json.dumps(json.load(open(PROTOKOLL))["usage"]), bild.size, bild.getbbox())
