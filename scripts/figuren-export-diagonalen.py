#!/usr/bin/env python3
"""
Laedt die diagonalen Richtungen bereits erzeugter PixelLab-Figuren herunter (nur GET, keine Generation).

    PIXELLAB_API_KEY=... python3 -I scripts/figuren-export-diagonalen.py [--cache <ordner>] [--nur <slug> ...]

Ohne --nur: alle Slugs, die in data/generated/figuren-sprites.json stehen. Ergebnis je Figur in
public/sprites/figuren/<slug>/:
  south-east.png, south-west.png, north-east.png, north-west.png   Standbilder (alle acht Richtungen liegen bei PixelLab)
  <name>-south-east.png, <name>-north-east.png                      Animationsstreifen, soweit PixelLab Frames hat
                                                                    (bei 5-Richtungs-Figuren, meist 168er Pro-Figuren)
Suedwest und Nordwest der Animationen werden im Spiel aus Suedost/Nordost gespiegelt (Kern-Konzept 12.12., 3.3).
Der Index data/generated/figuren-sprites.json bekommt je Figur `rotationen8` und je Animation `diagonalDirs`.
"""
import argparse, json, os, re, sys, time, urllib.request
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "public", "sprites", "figuren")
INDEX = os.path.join(ROOT, "data", "generated", "figuren-sprites.json")
API = "https://api.pixellab.ai/v2"
DIAG_ROTS = ["south-east", "south-west", "north-east", "north-west"]
DIAG_ANIM = ["south-east", "north-east"]


def get(url, key=None, binary=False):
    h = {"User-Agent": "oly-figuren-export"}
    if key:
        h["Authorization"] = f"Bearer {key}"
    last = None
    for i in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=h), timeout=40) as r:
                d = r.read()
            return d if binary else json.loads(d)
        except Exception as e:  # noqa: BLE001
            last = e
            time.sleep(2 * (i + 1))
    raise last


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--cache", default=os.path.join(ROOT, ".figuren-cache"))
    ap.add_argument("--nur", nargs="+")
    a = ap.parse_args()
    key = os.environ.get("PIXELLAB_API_KEY", "platzhalter")
    os.makedirs(a.cache, exist_ok=True)
    index = json.load(open(INDEX))

    def bild(url):
        p = os.path.join(a.cache, re.sub(r"[^A-Za-z0-9._-]", "_", url.split("/pixellab-characters/")[-1].split("?")[0]))
        if not (os.path.exists(p) and os.path.getsize(p)):
            open(p, "wb").write(get(url, binary=True))
        return Image.open(p).convert("RGBA")

    for slug in a.nur or sorted(index):
        e = index[slug]
        d = get(f"{API}/characters/{e['pixellabId']}", key)
        od = os.path.join(OUT, slug)
        rots = []
        for r in DIAG_ROTS:
            u = d["rotation_urls"].get(r)
            if u:
                bild(u).save(os.path.join(od, f"{r}.png"), optimize=True)
                rots.append(r)
        by_gid = {x["gid"]: x for x in e["animationen"]}
        neu = {}
        for an in d.get("animations", []):
            x = by_gid.get(an.get("animation_group_id"))
            if not x:
                continue
            dirs = {dd["direction"]: dd["frames"] for dd in an["directions"] if dd["direction"] in DIAG_ANIM and dd["frames"]}
            for dirn, urls in dirs.items():
                ims = [bild(u) for u in urls]
                w, h = ims[0].size
                sheet = Image.new("RGBA", (w * len(ims), h))
                for i, im in enumerate(ims):
                    sheet.paste(im, (i * w, 0))
                sheet.save(os.path.join(od, f"{x['name']}-{dirn}.png"), optimize=True)
            if dirs:
                neu[x["gid"]] = sorted(dirs)
        e["rotationen8"] = sorted(set(e["rotationen"]) | set(rots))
        for x in e["animationen"]:
            if x["gid"] in neu:
                x["diagonalDirs"] = neu[x["gid"]]
        print(slug, "rot", len(rots), "anim", {by_gid[g]["name"]: v for g, v in neu.items()})
    json.dump(index, open(INDEX, "w"), ensure_ascii=False, separators=(",", ":"), sort_keys=True)


if __name__ == "__main__":
    main()
