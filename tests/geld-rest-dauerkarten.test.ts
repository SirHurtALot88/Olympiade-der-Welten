import { describe, expect, it, vi } from "vitest";

import { ticketsSaisonbetrag } from "@/lib/arena/arena-guv";
import { stempleArenaBeimAnlegen } from "@/lib/arena/arena-regel";
import { holeArenaStand, setzeDauerkarten, standardDauerkarten } from "@/lib/arena/arena-stand";
import type { GameState } from "@/lib/data/olyDataTypes";
import { stempleFinanzenJeSpieltagBeimAnlegen } from "@/lib/finance/finanzen-je-spieltag";
import { bucheSpieltagFinanzen } from "@/lib/finance/finanzen-je-spieltag-buchung";
import { createSingleplayerGameState } from "@/lib/game-state/singleplayer-state";
import { stempleMedaillenBeimAnlegen } from "@/lib/medaillen/medaillen-regel";
import { stempleArenaSpreizungNeuesSpiel } from "@/lib/resolve/arena-spreizung";
import { stempleEigeneSponsorenNeuesSpiel } from "@/lib/resolve/eigene-sponsoren";
import { stempleGeldRestNeuesSpiel } from "@/lib/resolve/geld-rest";
import { stempleGeldVerteilungNeuesSpiel } from "@/lib/resolve/geld-verteilung";
import { stempleLigageldNeuesSpiel } from "@/lib/resolve/ligageld";
import { stempleSponsorRegelBeimAnlegen } from "@/lib/resolve/sponsor-regel";
import { chooseSponsorOfferForAiTeams, ensureSeasonSponsorOffers } from "@/lib/sponsor/sponsor-offer-service";
import { berechneGeldRestStand } from "@/lib/sponsors/geld-rest-spielstand";

vi.setConfig({ testTimeout: 240_000 });

/** Neues Battle-Spiel mit Arena (Dauerkarten), Ligageld, festen Sponsoren: 16 Klubs je Liga, alle KI. */
function spiel(geldRest: boolean): GameState {
  const gs = structuredClone(createSingleplayerGameState());
  gs.scenarioMeta = { ...(gs.scenarioMeta ?? {}), gameMode: "battle" } as GameState["scenarioMeta"];
  gs.seasonState.leagueByTeamId = Object.fromEntries(gs.teams.map((t, i) => [t.teamId, i < 16 ? "liga1" : "liga2"])) as never;
  gs.seasonState.teamControlSettings = Object.fromEntries(gs.teams.map((t) => [t.teamId, { controlMode: "ai" }])) as never;
  for (const t of gs.teams) t.cash = 40;
  let g = stempleArenaSpreizungNeuesSpiel(
    stempleArenaBeimAnlegen(stempleGeldVerteilungNeuesSpiel(stempleEigeneSponsorenNeuesSpiel(stempleLigageldNeuesSpiel(stempleSponsorRegelBeimAnlegen(stempleMedaillenBeimAnlegen(stempleFinanzenJeSpieltagBeimAnlegen(gs))))))),
  );
  if (geldRest) g = stempleGeldRestNeuesSpiel(g);
  return chooseSponsorOfferForAiTeams(ensureSeasonSponsorOffers(g), g.seasonState.teamControlSettings);
}

describe("Dauerkarten in der Geldregel", () => {
  it("die Vorschau vor Spieltag 1 rechnet mit genau den Dauerkarten, die Spieltag 1 bucht", () => {
    const g = spiel(true);
    let gewaehlt = g;
    for (const t of g.teams) gewaehlt = setzeDauerkarten(gewaehlt, t.teamId, standardDauerkarten(g, t.teamId).stufe);
    for (const t of g.teams) expect(ticketsSaisonbetrag(g, t.teamId)).toBeCloseTo(ticketsSaisonbetrag({ ...gewaehlt, teams: g.teams }, t.teamId), 1);
    const gebucht = bucheSpieltagFinanzen(g, g.season.matchdayIds![0]!);
    for (const t of g.teams) expect(holeArenaStand(gebucht, t.teamId).dauerkarten!.geld).toBe(standardDauerkarten(g, t.teamId).geld);
  });

  it("der Aufschlag gegenueber reinen Tageskarten geht vom TV-Geld und Sponsor ab, die Gesamtsumme bleibt", () => {
    const g = spiel(true);
    // Dieselbe Rechnung mit Null-Dauerkarten (gewaehlt, aber leer): der Stand vor der Korrektur.
    const leer = {
      ...g,
      seasonState: {
        ...g.seasonState,
        arena: Object.fromEntries(
          g.teams.map((t) => [t.teamId, { ...holeArenaStand(g, t.teamId), dauerkarten: { ...standardDauerkarten(g, t.teamId), plaetze: { steh: 0, sitz: 0, loge: 0 }, geld: 0 } }]),
        ),
      },
    } as GameState;
    const mit = berechneGeldRestStand(g)!;
    const ohne = berechneGeldRestStand(leer)!;
    const aufschlag = g.teams.reduce((s, t) => s + ticketsSaisonbetrag(g, t.teamId) - ticketsSaisonbetrag(leer, t.teamId), 0);
    const eigen = (x: typeof mit) => x.planEigen[1] + x.planEigen[2];
    const rest = (x: typeof mit) => x.restJeLiga[1] + x.restJeLiga[2];
    expect(aufschlag).toBeGreaterThan(1);
    expect(eigen(mit) - eigen(ohne)).toBeCloseTo(aufschlag, 0);
    expect(rest(ohne) - rest(mit)).toBeCloseTo(aufschlag, 0);
    expect(eigen(mit) + rest(mit)).toBeCloseTo(eigen(ohne) + rest(ohne), 0);
  });

  it("ohne Stempel (laufendes Spiel) bleibt die Vorschau wie bisher ohne Dauerkarten", () => {
    const g = spiel(false);
    for (const t of g.teams) {
      const gewaehlt = setzeDauerkarten(g, t.teamId, standardDauerkarten(g, t.teamId).stufe);
      expect(holeArenaStand(g, t.teamId).dauerkarten).toBeNull();
      // Erst die Wahl bringt das Dauerkarten-Geld in die Vorschau.
      expect(ticketsSaisonbetrag(g, t.teamId)).not.toBe(ticketsSaisonbetrag(gewaehlt, t.teamId));
    }
  });
});
