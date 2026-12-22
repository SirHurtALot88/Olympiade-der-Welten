/**
 * RECHENMODELL TRAININGSHAERTE (22.12., Auftrag Chris: "leicht, mittel, hart ausbalancieren"). Kein Saisonlauf; das Abbild wird nicht veraendert.
 * Stellt das Abbild wie ein neues Spiel (ungestreckt, "neu8", Wachstumsbremse) und rechnet fuer einzelne Spieler Saison fuer Saison dieselbe
 * Prognose wie die Buchung (`prognostiziereSaisonEntwicklung`), je einmal mit leicht, mittel, hart. Dazu Erschoepfung und Verletzungsrisiko einer Saison.
 *
 *   OLY_APP_SQLITE_PATH=/tmp/x.sqlite npx tsx scripts/modell-trainings-haerte-22-12.ts --save <id> [--spieler Tyrael,...] [--haerte alt|neu]
 */
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { alterVonSpieler } from "@/lib/alter/lebenslauf";
import { prognostiziereSaisonEntwicklung } from "@/lib/training/saison-entwicklung-prognose";
import { baueTrainingsZielKontext, bestimmeTrainingsZiel } from "@/lib/training/spieltag-training";
import { reinerSchnitt } from "@/lib/training/wachstums-kurve";
import { getInjuryRiskPercent, MATCHDAY_FATIGUE_LOAD, calculatePlayerRecovery, getPlayerActiveRecoveryCredit } from "@/lib/fatigue/fatigue-injury-service";
import { FATIGUE_LOAD_BY_MODE } from "@/lib/training/training-mode-presentation";
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import type { PlayerTrainingMode } from "@/lib/training/training-plan-types";

const arg = (name: string, standard: string) => {
  const i = process.argv.indexOf(name);
  return i >= 0 ? (process.argv[i + 1] ?? standard) : standard;
};
const r = (x: number, n = 1) => Math.round(x * 10 ** n) / 10 ** n;
const MODI: PlayerTrainingMode[] = ["leicht", "mittel", "hart"];
const NEU: Record<string, string> = { entwicklungsRegel: "neu8", wachstumsBremse: "neu", kaderTraining: "neu", kaderSymmetrie: "neu", entfaltungEinsatz: "neu", trainingsHaerte: arg("--haerte", "neu") };

const save = createPersistenceService().getSaveById(arg("--save", ""));
if (!save) throw new Error("Spielstand nicht gefunden");

/** Stellt alle Stempel und die Saison auf Nummer `n`. */
function saison(g: GameState, n: number): GameState {
  const id = `season-${n}`;
  const seasonState: Record<string, unknown> = { ...g.seasonState, seasonId: id };
  for (const [feld, wert] of Object.entries(NEU)) {
    seasonState[feld] = feld === "entwicklungsRegel" ? { seasonId: id, regel: wert } : { seasonId: id, wechsel: [{ ab: null, format: wert }], ursprung: "neu" };
  }
  return { ...g, season: { ...g.season, id }, seasonState: seasonState as unknown as GameState["seasonState"], matchdayState: { ...g.matchdayState, matchdayId: g.season.matchdayIds[0]! } };
}

let basis = save.gameState;
const grund = new Map((basis.playerBaselines ?? []).map((b) => [b.playerId, b.attributes] as const));
basis = saison(
  {
    ...basis,
    players: basis.players.map((p) => ({ ...p, fatigue: 0, seasonTrainingAccumulator: undefined, attributeSheetStats: { ...p.attributeSheetStats, ...grund.get(p.id) } as Player["attributeSheetStats"] })),
    playerPotential: (basis.playerPotential ?? []).map(({ hiddenAttributeCeiling: _c, ...rest }) => rest),
    seasonState: { ...basis.seasonState, attributSkalaAnker: null, playerAvailabilityState: [], matchdayResults: [], disciplineResults: [] },
  } as GameState,
  1,
);

const kader = new Set(basis.rosters.map((e) => e.playerId));
// Freie Spieler kommen fuer die Rechnung in einen Kader (ohne Kader gibt es kein Training).
for (const name of arg("--spieler", "Tyrael").split(",")) {
  const p = basis.players.find((x) => grund.has(x.id) && x.name.includes(name));
  if (p && !kader.has(p.id)) {
    basis = { ...basis, rosters: [...basis.rosters, { ...basis.rosters[0]!, id: `modell-${p.id}`, playerId: p.id }] };
    kader.add(p.id);
    console.log(`${p.name} ist frei und wird fuer die Rechnung in den ersten Kader gesetzt.`);
  }
}
const sucheNamen = arg("--spieler", "Tyrael").split(",");
const spieler = sucheNamen.map((name) => basis.players.find((p) => grund.has(p.id) && p.name.includes(name))!).filter(Boolean);
// Ein mittlerer Kaderspieler: Grundschnitt nahe am Median des Kaders, erstes mit gueltigem Potenzial.
const schnitte = basis.players.filter((p) => kader.has(p.id) && grund.has(p.id)).map((p) => [p, reinerSchnitt(grund.get(p.id) as never)] as const).sort((a, b) => a[1] - b[1]);
spieler.push(schnitte[Math.floor(schnitte.length / 2)]![0]);

/** Laufbahn eines Spielers: Start mit 18 bei 60 % der Grundwerte (Wiedergeburt), dann Saison fuer Saison mit festem Modus. */
function laufbahn(id: string, modus: PlayerTrainingMode, bis = 34) {
  const g0 = basis.players.find((p) => p.id === id)!;
  const start = { ...g0.attributeSheetStats } as Record<string, number>;
  for (const [a, w] of Object.entries(grund.get(id) as unknown as Record<string, number>)) start[a] = w * 0.605;
  let g: GameState = {
    ...basis,
    players: basis.players.map((p) => (p.id === id ? { ...p, attributeSheetStats: start as unknown as Player["attributeSheetStats"] } : p)),
    playerLifecycle: (basis.playerLifecycle ?? []).map((l) => (l.playerId === id ? { ...l, alterBasis: 18, basisSaison: 1, entwicklung: "normal", verlauf: "regel", abbauStart: 31, karriereEnde: 36 } : l)) as GameState["playerLifecycle"],
  };
  const zeilen = new Map<number, { schnitt: number; netto: number; training: number }>();
  for (let n = 1; ; n += 1) {
    g = saison(g, n);
    const player = g.players.find((p) => p.id === id)!;
    const alter = alterVonSpieler(g, id)!;
    if (alter > bis) break;
    const ziel = bestimmeTrainingsZiel(baueTrainingsZielKontext(g), player);
    const prognose = prognostiziereSaisonEntwicklung({ gameState: g, player: { ...player, trainingMode: modus }, ziel: ziel?.ziel ?? null, quelle: "ki", modus });
    if (!prognose) throw new Error("keine Prognose");
    const stats = prognose.spielerNachher.attributeSheetStats;
    zeilen.set(alter, { schnitt: r(reinerSchnitt(stats as never)), netto: r(prognose.nettoSumme), training: r(prognose.trainingSumme) });
    g = { ...g, players: g.players.map((p) => (p.id === id ? { ...p, attributeSheetStats: stats } : p)) };
  }
  return zeilen;
}

const ALTER = [18, 19, 20, 22, 24, 26, 28, 30, 32, 34];
for (const s of spieler) {
  console.log(`\n${s.name} (Grundschnitt ${r(reinerSchnitt(grund.get(s.id) as never))}), Haerte ${NEU.trainingsHaerte}`);
  console.log(`Modus | ${ALTER.join(" | ")}`);
  for (const modus of MODI) {
    const z = laufbahn(s.id, modus);
    console.log(`${modus} Schnitt | ${ALTER.map((a) => z.get(a)?.schnitt ?? "-").join(" | ")}`);
    console.log(`${modus} Netto/Saison | ${ALTER.map((a) => z.get(a)?.netto ?? "-").join(" | ")}`);
    console.log(`${modus} davon Training | ${ALTER.map((a) => z.get(a)?.training ?? "-").join(" | ")}`);
  }
}

// Erschoepfung und Verletzungen EINER Saison je Modus: Stammspieler (18 von 20 Einsaetzen) und Wechselspieler (10 von 20), Erwartung ueber 1.
console.log("\nEinsatz | Modus | Erschoepfung Schnitt | am Ende | Spieltage >= 50 | erwartete Verletzungen");
const team = basis.rosters.find((e) => e.playerId === spieler[0]!.id)!.teamId;
const tage = basis.season.matchdayIds.length;
for (const [name, einsaetze] of [["Stamm", 18], ["Oft", 14], ["Wechsel", 10]] as const) {
  for (const modus of MODI) {
    const erholung = calculatePlayerRecovery(basis, team, modus);
    let konto = 0, training = 0, summe = 0, ueber = 0, verletzt = 0, ende = 0;
    for (let t = 0; t < tage; t += 1) {
      const spielt = Math.floor(((t + 1) * einsaetze) / tage) > Math.floor((t * einsaetze) / tage);
      konto = Math.max(0, Math.min(100, konto + (spielt ? MATCHDAY_FATIGUE_LOAD - getPlayerActiveRecoveryCredit(basis, team, modus) : -erholung.normalRecovery)));
      const gesamt = Math.min(100, konto + training);
      if (spielt) verletzt += getInjuryRiskPercent(gesamt) / 100;
      training += FATIGUE_LOAD_BY_MODE[modus] / tage;
      const nachher = Math.min(100, konto + training);
      summe += nachher;
      if (nachher >= 50) ueber += 1;
      ende = nachher;
    }
    console.log([name, modus, r(summe / tage), r(ende), ueber, r(verletzt, 2)].join(" | "));
  }
}

// Muede trainieren: Netto einer ganzen Saison (Alter 22, halbe Laufbahn-Werte) bei fester Erschoepfung.
console.log("\nErschoepfung | Netto leicht | mittel | hart");
for (const s of spieler) {
  const g0 = basis.players.find((p) => p.id === s.id)!;
  const start = { ...g0.attributeSheetStats } as Record<string, number>;
  for (const [a, w] of Object.entries(grund.get(s.id) as unknown as Record<string, number>)) start[a] = w * 0.75;
  for (const fatigue of [0, 60, 85]) {
    const player = { ...g0, fatigue, attributeSheetStats: start as unknown as Player["attributeSheetStats"] };
    const g: GameState = { ...basis, players: basis.players.map((p) => (p.id === s.id ? player : p)), playerLifecycle: (basis.playerLifecycle ?? []).map((l) => (l.playerId === s.id ? { ...l, alterBasis: 22, basisSaison: 1, entwicklung: "normal", verlauf: "regel", abbauStart: 31, karriereEnde: 36 } : l)) as GameState["playerLifecycle"] };
    const ziel = bestimmeTrainingsZiel(baueTrainingsZielKontext(g), player);
    const netto = MODI.map((modus) => r(prognostiziereSaisonEntwicklung({ gameState: g, player: { ...player, trainingMode: modus }, ziel: ziel?.ziel ?? null, quelle: "ki", modus })!.nettoSumme));
    console.log([`${s.name} ${fatigue}`, ...netto].join(" | "));
  }
}
