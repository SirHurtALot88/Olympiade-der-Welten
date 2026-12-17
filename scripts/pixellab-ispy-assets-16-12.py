#!/usr/bin/env python3
"""I-Spy-Assets (16.12.): Raetsel-Pool und drei neue Huellen, Iso, freigestellt (Chris 16.12.: alle Assets bauen, Probe vor Masse).

    flock /tmp/pixellab-bestell.lock python3 -I scripts/pixellab-ispy-assets-16-12.py bestelle <name>
    flock /tmp/pixellab-bestell.lock python3 -I scripts/pixellab-ispy-assets-16-12.py gruppe <gruppe>
    python3 -I scripts/pixellab-ispy-assets-16-12.py summe | liste | guthaben

Je Name genau EIN POST, nie eine Wiederholung (ein Name im Protokoll wird nie ein zweites Mal bestellt; Neubestellung = neue Namensendung von Hand).
HARTES LIMIT: Gesamt 60 (Probe 4 verbraucht, Masse freigegeben 16.12.). Aufruf je Gruppe (gruppe <g>) oder je Name (bestelle <name>); Gruppen: fix, fix2, huellen, deko, fund1, fund2, fund3.
Bildgroesse nach echter Groesse (ca. 40 px je Meter, Spiel zeichnet Requisiten x1,6). create-image-pixflux (Iso, freigestellt).
Rohbilder data/generated/ispy-assets-roh/, Protokoll data/generated/ispy-assets-bestellung.json. Der Netzwerk-Proxy setzt den Schluessel (Platzhalter-Header). Keine Figuren, keine Animationen.
"""
import base64, io, json, os, sys, time, urllib.error, urllib.request
from PIL import Image

WURZEL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
API = "https://api.pixellab.ai/v2"
ROH = os.path.join(WURZEL, "data", "generated", "ispy-assets-roh")
PROTOKOLL = os.path.join(WURZEL, "data", "generated", "ispy-assets-bestellung.json")
OBERGRENZE = 60.0   # Probe 4 + Masse-Freigabe 16.12. (Koordinator): Gesamtlimit 60, je Aufruf nur eine Gruppe (Befehl gruppe <g>), Halt bei mehr als einem Fehlteil je Gruppe
A = {}

STIL = ("grimy, dark fantasy with a hint of sci-fi, chunky 16-bit pixel art, soft shading, isometric view, a single isolated object cut out on a fully transparent background, "
        "natural free standing silhouette with a ragged irregular bottom edge, no floor, no ground plate, no base, no text, no characters")
EXTRA = {"outline": "single color black outline", "detail": "highly detailed", "view": "low top-down", "no_background": True, "isometric": True}

# ---- Probe (max. 5): je Spielweise ein Typ plus ein Huellen-Teil ----
A["p_sternenuhr"] = dict(
    endpunkt="/create-image-pixflux", gen=(176, 192), saat=16601, zweck="Sternenuhr (Typ 11, Spielweise A): grosses Raetsel mit zwei Plaetzen, Lese-Pult und Raederwerk",
    prompt=("an astronomical star clock puzzle machine: a large vertical bronze ring with engraved constellation marks and a glowing blue star in its centre, "
            "mounted on a round stone pedestal, with a small reading lectern with an open star chart on one side and a large brass gear wheel with a hand crank on the other side, "
            "faint blue glowing runes, seen diagonally from a corner, " + STIL),
    extra=EXTRA)
A["p_torkammer"] = dict(
    endpunkt="/create-image-pixflux", gen=(192, 192), saat=16602, zweck="Tor-Kammer (Typ 6, Spielweise B): massives Holz-Eisen-Tor zum Auframmen oder Aufschliessen",
    prompt=("a heavy closed wooden gate with thick iron bands, a big iron lock plate and a keyhole in the middle, set into a short thick stone wall segment, "
            "the gate leaf is scratched and dented, seen diagonally from a corner, running from the lower left to the upper right, "
            "both the long front face and the short end face of the wall are visible, " + STIL),
    extra=EXTRA)
A["p_hinweiswand"] = dict(
    endpunkt="/create-image-pixflux", gen=(192, 160), saat=16603, zweck="Hinweiswand mit Tresor (Typ 9, Spielweise C): Korkwand mit Zetteln und roten Faeden, kleiner Tresor daneben",
    prompt=("a detective clue board: a tall wooden frame wall with many pinned paper notes, photos and red strings between pins, "
            "and a small squat iron safe with a round dial standing next to it, "
            "seen diagonally from a corner, running from the lower left to the upper right, both the long front face and the short end face visible, " + STIL),
    extra=EXTRA)
A["p_gewoelbe"] = dict(
    endpunkt="/create-image-pixflux", gen=(192, 160), saat=16604, zweck="Huelle Gewoelbekeller (neu): Wandstueck mit Rundbogen, Fackel und Fass-Nische",
    prompt=("a straight section of a dark cellar vault wall made of grey stone blocks with two deep round arch niches, a lit wall torch between them and a stack of barrels in one niche, "
            "seen diagonally from a corner, running from the lower left to the upper right, both the long front face and the short end face visible, " + STIL),
    extra=EXTRA)


CORNER = "seen diagonally from a corner, running from the lower left to the upper right, both the long front face and the short end face visible, "
# ---- fix: Tor-Kammer mit klarem Iso-Winkel (Probe-Torkammer stand fast frontal) ----
A["f_torkammer2"] = dict(g="fix", endpunkt="/create-image-pixflux", gen=(192, 160), saat=16611, zweck="Tor-Kammer neu: Wandecke mit Holz-Eisen-Tor in der linken Wand, klarer Iso-Winkel wie die Gewoelbewand",
    prompt=("a corner section of a dark stone vault wall where two grey stone block walls meet at a right angle, in the left wall a big closed arched wooden gate with thick iron bands and a round iron lock plate, "
            "a torch bracket beside the gate, " + CORNER + STIL), extra=EXTRA)
# ---- Huellen ----
A["h_sternwarte"] = dict(g="huellen", endpunkt="/create-image-pixflux", gen=(192, 160), saat=16621, zweck="Huelle Sternwarte: Wandecke mit Kuppelfenster und Sternkarte",
    prompt=("a corner section of an observatory room wall where two dark blue stone walls meet at a right angle, a tall arched window showing a starry night sky in the left wall and a big painted star chart with golden constellation lines in the right wall, "
            "brass telescope bracket, " + CORNER + STIL), extra=EXTRA)
A["h_zeughaus"] = dict(g="huellen", endpunkt="/create-image-pixflux", gen=(192, 160), saat=16622, zweck="Huelle Zeughaus: Wandecke mit Waffenstaendern und Schilden",
    prompt=("a corner section of an armory hall wall where two brown stone walls meet at a right angle, wooden weapon racks with spears and swords along the left wall and round painted shields with red and gold crests on the right wall, "
            "an iron torch bracket, " + CORNER + STIL), extra=EXTRA)
A["h_gewoelbe_ecke"] = dict(g="huellen", endpunkt="/create-image-pixflux", gen=(192, 160), saat=16623, zweck="Huelle Gewoelbekeller zweites Wandstueck: Wandecke mit Gittertuer, Ketten und Fackeln",
    prompt=("a corner section of a dark cellar vault wall where two grey stone block walls meet at a right angle, an iron barred door in the left wall, hanging chains and two lit wall torches on the right wall, "
            "a small rat hole at the bottom, " + CORNER + STIL), extra=EXTRA)
BODEN = ("a flat square patch of {x}, seen diagonally from above in isometric view as a diamond shape, completely flat with no height, no walls, no objects, "
         "grimy, dark fantasy with a hint of sci-fi, chunky 16-bit pixel art, soft shading, cut out on a fully transparent background, no text, no characters")
A["h_boden_gewoelbe"] = dict(g="gestrichen", endpunkt="/create-image-pixflux", gen=(128, 80), saat=16624, zweck="Boden Gewoelbekeller: graue Steinplatten, nass, Moos in den Fugen",
    prompt=BODEN.format(x="grey wet stone floor slabs with green moss in the gaps"), extra=EXTRA)
A["h_boden_sternwarte"] = dict(g="gestrichen", endpunkt="/create-image-pixflux", gen=(128, 80), saat=16625, zweck="Boden Sternwarte: dunkelblaue Fliesen mit goldenen Sternbild-Linien",
    prompt=BODEN.format(x="dark blue polished floor tiles with thin golden constellation lines inlaid"), extra=EXTRA)
A["h_boden_zeughaus"] = dict(g="gestrichen", endpunkt="/create-image-pixflux", gen=(128, 80), saat=16626, zweck="Boden Zeughaus: braune Holzdielen mit Eisenbeschlaegen, Sand",
    prompt=BODEN.format(x="worn brown wooden floor planks with scattered sand and iron nail heads"), extra=EXTRA)
A["h_zeughaus2"] = dict(g="fix2", endpunkt="/create-image-pixflux", gen=(192, 160), saat=16627, zweck="Huelle Zeughaus neu: Waffen (Speere, Schwerter, Aexte) offen an Staendern, keine Buecher",
    prompt=("a corner section of an armory hall wall where two brown stone walls meet at a right angle, along the left wall an open wooden weapon rack holding long spears, swords and battle axes hanging by their handles, "
            "on the right wall three round painted shields with red and gold crests and a crossed pair of swords, an iron torch bracket, no books, no shelves, " + CORNER + STIL), extra=EXTRA)
# ---- Deko ----
def deko(n, g, sz, saat, zweck, was):
    A[n] = dict(g=g, endpunkt="/create-image-pixflux", gen=sz, saat=saat, zweck=zweck, prompt=was + ", seen diagonally from a corner, " + STIL, extra=EXTRA)
deko("d_saeule", "deko", (64, 128), 16631, "Deko Saeule (Deckung)", "a tall round grey stone pillar with a carved capital and a cracked base, dark moss at the bottom")
deko("d_fasswand", "deko", (128, 96), 16632, "Deko Fasswand (Deckung, anrempelbar)", "a stack of five dark wooden barrels with iron hoops, three on the bottom row and two on top, slightly dented")
deko("d_regalblock", "deko", (96, 128), 16633, "Deko Regalblock", "a tall wooden bookshelf standing free, filled with old books and scrolls, a few jars on the top shelf")
deko("d_statue", "deko", (64, 128), 16634, "Deko Statue (Blickfang)", "a weathered grey stone statue of a hooded scholar holding a book, standing on a small square stone plinth")
deko("d_fackel", "deko", (48, 112), 16635, "Deko Fackelstaender", "a tall iron standing torch holder with a burning orange flame on top and a tripod foot")
deko("d_teppich", "deko", (160, 96), 16636, "Deko Kampfteppich (flach, Mitte der Halle)", "a flat rectangular red carpet with golden ornate borders and a diamond pattern in the middle, completely flat lying on the floor, no height")
deko("d_paravent", "deko", (96, 112), 16637, "Deko Paravent (Sichtschutz)", "a three panel folding room divider screen made of dark wood with purple silk panels painted with golden stars")
deko("d_zettel", "deko", (64, 40), 16638, "Deko Zettelstapel (Zusatz)", "a small flat stack of loose paper notes and a few scattered letters, one with a red wax seal, lying flat on the floor")

# ---- Fundorte 1: Moebel (Logik/Mechanik, Stufe 1 bis 3) ----
def fund(n, g, sz, saat, zweck, was):
    A[n] = dict(g=g, endpunkt="/create-image-pixflux", gen=sz, saat=saat, zweck=zweck, prompt=was + ", seen diagonally from a corner, " + STIL, extra=EXTRA)
fund("f_truhe1", "fund1", (96, 80), 16641, "Truhe Stufe 1 zu: einfache Holztruhe", "a small plain closed wooden chest with a simple iron latch, worn planks, slightly curved lid")
fund("f_truhe2", "fund1", (96, 80), 16642, "Truhe Stufe 2 zu: Eisentruhe mit Schloss", "a closed wooden treasure chest with thick iron bands and a big padlock on the front, dark oak planks")
fund("f_truhe3", "fund1", (96, 88), 16643, "Truhe Stufe 3 zu: goldene Truhe mit leuchtenden Runen", "a closed ornate black chest with golden corner fittings, a heavy golden lock and faintly glowing blue magical runes on the lid")
fund("f_truhe_auf", "fund1", (96, 96), 16644, "Truhe offen (Zustand): Eisentruhe mit hochgeklapptem Deckel und Schatz", "an open wooden treasure chest with iron bands, the lid flipped up at the back, gold coins and a gem glowing inside")
fund("f_aktenschrank", "fund1", (64, 112), 16645, "Aktenschrank zu", "a tall grey metal filing cabinet with four closed drawers and small label holders, dented, a few rust spots")
fund("f_aktenschrank_auf", "fund1", (64, 112), 16646, "Aktenschrank offen (Zustand): eine Lade herausgezogen, Papiere", "a tall grey metal filing cabinet with the second drawer pulled out and papers spilling out of it, dented, a few rust spots")
fund("f_schreibtisch", "fund1", (128, 96), 16647, "Schreibtisch zu", "a heavy old wooden writing desk with three drawers on one side, a green leather top, an oil lamp, an inkwell and a closed book on it")
fund("f_schreibtisch_durchsucht", "fund1", (128, 96), 16648, "Schreibtisch durchsucht (Zustand): Laden offen, Papiere verstreut", "a heavy old wooden writing desk with all drawers pulled open, papers scattered across the green leather top, an overturned inkwell")
fund("f_buecherwand", "fund1", (128, 128), 16649, "Buecherwand mit ziehbaren Buechern", "a tall wooden bookcase wall unit filled with leather books, three books sticking out further than the others with glowing bookmarks, a rolling library ladder on one side")
fund("f_zeugenstuhl", "fund1", (80, 96), 16650, "Zeugenstuhl (Verhoer)", "a heavy wooden interrogation chair with leather straps on the arms and legs, a small bright spot lamp on a stand pointing at it, worn dark wood")
fund("f_waage", "fund1", (96, 96), 16651, "Waage der Gewichte", "a large brass balance scale on a stone pedestal with two hanging pans, a set of small iron weights of different sizes standing next to it")

# ---- Fundorte 2: Mechanik und Spezial (Spiegel, Platten-Pforte, Fallenflur, Siegel, Rammbock) ----
fund("g_spiegel", "fund2", (96, 128), 16661, "Spiegel-Raetsel: grosser drehbarer Standspiegel", "a tall ornate standing mirror in a bronze frame on a rotating stone base with a crank handle, the glass reflects a bright beam of light, small engraved angle marks on the base")
fund("g_kristall", "fund2", (80, 96), 16662, "Spiegel-Raetsel: Lichtquelle, Kristall auf Saeule", "a glowing blue crystal on a short carved stone column, casting a thin bright beam of light to one side, faint sparkles")
fund("g_hebelpult", "fund2", (96, 96), 16663, "Hebelpult mit Kabel (Mechanik)", "a small iron control lectern with three big levers, one pulled down, brass gauges and a thick cable running down into the ground, rivets, dark metal")
fund("g_gittertor", "fund2", (160, 128), 16664, "Gittertor der Druckplatten-Pforte (Fallgitter, zu)", "a stone arch gateway with a heavy closed iron portcullis grate lowered in the opening, chains at the top, set in a short grey stone wall, running from the lower left to the upper right")
fund("g_spitzen", "fund2", (112, 80), 16665, "Fallenflur: Spitzenfeld (Stacheln ausgefahren)", "a square floor trap patch of iron spikes sticking up from a dark metal grate flush with the floor, the spikes are long and sharp, a few small dried stains, completely flat grate with only the spikes rising, no walls")
fund("g_siegel", "fund2", (96, 128), 16666, "Siegel (Typ 12, Stufe 5): Siegelplatte mit Obelisk", "a round carved stone seal plate with three glowing red runic symbols in a triangle, in its centre a short black obelisk with a glowing red tip, thin cracks with red light")
fund("g_rammbock", "fund2", (160, 80), 16667, "Rammbock-Stamm fuer die Tor-Kammer", "a heavy horizontal tree trunk battering ram with an iron ram head on one end, four rope handles hanging from it, resting on two short wooden trestles, running from the lower left to the upper right")

# ---- Fundorte 3: Zustaende und Tisch ----
def eck(n, g, sz, saat, zweck, was):
    A[n] = dict(g=g, endpunkt="/create-image-pixflux", gen=sz, saat=saat, zweck=zweck, prompt=was + ", " + CORNER + STIL, extra=EXTRA)
eck("t_tor_riss", "fund3", (192, 160), 16671, "Tor-Kammer Zustand: Tor angeschlagen, Holz gesplittert, Risse in der Wand",
    "a corner section of a dark stone vault wall where two grey stone block walls meet at a right angle, in the left wall a big arched wooden gate with thick iron bands that is badly battered, the planks splintered and cracked in the middle with a gap, one iron band bent, cracks in the stone around it")
eck("t_tor_offen", "fund3", (192, 160), 16672, "Tor-Kammer Zustand: Tor aufgebrochen, ein Fluegel offen, dunkler Raum dahinter",
    "a corner section of a dark stone vault wall where two grey stone block walls meet at a right angle, in the left wall a big arched gateway whose wooden gate with iron bands is broken open, one gate leaf hangs crooked by one hinge, behind it a dark empty passage, splinters")
fund("g_tresor_offen", "fund3", (80, 96), 16673, "Tresor offen (Zustand der Hinweiswand-Tresors)", "a small squat grey iron safe with its heavy round door swung wide open, a round dial on the door, empty dark inside with a few scattered papers, riveted steel")
fund("g_ablagetisch", "fund3", (128, 80), 16674, "Ablagetisch je Team (Funde ablegen, in Teamfarbe einfaerbbar)", "a long low wooden table with a plain light cloth runner on top, empty, sturdy legs, a small brass lamp at one end, running from the lower left to the upper right")
fund("g_sternenuhr_geloest", "fund3", (176, 192), 16675, "Sternenuhr geloest (Zustand): Sterne golden", "an astronomical star clock puzzle machine: a large vertical bronze ring with engraved constellation marks and a glowing golden star in its centre, mounted on a round stone pedestal, a small reading lectern with a star chart on one side and a brass gear wheel with a hand crank on the other side, warm golden glowing runes and light rays")

def protokoll():
    return json.load(open(PROTOKOLL)) if os.path.exists(PROTOKOLL) else {}


def schreibe(p):
    os.makedirs(os.path.dirname(PROTOKOLL), exist_ok=True)
    json.dump(p, open(PROTOKOLL, "w"), indent=1, ensure_ascii=False)


def einmal(method, pfad, body=None, timeout=300):
    kopf = {"Content-Type": "application/json", "Authorization": "Bearer platzhalter"}
    req = urllib.request.Request(API + pfad, data=json.dumps(body).encode() if body is not None else None, method=method, headers=kopf)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return json.loads(r.read())
    except urllib.error.HTTPError as e:
        raise RuntimeError(f"HTTP {e.code} {pfad}: {e.read().decode(errors='replace')[:600]}")


def guthaben():
    return einmal("GET", "/balance", timeout=60)["subscription"]["generations"]


def bild_aus(obj):
    if isinstance(obj, dict) and obj.get("type") == "rgba_bytes":
        return Image.frombytes("RGBA", (obj["width"], obj["height"]), base64.b64decode(obj["base64"]))
    b = obj["base64"] if isinstance(obj, dict) else obj
    if "," in b[:40]:
        b = b.split(",", 1)[1]
    return Image.open(io.BytesIO(base64.b64decode(b))).convert("RGBA")


def verbraucht(p):
    return sum((e.get("generationen") or 0) for e in p.values())


def bestelle(name):
    a = A[name]
    p = protokoll()
    if name in p:
        print(f"{name}: steht schon im Protokoll ({p[name].get('status')}), uebersprungen"); return
    if verbraucht(p) >= OBERGRENZE:
        sys.exit(f"STOPP: {verbraucht(p):.1f} von {OBERGRENZE} Generationen verbraucht. Pflicht-Halt, melden.")
    os.makedirs(ROH, exist_ok=True)
    vorher = guthaben()
    w, h = a["gen"]
    body = {"description": a["prompt"], "image_size": {"width": w, "height": h}, "seed": a["saat"]}
    body.update(a["extra"])
    e = {"endpunkt": "/v2" + a["endpunkt"], "extra": a["extra"], "prompt": a["prompt"], "saat": a["saat"], "zweck": a["zweck"], "gen": [w, h],
         "datum": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), "gen_vorher": round(vorher, 3), "status": "POST gesendet"}
    p[name] = e; schreibe(p)   # vor dem POST: ein Abbruch darf nie zu einem zweiten POST fuehren
    try:
        r = einmal("POST", a["endpunkt"], body)
        im = bild_aus(r["image"]); usage = r.get("usage")
    except Exception as ex:
        e["status"] = f"FEHLER: {ex}"
        try: e["gen_nachher"] = round(guthaben(), 3)
        except Exception: pass
        schreibe(p); sys.exit(f"{name}: {ex}")
    d = f"{name}.png"
    im.save(os.path.join(ROH, d), "PNG")
    nachher = guthaben()
    gen = (usage or {}).get("generations")
    if gen is None:
        gen = round(vorher - nachher, 3)
    e.update(status="ok", usage=usage, generationen=gen, gen_nachher=round(nachher, 3), dateien=[d], groesse=list(im.size))
    schreibe(p)
    print(f"{name}: ok, {gen} Generationen (Konto {vorher:.2f} -> {nachher:.2f}), {im.size}, gesamt {verbraucht(p):.2f}")


if __name__ == "__main__":
    k = sys.argv[1] if len(sys.argv) > 1 else "liste"
    if k == "guthaben": print(guthaben())
    elif k == "summe": print(f"verbraucht laut Protokoll: {verbraucht(protokoll()):.2f} von {OBERGRENZE}; Konto {guthaben():.3f}")
    elif k == "liste":
        p = protokoll()
        for n, a in A.items(): print(f"{n:14s} {'ok' if n in p else '--'}  {a['zweck']}")
    elif k == "bestelle": bestelle(sys.argv[2])
    elif k == "gruppe":
        for n, a in A.items():
            if a.get("g") == sys.argv[2]: bestelle(n)
