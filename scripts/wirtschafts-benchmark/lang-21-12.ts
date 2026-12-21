/**
 * LANGLAUF 30–40 SAISONS (21.12., nur Modell): Kader, Kasse, Notkredite je Liga bei Saison 5/20/40 und Welt-Inflation.
 *
 *   node_modules/.bin/tsx scripts/wirtschafts-benchmark/lang-21-12.ts --v b55-g50-t60,b55-g70-t65 [--seeds 3] [--saisons 40] [--out ordner]
 *
 * Zusatz `-sv<Soll-Kader Vesperia Liga 1 in Zehnteln>/<Liga 2>` (z. B. -sv125/130). Variantenname: b<Boden Lohn unten in %>-g<festes Geld +%>-t<TV Liga 2 in % von Liga 1>[-l<luftAb des Höhe-Reglers, Standard 15>][-w<Wirtschaftsfaktor in %, Standard 100>][-s<Steilheit der Gehaltskurve: Start-Abstand der vier Lohnklassen zu 1 in %, Standard 100>][-z<Senke: Schwelle in % der festen Einnahmen>/<Anteil in %>/<a=Ausbau|l=Liga-Topf>[/<Schwelle2 %>/<Anteil2 %>]][-p<Apron-Linie1 %>/<Linie2 %>[/<Satz1 %>/<Satz2 %>]][-k<Kader-Profil nach Reichtum>][-e<Entwicklungsplätze>][-y<Apron-Anteil der Liga 1 an Liga 2 in %>][-o<Anteil der Senke Ausland → Olympiade in %>][-u<Lohnniveau je Gebiet: Exponent der Einnahmen-Stärke in %, z. B. 35>][-m<Geldkraft OLY/AUR/SOL/BRU/VES in %, Standard 100/170/135/90/75>][-b2<Ausbau-Anteil %>/<Schwelle % der Einnahmen>/<Rendite %>/<Verfall %>][-a<Ausblick: wie stark der Vorstand den Faktor schon im Plan einrechnet, in %>]; Grundlage wie `heute-21-12.ts` (Regeln 21.12.).
 */
import fs from "node:fs";
import path from "node:path";

import { lohnNiveauStart } from "@/lib/contracts/gehaltskurve";
import { fuehreBenchmarkAus, ladeSpielerliste, type Ergebnis, type Parameter } from "./modell";

const arg = (n: string) => {
  const i = process.argv.indexOf(n);
  return i >= 0 ? (process.argv[i + 1] ?? null) : null;
};
const seeds = Number(arg("--seeds") ?? 3);
const SAISONS = Number(arg("--saisons") ?? 40);
const varianten = (arg("--v") ?? "b55-g70-t50").split(",");
const ausgabe = path.resolve(arg("--out") ?? "outputs/wirtschafts-benchmark/lang-21-12");
const roh = ladeSpielerliste();
const KRAFT0 = { OLY: 1, AUR: 1.7, SOL: 1.35, BRU: 0.9, VES: 0.75 };
// Soll-Kader je Gebiet [Liga 1, Liga 2] inkl. Entwicklungsplätze, Mitte von Chris' Bändern (21.12.)
const SOLL_CHRIS = { OLY: [14, 14], AUR: [16.5, 14.5], SOL: [16.5, 14.5], BRU: [12.5, 12.5], VES: [12.5, 12.5] } as Record<"OLY" | "AUR" | "SOL" | "BRU" | "VES", [number, number]>;
// Profil 3 (Chris 21.12., Ziel inkl. 2 Entwicklungsplätze): Aurelien/Solmara L1 16-17, L2 14-15; Olympiade um 14; Brumeval/Vesperia 12-13
const KADER_PROFILE: Record<number, Partial<Record<"OLY" | "AUR" | "SOL" | "BRU" | "VES", [number, number]>>> = {
  1: { AUR: [1.5, 0], SOL: [1, 0], OLY: [0.5, 0.5], BRU: [-1.5, -1], VES: [-2.5, -2] },
  3: { AUR: [1.5, 0], SOL: [1.5, 0], OLY: [-1.5, -0.5], BRU: [-2.5, -1.5], VES: [-3.5, -2.5] },
  4: { AUR: [1.5, -0.7], SOL: [1.5, -0.7], OLY: [-1.5, -0.9], BRU: [-2.5, -1.5], VES: [-3.5, -2.5] },
  5: { AUR: [1, -1.2], SOL: [1, -1.2], OLY: [-2.5, -1.9], BRU: [-3.5, -2.5], VES: [-4.5, -3.5] },
  6: { AUR: [1.2, -0.9], SOL: [1.2, -0.9], OLY: [-2, -1.4], BRU: [-3, -2], VES: [-3.5, -2.5] },
  2: { AUR: [2.5, 0.5], SOL: [2, 0.5], OLY: [0.5, 0.5], BRU: [-2.5, -2], VES: [-3.5, -3] },
};
const mean = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);
const f = (x: number, d = 1) => (Number.isFinite(x) ? x.toFixed(d) : "–");
const pct = (x: number) => (Number.isFinite(x) ? `${(100 * x).toFixed(0)} %` : "–");

function parameter(id: string): Partial<Parameter> {
  const m = /^b(\d+)-g(\d+)-t(\d+)(?:-l(\d+))?(?:-w(\d+))?(?:-a(\d+))?(?:-s(\d+))?(?:-z(\d+)\/(\d+)\/([al])(?:\/(\d+)\/(\d+))?)?(?:-p(\d+)\/(\d+)(?:\/(\d+)\/(\d+))?)?(?:-k(\d+))?(?:-e(\d))?(?:-y(\d+))?(?:-o(\d+))?(?:-u(\d+))?(?:-m(\d+)\/(\d+)\/(\d+)\/(\d+)\/(\d+))?(?:-b2(\d+)\/(\d+)\/(\d+)\/(\d+))?(?:-r(\d+)\/(\d+)(?:\/(\d+)(?:\/(\d+)(?:\/(\d+))?)?)?)?(?:-gb(\d+)\/(\d+)\/(\d+)\/(\d+)\/(\d+)\/(\d+)\/(\d+)\/(\d+))?(?:-sv(\d+)\/(\d+))?$/.exec(id);
  if (!m) throw new Error(`Variante ${id}?`);
  const boden = Number(m[1]) / 100;
  const geld = 1 + Number(m[2]) / 100;
  const t2 = Number(m[3]) / 100;
  const luftAb = m[4] ? Number(m[4]) : 15;
  const wf = m[5] ? Number(m[5]) / 100 : 1;
  const steil = m[7] ? Number(m[7]) / 100 : 1;
  const ausblick = m[6] ? Number(m[6]) / 100 : undefined;
  const KRAFT = m[22] ? { OLY: Number(m[22]) / 100, AUR: Number(m[23]) / 100, SOL: Number(m[24]) / 100, BRU: Number(m[25]) / 100, VES: Number(m[26]) / 100 } : KRAFT0;
  const geb = m[27] ? { ausbau: Number(m[27]) / 100, ausbauSchwelle: Number(m[28]) / 100, anlagenRendite: Number(m[29]) / 100, anlagenVerfall: Number(m[30]) / 100 } : undefined;
  // Lohnregler je Gebiet: -r<Feder in %>/<ab Saison>; Feder 0 = frei
  const reglerJeGebiet = m[31] ? { feder: Number(m[31]) / 100, ab: Number(m[32]), ...(m[33] ? { zone: Number(m[33]) / 100, soll: m[44] ? { ...SOLL_CHRIS, VES: [Number(m[44]) / 10, Number(m[45]) / 10] as [number, number] } : SOLL_CHRIS, ...(m[34] ? { kasseAb: Number(m[34]) / 100 } : {}), ...(m[35] ? { ausbauAb: Number(m[35]) / 1000 } : {}) } : {}) } : undefined;
  // Gebäude-Arten: -gb<Fanshop %>/<Rendite ‰>/<Marketing %>/<Rendite ‰>/<Stadion %>/<Rendite ‰>/<Kapazität % der Einnahmen>/<Fan-Exponent in %>
  const gebaeudeArten = m[36]
    ? { fanshop: { anteil: Number(m[36]) / 100, rendite: Number(m[37]) / 1000 }, marketing: { anteil: Number(m[38]) / 100, rendite: Number(m[39]) / 1000 }, stadion: { anteil: Number(m[40]) / 100, rendite: Number(m[41]) / 1000, kap: Number(m[42]) / 100, fanExp: Number(m[43]) / 100 } }
    : undefined;
  const gebietLohn = m[21] ? Number(m[21]) / 100 : 0;
  const apronL2 = m[19] ? Number(m[19]) / 100 : 0;
  const olyAnteil = m[20] ? Number(m[20]) / 100 : 0;
  const senke = m[8] ? { schwelle: Number(m[8]) / 100, anteil: Number(m[9]) / 100, ziel: m[10] === "l" ? ("liga" as const) : ("ausbau" as const), ...(m[11] ? { schwelle2: Number(m[11]) / 100, anteil2: Number(m[12]) / 100 } : {}), ...(olyAnteil ? { olyAnteil } : {}) } : undefined;
  // Apron anziehen: -p<Linie1 %>/<Linie2 %>[/<Satz1 %>/<Satz2 %>] (Standard 100/115, Sätze 80/160)
  const apronLinien: [number, number] | undefined = m[13] ? [Number(m[13]) / 100, Number(m[14]) / 100] : undefined;
  const apronSaetze: [number, number] | undefined = m[15] ? [Number(m[15]) / 100, Number(m[16]) / 100] : undefined;
  // Kader-Profil -k<n>: 1 = Chris 21.12. (stärkste und zweitstärkste Gebiete voller, schwache sparsamer), Zahlen = Verschiebung des normalen Kaderziels je Gebiet [Liga 1, Liga 2]
  const profil = m[17] ? KADER_PROFILE[Number(m[17])] : undefined;
  const ep = m[18] ? Number(m[18]) : 0;
  return {
    saisons: SAISONS,
    klubDaten: true,
    ...(apronLinien ? { apronLinien } : {}),
    ...(apronL2 ? { apronL2Anteil: apronL2 } : {}),
    ...(geb ?? {}),
    ...(gebietLohn ? { gebietLohn } : {}),
    ...(gebaeudeArten ? { gebaeudeArten } : {}),
    ...(reglerJeGebiet ? { reglerJeGebiet } : {}),
    ...(apronSaetze ? { apronSaetze } : {}),
    ...(profil ? { zielVerschiebung: profil } : {}),
    ...(ep ? { entw: { plaetze: ep, maxAlter: 23, lust: 0.8, minLuecke: 8, budgetAnteil: 1, apron: "ohne" as const, einsatz: "bank" as const } } : {}),
    ...(ausblick !== undefined ? { ausblick } : {}),
    weltfaktor: Array.from({ length: SAISONS + 2 }, () => wf).join(","),
    geldkraft: KRAFT,
    sponsor: null,
    sponsorAusland: null,
    ligageld: { tv1: 48 * geld, tv2Anteil: t2, sockel: 0.5, spreiz: 1, eigen: 0, sicht2: 0.5, fallschirm: [0, 0], abKlausel: 0, aufKlausel: 0, abWeg: 0, aufPraemie: 0, kraft: KRAFT, wertung: [5, 4, 3, 2, 1], eigenFest: 18 * geld, puffer: [16, 12], ohneKraftEigen: true },
    aufAb: { anzahl: 3, rauschen: 0.07, rufRang: 0.25, rufWechsel: 8 },
    gehaltsMarkt: "markt",
    lohnKlassen: { schritt: 0.04, oben: 0.08, unten: -0.08, feder: 0.04, start: lohnNiveauStart().map((x) => 1 + (x - 1) * steil) as unknown as [number, number, number, number], medianLast: true, hoehe: { schritt: 0.03, schwelle: 0.05, signal: profil || ep ? "kaderZiel" : "kader", luftAb, ...(profil || ep ? { notWacht: [0.1, 0.2] as [number, number] } : {}) } },
    lohnIndexStart: 1,
    lohnUnten: boden,
    rahmen: { quote: 1, sperre: 1.1, max: 1.5, anteile: [0.5, 0.33, 0.15], aufsteiger: 0.5, draft: 1 },
    startKasse: [52, 29],
    draftSterne: { fuell: 2.6, skew: 1 },
    ruecklageFaktor: 0.75,
    tbAnteil: 0.9,
    lohnKonjunktur: 1,
    zbKonjunktur: true,
    ...(senke ? { senke } : {}),
  };
}

const LIGEN10: Array<[string, string, 1 | 2]> = [["OLY", "Olympiade", 1], ["OLY", "Olympiade", 2], ["AUR", "Aurelien", 1], ["AUR", "Aurelien", 2], ["SOL", "Solmara", 1], ["SOL", "Solmara", 2], ["BRU", "Brumeval", 1], ["BRU", "Brumeval", 2], ["VES", "Vesperia", 1], ["VES", "Vesperia", 2]];
const PUNKTE = [5, 10, 20, 30, 40].filter((s) => s <= SAISONS);
// Fenster: Mittel über 3 Saisons um den Punkt, glättet das Rauschen
const fenster = (s: number) => [s - 1, s, s + 1].filter((x) => x >= 1 && x <= SAISONS);

function auswerten(laeufe: Ergebnis[]) {
  const liga: Record<string, Record<number, Record<string, number[]>>> = {};
  const welt: Record<number, Record<string, number[]>> = {};
  const add = (o: Record<string, number[]>, n: string, x: number) => {
    if (Number.isFinite(x)) (o[n] ??= []).push(x);
  };
  for (const e of laeufe) {
    for (const z of e.aufAbLog!) {
      const id = `${z.kont}${z.stufe}`;
      const o = ((liga[id] ??= {})[z.saison] ??= {});
      add(o, "stars", z.stars);
      add(o, "quote", z.gehaltsbudget / z.feste);
      add(o, "kredit", z.kredit ? 1 : 0);
    }
    for (const w of e.zeilen) {
      // Kader und Kasse je Klub am Saisonende nach dem Fenster (inkl. Entwicklungsplätze)
      for (const k of w.klubs ?? []) {
        const o = ((liga[k.liga.replace("-", "")] ??= {})[w.saison] ??= {});
        add(o, "kader", k.kader);
        add(o, "kasse", k.kasse);
        add(o, "unter12", k.kader < 12 ? 1 : 0);
        add(o, "minus", k.kasse < 0 ? 1 : 0);
        add(o, "ab16", k.kader >= 16 ? 1 : 0);
      }
      {
        const o2 = (welt[w.saison] ??= {});
        const t6 = (kont: string) => mean((w.klubs ?? []).filter((k) => k.liga === `${kont}-1`).map((k) => k.t6));
        for (const kont of ["OLY", "AUR", "SOL", "BRU", "VES"]) add(o2, `st_${kont}`, t6(kont) / t6("OLY"));
        const t6L = (kont: string, st: number) => mean((w.klubs ?? []).filter((k) => k.liga === `${kont}-${st}`).map((k) => k.t6));
        for (const kont of ["OLY", "AUR", "SOL", "BRU", "VES"]) for (const st of [1, 2]) add(o2, `sl_${kont}${st}`, t6L(kont, st) / t6L("OLY", st));
        add(o2, "olyRang", 1 + ["AUR", "SOL", "BRU", "VES"].filter((kont) => t6(kont) > t6("OLY")).length);
      }
      const o = (welt[w.saison] ??= {});
      add(o, "gehaltInfl", w.gehaltInflation);
      add(o, "mwInfl", w.mwInflation);
      add(o, "gehaltMittel", w.gehaltMittel);
      add(o, "mwMittel", w.mwMittel);
      add(o, "lohnIndex", w.lohnIndex);
      for (const kont of ["OLY", "AUR", "SOL", "BRU", "VES"]) add(o, `aq_${kont}`, w.gebietAusbauQ?.[kont] ?? NaN);
      for (const kont of ["OLY", "AUR", "SOL", "BRU", "VES"]) add(o, `kq_${kont}`, w.gebietKasseQ?.[kont] ?? NaN);
      for (const kont of ["OLY", "AUR", "SOL", "BRU", "VES"]) add(o, `niv_${kont}`, (w.gebietNiveau?.[kont] ?? 1) * w.lohnIndex);
      add(o, "kasseSumme", w.kasseSumme);
      add(o, "gebEin", w.gebaeude ?? 0);
      add(o, "gebBestand", w.gebaeudeBestand ?? 0);
      add(o, "einnSumme", Object.values(w.ligen).reduce((a, l) => a + l.einnahmen * 20, 0));
      add(o, "gini", w.kasseGini);
      for (const [lid, l] of Object.entries(w.ligen)) add(o, `max_${lid.endsWith("-2") ? 2 : 1}`, l.kasseMax / Math.max(1, l.kasseMedian));
      add(o, "pleiten", w.pleiten);
      add(o, "kaderMittel", w.kaderMittel);
      add(o, "top100", w.top100Mw);
      add(o, "pool", w.pool);
      add(o, "wechselKlubs", w.wechsel.unterKlubs);
      add(o, "wechselPool", w.wechsel.ausPool);
      add(o, "wechselGesamt", w.wechsel.gesamt);
      add(o, "gvAnteil", w.gewinnVerk.bekannt ? w.gewinnVerk.mitGewinn / w.gewinnVerk.bekannt : NaN);
      add(o, "gvBekannt", w.gewinnVerk.bekannt);
      add(o, "gvSumme", w.gewinnVerk.gewinnSumme);
      const vj = w.vereinsJahre.klassen;
      const vn = vj.reduce((a, b) => a + b, 0) || 1;
      vj.forEach((x, i) => add(o, `vj${i}`, x / vn));
      add(o, "vjMittel", w.vereinsJahre.mittel);
      add(o, "schwachFrei", w.schwach.alle ? w.schwach.frei / w.schwach.alle : NaN);
      add(o, "schwachFrei15", w.schwach.alle15 ? w.schwach.frei15 / w.schwach.alle15 : NaN);
      add(o, "schwachN", w.schwach.frei);
    }
  }
  const L = (id: string, s: number, n: string) => mean(fenster(s).flatMap((x) => liga[id]?.[x]?.[n] ?? []));
  const W = (s: number, n: string) => mean(fenster(s).flatMap((x) => welt[x]?.[n] ?? []));
  return { L, W, liga, welt };
}

const md: string[] = [`# Langlauf ${SAISONS} Saisons, ${seeds} Saatstämme (Mittel über je 3 Saisons um den Punkt)`, ""];
const json: Record<string, unknown> = {};
for (const id of varianten) {
  const t0 = Date.now();
  const laeufe = Array.from({ length: seeds }, (_, i) => fuehreBenchmarkAus({ seed: 1 + i, ...parameter(id) }, roh));
  const { L, W } = auswerten(laeufe);
  console.error(`${id}: ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  md.push(`## ${id}`, "", "Kader (inkl. Entwicklungsplätze) / Kasse je Klub / Stärke (Top-6, Liga ÷ Olympiade derselben Stufe) / Teams unter 12 / Notkredit-Anteil / Gehalt in % der festen Einnahmen", "", `| Liga | ${PUNKTE.map((s) => `Saison ${s}`).join(" | ")} |`, `| --- | ${PUNKTE.map(() => "---").join(" | ")} |`);
  const j: Record<string, unknown> = {};
  for (const [k, name, st] of LIGEN10) {
    const lid = `${k}${st}`;
    md.push(`| ${name} ${st} | ${PUNKTE.map((s) => `${f(L(lid, s, "kader"))} / ${f(L(lid, s, "kasse"), 0)} / ${f(W(s, `sl_${lid}`), 2)} / ${pct(L(lid, s, "unter12"))} / ${pct(L(lid, s, "kredit"))} / ${pct(L(lid, s, "quote"))}`).join(" | ")} |`);
    j[lid] = Object.fromEntries(PUNKTE.map((s) => [s, { kader: L(lid, s, "kader"), kasse: L(lid, s, "kasse"), kredit: L(lid, s, "kredit"), unter12: L(lid, s, "unter12"), quote: L(lid, s, "quote"), stars: L(lid, s, "stars") }]));
  }
  const ligen1 = LIGEN10.filter((x) => x[2] === 1).map((x) => `${x[0]}1`);
  const ligen2 = LIGEN10.filter((x) => x[2] === 2).map((x) => `${x[0]}2`);
  const mit = (ids: string[], s: number, n: string) => mean(ids.map((i) => L(i, s, n)));
  md.push("", `| Schnitt | ${PUNKTE.map((s) => `Saison ${s}`).join(" | ")} |`, `| --- | ${PUNKTE.map(() => "---").join(" | ")} |`);
  md.push(`| Kader alle 10 Ligen | ${PUNKTE.map((s) => f(mit([...ligen1, ...ligen2], s, "kader"))).join(" | ")} |`);
  md.push(`| Kader Liga 1 / Liga 2 | ${PUNKTE.map((s) => `${f(mit(ligen1, s, "kader"))} / ${f(mit(ligen2, s, "kader"))}`).join(" | ")} |`);
  md.push(`| Ligen mit Kader ≥ 14 / ≥ 12 | ${PUNKTE.map((s) => `${[...ligen1, ...ligen2].filter((i) => L(i, s, "kader") >= 14).length} / ${[...ligen1, ...ligen2].filter((i) => L(i, s, "kader") >= 12).length}`).join(" | ")} |`);
  md.push(`| Kasse je Team Liga 1 / Liga 2 | ${PUNKTE.map((s) => `${f(mit(ligen1, s, "kasse"), 0)} / ${f(mit(ligen2, s, "kasse"), 0)}`).join(" | ")} |`);
  md.push(`| Teams im Minus (Kasse < 0), alle | ${PUNKTE.map((s) => pct(mit([...ligen1, ...ligen2], s, "minus"))).join(" | ")} |`);
  md.push(`| Welt: Ø Gehalt je Spieler | ${PUNKTE.map((s) => f(W(s, "gehaltMittel"), 2)).join(" | ")} |`);
  md.push(`| Welt: Ø Marktwert je Spieler | ${PUNKTE.map((s) => f(W(s, "mwMittel"), 1)).join(" | ")} |`);
  md.push(`| Welt: Gehalts-Inflation je Saison | ${PUNKTE.map((s) => pct(W(s, "gehaltInfl"))).join(" | ")} |`);
  md.push(`| Welt: MW-Inflation je Saison | ${PUNKTE.map((s) => pct(W(s, "mwInfl"))).join(" | ")} |`);
  md.push(`| Lohnniveau je Gebiet (OLY / AUR / SOL / BRU / VES) | ${PUNKTE.map((s) => ["OLY", "AUR", "SOL", "BRU", "VES"].map((k) => f(W(s, `niv_${k}`), 2)).join(" / ")).join(" | ")} |`);
  md.push(`| Kasse ÷ feste Einnahmen je Gebiet (OLY / AUR / SOL / BRU / VES) | ${PUNKTE.map((s) => ["OLY", "AUR", "SOL", "BRU", "VES"].map((k) => f(W(s, `kq_${k}`), 2)).join(" / ")).join(" | ")} |`);
  md.push(`| Gebäude-Zufluss je Saison in % der Einnahmen je Gebiet (OLY / AUR / SOL / BRU / VES) | ${PUNKTE.map((s) => ["OLY", "AUR", "SOL", "BRU", "VES"].map((k) => pct(W(s, `aq_${k}`))).join(" / ")).join(" | ")} |`);
  md.push(`| Welt: Lohnhöhe (Regler) | ${PUNKTE.map((s) => f(W(s, "lohnIndex"), 2)).join(" | ")} |`);
  md.push(`| Welt: Ungleichheit der Kassen (Gini) | ${PUNKTE.map((s) => f(W(s, "gini"), 2)).join(" | ")} |`);
  md.push(`| Reichster Klub ÷ Median der Liga (Liga 1 / Liga 2) | ${PUNKTE.map((s) => `${f(W(s, "max_1"), 1)} / ${f(W(s, "max_2"), 1)}`).join(" | ")} |`);
  md.push(`| Stärke je Gebiet Liga 1 ÷ Olympiade (AUR / SOL / BRU / VES) | ${PUNKTE.map((s) => ["AUR", "SOL", "BRU", "VES"].map((k) => f(W(s, `st_${k}`), 2)).join(" / ")).join(" | ")} |`);
  md.push(`| Stärke-Rang der Olympiade (1 = stärkstes von 5 Gebieten) | ${PUNKTE.map((s) => f(W(s, "olyRang"), 1)).join(" | ")} |`);
  md.push(`| Gebäude: Bestand / Rendite je Saison / Anteil an Einnahmen | ${PUNKTE.map((s) => `${f(W(s, "gebBestand"), 0)} / ${f(W(s, "gebEin"), 0)} / ${pct(W(s, "gebEin") / W(s, "einnSumme"))}`).join(" | ")} |`);
  md.push(`| Welt: Kasse gesamt | ${PUNKTE.map((s) => f(W(s, "kasseSumme"), 0)).join(" | ")} |`);
  md.push(`| Wechsel zwischen Klubs je Saison (alle 200 Klubs) / aus dem Pool | ${PUNKTE.map((s) => `${f(W(s, "wechselKlubs"), 0)} / ${f(W(s, "wechselPool"), 0)}`).join(" | ")} |`);
  md.push(`| Verkäufe mit Gewinn: Anteil der Verkäufe mit bekanntem Einkaufspreis / deren Zahl / Gewinnsumme | ${PUNKTE.map((s) => `${pct(W(s, "gvAnteil"))} / ${f(W(s, "gvBekannt"), 0)} / ${f(W(s, "gvSumme"), 0)}`).join(" | ")} |`);
  md.push(`| Vereinsjahre: Anteil der Spieler mit 1 / 2 / 3–4 / 5–9 / 10+ Jahren im Klub | ${PUNKTE.map((s) => [0, 1, 2, 3, 4].map((i) => pct(W(s, `vj${i}`))).join(" / ")).join(" | ")} |`);
  md.push(`| Vereinsjahre Mittel | ${PUNKTE.map((s) => f(W(s, "vjMittel"), 1)).join(" | ")} |`);
  md.push(`| Schwache Spieler (MW < 20 / < 15) ohne Klub: Anteil / Zahl | ${PUNKTE.map((s) => `${pct(W(s, "schwachFrei"))} / ${pct(W(s, "schwachFrei15"))} / ${f(W(s, "schwachN"), 0)}`).join(" | ")} |`);
  md.push(`| Welt: Pleiten je Saison | ${PUNKTE.map((s) => f(W(s, "pleiten"), 1)).join(" | ")} |`, "");
  j.welt = Object.fromEntries(PUNKTE.map((s) => [s, { gehaltInfl: W(s, "gehaltInfl"), mwInfl: W(s, "mwInfl"), gehaltMittel: W(s, "gehaltMittel"), mwMittel: W(s, "mwMittel"), lohnIndex: W(s, "lohnIndex"), kasseSumme: W(s, "kasseSumme"), pleiten: W(s, "pleiten") }]));
  json[id] = j;
}
fs.mkdirSync(ausgabe, { recursive: true });
fs.writeFileSync(path.join(ausgabe, "tabellen.md"), md.join("\n") + "\n");
fs.writeFileSync(path.join(ausgabe, "kennzahlen.json"), JSON.stringify(json, null, 1));
console.log(md.join("\n"));
