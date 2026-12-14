#!/usr/bin/env python3
"""Plan fuer die uebrigen Figuren ohne Schraeg-Lauf (14.12.): fragt PixelLab (nur GET) und schreibt

    scripts/figuren-diagonalen-texte-206.json   {slug: {"subjekt", "subjekt_ruecken", "walk": {"text","nord"}, "fehlt": [richtungen]}}

    python3 -I scripts/figuren-diagonalen-plan-206.py

"fehlt" = Richtungen (south-east / north-east), die die Lauf-Gruppe bei PixelLab noch nicht hat. Subjekt aus dem Zeichenbeschrieb der Figur
(auf 300 Zeichen gekuerzt); Laufbeschreibung wie die Kanon-Gruppe ("walks forward ...") bzw. Nordfassung ("away from the camera"),
mit der Eigenheit der Figur, wo der Beschrieb sie nennt (Sonderfaelle in SONDER).
"""
import concurrent.futures as cf, json, os, re, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
INDEX = os.path.join(ROOT, "data", "generated", "figuren-sprites.json")
OUT = os.path.join(ROOT, "scripts", "figuren-diagonalen-texte-206.json")
API = "https://api.pixellab.ai/v2"
ROT = ("south-east", "north-east")
KANON = "walks {r} with a steady stride, arms swinging naturally, then returns to the starting pose"
# Figuren ohne zwei Beine/normalen Gang: eigener Lauftext (vorwaerts, rueckwaerts)
SONDER = {}


def get(slug, pid):
    r = urllib.request.Request(f"{API}/characters/{pid}", headers={"Authorization": "Bearer " + os.environ.get("PIXELLAB_API_KEY", "platzhalter")})
    for _ in range(3):
        try:
            return slug, json.loads(urllib.request.urlopen(r, timeout=60).read())
        except Exception as e:  # noqa: BLE001
            err = e
    raise err


def subjekt(prompt):
    p = re.sub(r"\s*(Chibi proportions like a cute game sprite\.?|[Ff]ull body pixel art character\.?)", "", prompt).strip()
    kurz = re.sub(r"^.{0,80}?of race \w+(, archetype [^.]*)?\.?\s*", "", p)  # "Name, a Klasse of race X, archetype Y." wegschneiden
    if len(kurz) >= 40:
        p = kurz
    p = p.strip().rstrip(",;:") or prompt.strip()[:300]
    if len(p) > 300:
        p = p[:300].rsplit(" ", 1)[0].rstrip(",;:")
    return p


def main():
    idx = json.load(open(INDEX))
    with cf.ThreadPoolExecutor(8) as ex:
        res = dict(ex.map(lambda s: get(s, idx[s]["pixellabId"]), idx))
    out = {}
    for s, d in res.items():
        walks = [a["gid"] for a in idx[s]["animationen"] if a["kind"] == "walk"]
        if not walks:
            continue
        have = set()
        for a in d["animations"]:
            if a["animation_group_id"] in walks:
                have |= {x["direction"] for x in a["directions"]}
        fehlt = [r for r in ROT if r not in have]
        if not fehlt:
            continue
        sub = subjekt(d["prompt"])
        t = SONDER.get(s) or {"text": KANON.format(r="forward"), "nord": KANON.format(r="away from the camera")}
        out[s] = {"subjekt": sub, "subjekt_ruecken": (sub[:260].rsplit(" ", 1)[0] + ", seen from directly behind"), "walk": t, "fehlt": fehlt}
    json.dump(out, open(OUT, "w"), indent=1, ensure_ascii=False, sort_keys=True)
    print(len(out), "Figuren,", sum(len(v["fehlt"]) for v in out.values()), "Auftraege")


main()
