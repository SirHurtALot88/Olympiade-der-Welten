/**
 * NUR NEUE SPIELE (29.12.): ein laufendes Spiel ohne Stempel bleibt durch Laden, Spieltag und Saisonwechsel unveraendert und rechnet alt.
 */
import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { abstiegsKlauselFuer, stempleAbstiegsKlausel, stempleAbstiegsKlauselNeuesSpiel } from "@/lib/resolve/abstiegs-klausel";
import { stempleTennisBall, stempleTennisBallNeuesSpiel, tennisBallFuer } from "@/lib/resolve/tennis-ball";
import { duellPaarungFuer, stempleDuellPaarung, stempleDuellPaarungNeuesSpiel } from "@/lib/resolve/duell-paarung";
import { lageAusgleichFuer, stempleLageAusgleich, stempleLageAusgleichNeuesSpiel } from "@/lib/resolve/lage-ausgleich";
import {
  potenzialUnsicherFuer,
  stemplePotenzialUnsicher,
  stemplePotenzialUnsicherNachLaden,
  stemplePotenzialUnsicherNeuesSpiel,
} from "@/lib/resolve/potenzial-unsicher";
import { spielerWuenscheFuer, stempleSpielerWuensche, stempleSpielerWuenscheNeuesSpiel } from "@/lib/resolve/spieler-wuensche";

const stand = (saison: string) =>
  ({
    season: { id: saison, matchdayIds: ["matchday-1", "matchday-2"] },
    seasonState: { seasonId: saison, matchdayResults: [] },
    scenarioMeta: { gameMode: "battle" },
    rosters: [{ id: "r1" }],
    players: [],
    playerPotential: [],
  }) as unknown as GameState;

const folgeSaison = (g: GameState) =>
  ({ ...g, season: { ...g.season, id: "season-2" }, seasonState: { ...g.seasonState, seasonId: "season-2", matchdayResults: [] } }) as GameState;

const REGELN = [
  ["abstiegsKlausel", stempleAbstiegsKlausel, stempleAbstiegsKlauselNeuesSpiel, abstiegsKlauselFuer],
  ["duellPaarung", stempleDuellPaarung, stempleDuellPaarungNeuesSpiel, duellPaarungFuer],
  ["lageAusgleich", stempleLageAusgleich, stempleLageAusgleichNeuesSpiel, lageAusgleichFuer],
  ["tennisBall", stempleTennisBall, stempleTennisBallNeuesSpiel, tennisBallFuer],
  ["spielerWuensche", stempleSpielerWuensche, stempleSpielerWuenscheNeuesSpiel, spielerWuenscheFuer],
] as const;

describe.each(REGELN)("%s nur fuer neue Spiele", (_name, fortschreiben, neuesSpiel, lesen) => {
  it("laufendes Spiel ohne Stempel bleibt unveraendert", () => {
    for (const g of [stand("season-1"), folgeSaison(stand("season-1"))]) {
      expect(fortschreiben(g)).toBe(g);
      expect(lesen(g)).toBe("alt");
    }
  });

  it("neues Spiel traegt die Regel, auch in der Folgesaison", () => {
    const neu = neuesSpiel(stand("season-1"));
    expect(lesen(neu)).toBe("neu");
    expect(lesen(fortschreiben(folgeSaison(neu)))).toBe("neu");
  });
});

describe("potenzialUnsicher nur fuer neue Spiele", () => {
  it("laufendes Spiel ohne Stempel bleibt unveraendert", () => {
    const g = folgeSaison(stand("season-1"));
    expect(stemplePotenzialUnsicher(g, "s")).toBe(g);
    expect(stemplePotenzialUnsicherNachLaden(g, "s")).toBe(g);
    expect(potenzialUnsicherFuer(g)).toBe("alt");
  });

  it("neues Spiel traegt die Regel, auch in der Folgesaison", () => {
    const neu = stemplePotenzialUnsicherNeuesSpiel(stand("season-1"), "s");
    expect(potenzialUnsicherFuer(stemplePotenzialUnsicher(folgeSaison(neu), "s"))).toBe("neu");
  });
});
