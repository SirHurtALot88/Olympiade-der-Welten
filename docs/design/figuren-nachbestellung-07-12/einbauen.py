#!/usr/bin/env python3
"""Holt die neu bestellten Streifen der Blut-QS (07.12.) und baut sie ein -- nur die reparierten Dateien.

    PIXELLAB_API_KEY=dummy python3 -I docs/design/figuren-nachbestellung-07-12/einbauen.py holen <protokoll.json> <neu-ordner>
    python3 -I docs/design/figuren-nachbestellung-07-12/einbauen.py uebernehmen <neu-ordner> <slug>/<datei.png> ...

`holen` laedt fuer jeden fertigen Protokolleintrag die Bilder der neu bestellten Richtung (GET /characters/<id>),
setzt sie wie `scripts/figuren-sprites-export.py` zu einem Streifen zusammen (Bilder nebeneinander, RGBA, danach
verlustfrei auf eine Palette) und legt ihn unter <neu-ordner>/<slug>/<art>-<richtung>.png ab. Ins Spiel kommt
noch nichts: erst Sichtpruefung (Richtung, keine Drehung zur Kamera, kein neues Blut, Charakter erhalten).

`uebernehmen` sichert den alten Streifen nach docs/design/figuren-nachbestellung-07-12/alt/<slug>/ und kopiert den neuen nach
public/sprites/figuren/<slug>/. Der Export (`figuren-sprites-export.py --nur`) wird bewusst nicht benutzt, weil er
alle Streifen der Figur neu schreibt; so aendern sich nur die reparierten Dateien. Die Bildzahl bleibt gleich (wird
geprueft), damit der Index `data/generated/figuren-sprites.json` stimmt.
"""
import json, os, shutil, sys, time, urllib.request

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
FIG = os.path.join(ROOT, "public", "sprites", "figuren")
ALT = os.path.join(ROOT, "docs", "design", "figuren-nachbestellung-07-12", "alt")
API = "https://api.pixellab.ai/v2"


def api_get(path):
    k = os.environ.get("PIXELLAB_API_KEY") or sys.exit("PIXELLAB_API_KEY fehlt")
    for i in range(5):
        try:
            req = urllib.request.Request(API + path, headers={"Authorization": f"Bearer {k}"})
            with urllib.request.urlopen(req, timeout=60) as r:
                return json.loads(r.read())
        except Exception:  # noqa
            if i == 4:
                raise
            time.sleep(5 * (i + 1))


def lade(url, ziel):
    for i in range(5):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "oly-figuren-export"})
            with urllib.request.urlopen(req, timeout=40) as r:
                data = r.read()
            open(ziel, "wb").write(data)
            return ziel
        except Exception:  # noqa
            if i == 4:
                raise
            time.sleep(2 * (i + 1))


def palettize(path):
    """Wie scripts/figuren-sprites-export.py: verlustfrei auf Palette, wenn <= 256 Farben."""
    im = Image.open(path).convert("RGBA")
    cols = im.getcolors(256)
    if cols is None:
        return
    colors = [c for _, c in cols]
    lut = {c: i for i, c in enumerate(colors)}
    pal = Image.new("P", im.size)
    pal.putdata([lut[px] for px in im.getdata()])
    flat = [v for c in colors for v in c[:3]]
    pal.putpalette(flat + [0] * (768 - len(flat)))
    alpha = bytes(c[3] for c in colors)
    tmp = path + ".tmp.png"
    pal.save(tmp, optimize=True, transparency=alpha)
    if list(Image.open(tmp).convert("RGBA").getdata()) == list(im.getdata()) and os.path.getsize(tmp) < os.path.getsize(path):
        os.replace(tmp, path)
    else:
        os.remove(tmp)


def holen(protokoll, neu):
    idx = json.load(open(os.path.join(ROOT, "data", "generated", "figuren-sprites.json")))
    cache = os.path.join(neu, ".cache")
    os.makedirs(cache, exist_ok=True)
    chars = {}
    for e in json.load(open(protokoll)):
        if e.get("status") != "completed":
            print(f"offen/fehlgeschlagen: {e['slug']} {e['art']}-{e['richtung']} ({e.get('status')})")
            continue
        cid = idx[e["slug"]]["pixellabId"]
        if cid not in chars:
            chars[cid] = api_get(f"/characters/{cid}")
        grp = next(a for a in chars[cid]["animations"] if a["animation_group_id"] == e["gid"])
        d = next(x for x in grp["directions"] if x["direction"] == e["richtung"])
        ims = []
        for i, u in enumerate(d["frames"]):
            p = os.path.join(cache, f"{e['slug']}_{e['art']}_{e['richtung']}_{e['jobs'][0][:8]}_{i}.png")
            if not os.path.exists(p):
                lade(u, p)
            ims.append(Image.open(p).convert("RGBA"))
        w, h = ims[0].size
        sheet = Image.new("RGBA", (w * len(ims), h))
        for i, im in enumerate(ims):
            sheet.paste(im, (i * w, 0))
        soll = next(g for g in idx[e["slug"]]["animationen"] if g["name"] == e["art"])["frames"]
        od = os.path.join(neu, e["slug"])
        os.makedirs(od, exist_ok=True)
        ziel = os.path.join(od, f"{e['art']}-{e['richtung']}.png")
        sheet.save(ziel, optimize=True)
        palettize(ziel)
        alt = Image.open(os.path.join(FIG, e["slug"], f"{e['art']}-{e['richtung']}.png"))
        hinweis = "" if len(ims) == soll else f"  ACHTUNG Bildzahl {len(ims)} statt {soll}"
        print(f"{e['slug']}/{e['art']}-{e['richtung']}: {len(ims)} Bilder {w}x{h} (alt {alt.width // soll}x{alt.height}){hinweis}")


def uebernehmen(neu, dateien):
    idx = json.load(open(os.path.join(ROOT, "data", "generated", "figuren-sprites.json")))
    for rel in dateien:
        slug, datei = rel.split("/")
        quelle = os.path.join(neu, slug, datei)
        art = datei.rsplit("-", 1)[0]
        soll = next(g for g in idx[slug]["animationen"] if g["name"] == art)["frames"]
        im = Image.open(quelle)
        alt_pfad = os.path.join(FIG, slug, datei)
        if im.width % soll or im.width // soll != im.height:
            sys.exit(f"{rel}: Bildzahl passt nicht ({im.size}, Soll {soll} quadratische Bilder)")
        os.makedirs(os.path.join(ALT, slug), exist_ok=True)
        sicher = os.path.join(ALT, slug, datei)
        if not os.path.exists(sicher):
            shutil.copy2(alt_pfad, sicher)
        shutil.copy2(quelle, alt_pfad)
        print(f"uebernommen {rel} (alt gesichert)")


if __name__ == "__main__":
    if sys.argv[1] == "holen":
        holen(sys.argv[2], sys.argv[3])
    elif sys.argv[1] == "uebernehmen":
        uebernehmen(sys.argv[2], sys.argv[3:])
    else:
        sys.exit(__doc__)
