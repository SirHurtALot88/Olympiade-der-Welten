/** Leistungswert und Gehaltsforderung stehen bis zum Saisonwechsel fest: ein Neuladen nach dem Training aendert nichts (28.12.). */
import { describe, expect, it } from "vitest";

import type { Player } from "@/lib/data/olyDataTypes";
import { createGameStateFromSeed } from "@/lib/data/dataAdapter";
import { hydrateGameStateMedia } from "@/lib/data/mediaHydration";
import { rechneSpielerWirtschaftNeu } from "@/lib/player-formulas/market-value-apply";

const wirtschaft = (p: Player) => [p.marketValue, p.displayMarketValue, p.salaryDemand, p.displaySalary];
const neuLaden = (gs: ReturnType<typeof createGameStateFromSeed>) =>
  hydrateGameStateMedia(JSON.parse(JSON.stringify(gs)), { wirtschaft: "gespeichert" });

describe("Wirtschaftswerte nach dem Neuladen", () => {
  const start = createGameStateFromSeed();
  // Ein Spieltag Training: jeder zweite Spieler legt kraeftig zu, die Raenge der ganzen Liga verschieben sich.
  const trainiert = {
    ...start,
    players: start.players.map((p, i) =>
      i % 2 ? p : { ...p, disciplineRatings: Object.fromEntries(Object.entries(p.disciplineRatings).map(([id, w]) => [id, w + 15])) },
    ),
  };

  it("bleiben, wie sie gespeichert sind", () => {
    const geladen = neuLaden(trainiert);
    expect(geladen.players.map(wirtschaft)).toEqual(start.players.map(wirtschaft));
  });

  it("werden beim Saisonwechsel neu gerechnet und bleiben dann beim Neuladen", () => {
    const neueSaison = rechneSpielerWirtschaftNeu(trainiert);
    expect(neueSaison.players.map(wirtschaft)).not.toEqual(start.players.map(wirtschaft));
    expect(neuLaden(neueSaison).players.map(wirtschaft)).toEqual(neueSaison.players.map(wirtschaft));
  });

  it("wer noch keine Werte hat, bekommt sie beim Laden", () => {
    const ohne = { ...start, players: start.players.map((p, i) => (i ? p : { ...p, marketValue: 0, salaryDemand: 0 })) };
    expect(neuLaden(ohne).players[0]!.marketValue).toBeGreaterThan(0);
    expect(neuLaden(ohne).players[0]!.salaryDemand).toBeGreaterThan(0);
  });
});
