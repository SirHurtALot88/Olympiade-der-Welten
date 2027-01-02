/**
 * SCHNELL-WERTUNG DER AUSLANDSKLUBS (T4, 20.12., Stempel `schattenWertung`, Doku `docs/regeln/schatten-welt.md` Abschnitt "Schnell-Wertung").
 *
 * Chris 20.12.: „Die Schattenligen haben ja auch eine Saison 1: sie spielen die 20 Disziplinen durch, holen ihre Punkte, simuliert und nicht in der Arena.“
 * Dieser Kern rechnet EINEN Spieltag fuer alle 160 Klubs, nur mit Zahlen:
 *  - Paarungen: derselbe Rundenplan wie bei unseren Ligen (`buildSeasonFixtureSchedule`, je Kontinent zwei Ligen zu 20), beide Disziplinen des Spieltags gegen denselben Gegner.
 *  - Aufstellung: je Disziplin die besten Spieler nach Eignung, ein Spieler spielt je Spieltag nur eine der beiden Disziplinen (groessere Disziplin zuerst).
 *  - Leistung: Eignung x (1 + Streuung x z); Teamwert = Summe der Einsatzplaetze. Wer mehr hat, siegt; Siegpunkte wie bei uns (3 bei 5 oder 6 Plaetzen, sonst 2; Remis 1).
 *  - PP je Spieler auf UNSERER Skala: dieselbe Kurve wie die echte Buchung (Median-Einsatz unserer Liga 1,1, oberes Zehntel ab 4,2, Maximum 5), die Anker ziehen wir
 *    aus den Einsatzplaetzen unserer eigenen Teams (`referenzUnsererLiga`), nicht aus den Auslandsklubs: ein schwacher Kontinent hat also auch niedrigere PP.
 * Keine Form, keine Moral, kein Zufall ausser Tagesleistung und (Stempel `auslandsVerletzungen`) Verletzung (deterministisch aus Saison, Spieltag, Klub, Disziplin).
 * Rein: liest nie den Spielstand, der Aufrufer reicht Eignung, Paarungen und Anker herein.
 */
import { INJURY_PERFORMANCE_MULTIPLIER } from "@/lib/fatigue/fatigue-calibration";
import { saatAus, zufall } from "./schatten-kern";
import { auslandsAusfaelle, auslandsVerletzungsRisiko, wuerfleAuslandsEinsatz } from "./schatten-verletzungen";
import { wuerfleTrainingsVerletzung } from "@/lib/verletzung/alters-training-risiko";
import {
  WERTUNG_MASS,
  WERTUNG_PP_MAX,
  WERTUNG_PP_ZIEL_P50,
  WERTUNG_PP_ZIEL_P90,
  WERTUNG_REFERENZ_ZIEHUNGEN,
  WERTUNG_STREUUNG,
  WERTUNG_VERHAELTNIS_MAX, AUSLAND_AUSHILFE_STAERKE } from "./schatten-parameter";
import type { SchattenTeam, SchattenTeamStamm, SchattenVerletzung, SchattenWeltDaten, SchattenWertungDaten } from "./schatten-typen";

/** Eine Disziplin des Spieltags: Kennung, Einsatzplaetze, Punkte fuer einen Sieg (2 oder 3, aus `siegPunkteFuer`). */
export type WertungDisziplin = { id: string; slots: number; siegPunkte: number };

export type WertungPlan = { spieltag: number; disziplinen: WertungDisziplin[] };

/** Anker der PP-Kurve einer Disziplin und Feldgroesse: Median (p50) und p90 der Tagesleistung der Einsatzplaetze unserer Liga. */
export type PpAnker = { p50: number; p90: number };

/** Paarung zweier Klub-Kennungen (`data/source/schatten-teams.json`) eines Spieltags. */
export type WertungPaarung = { a: string; b: string };

export type WertungEingabe = {
  welt: SchattenWeltDaten;
  stamm: readonly SchattenTeamStamm[];
  /** AUF-/ABSTIEG: Stamm mit den Ligen der VORSAISON (gleiche Reihenfolge), fuer deren Abschlussplaetze; ohne Angabe `stamm`. */
  stammVorsaison?: readonly SchattenTeamStamm[];
  saison: number;
  plan: WertungPlan;
  /** Eignung eines Spielers in einer Disziplin (0 bis 100); unbekannt = 0. */
  eignung: (spielerId: string, disziplinId: string) => number;
  /** PP-Anker je Disziplin; `null` = nicht kalibrierbar (dann bekommen die Einsaetze 0 PP). */
  anker: (disziplin: WertungDisziplin) => PpAnker | null;
  /** Paarungen dieses Spieltags je Liga (Schluessel `<Kontinent>-<Liga>`, z. B. "AUR-1"). */
  paarungen: ReadonlyMap<string, readonly WertungPaarung[]>;
  seed: string;
  /** Fuer diese Spieler werden die PP zusaetzlich je Disziplin mitgeschrieben (Spieler-Tipp); aendert keine Wertung. */
  merken?: ReadonlySet<string>;
  /** Verletzungen (Stempel `auslandsVerletzungen`): Zahl der Spieltage der Saison; fehlt = niemand verletzt sich. */
  verletzungen?: {
    spieltage: number;
    /** Gesundheit und Alter fuer die echten Verletzungen (Stempel `verletzungsFolgen`); fehlt = nur Ausdauerverletzungen. */
    echte?: (spielerId: string) => { health: number | null | undefined; alter: number | null; katalog?: "alt" | "neu"; trainingsFaktor?: number };
    /** Stempel `altersRisiko`: Chance auf eine Trainingsverletzung an diesem Spieltag (auch ohne Einsatz). */
    trainingsRisiko?: (spielerId: string) => number;
  };
};

export function leereWertung(saison: number, klubs: number): SchattenWertungDaten {
  return { version: 1, saison, bisSpieltag: 0, tabelle: Array.from({ length: klubs }, () => [0, 0, 0, 0, 0, 0]), duelle: [], spieler: [] };
}

/** Standard-Normalverteilung aus zwei Gleichverteilten (Box-Muller). */
function normal(rng: () => number): number {
  const u = Math.max(1e-9, rng());
  const v = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

/** Tagesleistung eines Einsatzplatzes: Eignung mit relativer Streuung, nie unter 5 % der Eignung. */
export function tagesLeistung(eignung: number, rng: () => number): number {
  return Math.max(0, eignung * Math.max(0.05, 1 + WERTUNG_STREUUNG * normal(rng)));
}

/**
 * PP aus Leistung auf unserer Skala: `PP = 5 x (L / L0) ^ gamma`, gedeckelt bei 5, auf zwei Stellen. gamma und L0 folgen aus zwei Punkten der Verteilung unserer Liga:
 * der Median der Leistung ergibt `WERTUNG_PP_ZIEL_P50`, das p90 ergibt `WERTUNG_PP_ZIEL_P90` (siehe `schatten-parameter.ts`). Wie bei der echten Kurve ist die Form eine Potenz.
 */
export function ppAusLeistung(leistung: number, anker: PpAnker | null): number {
  if (!anker || !(anker.p50 > 0) || !(anker.p90 > anker.p50) || !(leistung > 0)) return 0;
  const gamma = Math.log(WERTUNG_PP_ZIEL_P90 / WERTUNG_PP_ZIEL_P50) / Math.log(anker.p90 / anker.p50);
  const l0 = anker.p50 * Math.pow(WERTUNG_PP_MAX / WERTUNG_PP_ZIEL_P50, 1 / gamma);
  const pp = WERTUNG_PP_MAX * Math.pow(leistung / l0, gamma);
  return Math.round(Math.min(WERTUNG_PP_MAX, pp) * 100) / 100;
}

/**
 * Anker unserer Liga fuer die Disziplinen eines Spieltags: unsere Teams stellen sich mit DERSELBEN Aufstellung auf wie die Auslandsklubs (`stelleAuf`, ein Spieler nur in
 * einer der beiden Disziplinen), die Tagesleistung wird mehrfach gezogen, Median und p90 je Disziplin. Deterministisch aus `seed`. Zu wenig Daten (unter 20 Ziehungen) = `null`.
 */
export function referenzUnsererLiga(
  teams: ReadonlyArray<readonly string[]>,
  disziplinen: readonly WertungDisziplin[],
  eignung: WertungEingabe["eignung"],
  seed: string,
): Array<PpAnker | null> {
  const leistungen: number[][] = disziplinen.map(() => []);
  for (let r = 0; r < WERTUNG_REFERENZ_ZIEHUNGEN; r += 1) {
    teams.forEach((ids, t) => {
      const team = { id: `u${t}`, k: "AUR", liga: 1, kasse: 0, spieler: ids.map((p) => ({ p, g: 0, e: 0 })) } as SchattenTeam;
      const aufstellung = stelleAuf(team, disziplinen, eignung, (di) => zufall(saatAus(`${seed}:anker:${r}:${t}:${di}`)));
      aufstellung.forEach((liste, di) => {
        for (const e of liste) leistungen[di]!.push(e.leistung);
      });
    });
  }
  return leistungen.map((l) => {
    if (l.length < 20) return null;
    l.sort((a, b) => a - b);
    return { p50: l[Math.floor(l.length * 0.5)]!, p90: l[Math.min(l.length - 1, Math.floor(l.length * 0.9))]! };
  });
}

/** Rang je Klub in der eigenen Liga aus einer Tabelle: Punkte, Verhaeltnis, dann Reihenfolge im Stamm. 1 = Meister; Index = Position in `stamm`. */
export function plaetzeAusTabelle(tabelle: readonly number[][], stamm: readonly SchattenTeamStamm[]): number[] {
  const platz = new Array<number>(stamm.length).fill(0);
  const gruppen = new Map<string, number[]>();
  stamm.forEach((s, i) => {
    const k = `${s.kontinent}-${s.ligaStufe}`;
    const g = gruppen.get(k) ?? [];
    g.push(i);
    gruppen.set(k, g);
  });
  for (const indizes of gruppen.values()) {
    const geordnet = [...indizes].sort((x, y) => (tabelle[y]?.[0] ?? 0) - (tabelle[x]?.[0] ?? 0) || (tabelle[y]?.[5] ?? 0) - (tabelle[x]?.[5] ?? 0) || x - y);
    geordnet.forEach((idx, pos) => {
      platz[idx] = pos + 1;
    });
  }
  return platz;
}

type Einsatz = { spieler: string; leistung: number };

/**
 * Aufstellung eines Klubs fuer die beiden Disziplinen des Spieltags (groessere zuerst), ein Spieler nur einmal. Ergebnis in der Reihenfolge von `plan.disziplinen`.
 * Plaetze, die wegen Verletzter (`ausfaelle`) leer blieben, fuellt eine Aushilfe (`spieler: ""`, halbe mittlere Klub-Eignung, kein PP), damit kein kleiner Kader handlungsunfaehig wird.
 */
export function stelleAuf(
  team: SchattenTeam,
  disziplinen: readonly WertungDisziplin[],
  eignung: WertungEingabe["eignung"],
  rngVon: (disziplinIndex: number) => () => number,
  ausfaelle?: ReadonlySet<string>,
): Einsatz[][] {
  const reihenfolge = disziplinen.map((d, i) => ({ d, i })).sort((x, y) => y.d.slots - x.d.slots || x.i - y.i);
  const vergeben = new Set<string>(ausfaelle);
  const ergebnis: Einsatz[][] = disziplinen.map(() => []);
  let aushilfen = ausfaelle?.size ? team.spieler.filter((v) => ausfaelle.has(v.p)).length : 0;
  for (const { d, i } of reihenfolge) {
    const rng = rngVon(i);
    const frei = team.spieler
      .filter((v) => !vergeben.has(v.p))
      .map((v) => ({ p: v.p, e: eignung(v.p, d.id) }))
      .sort((x, y) => y.e - x.e || (x.p < y.p ? -1 : 1))
      .slice(0, d.slots);
    for (const f of frei) {
      vergeben.add(f.p);
      ergebnis[i]!.push({ spieler: f.p, leistung: tagesLeistung(f.e, rng) });
    }
    if (aushilfen > 0 && ergebnis[i]!.length < d.slots) {
      const mittel = team.spieler.reduce((s, v) => s + eignung(v.p, d.id), 0) / Math.max(1, team.spieler.length);
      while (aushilfen > 0 && ergebnis[i]!.length < d.slots) {
        ergebnis[i]!.push({ spieler: "", leistung: tagesLeistung(mittel * AUSLAND_AUSHILFE_STAERKE, rng) });
        aushilfen -= 1;
      }
    }
  }
  return ergebnis;
}

/** Verhaeltnis aus Sicht von A: gerundet auf ganze Zahlen, hoechstens +-10. */
export function verhaeltnisVon(a: number, b: number): number {
  const mittel = (a + b) / 2;
  if (!(mittel > 0)) return 0;
  const v = Math.round((WERTUNG_MASS * (a - b)) / mittel);
  return Math.max(-WERTUNG_VERHAELTNIS_MAX, Math.min(WERTUNG_VERHAELTNIS_MAX, v)) || 0;
}

/**
 * Rechnet EINEN Spieltag fuer die ganze Welt und gibt die Welt mit fortgeschriebener `wertung` zurueck. Idempotent (gleicher oder frueherer Spieltag der Saison: dieselbe
 * Welt); eine neue Saison beginnt eine neue Tabelle, die alte bleibt als `vorsaison` (nur Plaetze).
 */
export function rechneSchattenSpieltag(input: WertungEingabe): SchattenWeltDaten {
  const { welt, stamm, saison, plan } = input;
  let wertung = welt.wertung;
  if (wertung && wertung.saison === saison && wertung.bisSpieltag >= plan.spieltag) return welt;
  if (!wertung || wertung.saison !== saison) {
    const alt = wertung;
    wertung = leereWertung(saison, stamm.length);
    if (alt && alt.bisSpieltag > 0) {
      const platz = plaetzeAusTabelle(alt.tabelle, input.stammVorsaison ?? stamm);
      wertung.vorsaison = { saison: alt.saison, platz };
      // Mehrjahreswertung des Ligagelds: die abgeschlossene Saison kommt vorne in die Historie (hoechstens fuenf), nie doppelt.
      wertung.platzHistorie = [{ saison: alt.saison, platz }, ...(alt.platzHistorie ?? []).filter((h) => h.saison !== alt.saison)].slice(0, 5);
    } else {
      if (alt?.vorsaison) wertung.vorsaison = alt.vorsaison;
      if (alt?.platzHistorie) wertung.platzHistorie = alt.platzHistorie;
    }
  }
  const indexVon = new Map(stamm.map((s, i) => [s.id, i] as const));
  const teamVon = new Map(welt.teams.map((t) => [t.id, t] as const));
  const tabelle = wertung.tabelle.map((z) => z.slice());
  const duelle = wertung.duelle.slice();
  const spieler = new Map<string, [string, number, number, number]>(wertung.spieler.map((z) => [z[0], [z[0], z[1], z[2], z[3]] as [string, number, number, number]]));
  const ankerJe = plan.disziplinen.map((d) => input.anker(d));
  const ausfaelle = input.verletzungen ? auslandsAusfaelle(wertung, plan.spieltag) : undefined;
  const risiko = input.verletzungen ? auslandsVerletzungsRisiko(plan.spieltag, input.verletzungen.spieltage) : 0;
  const neueVerletzungen: SchattenVerletzung[] = [];
  const jeDisziplin = input.merken ? { ...wertung.jeDisziplin } : wertung.jeDisziplin;

  for (const paare of input.paarungen.values()) {
    for (const paar of paare) {
      const ta = teamVon.get(paar.a);
      const tb = teamVon.get(paar.b);
      const ia = indexVon.get(paar.a);
      const ib = indexVon.get(paar.b);
      if (!ta || !tb || ia == null || ib == null) continue;
      const rngVon = (team: SchattenTeam) => (disziplinIndex: number) =>
        zufall(saatAus(`${input.seed}:${saison}:${plan.spieltag}:${team.id}:${plan.disziplinen[disziplinIndex]!.id}`));
      const aufA = stelleAuf(ta, plan.disziplinen, input.eignung, rngVon(ta), ausfaelle);
      const aufB = stelleAuf(tb, plan.disziplinen, input.eignung, rngVon(tb), ausfaelle);
      plan.disziplinen.forEach((d, di) => {
        // Verletzung beim Einsatz wie bei uns: die Ausdauerverletzung halbiert die Leistung in dieser Disziplin, die echte erst ab dem naechsten Spieltag.
        if (input.verletzungen) {
          for (const e of [...aufA[di]!, ...aufB[di]!]) {
            if (!e.spieler) continue;
            const wurf = wuerfleAuslandsEinsatz({
              seed: input.seed,
              saison,
              spieltag: plan.spieltag,
              spielerId: e.spieler,
              seite: di === 0 ? "d1" : "d2",
              disziplinId: d.id,
              ausdauerRisiko: risiko,
              echt: input.verletzungen.echte?.(e.spieler),
            });
            if (wurf.halb) e.leistung *= INJURY_PERFORMANCE_MULTIPLIER;
            if (wurf.verletzung) neueVerletzungen.push(wurf.verletzung);
          }
        }
        const summeA = aufA[di]!.reduce((s, e) => s + e.leistung, 0);
        const summeB = aufB[di]!.reduce((s, e) => s + e.leistung, 0);
        const v = verhaeltnisVon(summeA, summeB);
        const zeileA = tabelle[ia]!;
        const zeileB = tabelle[ib]!;
        if (v > 0) {
          zeileA[0] += d.siegPunkte;
          if (d.siegPunkte >= 3) zeileA[1] += 1;
          else zeileA[2] += 1;
          zeileB[4] += 1;
        } else if (v < 0) {
          zeileB[0] += d.siegPunkte;
          if (d.siegPunkte >= 3) zeileB[1] += 1;
          else zeileB[2] += 1;
          zeileA[4] += 1;
        } else {
          zeileA[0] += 1;
          zeileB[0] += 1;
          zeileA[3] += 1;
          zeileB[3] += 1;
        }
        zeileA[5] += v;
        zeileB[5] -= v;
        duelle.push(plan.spieltag, di, ia, ib, v);
        for (const e of [...aufA[di]!, ...aufB[di]!]) {
          if (!e.spieler) continue;
          const pp = ppAusLeistung(e.leistung, ankerJe[di] ?? null);
          const z = spieler.get(e.spieler) ?? [e.spieler, 0, 0, 0];
          z[1] = Math.round((z[1] + pp) * 100) / 100;
          z[2] += 1;
          z[3] = Math.max(z[3], pp);
          spieler.set(e.spieler, z);
          if (pp > 0 && jeDisziplin && input.merken?.has(e.spieler)) {
            const bisher = jeDisziplin[e.spieler] ?? {};
            jeDisziplin[e.spieler] = { ...bisher, [d.id]: Math.round(((bisher[d.id] ?? 0) + pp) * 100) / 100 };
          }
        }
      });
    }
  }
  // Trainingsverletzung im Alter (wie bei uns): jeder Kaderspieler, auch ohne Einsatz; wer schon fehlt oder heute verletzt wurde, nicht.
  const trainingsRisiko = input.verletzungen?.trainingsRisiko;
  if (trainingsRisiko) {
    const heute = new Set(neueVerletzungen.map((v) => v[0]));
    for (const team of welt.teams) {
      for (const vertrag of team.spieler) {
        const id = vertrag.p;
        if (heute.has(id) || ausfaelle?.has(id)) continue;
        const fall = wuerfleTrainingsVerletzung(`${input.seed}:${saison}:${plan.spieltag}:${id}`, trainingsRisiko(id));
        if (fall) neueVerletzungen.push([id, plan.spieltag, input.verletzungen?.echte ? fall.dauer : 1, fall.diagnose]);
      }
    }
  }
  const neu: SchattenWertungDaten = {
    ...wertung,
    saison,
    bisSpieltag: plan.spieltag,
    tabelle,
    duelle,
    spieler: [...spieler.values()],
    ...(jeDisziplin ? { jeDisziplin } : {}),
    ...(input.verletzungen ? { verletzungen: [...(wertung.verletzungen ?? []), ...neueVerletzungen] } : {}),
  };
  return { ...welt, wertung: neu };
}
