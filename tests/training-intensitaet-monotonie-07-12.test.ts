import { beforeAll, describe, expect, it } from "vitest";

import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { createSingleplayerGameState } from "@/lib/game-state/singleplayer-state";
import { assessPlayerMorale } from "@/lib/morale/player-morale-service";
import { teamStimmungAusWuenschen } from "@/lib/morale/team-stimmung-wuensche";
import {
  stempleTrainingsWunsch,
  teamStimmungMoral,
  WUNSCH_MORAL_ZUSCHLAG_ERFUELLT,
  wunschMoralZuschlagFuer,
} from "@/lib/resolve/trainings-wunsch";
import { prognostiziereDisziplinTraining } from "@/lib/training/disziplin-trainings-prognose";
import { prognostiziereSaisonEntwicklung } from "@/lib/training/saison-entwicklung-prognose";
import { berechneSpieltagsZuwachs } from "@/lib/training/spieltag-training";
import { buildTrainingModeDemand, resolvePreferredTrainingMode } from "@/lib/training/training-mode-demand-service";
import { getTrainingSetpointsJeSpieltag } from "@/lib/training/training-mode-presentation";
import { trainingsGuete, type TrainingsModus } from "@/lib/training/trainings-guete";

/**
 * TRAININGSINTENSITAET (Chris, 07.12.): „leichtes training bringt mehr punkte als mittleres und teils hartes training ... das soll so
 * nicht sein!" Ursache war die Wunsch-Passung der Trainingsguete (Regel neu2, 23.11.) als Summand +0,20 / -0,15 / -0,35 neben der
 * Entfaltung +-0,5: groesser als der Abstand der Stufen (M/L x1,27). Jetzt ein kleiner Faktor x1,05 / x0,97 / x0,92, die Moral traegt den
 * Wunsch (Regel `trainingsWunsch`). Dazu: Netto und „Eignung bis Saisonende" rechnen wie die Buchung (Training + Leistung - Abbau).
 */

const MODI: TrainingsModus[] = ["leicht", "mittel", "hart"];

let BASIS: GameState;

const neu2 = (gs: GameState): GameState =>
  ({ ...gs, seasonState: { ...gs.seasonState, entwicklungsRegel: { seasonId: gs.season.id, regel: "neu2" } } }) as GameState;

function mitSpieler(gs: GameState, player: Player): GameState {
  return { ...gs, players: gs.players.map((p) => (p.id === player.id ? player : p)) };
}

beforeAll(() => {
  const voll = createSingleplayerGameState();
  const team = voll.rosters[0]!.teamId;
  const rosters = voll.rosters.filter((r) => r.teamId === team);
  const ids = new Set(rosters.map((r) => r.playerId));
  BASIS = stempleTrainingsWunsch(
    neu2({
      ...voll,
      scenarioMeta: { ...(voll.scenarioMeta ?? {}), gameMode: "battle" },
      teams: voll.teams.filter((t) => t.teamId === team),
      rosters,
      players: voll.players.filter((p) => ids.has(p.id)).map((p) => ({ ...p, trainingMode: "mittel" as const, fatigue: 0 })),
    } as unknown as GameState),
  );
}, 60_000);

describe("Trainingsguete: der Wunsch dreht die Ordnung Leicht < Mittel < Hart nie um", () => {
  it("Budget je Spieltag (Satz x Guete) steigt streng mit der Intensitaet, fuer jeden Wunsch und jede Entfaltung (ohne Ueberlastung)", () => {
    for (let i = 0; i < 300; i += 1) {
      for (const wunsch of [null, "leicht", "hart"] as const) {
        const budget = MODI.map(
          (modus) => getTrainingSetpointsJeSpieltag(modus) * trainingsGuete({ playerId: `p-${i}`, seasonId: "season-1", modus, wunsch, belastung: 0 }).faktor,
        );
        expect(budget[1]).toBeGreaterThan(budget[0]! * 1.05);
        expect(budget[2]).toBeGreaterThan(budget[1]! * 1.05);
      }
    }
  });

  it("die Passung ist ein kleiner Faktor: erfuellt x1,05, eine Stufe x0,97, zwei Stufen x0,92", () => {
    const basis = { playerId: "p-1", seasonId: "season-1", belastung: 0 };
    expect(trainingsGuete({ ...basis, modus: "leicht", wunsch: "leicht" }).passungFaktor).toBeCloseTo(1.05);
    expect(trainingsGuete({ ...basis, modus: "mittel", wunsch: "leicht" }).passungFaktor).toBeCloseTo(0.97);
    expect(trainingsGuete({ ...basis, modus: "hart", wunsch: "leicht" }).passungFaktor).toBeCloseTo(0.92);
    expect(trainingsGuete({ ...basis, modus: "hart", wunsch: null }).passungFaktor).toBe(1);
  });

  it("nur die Ueberlastung darf Hart unter Mittel druecken, und sie steht als eigener Teil (`belastung`) im Ergebnis", () => {
    const g = (modus: TrainingsModus) => trainingsGuete({ playerId: "p-1", seasonId: "season-1", modus, wunsch: null, belastung: 90 });
    expect(g("leicht").belastung).toBe(0);
    expect(g("mittel").belastung).toBeLessThan(0);
    expect(g("hart").belastung).toBeLessThan(g("mittel").belastung);
  });
});

describe("Buchung je Spieltag und Saison-Prognose: Leicht < Mittel < Hart (Alyssa-/Amber-aehnliche Faelle)", () => {
  // Alyssa: Wunsch Leicht (Trait Lazy), Hockey Primaerweg. Amber: Wunsch Leicht, Climbing. Dazu ein Hart-Wuenscher und einer ohne Wunsch.
  const faelle: Array<{ name: string; traits: string[]; ziel: { disziplinId: string; weg: 0 | 1 | 2 }; wunsch: TrainingsModus | null }> = [
    { name: "Alyssa-artig", traits: ["Lazy"], ziel: { disziplinId: "hockey", weg: 0 }, wunsch: "leicht" },
    { name: "Amber-artig", traits: ["Relaxed"], ziel: { disziplinId: "climbing", weg: 0 }, wunsch: "leicht" },
    { name: "Hart-Wunsch", traits: ["Ambitious"], ziel: { disziplinId: "staffel", weg: 0 }, wunsch: "hart" },
    { name: "ohne Wunsch", traits: [], ziel: { disziplinId: "wettessen", weg: 2 }, wunsch: null },
  ];

  for (const fall of faelle) {
    it(`${fall.name}: Training brutto und Netto (ohne Ueberlastung) steigen streng mit der Intensitaet`, () => {
      for (const vorlage of BASIS.players.slice(0, 6)) {
        const player = { ...vorlage, traitsPositive: fall.traits, traitsNegative: [], fatigue: 0 } as Player;
        expect(resolvePreferredTrainingMode({ player })).toBe(fall.wunsch);
        const gs = mitSpieler(BASIS, player);
        const tag = MODI.map((modus) => berechneSpieltagsZuwachs({ gameState: gs, player, ziel: fall.ziel, quelle: "manager", modus })!);
        expect(tag[1]!.budget).toBeGreaterThan(tag[0]!.budget);
        expect(tag[2]!.budget).toBeGreaterThan(tag[1]!.budget);
        const saison = MODI.map((modus) => prognostiziereSaisonEntwicklung({ gameState: gs, player, ziel: fall.ziel, quelle: "manager", modus })!);
        expect(saison[1]!.trainingSumme).toBeGreaterThanOrEqual(saison[0]!.trainingSumme);
        expect(saison[2]!.trainingSumme).toBeGreaterThanOrEqual(saison[1]!.trainingSumme);
        expect(saison[1]!.nettoSumme).toBeGreaterThanOrEqual(saison[0]!.nettoSumme - 1e-6);
        expect(saison[2]!.nettoSumme).toBeGreaterThanOrEqual(saison[1]!.nettoSumme - 1e-6);
      }
    });
  }
});

describe("Saison-Prognose rechnet wie die Buchung: Netto = Training + Leistung - Abbau", () => {
  it("der Abbau der Regel neu2 steckt in Netto und in der Eignung bis Saisonende", () => {
    const player = BASIS.players[0]!;
    const ziel = { disziplinId: "staffel", weg: 0 as const };
    const saison = prognostiziereSaisonEntwicklung({ gameState: BASIS, player, ziel, quelle: "manager", modus: "mittel" })!;
    expect(saison.spieltageTrainiert).toBeGreaterThan(0);
    expect(saison.abbauSumme).toBeGreaterThan(0);
    expect(saison.nettoSumme).toBeCloseTo(saison.trainingSumme + saison.leistungSumme - saison.abbauSumme, 2);
    const eignung = prognostiziereDisziplinTraining({ gameState: BASIS, playerId: player.id, ziel, modus: "mittel" })!;
    expect(eignung.nettoSumme).toBeCloseTo(saison.nettoSumme, 2);
    const abbau = Object.values(eignung.abbauJeAttribut).reduce((a, b) => a + (b ?? 0), 0);
    expect(abbau).toBeGreaterThan(0);
  });

  it("der erste Spieltag der Prognose ist genau der Zuwachs, den die Buchung bucht", () => {
    const player = BASIS.players[1]!;
    const ziel = { disziplinId: "hockey", weg: 0 as const };
    const eins = prognostiziereSaisonEntwicklung({ gameState: BASIS, player, ziel, quelle: "manager", modus: "hart", spieltage: 1 })!;
    const gebucht = berechneSpieltagsZuwachs({ gameState: BASIS, player, ziel, quelle: "manager", modus: "hart" })!;
    for (const [attribute, wert] of Object.entries(gebucht.zuwachs)) expect(eins.training[attribute as keyof typeof eins.training] ?? 0).toBeCloseTo(wert ?? 0, 3);
  });
});

describe("Regel trainingsWunsch: der Wunsch wirkt ueber Moral und Team-Stimmung", () => {
  it("Team-Stimmung: ab zwei Wuenschen, >= 50 % erfuellt +1, >= 75 % +2", () => {
    expect(teamStimmungMoral(1, 1)).toBe(0);
    expect(teamStimmungMoral(0, 4)).toBe(0);
    expect(teamStimmungMoral(2, 4)).toBe(1);
    expect(teamStimmungMoral(3, 4)).toBe(2);
    expect(teamStimmungMoral(6, 6)).toBe(2);
  });

  it("erfuellter Wunsch: mehr Moral mit neu, gleich viel mit alt", () => {
    const alt = { ...BASIS, seasonState: { ...BASIS.seasonState, trainingsWunsch: { seasonId: BASIS.season.id, wechsel: [{ ab: null, format: "alt" }] } } } as GameState;
    expect(wunschMoralZuschlagFuer(BASIS)).toBe(WUNSCH_MORAL_ZUSCHLAG_ERFUELLT);
    expect(wunschMoralZuschlagFuer(alt)).toBe(0);
    const player = { ...BASIS.players[0]!, traitsPositive: ["Lazy"], trainingMode: "leicht" as const };
    const ohne = buildTrainingModeDemand({ context: { seasonId: "season-1", teamId: "t" }, player })!;
    const mit = buildTrainingModeDemand({ context: { seasonId: "season-1", teamId: "t", moralZuschlagErfuellt: wunschMoralZuschlagFuer(BASIS) }, player })!;
    expect(mit.moraleReward).toBe(ohne.moraleReward + WUNSCH_MORAL_ZUSCHLAG_ERFUELLT);
  });

  it("Moral-Dienst bucht die Team-Stimmung fuer jeden Kaderspieler, die Anzeige liest dieselbe Zahl", () => {
    const team = BASIS.rosters[0]!.teamId;
    const players = BASIS.players.map((p, i) =>
      i < 4 ? ({ ...p, traitsPositive: ["Lazy"], traitsNegative: [], trainingMode: "leicht" as const } as Player) : ({ ...p, traitsPositive: [], traitsNegative: [] } as Player),
    );
    const gs = { ...BASIS, players } as GameState;
    const stimmung = teamStimmungAusWuenschen(gs, team);
    expect(stimmung.aktiv).toBe(true);
    expect(stimmung.mitWunsch).toBeGreaterThanOrEqual(4);
    expect(stimmung.erfuellt).toBeGreaterThanOrEqual(4);
    expect(stimmung.moral).toBeGreaterThan(0);
    const anderer = players[5]!;
    const moral = assessPlayerMorale({ gameState: gs, playerId: anderer.id, teamId: team });
    const zeile = moral?.reasons.find((r) => r.reasonId === "team_stimmung_wuensche");
    expect(zeile?.valueDelta).toBe(stimmung.moral);

    const alt = { ...gs, seasonState: { ...gs.seasonState, trainingsWunsch: { seasonId: gs.season.id, wechsel: [{ ab: null, format: "alt" }] } } } as GameState;
    expect(teamStimmungAusWuenschen(alt, team).moral).toBe(0);
    expect(assessPlayerMorale({ gameState: alt, playerId: anderer.id, teamId: team })?.reasons.some((r) => r.reasonId === "team_stimmung_wuensche")).toBe(false);
  });
});
