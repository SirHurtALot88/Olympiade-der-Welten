#!/usr/bin/env python3
"""Wettessen-Gerichte (27.12.): jedes Gericht ein eigenes, freigestelltes Bild. Je Aufruf werden nur die genannten Namen bestellt.

    flock /tmp/pixellab-bestell.lock python3 -I scripts/pixellab-wettessen-gerichte.py wurst burger spanferkel teller

Genau ein POST je Bild (create-image-pixflux), keine Wiederholung: steht ein Name im Protokoll, wird er nicht noch einmal bestellt.
Den Schluessel setzt der Netzwerk-Proxy (Platzhalter-Header). Keine Figur, keine Animation.
"""
import base64, io, json, os, sys, urllib.request
from PIL import Image

WURZEL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
API = "https://api.pixellab.ai/v2"
ZIEL = os.path.join(WURZEL, "public", "sprites", "arena", "wettessen", "gerichte")
PROTOKOLL = os.path.join(WURZEL, "data", "generated", "wettessen-gerichte-bestellung.json")
STIL = "pixel art game item, isometric 3/4 view from above, 16-bit RPG style, clean dark outline, rich warm shading, juicy and appetizing, the food alone on a transparent background"
# name -> (Breite, Hoehe, Saat, Beschreibung)
GERICHTE = {
    "wurst": (48, 48, 2701, "one single grilled bratwurst sausage with a zigzag of yellow mustard, " + STIL),
    "burger": (80, 80, 2702, "one tall double cheeseburger with sesame bun, lettuce, tomato and dripping cheese, " + STIL),
    "spanferkel": (128, 96, 2703, "one whole roasted suckling pig with crispy golden brown skin and a red apple in its mouth, lying flat, " + STIL),
    # Zweiter Versuch (andere Beschreibung): der erste sah aus wie ein lebendes Ferkel.
    "spanferkel2": (128, 96, 2705, "a feast roast: fully cooked suckling pig roast, dark mahogany glazed crackling skin with diagonal score marks, eyes closed, legs folded flat under the belly, steam rising, rosemary sprigs and roasted potatoes around it, red apple in its mouth, " + STIL),
    # Zweite Runde (27.12., Probe gesichtet): etwas staerker von schraeg oben.
    "brezel": (48, 48, 2711, "one single golden soft pretzel with salt crystals, seen from high above at 45 degrees, " + STIL),
    "donut": (48, 48, 2712, "one single donut with bright pink icing and colorful sprinkles, seen from high above at 45 degrees, " + STIL),
    "keule": (56, 48, 2713, "one single roasted chicken drumstick with a white bone handle, crispy golden skin, seen from high above at 45 degrees, " + STIL),
    "chili": (72, 64, 2714, "a round brown clay bowl filled with red chili stew with beans and a red chili pepper on top, seen from high above at 45 degrees, " + STIL),
    "pfannkuchen": (72, 64, 2715, "a tall stack of six pancakes with melting butter cube and dripping syrup, seen from high above at 45 degrees, " + STIL),
    "spaghetti": (80, 64, 2716, "a wide white bowl heaped with spaghetti, red tomato sauce, two big meatballs and a basil leaf, seen from high above at 45 degrees, " + STIL),
    "pizza": (112, 80, 2717, "one huge whole round pizza with many red pepperoni slices and stretchy melted cheese, seen from high above at 45 degrees, " + STIL),
    "rippchen": (112, 80, 2718, "a big rack of glazed barbecue spare ribs with visible white bone ends, seen from high above at 45 degrees, " + STIL),
    "torte": (96, 112, 2719, "an enormous three tier cream cake with strawberries and cherries on top, seen from above at 45 degrees, " + STIL),
    "teller2": (96, 64, 2720, "a large empty round white porcelain dinner plate with a wide blue painted rim, filling the whole picture, seen from high above at 45 degrees, pixel art game item, 16-bit RPG style, bold dark outline, on a transparent background"),
    # Dritte Runde (Chris 27.12.: kleine Sachen nebeneinander, scharf und eklig). Erste sechs.
    "banane": (48, 48, 2731, "one single ripe yellow banana, curved, seen from high above at 45 degrees, " + STIL),
    "schote": (48, 48, 2732, "one single big fiery red chili pepper with green stem and a tiny flame, seen from high above at 45 degrees, " + STIL),
    "stierhoden": (56, 48, 2733, "two round breaded deep fried rocky mountain oysters, pale golden brown lumps, on a toothpick with a tiny flag, seen from high above at 45 degrees, " + STIL),
    "austern": (64, 48, 2734, "three open raw oysters in grey rough shells with glossy slimy meat and a lemon wedge, seen from high above at 45 degrees, " + STIL),
    "wings": (64, 48, 2735, "a small pile of four spicy glazed red chicken wings, seen from high above at 45 degrees, " + STIL),
    "insekten": (56, 48, 2736, "a wooden skewer with three big fried green beetles and grasshoppers, seen from high above at 45 degrees, " + STIL),
    "stierhoden2": (64, 48, 2737, "a pair of two big plump oval bull testicles cooked and seared, fleshy pinkish brown with dark veins and grill marks, lying side by side on a green lettuce leaf, seen from high above at 45 degrees, " + STIL),
    "insekten2": (64, 48, 2738, "a heap of crunchy black beetles and big brown crickets with clearly visible legs and antennae in a small wooden bowl, seen from high above at 45 degrees, " + STIL),
    "stierhoden3": (56, 48, 2739, "two large smooth egg shaped pale pink glossy organ meat balls hanging close together as one pair, thin red and blue veins, on a small wooden board, seen from high above at 45 degrees, " + STIL),
    "teller": (80, 56, 2704, "one empty round white ceramic dinner plate with a thin gold rim, a few crumbs, pixel art game item, isometric 3/4 view from above, 16-bit RPG style, clean dark outline, on a transparent background"),
}


def anfrage(method, pfad, body=None):
    req = urllib.request.Request(API + pfad, data=json.dumps(body).encode() if body is not None else None, method=method,
                                 headers={"Content-Type": "application/json", "Authorization": "Bearer platzhalter"})
    with urllib.request.urlopen(req, timeout=300) as r:
        return json.loads(r.read())


def main(namen):
    stand = json.load(open(PROTOKOLL)) if os.path.exists(PROTOKOLL) else {}
    os.makedirs(ZIEL, exist_ok=True)
    for name in namen:
        if name in stand:
            print(name, "schon bestellt, uebersprungen")
            continue
        b, h, saat, text = GERICHTE[name]
        auftrag = {"description": text, "image_size": {"width": b, "height": h}, "no_background": True,
                   "outline": "single color black outline", "view": "high top-down", "isometric": True, "seed": saat}
        stand[name] = {"auftrag": auftrag, "status": "gesendet", "guthaben_vorher": anfrage("GET", "/balance")["subscription"]["generations"]}
        json.dump(stand, open(PROTOKOLL, "w"), indent=1)
        antwort = anfrage("POST", "/create-image-pixflux", auftrag)
        bild = Image.open(io.BytesIO(base64.b64decode(antwort["image"]["base64"].split(",", 1)[-1]))).convert("RGBA")
        bild.save(os.path.join(ZIEL, name + ".png"))
        stand[name].update(status="fertig", usage=antwort.get("usage"), guthaben_nachher=anfrage("GET", "/balance")["subscription"]["generations"])
        json.dump(stand, open(PROTOKOLL, "w"), indent=1)
        print(name, json.dumps(antwort.get("usage")), bild.size, bild.getbbox())


if __name__ == "__main__":
    main(sys.argv[1:])
