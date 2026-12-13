#!/usr/bin/env python3
"""Hoellenschlund-Iso-Vergleich (13.12.): gemalte Bodenbloecke (flach von oben, werden im Mockup in die Iso-Raute verzerrt) und Kulissen.

    flock /tmp/pixellab-bestell.lock python3 -I scripts/pixellab-hoellenschlund-iso-13-12.py bestelle <name>
    python3 -I scripts/pixellab-hoellenschlund-iso-13-12.py guthaben | summe | liste

Je Name genau EIN POST (create-image-pixen, 1 Generation), keine Wiederholung. Obergrenze 45 Generationen fuer Fassung B und C zusammen.
Schluessel setzt der Netzwerk-Proxy (Platzhalter-Header). Keine Figuren, keine Animationen.
Rohbilder data/generated/hoellenschlund-iso-roh/, Protokoll data/generated/hoellenschlund-iso-bestellung.json.
"""
import base64, io, json, os, sys, time, urllib.error, urllib.request
from PIL import Image

WURZEL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
API = "https://api.pixellab.ai/v2"
ROH = os.path.join(WURZEL, "data", "generated", "hoellenschlund-iso-roh")
PROTOKOLL = os.path.join(WURZEL, "data", "generated", "hoellenschlund-iso-bestellung.json")
OBERGRENZE, SCHRANKE = 45.0, 43.0

STIL = ("beautifully hand painted chunky 16-bit pixel art, dark fantasy hell, grimy and dirty, rich mottled ground detail, soft dithered shading, "
        "glowing red-orange lava light, flat top-down map view straight from above with no perspective, even flat lighting, no text, no letters, no characters, no people")
WEG = ("a clearly visible lighter bone-grey flagstone racing road with dark stone curbs and worn cracks, exactly 256 pixels wide (half of the picture), "
       "that stands out in contrast from the black ash ground")
GER = "hellish volcanic race route ground map, the road runs HORIZONTALLY across the whole picture from the left edge to the right edge, exactly in the vertical middle, horizontal at both edges; "
ECK = "hellish volcanic race route ground map, the road enters horizontally at the exact middle of the LEFT edge, makes ONE single sharp 90 degree turn with a rounded outer corner and leaves vertically downward at the exact middle of the BOTTOM edge; "
SEG = ("hellish volcanic race route ground map, oblique top-down map view, ")
STIL3 = ("beautifully hand painted chunky 16-bit pixel art, dark fantasy hell, cute chibi proportions but grimy and dirty, "
         "rich mottled ground detail, soft dithered shading, glowing red-orange lava light, no text, no letters, no characters, no people")
WEG3 = "a clearly visible lighter pale-grey flagstone racing road with dark stone curbs and worn edges, about 100 pixels wide, that stands out in contrast from the black ash ground"
A = {}


def pixen(name, gen, prompt, saat, zweck, **extra):
    e = {"outline": "single color black outline", "detail": "highly detailed", "view": "high top-down", "no_background": False}
    e.update(extra)
    A[name] = dict(gen=gen, prompt=prompt, saat=saat, zweck=zweck, extra={k: v for k, v in e.items() if v is not None})


# ---- Stilprobe 2 (Seitenverhaeltnis 3:2 wie die bewaehrten Abschnitte): gerade und Ecke ----
pixen("t_gerade", (384, 256), "hellish volcanic race route segment, oblique top-down map view, the racing road runs HORIZONTALLY across the whole picture from the left edge to the right edge, at both edges the road is horizontal and exactly at the vertical middle of the picture; the road is a perfectly straight horizontal road with a few cracks on it, " + WEG3 + ", black ash ground with glowing lava cracks, burning braziers, bone piles, jagged black rocks at the top and bottom edge, " + STIL3, 7001, "Probe gerade 384x256")
pixen("t_ecke", (384, 384), "hellish volcanic race route segment, oblique top-down map view, a single racing road enters horizontally at the exact middle of the LEFT edge, runs to the center of the picture, makes ONE single sharp 90 degree bend and leaves vertically downward at the exact middle of the BOTTOM edge, the road is an L shape with no branches and no loops, " + WEG3 + ", black ash ground with glowing lava cracks, burning braziers, bone piles, jagged black rocks at the top and right edge, " + STIL3, 7002, "Probe Ecke 384x384")

# ---- Fassung C: einmalige Abschnitte 384x256 (Weg waagerecht; senkrechte Strecken drehen einen Abschnitt um 90 Grad) ----
def gerade(flavor, saat, zweck, extra=""):
    return GER2 + extra + WEG3 + ", black ash ground with glowing lava cracks, " + flavor + ", jagged black rocks at the top and bottom edge, " + STIL3

GER2 = ("hellish volcanic race route segment, oblique top-down map view, the racing road runs HORIZONTALLY across the whole picture from the left edge to the right edge, "
        "at both edges the road is horizontal and exactly at the vertical middle of the picture; the road is a perfectly straight horizontal road with a few cracks on it, ")
STEG = ("in the middle of the picture a glowing lava river flows from the top edge to the bottom edge and the road crosses it on a short narrow stone bridge, ")
C = [("c_r0b", "sulfur pools with yellow steam, bone piles and burning torches", ""),
     ("c_r0c", "rusty hanging cages, iron chains and cracked skull piles", ""),
     ("c_v1", "broken stone pillars, dead twisted black trees and a few small lava pools", ""),
     ("c_r1a", "wide glowing lava pools and tall black rock spires", ""),
     ("c_steg", "burning braziers and bone piles", STEG),
     ("c_r1c", "bone piles, impaled skulls on stakes and burning torches", ""),
     ("c_v2", "dead twisted black trees, skull piles and rusty chains", ""),
     ("c_r2a", "glowing lava rivers on both sides with small stone islands", ""),
     ("c_r2b", "sulfur pools, spiked iron fences and bone piles", ""),
     ("c_r2c", "rows of bone and skull piles like cheering crowds, burning torches and tattered banners", "")]
for i, (n, f, ex) in enumerate(C):
    pixen(n, (384, 256), gerade(f, 0, n, ex), 7400 + i, "C Abschnitt " + n)

# ---- Fassung B: Pool schlichterer Abschnitte (Kacheln und Requisiten liefern den Rest); t_gerade zaehlt dazu ----
BP = [("b_g2", "a few small bone piles and two torches only, otherwise simple dark ash ground", ""),
      ("b_g3", "a few jagged black rocks and two torches only, otherwise simple dark ash ground", ""),
      ("b_steg", "two torches only, otherwise simple dark ash ground", STEG)]
for i, (n, f, ex) in enumerate(BP):
    pixen(n, (384, 256), gerade(f, 0, n, ex), 7500 + i, "B Pool " + n)

# ---- gemeinsam: Wahrzeichen, Klippenwand, Horizont ----
pixen("w_vulkan", (256, 256), "a huge smoking volcano with glowing lava rivers running down its slopes and a crater full of fire, black basalt rock, ash cloud above, front side view, hand painted chunky 16-bit pixel art, dark fantasy hell, no text, no characters",
      7301, "Wahrzeichen Vulkan", no_background=True, view="side")
pixen("w_klippe", (256, 128), "seamless horizontally tiling vertical cliff wall texture seen from the front: black basalt rock columns with glowing orange lava cracks, flat even lighting, hand painted chunky 16-bit pixel art, dark fantasy hell, no text, no characters",
      7302, "Klippenwand-Textur", view="side")
pixen("w_horizont", (512, 192), "hell horizon panorama seen from the side: blood-red smoky sky with ash clouds, silhouettes of jagged black mountains and several smoking volcanoes with lava glow on the horizon, seamless left and right edges, hand painted chunky 16-bit pixel art, dark fantasy hell, no text, no characters",
      7303, "Horizont-Kulisse", view="side")

# ---- Nachbesserung 13.12.: hoellische Requisiten statt Liga-Sci-Fi (Tor, Zwischenzeit-Tafel) ----
STILP = ("isometric pixel art game prop, chunky 16-bit pixel art, dark fantasy hell, black basalt and bone, glowing orange lava cracks, grimy, "
         "soft dithered shading, small sprite on transparent background, no text, no letters, no characters, no people")
pixen("p_knochentor", (96, 96), "a gate arch made of two tall bone and skull pillars joined by a rusty iron beam with hanging chains and two burning fire bowls on top, wide enough for runners to pass through, " + STILP,
      7601, "Hoellen-Tor fuer Start, Ziel, Messpunkte", no_background=True, view="low top-down", outline="single color black outline")
pixen("p_runentafel", (64, 64), "a standing black basalt rune stone tablet with glowing orange carved runes, a small flame brazier at its foot, " + STILP,
      7602, "Runentafel fuer Zwischenzeit", no_background=True, view="low top-down", outline="single color black outline")

# ---- Iso-Stilprobe fuer B (13.12., zweiter Auftrag): Bodenstuecke direkt in 2:1-Iso-Ansicht, freigestellt ----
STILI = ("isometric 2:1 dimetric pixel art, chunky 16-bit pixel art, dark fantasy hell, a floating square slab of ground seen from the front-top at 30 degrees, "
         "with visible rock cliff faces on its two front sides, black basalt and ash, glowing orange lava cracks, grimy, soft dithered shading, transparent background, "
         "no text, no letters, no characters, no people")
ROAD = "a worn dark basalt flagstone race road with bone fragments, about one third as wide as the slab"
pixen("j_gerade", (256, 256), "a straight road segment: " + ROAD + " runs diagonally from the upper-left corner of the diamond to the lower-right corner straight across the slab; " + STILI, 7701, "Iso-Probe Strasse gerade", no_background=True, view="low top-down", outline="single color black outline")
pixen("j_kurve", (256, 256), "a curved road segment: " + ROAD + " enters at the upper-left side and turns by 90 degrees to leave at the upper-right side of the slab; " + STILI, 7702, "Iso-Probe Kurve", no_background=True, view="low top-down", outline="single color black outline")
pixen("j_rampe", (256, 256), "a height step segment: " + ROAD + " runs diagonally across the slab and climbs a stone ramp up onto a raised plateau, the plateau edge shows a tall lava glowing cliff face; " + STILI, 7703, "Iso-Probe Rampe/Hoehenkante", no_background=True, view="low top-down", outline="single color black outline")
pixen("j_lava", (256, 256), "a lava segment: the whole slab top is a flowing glowing lava lake with dark crust islands, no road; " + STILI, 7704, "Iso-Probe Lavastueck", no_background=True, view="low top-down", outline="single color black outline")

# ---- Iso-Pool fuer B (nach gelungener Stilprobe j_*): Platten 6x6 Kacheln, Strasse fuellt fast die ganze Platte ----
STILK = ("isometric 2:1 dimetric pixel art, chunky 16-bit pixel art, dark fantasy hell, a floating square slab of ground seen from the front-top at 30 degrees, "
         "the slab top is an exact diamond that spans the full image width, with visible rock cliff faces below its two front sides, "
         "black basalt, glowing orange lava cracks, grimy, soft dithered shading, transparent background, no text, no letters, no characters, no people")
STRASSE = ("a very wide worn dark basalt flagstone race road covering almost the whole slab top (five of six tiles wide), with scattered bone fragments, "
           "no white lane markings, only a narrow strip of cracked glowing lava rock on both long sides")
def iso(name, saat, weg, zweck):
    pixen(name, (288, 224), weg + " " + STRASSE + "; " + STILK, saat, zweck, no_background=True, view="low top-down", outline="single color black outline")
iso("k_g1", 7801, "a straight road segment: the road runs diagonally from the middle of the upper-left edge to the middle of the lower-right edge, perfectly straight and centered.", "Iso-Pool Gerade 1")
iso("k_g2", 7802, "a straight road segment: the road runs diagonally from the middle of the upper-left edge to the middle of the lower-right edge, perfectly straight and centered, with a few skull piles on the verge.", "Iso-Pool Gerade 2")
iso("k_g3", 7803, "a straight road segment: the road runs diagonally from the middle of the upper-left edge to the middle of the lower-right edge, perfectly straight and centered, with two burning braziers on the verge.", "Iso-Pool Gerade 3")
iso("k_wn", 7804, "a 90 degree road corner: the road enters at the middle of the upper-left edge and leaves at the middle of the upper-right edge, with a smooth rounded bend near the top corner of the diamond.", "Iso-Pool Ecke W-N")
iso("k_ws", 7805, "a 90 degree road corner: the road enters at the middle of the upper-left edge and leaves at the middle of the lower-left edge, with a smooth rounded bend near the left corner of the diamond.", "Iso-Pool Ecke W-S")
iso("k_es", 7806, "a 90 degree road corner: the road enters at the middle of the lower-right edge and leaves at the middle of the lower-left edge, with a smooth rounded bend near the bottom corner of the diamond.", "Iso-Pool Ecke E-S")

# Varianten (zweite Runde): weitere Geraden und Plaetze fuer Abwechslung
iso("k_g4", 7807, "a straight road segment: the road runs diagonally from the middle of the upper-left edge to the middle of the lower-right edge, perfectly straight and centered, worn and cracked with a few dark puddles.", "Iso-Pool Gerade 4")
iso("k_g5", 7808, "a straight road segment: the road runs diagonally from the middle of the upper-left edge to the middle of the lower-right edge, perfectly straight and centered, with small piles of bones on the lava verge.", "Iso-Pool Gerade 5")
PLATZ = ("a square plaza slab: the whole slab top is covered with worn dark basalt flagstones and scattered bone fragments, a small skull on each corner of the slab, no lane markings; " + STILK)
pixen("k_p2", (288, 224), PLATZ, 7809, "Iso-Pool Platz 2", no_background=True, view="low top-down", outline="single color black outline")
pixen("k_p3", (288, 224), "a square plaza slab: the whole slab top is covered with large cracked dark basalt flagstones with glowing orange seams, a small bone pile on each corner of the slab, no lane markings; " + STILK, 7810, "Iso-Pool Platz 3", no_background=True, view="low top-down", outline="single color black outline")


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
         "datum": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), "gen_vorher": round(vorher, 3), "status": "POST gesendet"}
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


if __name__ == "__main__":
    k = sys.argv[1] if len(sys.argv) > 1 else "liste"
    if k == "guthaben": print(guthaben())
    elif k == "summe":
        print(f"verbraucht laut Protokoll: {verbraucht(protokoll()):.2f} von {OBERGRENZE} (Schranke {SCHRANKE}); Konto {guthaben():.3f}")
    elif k == "liste":
        p = protokoll()
        for n, a in A.items(): print(f"{n:14s} {'ok' if n in p else '--'}  {a['zweck']}")
    elif k == "bestelle":
        bestelle(sys.argv[2])
