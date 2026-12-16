#!/usr/bin/env python3
"""Schiedsrichter-Portraets (12.12., Freigabe Chris: 300 Generationen fuer Portraets und Diagonalen).

    flock /tmp/pixellab-bestell.lock python3 -I scripts/pixellab-schiri-portraets.py <id> [<id> ...] [--neu <versatz>]
    python3 -I scripts/pixellab-schiri-portraets.py guthaben

Wie scripts/pixellab-gm-portraets.py: /v2/create-image-pixflux, 192x224, Stil der GM-Portraets, je Bild genau EIN POST,
keine Wiederholung (jede Ausnahme bricht ab). --neu <versatz> bestellt ein missratenes Portraet von Hand neu (Saat + Versatz,
altes Bild wird ueberschrieben, der alte quellen.json-Eintrag bleibt unter "ersetzt"). Ziel public/portraits/schiedsrichter/.
Schluessel: PIXELLAB_API_KEY oder (Cloud) der Netzwerk-Proxy; Header-Platzhalter genuegt.
"""
import base64, io, json, os, sys, urllib.request
from PIL import Image

WURZEL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
API = "https://api.pixellab.ai/v2"
ZIEL = os.path.join(WURZEL, "public", "portraits", "schiedsrichter")
GROESSE = (192, 224)
STIL = ("bust portrait, head and shoulders, facing the viewer, dark manager office background with warm lamp light, "
        "detailed pixel art character portrait, 2D HD RPG style, rich shading, clean dark outline")

# id -> Name, Rasse, Geschlecht, Zug, Beschreibung, Saat, Prompt (nur Merkmale, keine echten Personen)
SCHIRIS = {
    "ghoralda-eisenpfiff": dict(name="Ghoralda Eisenpfiff", rasse="Orkin", geschlecht="w", zug="streng", saat=4000,
        text="Ehemalige Ausbilderin einer Strafkompanie; pfeift schon, wenn ein Spieler nur wegsieht, und hat nie einen Platzverweis zurueckgenommen.",
        prompt=("stern fantasy orc woman referee, dark green skin, two large pointed tusks sticking up from the lower jaw over the lip, heavy brow, long scar across the cheek, cold yellow eyes, tight black military bun, "
                "black and white striped referee collar, black armband on the upper arm, brass whistle in her clenched teeth, a red card in the breast pocket, unyielding glare")),
    "okto-binde": dict(name="Okto Binde", rasse="Halbriese", geschlecht="m", zug="blind", saat=4001,
        text="Blind und stolz darauf: die Binde ueber den Augen traegt er offen; er pfeift nach Gehoer und Bauchgefuehl und zeigt selbstsicher in die falsche Richtung.",
        prompt=("huge bald half-giant man referee, pale blue-grey skin, broad lumpy head, a wide white cloth blindfold tied across BOTH eyes covering the eyes completely, the blindfold is a thick horizontal white band wrapped around the head at eye level like a blind man, "
                "small ears, stubbly jaw, serene confident smile, head tilted as if listening, tin whistle on a cord around the neck, black and white striped referee shirt, yellow armband with three black dots, white cane with a red tip")),
    "grabsch-goldzahn": dict(name="Grabsch Goldzahn", rasse="Goblin", geschlecht="m", zug="bestechlich", saat=4002,
        text="Flinker Pfeifenmann, dessen Innentaschen groesser sind als er selbst; nennt Umschlaege 'Aufwandsentschaedigung'.",
        prompt=("sly fantasy goblin man referee, olive-green skin, long pointed nose, big pointed ears, orange eyes looking sideways, crooked grin with one shiny gold tooth, "
                "slicked-back black hair, black and white striped referee shirt under an oversized brown jacket with bulging pockets and an envelope peeking out, "
                "silver whistle in the corner of his mouth, black armband")),
    "vexia-samtpfiff": dict(name="Vexia Samtpfiff", rasse="Daemonin", geschlecht="w", zug="sadistisch", saat=4003,
        text="Teilt Karten aus, weil sie es liebt: gelb fuer das Vergnuegen, rot fuer den Applaus. Freizuegig im Auftritt, gnadenlos im Urteil.",
        prompt=("confident female demon referee, crimson red skin, two curved black horns, glowing yellow eyes, wicked amused smirk, long black hair, "
                "plunging black and white striped corset top with a deep neckline, black armband on the upper arm, silver whistle between her lips, "
                "a yellow card and a red card fanned in one hand like a poker hand")),
    "brando-bizeps": dict(name="Brando Bizeps", rasse="Mensch", geschlecht="m", zug="showman", saat=4004,
        text="Oberkoerperfreier Muskelberg, der nach jedem Pfiff posiert; das Publikum liebt ihn, die Spielregeln kennt er nur ungefaehr.",
        prompt=("very muscular shirtless human man referee, bare broad chest and huge arms, square chiseled jaw, short dark hair, strong brow, confident grin, "
                "wearing only a black and white striped armband on the upper arm and a whistle on a cord around his neck, both hands down at his sides flexing, a small yellow card tucked into the waistband of his black trousers visible at the bottom edge of the picture, no card in his hands")),
    "silvaris-blattwind": dict(name="Silvaris Blattwind", rasse="Elfe", geschlecht="w", zug="regelfuchs", saat=4005,
        text="Kennt Absatz 4, Unterabsatz 17 auswendig und pfeift auch, wenn niemand etwas getan hat, nur weil ein Zusatz es erlaubt.",
        prompt=("elegant female high elf referee, pale skin, long pointed ears, sharp green eyes behind a thin monocle, silver-blonde hair in a tight braid, "
                "snug black and white striped bodysuit with a low neckline, black armband on the upper arm, small golden whistle on a chain, "
                "holding a thick rule book open, smug precise expression")),
    "morgrim-steinbart": dict(name="Morgrim Steinbart", rasse="Zwerg", geschlecht="m", zug="faul", saat=4006,
        text="Pfeift im Sitzen und meistens im Halbschlaf; was weiter als zehn Schritte entfernt passiert, gilt als nicht passiert.",
        prompt=("sleepy fat fantasy dwarf man referee dozing, huge braided grey beard, round red nose, eyes closed, head nodding, a whistle hanging loosely from the corner of the mouth, "
                "black and white striped suspenders over a stained shirt, black armband, holding a foaming beer mug, very lazy tired expression")),
    "sszarra-schuppenstreif": dict(name="Sszarra Schuppenstreif", rasse="Echse", geschlecht="w", zug="launisch", saat=4007,
        text="Ihre Laune wechselt mit der Sonne: warm ein Freispruch, kalt ein Platzverweis. Schuppen und Streifen sind ihr Erkennungszeichen.",
        prompt=("female lizardfolk referee, green and yellow scales, a reptile snout with sharp teeth, slit golden eyes, a frill crest on the head, forked tongue, "
                "black and white striped crop top showing a scaled midriff, black armband on the upper arm, silver whistle on a cord, a yellow card held between two clawed fingers, moody sideways glance")),
    "bullo-hornfeld": dict(name="Bullo Hornfeld", rasse="Minotaurus", geschlecht="m", zug="heimschiedsrichter", saat=4008,
        text="Schreit mit der Heimkurve mit und pfeift fuer die Mannschaft, deren Schal er unter dem Hemd traegt.",
        prompt=("huge fantasy minotaur man referee, bull head with brown fur, wide snout with a gold nose ring, big curved horns, black and white striped referee vest over a hairy chest, "
                "black armband, whistle on a cord, a team scarf in bright team colours around the neck, loud cheering open mouth")),
    "mortia-gnadenreich": dict(name="Mortia Gnadenreich", rasse="Untote", geschlecht="w", zug="pazifistisch", saat=4009,
        text="Verteilt keine Karten, nur Blumen und freundliche Ermahnungen; im Tod hat sie gelernt, dass man alles besprechen kann.",
        prompt=("gentle undead zombie woman referee, grey decaying skin with stitches and a patch of exposed cheek bone and teeth, sunken eyes with dark rings and a kind smile, long wavy white hair with a flower crown, "
                "black and white striped dress with a deep neckline and a slit, black armband on the upper arm, silver whistle on a ribbon, holding a small white flag and one flower, peaceful sweet expression")),
}


def kopf():
    h = {"Content-Type": "application/json"}
    h["Authorization"] = "Bearer " + os.environ.get("PIXELLAB_API_KEY", "platzhalter")
    return h


def einmal(method, pfad, body=None):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(API + pfad, data=data, method=method, headers=kopf())
    with urllib.request.urlopen(req, timeout=240) as r:
        return json.loads(r.read())


def guthaben():
    return einmal("GET", "/balance")["subscription"]["generations"]


def bestelle(sid, versatz=0):
    s = SCHIRIS[sid]
    datei = sid + ".png"
    ziel = os.path.join(ZIEL, datei)
    if os.path.exists(ziel) and not versatz:
        print(f"{datei}: existiert schon, uebersprungen")
        return
    vorher = guthaben()
    saat = s["saat"] + versatz
    prompt = s["prompt"] + ", " + STIL
    body = {"description": prompt, "image_size": {"width": GROESSE[0], "height": GROESSE[1]}, "no_background": False, "seed": saat}
    r = einmal("POST", "/create-image-pixflux", body)  # genau ein POST
    b = r["image"]["base64"]
    if "," in b[:40]:
        b = b.split(",", 1)[1]
    os.makedirs(ZIEL, exist_ok=True)
    Image.open(io.BytesIO(base64.b64decode(b))).convert("RGB").save(ziel, "PNG", optimize=True)
    gen = (r.get("usage") or {}).get("generations")
    nachher = guthaben()
    qpfad = os.path.join(ZIEL, "quellen.json")
    q = json.load(open(qpfad)) if os.path.exists(qpfad) else {}
    alt = q.get(datei) if versatz else None
    q[datei] = {"paket": "PixelLab", "endpunkt": "/create-image-pixflux", "groesse": "192x224", "name": s["name"], "rasse": s["rasse"],
                "zug": s["zug"], "saat": saat, "generationen": gen, "guthaben_vorher": round(vorher, 2),
                "guthaben_nachher": round(nachher, 2), "prompt": prompt}
    if alt:
        q[datei]["ersetzt"] = [*alt.pop("ersetzt", []), alt]
    json.dump(q, open(qpfad, "w"), indent=1, ensure_ascii=False)
    print(json.dumps({"datei": datei, "usage": r.get("usage"), "vorher": round(vorher, 2), "nachher": round(nachher, 2)}), flush=True)


if __name__ == "__main__":
    a = sys.argv[1:]
    if a and a[0] == "guthaben":
        print(guthaben())
        sys.exit()
    versatz = 0
    if "--neu" in a:
        i = a.index("--neu"); versatz = int(a[i + 1]); a = a[:i] + a[i + 2:]
    for sid in a:
        bestelle(sid, versatz)
