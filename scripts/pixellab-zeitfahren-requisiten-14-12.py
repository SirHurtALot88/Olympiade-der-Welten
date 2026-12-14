#!/usr/bin/env python3
"""Zeitfahren-Requisiten ohne Sockel (14.12.): freigestellte Teile je Gebiet (Felsen, Felswaende, Pflanzen/Kristalle in Gruppen, Bergwertungs-Bogen,
Gipfelmarke, Zuschauer-Grueppchen) - ohne Boden, Platte oder Sockel, damit sie in die gemalte Welt eingebettet werden koennen.

    flock /tmp/pixellab-bestell.lock python3 -I scripts/pixellab-zeitfahren-requisiten-14-12.py bestelle <name>
    python3 -I scripts/pixellab-zeitfahren-requisiten-14-12.py guthaben | summe | liste

Je Name genau EIN POST (create-image-pixflux, 1 Generation), keine Wiederholung (ein Name im Protokoll wird nie ein zweites Mal bestellt; eine Neubestellung
heisst eine neue Namensendung, z. B. f_fels_gross2, von Hand). Obergrenze 130 Generationen (80 + 50 Iso). Der Netzwerk-Proxy setzt den Schluessel (Platzhalter-Header).
Keine Figuren, keine Animationen: nur Requisiten (Zuschauer-Gruppen sind ruhende Bilder). Rohbilder data/generated/zeitfahren-requisiten-roh/,
Protokoll data/generated/zeitfahren-requisiten-bestellung.json. Nachbereiten (Zuschnitt, Schatten): scripts/baue-zeitfahren-requisiten.py
"""
import base64, io, json, os, sys, time, urllib.error, urllib.request
from PIL import Image

WURZEL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
API = "https://api.pixellab.ai/v2"
ROH = os.path.join(WURZEL, "data", "generated", "zeitfahren-requisiten-roh")
PROTOKOLL = os.path.join(WURZEL, "data", "generated", "zeitfahren-requisiten-bestellung.json")
OBERGRENZE, SCHRANKE = 130.0, 128.0   # 80 laut Auftrag, +50 fuer den Iso-Satz (Chris 14.12., Entscheidungskarte)
A = {}


def pixen(name, gen, prompt, saat, zweck, ep="/create-image-pixflux", **extra):
    e = {"outline": "single color black outline", "detail": "highly detailed", "view": "side", "no_background": True, "enhance_prompt": False}
    e.update(extra)
    if ep.endswith("pixflux"):
        e.pop("enhance_prompt", None); e.setdefault("isometric", False)
    A[name] = dict(gen=gen, prompt=prompt, saat=saat, zweck=zweck, ep=ep, extra={k: v for k, v in e.items() if v is not None})


FREI = ("a single isolated object cut out on a fully transparent background, natural free standing silhouette with a ragged irregular bottom edge, "
        "side view, hand painted chunky 16-bit pixel art, soft dithered shading, no text, no characters")
# Stilprobe 14.12.: f_fels_gross und f_bergwertung kamen sauber frei (erster Prompt mit vielen Verneinungen); f_spez_a kam auf einer Platte, f_wand_a als
# eckiges Bild. Die Neubestellung mit noch mehr Verneinungen und "cliff face" machte es schlimmer (Ziegelquader, Platte): Verneinungen holen Sockel und
# Platte erst herein, wie bei Blut (docs/regeln/pixellab.md). Darum jetzt nur positive Beschreibung; Wand heisst "Felszacken" statt Wand/Klippe.
# Das Protokoll haelt den Prompt, der wirklich gesendet wurde.
WAND = ""


# Namen und Groessen je Teil (gleich in allen Gebieten). Immer EIN Gegenstand je Bild: Prompts im Plural ("Gruppe", "Cluster") kommen vom Modell
# immer auf einer isometrischen Platte zurueck (Stilprobe 14.12.); Gruppen setzt der Zuschnitt (baue-zeitfahren-requisiten.py) aus Einzelteilen zusammen.
GROESSE = {"fels_klein": (64, 64), "fels_gross": (96, 96), "fels_spitz": (64, 96), "fels_breit": (128, 64), "baum_a": (64, 96), "baum_b": (64, 96),
           "pflanze": (64, 64), "busch": (64, 64), "spez_a": (64, 96), "spez_b": (64, 64), "bergwertung": (128, 96), "gipfel": (64, 96), "zuschauer": (96, 64)}
ZWECK = {"fels_klein": "kleiner Felsbrocken", "fels_gross": "grosser Felsbrocken", "fels_spitz": "hohe Felsnadel (Hang)", "fels_breit": "breiter flacher Fels (Hang, Kante)",
         "baum_a": "Baum A", "baum_b": "Baum B", "pflanze": "Pflanze", "busch": "niedriger Busch", "spez_a": "Gebietsteil A (Kristall/Rippen/Pilz)",
         "spez_b": "Gebietsteil B (Splitter/Obelisk/Grabstein)", "bergwertung": "Bergwertungs-Bogen ohne Sockel", "gipfel": "Gipfelmarke ohne Sockel",
         "zuschauer": "Zuschauer-Grueppchen (ruhend)"}


def gebiet(p, stil, t, saat0):
    """t: Beschreibung je Teil; Reihenfolge der Namen = Reihenfolge der Saaten."""
    for i, n in enumerate(GROESSE):
        pixen(p + "_" + n, GROESSE[n], t[n] + ", " + stil + ", " + FREI, saat0 + i + 1, ZWECK[n])


gebiet("f", "dark fantasy frozen glacier pass, pale blue, white and slate grey, cold blue light", {
    "fels_klein": "one small slate grey boulder with a thin cap of snow",
    "fels_gross": "one large slate grey boulder with cracks and a cap of snow and a few icicles",
    "fels_spitz": "one tall slender slate grey rock spire with a snow cap",
    "fels_breit": "one wide low slate grey rock mass with snow on top",
    "baum_a": "one tall snow laden dark fir tree",
    "baum_b": "one bare dead tree covered in frost",
    "pflanze": "one frozen thorny shrub covered in frost",
    "busch": "one low snowy shrub with a few dry twigs",
    "spez_a": "one tall glowing pale blue ice crystal",
    "spez_b": "one sharp ice shard leaning sideways with icicles",
    "bergwertung": "two tall frost covered stone pillars joined by a wooden beam with a blue king of the mountain banner and hanging icicles, the pillar feet end in rough uneven rock, wide enough for runners to pass through",
    "gipfel": "a snow capped stone cairn with a wooden pole and a small blue summit flag",
    "zuschauer": "three cheering fur clad spectators with scarves and blue flags standing together, seen from the front"}, 9600)

gebiet("h", "dark fantasy hellish volcano, black basalt, glowing orange lava veins, ash and embers", {
    "fels_klein": "one small black basalt boulder with a glowing orange crack",
    "fels_gross": "one large black basalt boulder with glowing orange lava veins and ash on top",
    "fels_spitz": "one tall slender black basalt spire with glowing orange cracks",
    "fels_breit": "one wide low black basalt rock mass with glowing orange cracks",
    "baum_a": "one tall charred dead tree with glowing embers in its bark",
    "baum_b": "one twisted burnt tree trunk with a glowing red hollow",
    "pflanze": "one thorny black bramble bush with glowing red thorns",
    "busch": "one low dry black thorn shrub with a few embers",
    "spez_a": "one tall glowing orange lava crystal",
    "spez_b": "one horned skull on a small pile of bones",
    "bergwertung": "two tall black basalt pillars with glowing lava cracks joined by a beam with a tattered red king of the mountain banner and skull ornaments, the pillar feet end in rough uneven rock, wide enough for runners to pass through",
    "gipfel": "a tall black basalt stone pole with a tattered red summit flag and a small glowing ember bowl, a few rocks at its foot",
    "zuschauer": "three cheering horned demon spectators with red flags standing together, seen from the front"}, 9500)

gebiet("w", "dark fantasy desert of bleached bones and ruins, warm gold, ochre and terracotta, hot sunlight with turquoise accents", {
    "fels_klein": "one small golden sandstone boulder",
    "fels_gross": "one large terracotta sandstone boulder with wind carved layers",
    "fels_spitz": "one tall slender terracotta sandstone rock spire with wind carved bands",
    "fels_breit": "one wide low golden sandstone mesa rock with layered bands",
    "baum_a": "one tall green saguaro cactus with two arms",
    "baum_b": "one tall dry palm tree with a few drooping fronds",
    "pflanze": "one round barrel cactus with yellow flowers",
    "busch": "one low dry thorn bush",
    "spez_a": "one bleached giant ribcage standing upright",
    "spez_b": "one broken sandstone obelisk with turquoise glyphs",
    "bergwertung": "two tall carved sandstone pillars joined by a heavy beam with a turquoise cloth king of the mountain banner, the pillar feet end in rough uneven rock, wide enough for runners to pass through",
    "gipfel": "a sandstone cairn with a wooden pole and a torn turquoise summit flag",
    "zuschauer": "three cheering desert nomad spectators in turbans and robes with turquoise flags standing together, seen from the front"}, 9700)

gebiet("m", "dark fantasy undead swamp forest, murky green and deep purple, glowing green mist", {
    "fels_klein": "one small dark mossy boulder",
    "fels_gross": "one large dark mossy boulder with hanging moss and tiny fungi",
    "fels_spitz": "one tall slender dark mossy rock spire with hanging moss",
    "fels_breit": "one wide low dark mossy rock mass with ferns",
    "baum_a": "one tall gnarled dead swamp tree with hanging moss",
    "baum_b": "one twisted willow like swamp tree with drooping branches",
    "pflanze": "one clump of tall swamp reeds and cattails",
    "busch": "one low dark fern bush",
    "spez_a": "one large glowing green mushroom",
    "spez_b": "one leaning mossy gravestone with vines",
    "bergwertung": "two tall mossy dead tree trunks joined by a beam with a purple king of the mountain banner and hanging lanterns, the trunk feet end in rough uneven roots, wide enough for runners to pass through",
    "gipfel": "a mossy stone cairn with a crooked wooden pole and a small purple summit flag",
    "zuschauer": "three cheering swamp folk spectators in ragged cloaks with lanterns standing together, seen from the front"}, 9800)


# Stilprobe 14.12. (4 Runden, 16 Generationen): /create-image-pixen setzt fast jedes Teil auf eine schwebende Platte oder Erdscholle (auch ohne Verneinungen, auch
# ohne enhance_prompt); nur "one large boulder" und der Bogen kamen frei. /create-image-pixflux (isometric=False, view side) liefert freistehende Teile mit
# weichem Schneefleck bzw. Eispfuetze am Fuss, den der Zuschnitt auswaschen kann. Darum bestellt dieses Skript mit pixflux (Standard unten); die Pixen-Proben
# stehen mit Endung _pixen/_probe/_v2 im Protokoll, ihre Rohbilder bleiben zum Vergleich.


# Nachbestellungen nach Sichtung der ersten Runde (neue Namensendung 2, andere Saat): w_pflanze kam im Blumentopf (=Sockel), m_busch in einem leuchtenden Kreis,
# m_spez_b und m_zuschauer als Bild mit Rahmen. Gleiche Gebietsworte, nur der Gegenstand neu beschrieben.
_NEU = {"w_pflanze": "one wild round barrel cactus with yellow flowers growing straight out of the sand",
        "m_busch": "one low clump of dark purple ferns and brambles",
        "m_spez_b": "one small crooked mossy stone cross grave marker with a few vines",
        "m_zuschauer": "three small ragged cloaked swamp folk figures holding up lanterns standing side by side"}
for _n, _t in _NEU.items():
    _a = A[_n]; _stil = _a["prompt"].split(", ", 1)[1].split(", a single isolated object")[0]
    pixen(_n + "2", _a["gen"], _t + ", " + _stil + ", " + FREI, _a["saat"] + 40, _a["zweck"] + " (Nachbestellung)")


# m_zuschauer2 kam wieder mit Baumrahmen; dritte Fassung ohne Baeume im Text, Figuren vor leerem Hintergrund
pixen("m_zuschauer3", (96, 64), "three small hooded figures in purple robes holding up glowing lanterns, standing side by side on a small patch of bare mud, plain empty background, dark fantasy undead swamp forest, murky green and deep purple, " + FREI, 9800 + 13 + 80, "Zuschauer-Grueppchen (ruhend), dritte Fassung")


# Iso-Fassung (Chris 14.12.: die Seitenansicht wirkt flach, Arena ist immer 2D-isometrisch; Probe f_fels_gross_iso, f_spez_a_iso, f_bergwertung_iso war gut):
# alle Teile aller Gebiete noch einmal mit isometric=True, view "low top-down", Endung _iso. Die Texte der Nachbestellungen (_NEU) gelten gleich von Anfang an.
for _p in "hfwm":
    for _n in GROESSE:
        _k = _p + "_" + _n
        _a = A[_k]
        _pr = _a["prompt"].replace("side view", "isometric view").replace(", seen from the front", "")
        if _k in _NEU:
            _pr = _pr.replace(_a["prompt"].split(", ", 1)[0], _NEU[_k], 1).replace("side view", "isometric view").replace(", seen from the front", "")
        pixen(_k + "_iso", _a["gen"], _pr, _a["saat"] + 61, _a["zweck"] + " (Iso)", isometric=True, view="low top-down")


# Nachbestellung der Iso-Teile mit Sockel/Platte (14.12., nach Sichtung durch den Koordinator). Versuch 1: Frost-Zuschauer ohne isometric-Schalter, nur Blick
# von schraeg oben (view low top-down, isometric=False), Prompt nennt nur die Gestalten und keinen Boden.
pixen("f_zuschauer_iso2", (96, 64), "three small cheering people in thick fur coats with scarves and a blue flag, standing close together, seen from slightly above at a three quarter angle, dark fantasy frozen glacier pass, pale blue, white and slate grey, cold blue light, " + FREI.replace("side view", "three quarter view from slightly above"), 9600 + 13 + 120, "Zuschauer-Grueppchen Frostpass (Iso, ohne Platte, Versuch 1)", isometric=False, view="low top-down")


# Proben fuer die drei nicht schneidbaren Iso-Teile (Freigabe Koordinator 14.12.): "grimy, dark fantasy, gritty", isometrisch, Boden nicht erwaehnt
_GRIMY = "grimy, dark fantasy, gritty, chunky 16-bit pixel art, soft dithered shading, isometric view, a single isolated object cut out on a fully transparent background, no text"
pixen("h_zuschauer_iso2", (96, 64), "three small horned demon spectators with tattered red flags standing close together, black skin, glowing red eyes, " + _GRIMY + ", dark fantasy hellish volcano, black basalt, glowing orange lava veins", 9500 + 13 + 140, "Zuschauer Hoellenschlund (Iso, Probe grimy)", isometric=True, view="low top-down")
pixen("h_bergwertung_iso2", (128, 96), "two tall black basalt pillars with skull ornaments joined by a wooden beam with a tattered red banner, wide enough for runners to pass through, " + _GRIMY + ", dark fantasy hellish volcano, black basalt, glowing orange lava veins", 9500 + 11 + 140, "Bergwertung Hoellenschlund (Iso, Probe grimy)", isometric=True, view="low top-down")
pixen("w_fels_gross_iso2", (96, 96), "one large terracotta sandstone boulder with wind carved layers and cracks, " + _GRIMY + ", dark fantasy desert of bleached bones and ruins, warm gold, ochre and terracotta", 9700 + 2 + 140, "Grosser Fels Wuestenpfad (Iso, Probe grimy)", isometric=True, view="low top-down")


# Freigabe Koordinator 14.12.: genau ein Versuch fuer die Hoellen-Zuschauer ohne Platte; ein Probeteil Moorwald mit Grimy-Prompt
pixen("h_zuschauer_iso3", (96, 64), "a crowd of three small horned demons raising tattered red flags, standing directly on bare cracked black ground, " + _GRIMY + ", dark fantasy hellish volcano, black basalt, glowing orange lava veins", 9500 + 13 + 180, "Zuschauer Hoellenschlund (Iso, Versuch 3, einziger)", isometric=True, view="low top-down")
pixen("m_bergwertung_iso2", (128, 96), "two tall mossy dead tree trunks joined by a wooden beam with a tattered purple banner and hanging lanterns, wide enough for runners to pass through, " + _GRIMY + ", dark fantasy undead swamp forest, murky green and deep purple, glowing green mist", 9800 + 11 + 140, "Bergwertung Moorwald (Iso, Probeteil grimy)", isometric=True, view="low top-down")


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
    if verbraucht(p) >= SCHRANKE:
        sys.exit(f"STOPP: {verbraucht(p):.1f} Generationen verbraucht, Schranke {SCHRANKE}. Melden.")
    os.makedirs(ROH, exist_ok=True)
    vorher = guthaben()
    w, h = a["gen"]
    body = {"description": a["prompt"], "image_size": {"width": w, "height": h}, "seed": a["saat"]}
    body.update(a["extra"])
    e = {"endpunkt": "/v2" + a["ep"], "extra": a["extra"], "prompt": a["prompt"], "saat": a["saat"], "zweck": a["zweck"], "gen": [w, h],
         "datum": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), "gen_vorher": round(vorher, 3), "status": "POST gesendet"}
    p[name] = e; schreibe(p)  # vor dem POST: ein Abbruch darf nie zu einem zweiten POST fuehren
    try:
        r = einmal("POST", a["ep"], body)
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
    elif k == "summe":
        print(f"verbraucht laut Protokoll: {verbraucht(protokoll()):.2f} von {OBERGRENZE} (Schranke {SCHRANKE}); Konto {guthaben():.3f}")
    elif k == "liste":
        p = protokoll()
        for n, a in A.items(): print(f"{n:16s} {'ok' if n in p else '--'}  {a['zweck']}")
    elif k == "bestelle":
        bestelle(sys.argv[2])
