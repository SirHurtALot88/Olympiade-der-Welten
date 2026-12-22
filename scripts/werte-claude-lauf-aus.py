#!/usr/bin/env python3
"""Auswertung eines Messlaufs mit Claude: liest `zaehl.jsonl` (scripts/claude-mitspieler/zaehler.ts) und schreibt `zahlen.md` je Saison.

Aufruf: python3 scripts/werte-claude-lauf-aus.py <berichte-Ordner> [--figuren 2984]
"""
import json
import statistics
import sys
from collections import Counter, defaultdict
from pathlib import Path

ordner = Path(sys.argv[1])
FIGUREN = int(sys.argv[sys.argv.index("--figuren") + 1]) if "--figuren" in sys.argv else 2984
zeilen = [json.loads(z) for z in (ordner / "zaehl.jsonl").read_text().splitlines() if z.strip()]

# Letzter bekannter Stand je Datensatz, dazu der Schnappschuss, in dem er zuerst auftauchte.
daten = defaultdict(dict)
for i, z in enumerate(zeilen):
    for art, liste in z["neu"].items():
        for e in liste:
            erst = daten[art].get(e["id"], {}).get("_erst", i)
            rp = daten[art].get(e["id"], {}).get("richtpreis")
            daten[art][e["id"]] = {**e, "_erst": erst, "richtpreis": e.get("richtpreis") if rp is None else rp}

unsere = set(zeilen[0]["teams"])


def ort(t):
    if t is None:
        return "vereinslos"
    return "uns" if t in unsere else "Ausland"


def saison_nr(s):
    return int("".join(c for c in str(s) if c.isdigit()) or 0)


def median(a):
    return round(statistics.median(a), 2) if a else "-"


def tab(kopf, reihen):
    if not reihen:
        return "(keine)"
    return "\n".join(["| " + " | ".join(kopf) + " |", "|" + "---|" * len(kopf)] + ["| " + " | ".join(str(x) for x in r) + " |" for r in reihen])


saisons = sorted({z["saison"] for z in zeilen})
aus = ["# Zählwerk: Verträge und Transfers", ""]

# Ortswechsel zwischen zwei Schnappschuessen: Gehalt alt gegen neu.
wechsel = []
for a, b in zip(zeilen, zeilen[1:]):
    for pid, (t2, g2, _) in b["orte"].items():
        if pid in a["orte"] and a["orte"][pid][0] != t2:
            t1, g1, _ = a["orte"][pid]
            wechsel.append({"saison": b["saison"], "spieltag": b["spieltag"], "label": b["label"], "pid": pid, "von": t1, "nach": t2, "alt": g1, "neu": g2})

# Kaeufe je Fenster und Liga: aus den Ortswechseln, dazu die Verpflichtung Vereinsloser.
liga_von = {}
for z in zeilen:
    for t, (_, _, liga) in list(z["teams"].items()) + list(z["klubs"].items()):
        liga_von[t] = liga


def fenster(label, spieltag):
    if "-spieltag-" not in label:
        return "nach dem Draft" if label == "claude-start" else "Saisonwechsel"
    return "Winter (ST 10-11)" if spieltag in (10, 11) else ("Spieltag 1-9" if spieltag < 10 else "Spieltag 12-20")


kaeufe = Counter()
for a, b in zip(zeilen, zeilen[1:]):
    for pid, (t2, _, _) in b["orte"].items():
        t1 = a["orte"].get(pid, [None])[0]
        if t1 == t2:
            continue
        art = "vereinslos" if t1 is None else ("von uns" if t1 in unsere else "vom Ausland")
        kaeufe[(b["saison"], fenster(b["label"], b["spieltag"]), liga_von.get(t2, "?"), art)] += 1

for s in saisons:
    snaps = [z for z in zeilen if z["saison"] == s]
    aus += [f"## Saison {s}", ""]

    # Angebote Klub an Klub und wir im Ausland
    reihen = defaultdict(Counter)
    for a in daten["angebote"].values():
        if saison_nr(a["saisonId"]) != s:
            continue
        reihen[f"{ort(a['kaeufer'])} kauft bei {ort(a['verkaeufer'])}"][(a["status"], a["grund"] or "-")] += 1
    for a in daten["auslandsAngebote"].values():
        if saison_nr(a["saisonId"]) == s:
            reihen["Ausland bietet auf unsere Spieler"][(a["status"], a["grund"] or "-")] += 1
    aus += ["### Angebote: Zusagen und Absagen", tab(["Weg", "Ausgang", "Grund", "Anzahl"], [[w, st, g, n] for w, c in sorted(reihen.items()) for (st, g), n in c.most_common()]), ""]

    # Wann wurde angeboten
    nach_tag = Counter()
    for art in ("angebote", "auslandsAngebote"):
        for a in daten[art].values():
            if saison_nr(a["saisonId"]) == s:
                nach_tag[(zeilen[a["_erst"]]["spieltag"], art)] += 1
    aus += ["### Neue Angebote je Spieltag", ", ".join(f"ST{t}: {nach_tag[(t,'angebote')]}+{nach_tag[(t,'auslandsAngebote')]}" for t in sorted({t for t, _ in nach_tag})) or "(keine)", "(Klub-Angebote + Auslandsgebote; Spieltag = erster Schnappschuss, in dem das Angebot stand)", ""]

    vv = [v for v in daten["vorvertraege"].values() if saison_nr(v["saisonId"]) == s]
    c = Counter((("Ausland" if v["ausland"] else ort(v["ziel"])), v["status"], v["grund"] or "-") for v in vv)
    aus += [f"### Vorverträge (frühester Spieltag: {min((v['erstelltSpieltag'] for v in vv), default='-')})", tab(["Wer", "Ausgang", "Grund", "Anzahl"], [[*k, n] for k, n in c.most_common()]), ""]

    # Verlaengerungen und auslaufende Vertraege
    ve = [v for v in daten["vertraege"].values() if saison_nr(v["saisonId"]) == s]
    c = Counter()
    for v in ve:
        snap = zeilen[v["_erst"]]
        wann = "während der Saison" if snap["label"].startswith(f"s{s}-spieltag") else "Saisonende/Wechsel"
        c[(v["ereignis"], v["quelle"], wann)] += 1
    ratio = [v["neuGehalt"] / v["alt"] for v in ve if v["ereignis"] == "contract_renewed" and v["alt"] and v["neuGehalt"]]
    aus += ["### Verträge: verlängert, ausgelaufen, freigegeben", tab(["Ereignis", "Quelle", "Wann", "Anzahl"], [[*k, n] for k, n in c.most_common()]), f"Neues Gehalt zum alten bei Verlängerung (Median): {median(ratio)}", ""]
    start = snaps[0]
    je_team = defaultdict(list)
    for pid, (t, g, l) in start["orte"].items():
        if t in unsere:
            je_team[t].append(l)
    anteil = {t: sum(1 for x in l if x <= 1) / len(l) for t, l in je_team.items() if l}
    aus += [f"Zu Saisonbeginn im letzten Vertragsjahr (unsere Teams): {sum(sum(1 for x in l if x <= 1) for l in je_team.values())} von {sum(len(l) for l in je_team.values())} Spielern; {sum(1 for a in anteil.values() if a > 0.5)} von {len(anteil)} Teams mit mehr als der Hälfte, {sum(1 for a in anteil.values() if a >= 0.99)} mit allen.", ""]

    # Transfers und Preise
    tr = [t for t in daten["transfers"].values() if saison_nr(t["saisonId"]) == s]
    c = Counter((t["art"], ort(t["von"]) if t["von"] else "vereinslos", ort(t["nach"]) if t["nach"] else "vereinslos") for t in tr)
    aus += ["### Transfers laut Verlauf", tab(["Art", "von", "nach", "Anzahl"], [[*k, n] for k, n in c.most_common()]), ""]
    preise = []
    for weg, filt in (("uns → uns", ("uns", "uns")), ("Ausland kauft bei uns", ("uns", "Ausland")), ("wir kaufen im Ausland", ("Ausland", "uns"))):
        k = [t for t in tr if t["art"] == "buy" and t["von"] and (ort(t["von"]), ort(t["nach"])) == filt]
        rp = [t["fee"] / t["richtpreis"] for t in k if t.get("richtpreis")]
        mw = [t["fee"] / t["mw"] for t in k if t.get("mw")]
        preise.append([weg, len(k), median(rp), len(rp), median(mw)])
    k = [a for a in daten["auslandsAngebote"].values() if saison_nr(a["saisonId"]) == s and a["status"] in ("angenommen", "vollzogen") and a["mw"]]
    preise.append(["Auslandsgebote angenommen (zum MW)", len(k), "-", 0, median([a["betrag"] / a["mw"] for a in k])])
    aus += ["### Gezahlter Preis", tab(["Weg", "Käufe", "Median zum Richtpreis", "davon mit Richtpreis", "Median zum MW"], preise), ""]

    ws = [w for w in wechsel if w["saison"] == s and w["alt"] > 0]
    reihen = []
    for weg in (("uns", "uns"), ("uns", "Ausland"), ("Ausland", "uns"), ("Ausland", "Ausland")):
        r = [w["neu"] / w["alt"] for w in ws if (ort(w["von"]), ort(w["nach"])) == weg]
        if r:
            reihen.append([f"{weg[0]} → {weg[1]}", len(r), median(r), f"{100*sum(1 for x in r if x >= 1.15)/len(r):.0f} %", f"{100*sum(1 for x in r if x < 1)/len(r):.0f} %"])
    aus += ["### Gehalt neu zu alt beim Wechsel", tab(["Weg", "Wechsel", "Median", "mind. +15 %", "weniger als vorher"], reihen), ""]

    # Kaeufe je Fenster und Liga (Saisonwechsel = der Wechsel VOR dieser Saison)
    reihen = []
    for fen, liga in sorted({(k[1], k[2]) for k in kaeufe if k[0] == s}):
        reihen.append([fen, liga, kaeufe[(s, fen, liga, "von uns")], kaeufe[(s, fen, liga, "vom Ausland")], kaeufe[(s, fen, liga, "vereinslos")]])
    aus += ["### Zugänge je Fenster und Liga", tab(["Fenster", "Liga", "von unseren Teams", "von Auslandsklubs", "Vereinslose"], reihen), ""]

    reihen = []
    for z in snaps:
        for liga, e in sorted((z.get("ziele") or {}).items()):
            g = e["gruende"]
            reihen.append([z["label"], liga, e["klubs"], e["ohne"], g.get("gehalt", 0), g.get("kasse", 0), g.get("kader_voll", 0), g.get("passung", 0), round(e["erlaubt"] / e["klubs"])])
    aus += ["### Auslandsklubs ohne Ziel in unseren Ligen", tab(["Stand", "Liga", "Klubs", "ohne Ziel", "Gehaltsgrenze", "Kasse", "Kader voll", "Passung", "erlaubte Spieler im Schnitt"], reihen), "(Grund je Klub ohne Ziel: Gehaltsgrenze oder Kasse zählen vor Passung. Während der Saison rechnet das Spiel die Einnahmen nach der freien Formel, beim Saisonwechsel nach dem Sponsor-Topf.)", ""]

    # Kader, freie Spieler, Figuren, Stars
    reihen = []
    for z in snaps:
        je_liga = defaultdict(list)
        for t, (kasse, n, liga) in z["teams"].items():
            je_liga[liga].append(n)
        for t, (kasse, n, liga) in z["klubs"].items():
            je_liga[liga].append(n)
        wichtig = z["label"].endswith(("wechsel", "start", "saisonende", "verlaengern", "ende")) or z["label"] in ("nach-draft", "claude-start") or z["spieltag"] in (1, 10, 11, 20)
        if not wichtig:
            continue
        reihen.append([z["label"], z["spieltag"], z["figuren"], z["frei"], z["top100Frei"], min(n for l, n_ in je_liga.items() for n in n_ if l.startswith("liga")), min((n for l, n_ in je_liga.items() for n in n_ if not l.startswith("liga")), default="-"), " ".join(f"{l}:{sum(n)/len(n):.1f}" for l, n in sorted(je_liga.items()))])
    aus += ["### Kader, freie Spieler, Figuren", tab(["Stand", "ST", "Figuren", "frei", "Top-100 frei", "kleinster Kader uns", "kleinster Ausland", "Kader im Schnitt"], reihen), ""]

    klein = defaultdict(list)
    minus = defaultdict(list)
    for z in snaps:
        for t, (kasse, n, liga) in list(z["teams"].items()) + list(z["klubs"].items()):
            if n < 12:
                klein[t].append((z["label"], n))
            if kasse < -0.05:
                minus[t].append((z["label"], kasse))
    aus += [f"Kader unter 12: {len(klein)} Klubs" + ("" if not klein else " (" + "; ".join(f"{t} {v[0][0]}:{min(n for _, n in v)}" for t, v in sorted(klein.items())[:15]) + ")"), ""]
    aus += [f"Kasse unter 0: {len(minus)} Klubs" + ("" if not minus else " (" + "; ".join(f"{t} {v[0][0]}:{min(n for _, n in v)}" for t, v in sorted(minus.items())[:15]) + ")"), ""]
    aus += [f"Figuren immer {FIGUREN}: {'ja' if all(z['figuren'] == FIGUREN and z['figurenEindeutig'] == FIGUREN for z in snaps) else 'NEIN ' + str(sorted({z['figuren'] for z in snaps}))}. Spieler doppelt gebunden: {max(z['doppelt'] for z in snaps)}.", ""]
    topfrei = sorted({(n, w) for z in snaps if z["label"].endswith(("start", "wechsel")) or z["spieltag"] == 11 for n, w, i in z["topFrei"]}, key=lambda x: -x[1])
    aus += [f"Teure Spieler ohne Klub (aus den Top 200): {', '.join(f'{n} {w}' for n, w in topfrei[:10]) or 'keine'}", ""]

    kr = [k for k in daten["kredite"].values() if saison_nr(k["saisonId"]) == s]
    je = Counter((k["team"], "Übergangsfenster" if k["fenster"] is not None else "Saison") for k in kr)
    kassen = [snaps[-1]["teams"][t][0] for t in unsere]
    aus += [f"### Kassen und Kredite", f"Kasse unsere Teams am letzten Stand: Median {median(kassen)}, kleinste {round(min(kassen),1)}. Kredite: {len(kr)} über {round(sum(k['summe'] for k in kr),1)} C. Klubs mit mehr als einem Kredit derselben Art: {sum(1 for n in je.values() if n > 1)} {sorted(t for (t,a),n in je.items() if n > 1)[:10]}", ""]

    vl = [v for v in daten["verletzungen"].values() if saison_nr(v["saisonId"]) == s]
    jt = Counter(v["team"] for v in vl)
    aus += [f"### Verletzungen", f"{len(vl)} bei unseren Teams/Klubs ({len(jt)} betroffen), je Team höchstens {max(jt.values(), default=0)}, Ausfall-Spieltage zusammen {sum(v['ausfall'] for v in vl)}.", ""]

(ordner / "zahlen.md").write_text("\n".join(aus) + "\n")
print(ordner / "zahlen.md")
