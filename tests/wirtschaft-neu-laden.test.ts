/** Leistungswert und Gehaltsforderung stehen bis zum Saisonwechsel fest: ein Neuladen nach dem Training aendert nichts (28.12.). */
import { describe, expect, it } from "vitest";

import type { Player } from "@/lib/data/olyDataTypes";
import { createGameStateFromSeed } from "@/lib/data/dataAdapter";
import { hydrateGameStateMedia } from "@/lib/data/mediaHydration";
import { bucheMarktwertSpieltag } from "@/lib/marktwert/marktwert-buchung";
import { rechneSpielerWirtschaftNeu } from "@/lib/player-formulas/market-value-apply";
import { stempleMarktwertModellNeuesSpiel } from "@/lib/resolve/marktwert-modell";
import { buildPlayerPotentialRecordsForSave } from "@/lib/progression/player-potential-service";
import { reconcilePlayerPotentialRecordsForGameState } from "@/lib/scouting/player-potential-ceiling-service";
import { withRefreshedDisciplineRatings } from "@/lib/training/matchday-training-accumulator";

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

describe("Marktwert und Potenzial nach einem Spieltag mit Neuladen", () => {
  const stand = () => {
    const seed = createGameStateFromSeed();
    const gs = stempleMarktwertModellNeuesSpiel({ ...seed, scenarioMeta: { gameMode: "battle" } } as never) as unknown as typeof seed;
    const mitPotenzial = { ...gs, playerPotential: buildPlayerPotentialRecordsForSave({ saveId: "test", players: gs.players, gameState: gs }) };
    return neuLaden(bucheMarktwertSpieltag(mitPotenzial, "season-1-md-1"));
  };
  const vorher = stand();
  const id = vorher.players[0]!.id;
  // Ein Spieltag Training fuer genau diesen Spieler: alle Attribute +8, dann derselbe Weg wie beim Spieltag.
  const trainiert = withRefreshedDisciplineRatings({
    ...vorher,
    players: vorher.players.map((p) =>
      p.id !== id
        ? p
        : {
            ...p,
            attributeSheetStats: Object.fromEntries(
              Object.entries(p.attributeSheetStats!).map(([k, w]) => [k, typeof w === "number" && k !== "height" ? Math.min(99, w + 8) : w]),
            ) as Player["attributeSheetStats"],
          },
    ),
  });
  const geladen = neuLaden(trainiert);
  const buch = (gs: typeof vorher) =>
    (gs.seasonState as unknown as { marktwertBuch: { werte: Record<string, number[]> } }).marktwertBuch.werte[id]!;

  it("folgt der Marktwert dem Training, der Leistungswert bleibt fest", () => {
    const gebucht = bucheMarktwertSpieltag(geladen, "season-1-md-2");
    expect(geladen.players.find((p) => p.id === id)!.marketValue).toBe(vorher.players[0]!.marketValue);
    expect(buch(gebucht)[1]).toBeGreaterThan(buch(vorher)[1]!);
    expect(buch(gebucht)[0]).toBeGreaterThan(buch(vorher)[0]!);
  });

  it("steht die Potenzial-Obergrenze schon nach dem Training, nicht erst nach dem Neuladen", () => {
    expect(trainiert.playerPotential).not.toEqual(vorher.playerPotential);
    expect(reconcilePlayerPotentialRecordsForGameState({ gameState: geladen })).toEqual(trainiert.playerPotential);
  });
});
