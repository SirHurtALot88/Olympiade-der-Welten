import { beforeAll, describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { createSingleplayerGameState } from "@/lib/game-state/singleplayer-state";
import { buildLeagueDisciplineRatingsWithAttributeOverrides } from "@/lib/player-formulas/discipline-rating-engine";
import { stempleTrainingsWunsch } from "@/lib/resolve/trainings-wunsch";
import { PROGRESSION_ATTRIBUTE_ORDER } from "@/lib/training/class-progression-config";
import { accumulateMatchdayTrainingProgress } from "@/lib/training/matchday-training-accumulator";

/**
 * LIGA-MITTEL DER EIGNUNG JE SAISON (Chris, 07.12.): „der durchschnitt der liga nach abzügen [soll] auch immer bei -1 bis +1 liegen! wähle
 * eine enstprechende trainingsgeschwindigkeit die das gewährleistet". Die Eignung bleibt ein Rang gegen ALLE Spieler (Option c), es
 * entwickeln sich nur die Kaderspieler.
 *
 * Kleiner, deterministischer Liga-Lauf: Standard-Liga (alle Spieler, 32 Kader), Stempel neu3, 20 Spieltage Training je Spieltag mit den
 * KI-Zielen, ohne Arena (keine Leistung, keine Verletzung) -- also Training gegen Abbau samt Ligafaktor, genau der Teil, den das Tempo
 * von neu3 bestimmt (die Leistung bleibt beim Tempo von neu2 und ist um den Liga-Median zentriert). Gemessen wie im Messlauf (`scripts/miss-entwicklung.ts`): Eignung je Kaderspieler als Mittel ueber alle Disziplinen, ligaweit
 * neu gerechnet, Saisonende minus Saisonbeginn, gemittelt ueber alle Kaderspieler. Der volle Lauf mit Arena steht in
 * docs/design/entwicklung-balance-22-11.md Abschnitt 10.
 */

const IDS = Array.from({ length: 20 }, (_, i) => `md-${i + 1}`);

type Lauf = { eignungMittel: number; attributMittel: number; attributMax: number };
const LAEUFE = new Map<string, Lauf>();

function saison(regel: "neu2" | "neu3"): Lauf {
  const voll = createSingleplayerGameState();
  let gs = stempleTrainingsWunsch({
    ...voll,
    scenarioMeta: { ...(voll.scenarioMeta ?? {}), gameMode: "battle" },
    season: { ...voll.season, matchdayIds: IDS, totalMatchdays: 20 },
    seasonState: { ...voll.seasonState, entwicklungsRegel: { seasonId: voll.season.id, regel } },
    matchdayState: { ...voll.matchdayState, matchdayId: IDS[0]! },
  } as GameState);
  const kader = new Set(gs.rosters.map((r) => r.playerId));
  const eignung = (g: GameState) => {
    const alle = buildLeagueDisciplineRatingsWithAttributeOverrides(g.players, "alt", {});
    const out = new Map<string, number>();
    for (const id of kader) {
      const werte = Object.values(alle.get(id) ?? {});
      if (werte.length > 0) out.set(id, werte.reduce((a, b) => a + b, 0) / werte.length);
    }
    return out;
  };
  const attribute = (g: GameState) =>
    new Map(g.players.filter((p) => kader.has(p.id)).map((p) => [p.id, PROGRESSION_ATTRIBUTE_ORDER.reduce((s, a) => s + Number(p.attributeSheetStats?.[a] ?? 0), 0)] as const));
  const e0 = eignung(gs);
  const a0 = attribute(gs);
  for (const matchdayId of IDS) {
    gs = accumulateMatchdayTrainingProgress({ gameState: gs, seasonId: gs.season.id, matchdayId, ausfallSpielerIds: new Set() });
  }
  const e1 = eignung(gs);
  const a1 = attribute(gs);
  const dE = [...e0].map(([id, v]) => (e1.get(id) ?? v) - v);
  const dA = [...a0].map(([id, v]) => (a1.get(id) ?? v) - v);
  const mittel = (w: number[]) => w.reduce((a, b) => a + b, 0) / Math.max(1, w.length);
  return { eignungMittel: mittel(dE), attributMittel: mittel(dA), attributMax: Math.max(...dA) };
}

beforeAll(() => {
  LAEUFE.set("neu3", saison("neu3"));
  LAEUFE.set("neu2", saison("neu2"));
}, 240_000);

describe("Entwicklung neu3: Liga-Mittel der Eignung je Saison", () => {
  it("liegt nach allen Abzuegen zwischen -1 und +1", () => {
    const lauf = LAEUFE.get("neu3")!;
    expect(lauf.eignungMittel).toBeGreaterThanOrEqual(-1);
    expect(lauf.eignungMittel).toBeLessThanOrEqual(1);
  });

  it("neu3 entwickelt langsamer als neu2 (kleinere Spitze, kleinerer Ausschlag des Mittels), Training bleibt spuerbar", () => {
    const neu3 = LAEUFE.get("neu3")!;
    const neu2 = LAEUFE.get("neu2")!;
    expect(neu3.attributMax).toBeLessThan(neu2.attributMax);
    expect(Math.abs(neu3.attributMittel)).toBeLessThan(Math.abs(neu2.attributMittel));
    expect(neu3.attributMax).toBeGreaterThan(3);
  });
});
