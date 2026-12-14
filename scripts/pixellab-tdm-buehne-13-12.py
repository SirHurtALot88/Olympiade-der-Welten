#!/usr/bin/env python3
"""TDM-Benchmark P4 (13.12.): Buehne der TDM-Arena -- Sandboden, Mauer, Tribuene, Publikum, Tore, Saeulen, Barrikaden, Kabine, Effekte.

    flock /tmp/pixellab-bestell.lock python3 -I scripts/pixellab-tdm-buehne-13-12.py bestelle <name>
    python3 -I scripts/pixellab-tdm-buehne-13-12.py guthaben | summe | liste

Je Name genau EIN POST (create-image-pixen), keine Wiederholung (ein Eintrag im Protokoll sperrt eine zweite Bestellung; eine Neubestellung heisst
neuer Name, z. B. saeule_heil_a2). Obergrenze 170 Generationen fuer diesen Schritt, Schranke 165. Keine Figuren, keine Animationen.
Der Schluessel kommt vom Netzwerk-Proxy (Platzhalter-Header). Rohbilder data/generated/tdm-buehne-roh/, Protokoll data/generated/tdm-buehne-bestellung.json.
"""
import base64, io, json, os, sys, time, urllib.error, urllib.request
from PIL import Image

WURZEL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
API = "https://api.pixellab.ai/v2"
ROH = os.path.join(WURZEL, "data", "generated", "tdm-buehne-roh")
PROTOKOLL = os.path.join(WURZEL, "data", "generated", "tdm-buehne-bestellung.json")
OBERGRENZE, SCHRANKE = 170.0, 165.0

A = {}


def pixen(name, gen, prompt, saat, zweck, **extra):
    e = {"outline": "single color black outline", "detail": "highly detailed", "view": "high top-down", "no_background": False}
    e.update(extra)
    A[name] = dict(gen=gen, prompt=prompt, saat=saat, zweck=zweck, extra={k: v for k, v in e.items() if v is not None})


# Gemeinsamer Stil: Sand-Arena (Gladiatoren-Rund), verwittert, dreckig, alte Blutflecken; Farben passend zu den Hoellen-Requisiten (Kessel, Schaedel, Knochen)
STILP = ("isometric 2:1 pixel art game prop, chunky 16-bit pixel art, ancient dark fantasy gladiator arena, weathered warm sandstone and dark iron, "
         "grimy with a few old dark red blood stains, soft dithered shading, small sprite on transparent background, "
         "no text, no letters, no characters, no people")
STILB = ("beautifully hand painted chunky 16-bit pixel art, ancient dark fantasy gladiator arena, grimy and dirty, rich mottled detail, soft dithered shading, "
         "no text, no letters, no characters, no people")

# ---- Stilprobe ----
pixen("boden_sand_a", (256, 256), "seamless flat top-down texture of arena sand ground, tan and ochre packed sand, trampled and scuffed by many boots, faint scrape marks and footprints, small pebbles, a few old dark red blood stains, even flat lighting without shadows, no perspective, no objects, " + STILB, 8001, "Boden: Sand zertreten (Stilprobe)")
pixen("saeule_heil_a", (64, 96), "a standing round stone column with a square base and a capital on top, carved weathered sandstone blocks, with an iron fire bowl burning on top, a few old blood stains on it, " + STILP, 8101, "Saeule heil (Stilprobe)", no_background=True, view="low top-down")
pixen("mauer_front_a", (256, 128), "seamless horizontally tiling front view of a gladiator arena wall: large weathered sandstone blocks in neat rows with a capstone row at the top, dark mortar lines, a few old dark red blood stains and cracks, flat even lighting, " + STILB, 8201, "Mauer Frontansicht (Stilprobe)", view="side")

# ---- Boden: Varianten ----
pixen("boden_sand_b", (256, 256), "seamless flat top-down texture of fine pale windswept arena sand, light cream and tan, gentle ripples and a few small stones, no footprints, even flat lighting without shadows, no perspective, no objects, " + STILB, 8002, "Boden: Sand hell, verweht")
pixen("boden_sand_c", (256, 256), "seamless flat top-down texture of heavily trampled dark arena sand, brown and grey packed dirt, deep scuffs, drag marks and many boot prints, dark old blood stains, even flat lighting without shadows, no perspective, no objects, " + STILB, 8003, "Boden: Sand stark zertreten, dunkel")

pixen("boden_sand_a2", (256, 256), "top-down close-up of plain sandy dirt ground that fills the entire image edge to edge, noisy mottled tan and ochre sand with fine grain, small pebbles, faint boot scuffs and a few drag marks, uniform natural ground without any pattern, no walls, no border, no frame, no tiles, no stones arranged in rows, no skulls, " + STILB, 8011, "Boden: Sand, zweiter Versuch ohne Rahmen")
pixen("boden_sand_b2", (256, 256), "top-down close-up of plain pale windswept desert sand that fills the entire image edge to edge, light cream and tan, soft ripples and fine grain, a few tiny pebbles, uniform natural ground without any pattern, no walls, no border, no frame, no tiles, " + STILB, 8012, "Boden: Sand hell, verweht, ohne Rahmen")
pixen("boden_sand_c2", (256, 256), "top-down close-up of heavily trampled dark brown packed dirt ground that fills the entire image edge to edge, deep boot scuffs, drag marks and a few old dark red blood stains, uniform natural ground without any pattern, no walls, no border, no frame, no tiles, " + STILB, 8013, "Boden: Sand/Dreck stark zertreten, dunkel, ohne Rahmen")

TEX = ("extreme close-up macro texture of ground, pixel art, the texture fills the whole frame completely edge to edge, seamless, flat even lighting, "
       "no border, no frame, no vignette, no walls, no objects, no tiles, no grid lines, no symbols, no skulls, no text")
pixen("boden_sand_a3", (256, 256), "coarse ochre and tan arena sand texture with scattered fine pebbles, shallow scuffs and a few faint boot prints, " + TEX, 8021, "Boden: Sand ocker, Textur", outline="lineless", detail="medium detail")
pixen("boden_sand_b3", (256, 256), "pale cream windswept sand texture with soft wavy ripples and fine grain, " + TEX, 8022, "Boden: Sand hell, Wellen", outline="lineless", detail="medium detail")
pixen("boden_sand_c3", (256, 256), "dark brown packed dirt texture, trampled with deep scuffs and drag marks, mottled with darker stains, " + TEX, 8023, "Boden: Dreck dunkel zertreten", outline="lineless", detail="medium detail")

# ---- Saeulen (heil/zerbrochen), Barrikaden, Kabine, Tore: Props im Iso-Stil der Hoellen-Requisiten (transparent, 'low top-down') ----
P = dict(no_background=True, view="low top-down")
pixen("saeule_heil_b", (64, 96), "a standing round stone column with a square base and a capital on top, carved weathered sandstone blocks, a small carved demon skull ornament in the middle of the shaft and a rusty iron ring with a hanging chain, a few old blood stains on it, " + STILP, 8102, "Saeule heil, Variante b (Schaedel, Kette)", **P)
pixen("saeule_bruch_a", (64, 96), "a broken round stone column, the shaft snapped off halfway with a jagged top edge, a fallen column drum and chunks of rubble lying at its base, carved weathered sandstone blocks, cracks, a few old blood stains, " + STILP, 8103, "Saeule zerbrochen a", **P)
pixen("saeule_bruch_b", (64, 96), "a ruined stone column stump with a square base, only the lower third left standing with a jagged broken top, small rubble and a cracked stone ball lying beside it, carved weathered sandstone, a few old blood stains, " + STILP, 8104, "Saeule zerbrochen b", **P)
pixen("barrikade_a", (96, 64), "a low wooden barricade of sharpened wooden stakes slanted outward and lashed together with rope on two thick horizontal beams, a row of sharp spikes, the barricade runs diagonally from the upper left to the lower right, a few old blood stains, " + STILP, 8111, "Barrikade a: Pfahlsperre", **P)
pixen("barrikade_b", (96, 64), "a low barricade made of stacked rough sandstone blocks and heavy wooden planks with rusty iron spikes sticking out on top, broken wooden shield pieces leaning on it, the barricade runs diagonally from the upper right to the lower left, a few old blood stains, " + STILP, 8112, "Barrikade b: Stein und Holz", **P)
pixen("kabine_a", (128, 96), "a commentator booth for an arena: a small wooden and sandstone box with a big glowing open window and a striped awning, mounted on thick stone stilts, two small speaker horns on the roof, a banner hanging at the front, " + STILP, 8121, "Kommentatoren-Kabine", **P)
TOR = ("a stone arched gateway built into a thick sandstone wall segment, the wall runs diagonally from the upper right to the lower left and the arch opening faces the lower right, two burning wall torches beside the arch, ")
pixen("tor_heim_zu_a", (128, 112), TOR + "a heavy iron portcullis grate is fully lowered and closes the opening, dark ground behind it, " + STILP, 8131, "Heim-Tor zu (Bogen mit Gitter)", **P)
pixen("tor_heim_offen_a", (128, 112), TOR + "the iron portcullis grate is raised up into the arch showing its spikes at the top of the opening, the opening is a dark empty passage with a warm orange glow inside, " + STILP, 8132, "Heim-Tor offen", **P)
POSTEN = ("a pair of two tall wooden posts with iron caps standing apart on sandy ground, each post carries a large teal blue cloth banner with a gold fringe, the pair spans diagonally from the upper right to the lower left, ")
pixen("tor_gast_zu_a", (128, 96), POSTEN + "a thick rope with iron rings is stretched between the two posts, closing the gap, " + STILP, 8141, "Gast-Tor zu (Fahnenpfosten mit Seil)", **P)
pixen("tor_gast_offen_a", (128, 96), POSTEN + "nothing between the posts, the gap is open, the rope hangs loose on the ground, " + STILP, 8142, "Gast-Tor offen", **P)

# ---- zweite Runde: Tore im gleichen Stil wie ihr Gegenstueck (gleiche Saat), Publikum, Stein-Oberflaeche ----
pixen("tor_heim_offen_b", (128, 112), TOR + "a heavy iron portcullis grate is raised up into the arch, only its spikes are visible at the top of the opening, the opening is an empty dark passage, dark ground behind it, " + STILP, 8131, "Heim-Tor offen, gleiche Saat wie zu_a", **P)
pixen("tor_heim_zu_b", (128, 112), TOR + "a heavy iron portcullis grate is fully lowered in the arch and closes the opening, " + STILP, 8132, "Heim-Tor zu, Variante b (gleicher Stil wie offen_b)", **P)
pixen("tor_gast_offen_b", (128, 96), POSTEN + "no rope between the posts, the gap is completely open, a short loose rope lies curled on the sand, " + STILP, 8141, "Gast-Tor offen, gleiche Saat wie zu_a", **P)
PUB = ("chunky 16-bit pixel art, dark fantasy gladiator arena crowd, front view, upper bodies of a tight group of four spectators side by side, a mix of fantasy creatures "
       "(orc, red demon, human, skeleton, goblin) in colorful ragged clothes, cute chibi proportions, small sprite on transparent background, no text, no letters")
pixen("publikum_jubel_a", (64, 48), "four cheering spectators with both arms raised and open mouths, " + PUB, 8301, "Publikum jubelnd a", no_background=True, view="low top-down", outline="single color black outline")
pixen("publikum_jubel_b", (64, 48), "four cheering spectators, two of them waving fists and one holding a small banner, " + PUB, 8302, "Publikum jubelnd b", no_background=True, view="low top-down", outline="single color black outline")
pixen("publikum_sitz_a", (64, 40), "four seated spectators sitting calmly on a stone bench, watching, one eating, " + PUB, 8311, "Publikum sitzend a", no_background=True, view="low top-down", outline="single color black outline")
pixen("publikum_sitz_b", (64, 40), "four seated spectators sitting on a stone bench leaning forward and pointing, one holding a mug, " + PUB, 8312, "Publikum sitzend b", no_background=True, view="low top-down", outline="single color black outline")
pixen("stein_oben_a", (256, 256), "worn sandstone paving slabs with narrow dark joints, scuffed and cracked, a few old dark red blood stains, " + TEX, 8401, "Tribuene: Steinplatten Oberflaeche", outline="lineless", detail="medium detail")

# ---- Effekte (VFX, lite = 1 Generation je Effekt; asynchroner Auftrag, Bild als Spritesheet) ----
V = {}
def vfx(name, text, zweck):
    V[name] = dict(prompt=text, zweck=zweck)
VFXSTIL = "chunky 16-bit pixel art effect, dark fantasy arena game, transparent background, seamless loop, no text. "
vfx("fx_zauberkreis", VFXSTIL + "A magic circle lying flat on the ground seen in 2:1 isometric perspective as a wide ellipse: glowing orange and violet runes on two concentric rings with a pulsing inner glow and a few sparks rising, about 128 pixels wide.", "Zauberkreis am Boden (Magier kuendigt Flaechenzauber an)")
vfx("fx_heilstrahl", VFXSTIL + "A horizontal healing beam: a straight glowing ribbon of green and gold light with small plus-shaped sparkles flowing along it from left to right, about 96 pixels long and 24 pixels tall.", "Heilstrahl von Heiler zu Ziel")
vfx("fx_heilpuls", VFXSTIL + "A healing pulse flat on the ground in 2:1 isometric perspective: a green and gold ring of light expands outward as a wide ellipse with rising plus-shaped sparkles, about 128 pixels wide.", "Heilpuls auf alle im Umkreis")
vfx("fx_schutzbogen", VFXSTIL + "A protective shield dome: a translucent cyan and white energy half-dome with a bright rim and faint hexagon pattern, flickering, about 96 pixels wide and 80 pixels tall.", "Schutzbogen (Beschuetzer deckt)")
vfx("fx_respawn_licht", VFXSTIL + "A respawn light: a tall column of warm white and gold light standing on a glowing ground ellipse with sparks floating upward, about 64 pixels wide and 112 pixels tall.", "Respawn-Licht am Tor")
vfx("fx_pfeil", VFXSTIL + "A flying arrow pointing to the right with a short motion streak behind it: wooden shaft, steel tip, feather fletching, about 64 pixels wide and 16 pixels tall.", "Pfeil des Fernkaempfers")
vfx("fx_lavakugel", VFXSTIL + "A molten lava fireball flying to the right: a round glowing orange and red ball with dark crust cracks and a trail of flames and embers behind it, about 64 pixels wide and 40 pixels tall.", "Lavakugel des Magiers")
vfx("fx_zauberkugel", VFXSTIL + "A magic orb flying to the right: a round glowing violet and white energy ball with a short comet tail of violet light behind it, about 48 pixels wide and 32 pixels tall.", "Zauberkugel")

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
    e = {"endpunkt": "/v2/create-image-pixen", "prompt": a["prompt"], "saat": a["saat"], "zweck": a["zweck"], "gen": [w, h],
         "parameter": a["extra"], "datum": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), "gen_vorher": round(vorher, 3), "status": "POST gesendet"}
    p[name] = e; schreibe(p)  # vor dem POST: ein Abbruch darf nie zu einem zweiten POST fuehren
    try:
        r = einmal("POST", "/create-image-pixen", body)
        im = bild_aus(r["image"]); usage = r.get("usage")
    except Exception as ex:
        e["status"] = f"FEHLER: {ex}"
        try: e["gen_nachher"] = round(guthaben(), 3)
        except Exception: pass
        schreibe(p); sys.exit(f"{name}: {ex}")
    d = f"{name}.png"
    im.save(os.path.join(ROH, d), "PNG", optimize=True)
    nachher = guthaben()
    gen = (usage or {}).get("generations")
    if gen is None:
        gen = round(vorher - nachher, 3)
    e.update(status="ok", usage=usage, generationen=gen, gen_nachher=round(nachher, 3), dateien=[d], groesse=list(im.size))
    schreibe(p)
    print(f"{name}: ok, {gen} Generationen (Konto {vorher:.2f} -> {nachher:.2f}), {im.size}, gesamt {verbraucht(p):.2f}")


def lade(url):
    """Download (GET, darf wiederholt werden; nie der POST)."""
    for v in range(6):
        try:
            return urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"}), timeout=60).read()
        except Exception:
            time.sleep(5 * (v + 1))
    raise RuntimeError("Download nach 6 Versuchen fehlgeschlagen: " + url)


def bestelle_vfx(name):
    a = V[name]
    p = protokoll()
    if name in p:
        print(f"{name}: steht schon im Protokoll ({p[name].get('status')}), uebersprungen"); return
    if verbraucht(p) >= SCHRANKE:
        sys.exit(f"STOPP: {verbraucht(p):.1f} Generationen verbraucht, Schranke {SCHRANKE}. Melden.")
    os.makedirs(ROH, exist_ok=True)
    vorher = guthaben()
    body = {"description": a["prompt"], "artist": "lite", "name": name}
    e = {"endpunkt": "/v2/vfx", "prompt": a["prompt"], "zweck": a["zweck"], "parameter": {"artist": "lite"},
         "datum": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), "gen_vorher": round(vorher, 3), "status": "POST gesendet"}
    p[name] = e; schreibe(p)  # vor dem POST
    try:
        r = einmal("POST", "/vfx", body)
        job = r["background_job_id"]; e["job"] = job; e["quote"] = r.get("quoted_generations"); schreibe(p)
    except Exception as ex:
        e["status"] = f"FEHLER: {ex}"; schreibe(p); sys.exit(f"{name}: {ex}")
    t0 = time.time()
    while True:  # nur GET wiederholen, nie den POST
        time.sleep(8)
        j = einmal("GET", f"/background-jobs/{job}", timeout=120)
        if j.get("status") in ("completed", "succeeded", "done"):
            break
        if j.get("status") in ("failed", "error", "cancelled") or time.time() - t0 > 900:
            e["status"] = "FEHLER: " + json.dumps(j)[:300]; schreibe(p); sys.exit(f"{name}: Job {job} {j.get('status')}")
    lr = j.get("last_response") or {}
    e["antwort"] = {k: lr.get(k) for k in ("effect_id", "name", "canvas", "frames", "fps", "loop", "anchor", "message")}
    dateien = []
    for fn, url in (lr.get("files") or {}).items():
        if fn.endswith(".png") or fn.endswith(".json") or fn.endswith(".gif"):
            open(os.path.join(ROH, f"{name}__{fn}"), "wb").write(lade(url)); dateien.append(f"{name}__{fn}")
    nachher = guthaben()
    gen = (j.get("usage") or {}).get("generations") or lr.get("generations") or round(vorher - nachher, 3)
    e.update(status="ok", usage=j.get("usage"), generationen=gen, gen_nachher=round(nachher, 3), dateien=dateien)
    schreibe(p)
    print(f"{name}: ok, {gen} Generationen (Konto {vorher:.2f} -> {nachher:.2f}), Dateien {dateien}, gesamt {verbraucht(p):.2f}")


def vfx_holen(name):
    """Nur GET: Antwort eines schon bezahlten VFX-Auftrags (Job-Id im Protokoll) abholen und Dateien laden. Kein POST."""
    p = protokoll()
    e = p[name]
    j = einmal("GET", f"/background-jobs/{e['job']}", timeout=120)
    lr = j.get("last_response") or {}
    e["antwort"] = {k: lr.get(k) for k in ("effect_id", "name", "canvas", "frames", "fps", "loop", "anchor", "message")}
    dateien = []
    for fn, url in (lr.get("files") or {}).items():
        if fn.endswith(".png") or fn.endswith(".json") or fn.endswith(".gif"):
            open(os.path.join(ROH, f"{name}__{fn}"), "wb").write(lade(url)); dateien.append(f"{name}__{fn}")
    nachher = guthaben()
    gen = (j.get("usage") or {}).get("generations") or lr.get("generations") or round(e["gen_vorher"] - nachher, 3)
    e.update(status="ok", usage=j.get("usage"), generationen=gen, gen_nachher=round(nachher, 3), dateien=dateien,
             hinweis="Job war bezahlt; Dateien per GET abgeholt (Konto-Differenz kann bei parallelen Bestellern abweichen)")
    schreibe(p)
    print(f"{name}: geholt, {gen} Generationen, Dateien {dateien}")


if __name__ == "__main__":
    k = sys.argv[1] if len(sys.argv) > 1 else "liste"
    if k == "guthaben": print(guthaben())
    elif k == "summe":
        print(f"verbraucht laut Protokoll: {verbraucht(protokoll()):.2f} von {OBERGRENZE} (Schranke {SCHRANKE}); Konto {guthaben():.3f}")
    elif k == "liste":
        p = protokoll()
        for n, a in list(A.items()) + list(V.items()): print(f"{n:22s} {'ok' if n in p else '--'}  {a['zweck']}")
    elif k == "bestelle":
        bestelle(sys.argv[2])
    elif k == "vfx":
        bestelle_vfx(sys.argv[2])
    elif k == "vfxholen":
        vfx_holen(sys.argv[2])
