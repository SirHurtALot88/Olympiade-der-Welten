#!/usr/bin/env python3
"""Baut public/mockups/saisonende-feier-29-11/daten.js aus dem Live-Abbild (nur lesen).

Aufruf:  python3 -I scripts/mockup-saisonende-feier-daten.py /tmp/abbild.sqlite [save-id]
Quelle:  seasonSnapshots[season-1] des Spielstands (Abschlusstabelle, Spieler-PP, Auszeichnungen,
         Disziplin-Raenge), leagueMovementLogs (Auf-/Abstieg), teamSeasonObjectives (Erwartungsrang),
         teamControlSettings (Mensch/KI), Figuren-Index data/generated/figuren-sprites.json.
Schreibt nichts in den Spielstand. Kein App-Code, nur Daten fuer das Mockup vom 29.11.
"""
import collections
import json
import re
import sqlite3
import struct
import sys
import zlib
from pathlib import Path

WURZEL = Path(__file__).resolve().parent.parent
ZIEL = WURZEL / "public/mockups/saisonende-feier-29-11/daten.js"
SAVE = sys.argv[2] if len(sys.argv) > 2 else "new-game-1795114260527-nzr0z9"
SAISON = "season-1"


def slug(pid):
    return re.sub(r"^player-\d+-", "", pid)


def png_rahmen(pfad):
    """Sichtbarer Bereich eines PNG (Palette mit tRNS oder RGBA): [breite, links, oben, rechts, unten]."""
    d = pfad.read_bytes()
    pos, idat, plte, trns = 8, b"", None, None
    while pos < len(d):
        n, typ = struct.unpack(">I4s", d[pos:pos + 8])
        teil = d[pos + 8:pos + 8 + n]
        if typ == b"IHDR":
            w, h, tiefe, farbtyp = struct.unpack(">IIBB", teil[:10])
        elif typ == b"PLTE":
            plte = teil
        elif typ == b"tRNS":
            trns = teil
        elif typ == b"IDAT":
            idat += teil
        pos += 12 + n
    roh = zlib.decompress(idat)
    kan = {3: 1, 6: 4, 2: 3, 0: 1, 4: 2}[farbtyp]
    bpp = max(1, kan * tiefe // 8)
    zeile = (w * kan * tiefe + 7) // 8
    vor = bytearray(zeile)
    l, o, r, u = w, h, -1, -1
    p = 0
    for y in range(h):
        f = roh[p]
        z = bytearray(roh[p + 1:p + 1 + zeile])
        p += 1 + zeile
        for i in range(zeile):
            a = z[i - bpp] if i >= bpp else 0
            b = vor[i]
            c = vor[i - bpp] if i >= bpp else 0
            if f == 1:
                z[i] = (z[i] + a) & 255
            elif f == 2:
                z[i] = (z[i] + b) & 255
            elif f == 3:
                z[i] = (z[i] + ((a + b) >> 1)) & 255
            elif f == 4:
                pa, pb, pc = abs(b - c), abs(a - c), abs(a + b - 2 * c)
                z[i] = (z[i] + (a if pa <= pb and pa <= pc else b if pb <= pc else c)) & 255
        vor = z
        for x in range(w):
            if farbtyp == 3:
                if tiefe == 8:
                    idx = z[x]
                else:
                    idx = (z[(x * tiefe) // 8] >> (8 - tiefe - (x * tiefe) % 8)) & ((1 << tiefe) - 1)
                alpha = trns[idx] if trns and idx < len(trns) else 255
            elif farbtyp == 6:
                alpha = z[x * 4 + 3]
            else:
                alpha = 255
            if alpha > 40:
                l, r = min(l, x), max(r, x)
                o, u = min(o, y), max(u, y)
    return [w, l, o, r, u]


def main():
    c = sqlite3.connect("file:" + sys.argv[1] + "?mode=ro", uri=True)
    roh = c.execute("select payload_json from season_states where save_id=?", (SAVE,)).fetchone()[0]
    if isinstance(roh, bytes):
        import gzip
        roh = gzip.decompress(roh)
    st = json.loads(roh)
    snap = [s for s in st["seasonSnapshots"] if s["seasonId"] == SAISON][0]
    figuren = json.loads((WURZEL / "data/generated/figuren-sprites.json").read_text())
    klasse = {}
    for pid, pj in c.execute("select player_id,payload_json from players where save_id=?", (SAVE,)):
        p = json.loads(pj).get("player") or {}
        klasse[pid] = [p.get("className") or "", p.get("race") or "", (p.get("portraitUrl") or "").rsplit("/", 1)[-1].replace(".jpg", "")]
    ctl = st["teamControlSettings"]
    erw = {}
    for o in st["teamSeasonObjectives"]:
        if o["seasonId"] == SAISON and o["objectiveId"] == "expectation-rank":
            m = re.search(r"#(\d+)/16", o["detail"])
            erw[o["teamId"]] = [int(m.group(1)) if m else None, o["status"]]
    vor = st.get("previousSeasonBoardConfidence") or {}
    teams = []
    for t in snap["finalStandings"]:
        a = t["disciplinePointsByArea"]
        k = ctl.get(t["teamId"], {})
        teams.append({
            "c": t["teamCode"], "n": t["teamName"], "liga": 1 if t["leagueTier"] == "liga1" else 2, "rang": t["rank"],
            "pk": t["points"], "ax": [a["pow"], a["spe"], a["men"], a["soc"]], "start": t.get("startplatz"),
            "erw": erw.get(t["teamId"], [None, None])[0], "ziel": erw.get(t["teamId"], [None, None])[1],
            "kasse": t.get("cashSeasonEnd"), "mw": t.get("marketValueSeasonEnd"), "geh": t.get("salarySeasonEnd"),
            "spo": t.get("sponsorTotal"), "guv": t.get("guv"),
            "mensch": k.get("controlMode") != "ai", "owner": k.get("ownerId", "ai"),
            "vt": (vor.get(t["teamId"]) or {}).get("value"),
        })
    kader = collections.defaultdict(list)
    alle = []
    for p in snap["playerPerformances"]:
        s = slug(p["playerId"])
        f = figuren.get(s)
        rahmen = png_rahmen(WURZEL / "public/sprites/figuren" / s / "south.png") if f else None
        kl = klasse.get(p["playerId"], ["", "", ""])
        e = [p["playerName"], s, p["pps"], p["appearances"], kl[0], kl[1], rahmen, p.get("mvpCount", 0), p.get("bestDisciplineLabel", ""),
             round(p.get("ovr", 0), 1)]
        if not (WURZEL / "public/portraits" / (s + ".jpg")).exists():
            for kandidat in (kl[2], s.replace("-and-", "-")):
                if kandidat and (WURZEL / "public/portraits" / (kandidat + ".jpg")).exists():
                    e.append(kandidat)
                    break
        kader[p["teamId"]].append(e)
        alle.append((p, s))
    for l in kader.values():
        l.sort(key=lambda e: -e[2])

    def top3(schluessel):
        l = sorted(alle, key=lambda x: -(x[0].get(schluessel) or 0))[:3]
        return [[p["playerName"], s, p["teamCode"], p.get(schluessel)] for p, s in l]

    aw = {"mvp": top3("pps"), "pow": top3("powPoints"), "spe": top3("spePoints"), "men": top3("menPoints"),
          "soc": top3("socPoints"), "spieltag": top3("mvpCount")}
    einzel = {}
    pteam = {p["playerId"]: p["teamCode"] for p, _ in alle}
    for a in snap["seasonAwards"]:
        einzel[a["awardId"]] = [a["winnerName"], slug(a["winnerId"]), pteam.get(a["winnerId"], ""), a["value"], a["reason"]]
    liga = {t["c"]: t["liga"] for t in teams}
    med = {1: {}, 2: {}}
    for r in snap["teamDisciplineRankSnapshots"]:
        for dis, rang in r["disciplineRanks"].items():
            if rang <= 3:
                med[liga[r["teamCode"]]].setdefault(dis, [None, None, None])[rang - 1] = r["teamCode"]
    mov = st["leagueMovementLogs"][0]
    daten = {
        "stand": "live-save 29.11.2026, Spielstand " + SAVE + ", Saison 1 abgeschlossen (archiviert " + snap["archivedAt"][:10] + ")",
        "saison": SAISON, "archiviert": snap["archivedAt"], "T": teams, "K": kader, "AW": aw, "EINZEL": einzel, "MED": med,
        "auf": mov["promotedTeamIds"], "ab": mov["relegatedTeamIds"],
        "medStand": snap["teamDisciplineRankSnapshotMeta"]["matchdayId"],
    }
    ZIEL.parent.mkdir(parents=True, exist_ok=True)
    ZIEL.write_text("/* ECHT aus dem Live-Abbild (Branch live-save, 29.11.2026): nur gelesen. Erzeugt von scripts/mockup-saisonende-feier-daten.py */\nvar FEIER="
                    + json.dumps(daten, ensure_ascii=False, separators=(",", ":")) + ";\n")
    print(ZIEL, ZIEL.stat().st_size)


if __name__ == "__main__":
    main()
