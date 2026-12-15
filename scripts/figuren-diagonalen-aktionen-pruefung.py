#!/usr/bin/env python3
"""Leseprüfung (nur GET, 0 Generationen): welche schrägen Aktionsbilder (angriff, treffer, tod) liegen bei PixelLab schon fertig?

    python3 -I scripts/figuren-diagonalen-aktionen-pruefung.py [--roh <datei>] [--aus <datei>]

Schreibt den Rohabzug aller Figuren nach --roh (Standard /tmp/diag/roh.json) und eine Auswertung nach --aus
(Standard /tmp/diag/auswertung.json): je Figur und Art, welche Richtungen es bei PixelLab gibt, welche im Index stehen (`diagonalDirs`),
und ob nur herunterzuladen (bei PixelLab fertig, im Index nicht) oder neu zu bestellen ist.
"""
import argparse, concurrent.futures as cf, json, os, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
INDEX = os.path.join(ROOT, "data", "generated", "figuren-sprites.json")
API = "https://api.pixellab.ai/v2"
ARTEN = ("angriff", "treffer", "tod")
DIAG = {"south-east", "north-east"}


def get(slug, pid):
    r = urllib.request.Request(f"{API}/characters/{pid}", headers={"Authorization": "Bearer " + os.environ.get("PIXELLAB_API_KEY", "platzhalter")})
    err = None
    for _ in range(4):
        try:
            return slug, json.loads(urllib.request.urlopen(r, timeout=60).read())
        except Exception as e:  # noqa: BLE001
            err = e
    return slug, {"fehler": str(err)}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--roh", default="/tmp/diag/roh.json")
    ap.add_argument("--aus", default="/tmp/diag/auswertung.json")
    ap.add_argument("--neu-laden", action="store_true")
    a = ap.parse_args()
    idx = json.load(open(INDEX))
    if os.path.exists(a.roh) and not a.neu_laden:
        roh = json.load(open(a.roh))
    else:
        with cf.ThreadPoolExecutor(8) as ex:
            roh = dict(ex.map(lambda s: get(s, idx[s]["pixellabId"]), idx))
        json.dump(roh, open(a.roh, "w"))
    out = {}
    for s, e in idx.items():
        d = roh[s]
        if "fehler" in d:
            out[s] = {"fehler": d["fehler"]}
            continue
        pl = {}  # gid -> (display_name, set(dirs))
        for x in d.get("animations", []):
            pl[x["animation_group_id"]] = ((x.get("display_name") or x.get("animation_type") or ""), {y["direction"] for y in x["directions"]}, len(x["directions"][0].get("frames", []) or []) if x["directions"] else 0)
        r = {"canvas": e.get("canvas"), "groessen": d.get("size"), "arten": {}}
        for art in ARTEN:
            gids = [an for an in e["animationen"] if an["kind"] == art]
            idx_diag = set()
            pl_diag = set()
            pl_alle = set()
            for an in gids:
                idx_diag |= set(an.get("diagonalDirs", []))
                if an["gid"] in pl:
                    pl_alle |= pl[an["gid"]][1]
            pl_diag = pl_alle & DIAG
            # nicht im Index geführte Gruppen mit passendem Namen
            bekannt = {an["gid"] for an in e["animationen"]}
            fremd = {g: v for g, v in pl.items() if g not in bekannt and v[0].lower().startswith(art)}
            for g, v in fremd.items():
                pl_diag |= v[1] & DIAG
            r["arten"][art] = {"index": sorted(idx_diag), "pixellab": sorted(pl_diag), "hat_gruppe": bool(gids), "fremde_gruppen": len(fremd)}
        out[s] = r
    json.dump(out, open(a.aus, "w"), indent=1, sort_keys=True)
    print("gespeichert", a.aus)


main()
