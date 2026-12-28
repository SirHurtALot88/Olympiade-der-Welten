import { afterEach, describe, expect, it } from "vitest";

import { buildTeamObjectiveOverview } from "@/lib/board/team-season-objectives-service";
import { NICHT_GELESEN, gemerktesVertrauen, vergesseVertrauen, vertrauenKennung, vertrauenMerkerZaehler } from "@/lib/board/vertrauen-merker";
import type { GameState } from "@/lib/data/olyDataTypes";
import { createFreshSeasonOneGameState } from "@/lib/game-state/singleplayer-state";

import { baueTransferBilanzSpielstand } from "./helpers/transfer-bilanz-spielstand";

/** Meldet jedes Lesen eines der Felder, die die Kennung weglässt. */
function spaehe<T extends object>(objekt: T, felder: readonly string[], ort: string, gelesen: Set<string>): T {
  const kopie = { ...(objekt as Record<string, unknown>) };
  for (const feld of felder) {
    Object.defineProperty(kopie, feld, {
      enumerable: false,
      get() {
        gelesen.add(`${ort}.${feld}`);
        return (objekt as Record<string, unknown>)[feld];
      },
    });
  }
  return kopie as T;
}

function mitleser(gs: GameState): string[] {
  const gelesen = new Set<string>();
  const spiel = spaehe(gs, NICHT_GELESEN.spielstand, "spielstand", gelesen);
  spiel.seasonState = spaehe(gs.seasonState, NICHT_GELESEN.saison, "saison", gelesen);
  spiel.players = gs.players.map((p) => spaehe(p, NICHT_GELESEN.spieler, "spieler", gelesen));
  spiel.seasonState.lineupDrafts = gs.seasonState.lineupDrafts?.map((d) => spaehe(d, NICHT_GELESEN.aufstellung, "aufstellung", gelesen));
  buildTeamObjectiveOverview(spiel);
  return [...gelesen];
}

const kopie = (gs: GameState): GameState => structuredClone(gs);

describe("Vorstandsvertrauen merken", () => {
  afterEach(() => {
    vergesseVertrauen();
    delete process.env.OLY_VERTRAUEN_MERKEN;
  });

  it("Mitleser: die Rechnung liest keines der ausgenommenen Felder", () => {
    expect(mitleser(createFreshSeasonOneGameState())).toEqual([]);
    expect(mitleser(baueTransferBilanzSpielstand({ mensch: ["A-A"] }).gs)).toEqual([]);
  });

  it("ungelesene Felder ändern die Kennung nicht, gelesene schon", () => {
    const { gs } = baueTransferBilanzSpielstand();
    const vorher = vertrauenKennung(gs);

    const nebenbei = kopie(gs);
    nebenbei.saveVersion = (gs.saveVersion ?? 0) + 1;
    (nebenbei as unknown as { merkliste: unknown }).merkliste = [{ playerId: "x" }];
    nebenbei.players[0] = { ...nebenbei.players[0]!, portraitPath: "neu.png" };
    expect(vertrauenKennung(nebenbei)).toBe(vorher);

    const aenderungen: Array<(g: GameState) => void> = [
      (g) => void (g.teams[1]!.cash += 1),
      (g) => void (g.players[0] = { ...g.players[0]!, marketValue: (g.players[0]!.marketValue ?? 0) + 1 }),
      (g) => void g.rosters.pop(),
      (g) => void (g.seasonState.playerDisciplinePerformances = [{ id: "p" } as never]),
      (g) => void (g.seasonState.boardConfidence = { "A-A": { teamId: "A-A", value: 4, pressure: 7, warnings: [] } }),
    ];
    for (const aendere of aenderungen) {
      const anders = kopie(gs);
      aendere(anders);
      expect(vertrauenKennung(anders)).not.toBe(vorher);
    }
  });

  it("rechnet nur neu, wenn sich Gelesenes ändert, und liefert dasselbe wie ohne Merker", () => {
    const { gs } = baueTransferBilanzSpielstand();
    const rechne = (g: GameState) => () => buildTeamObjectiveOverview(g).boardConfidence;
    const erst = vertrauenMerkerZaehler.gerechnet;

    const eins = gemerktesVertrauen(gs, rechne(gs));
    const zwei = gemerktesVertrauen(kopie(gs), rechne(gs));
    expect(vertrauenMerkerZaehler.gerechnet).toBe(erst + 1);
    expect(zwei).toEqual(eins);

    const anders = kopie(gs);
    anders.teams[0]!.cash -= 500;
    expect(gemerktesVertrauen(anders, rechne(anders))).toEqual(buildTeamObjectiveOverview(kopie(anders)).boardConfidence);
    expect(vertrauenMerkerZaehler.gerechnet).toBe(erst + 2);
  });

  it("Rückweg OLY_VERTRAUEN_MERKEN=aus rechnet jedes Mal", () => {
    process.env.OLY_VERTRAUEN_MERKEN = "aus";
    const { gs } = baueTransferBilanzSpielstand();
    let mal = 0;
    const rechne = () => ((mal += 1), {});
    gemerktesVertrauen(gs, rechne);
    gemerktesVertrauen(gs, rechne);
    expect(mal).toBe(2);
  });
});
