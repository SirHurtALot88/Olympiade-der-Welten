import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { createFreshSeasonOneGameState } from "@/lib/game-state/singleplayer-state";
import { stempleFinanzenJeSpieltagBeimAnlegen } from "@/lib/finance/finanzen-je-spieltag";
import { arenaAktiv, stempleArenaBeimAnlegen } from "@/lib/arena/arena-regel";
import { erwartungJeHeimspiel } from "@/lib/arena/arena-guv";
import { buildFinanzSeiteModell } from "@/lib/finance/finanzseite-modell";

/**
 * FINANZEN-PROGNOSE (19.12., Chris): die Linie ueber den offenen Spieltagen kennt Heim und Auswaerts, und der Endbalken zeigt nur,
 * was zur Linie noch fehlt (Kasse Ende minus Kasse des letzten Spieltags), nicht den Rest inklusive der Spieltage davor.
 */
const TEAM = "A-A";

function mitSpielplan(gs: GameState, heimGerade: boolean): GameState {
  const gegner = gs.teams.find((t) => t.teamId !== TEAM)!.teamId;
  const schedule = gs.season.matchdayIds.map((id, i) => {
    const heim = (i % 2 === 0) === heimGerade;
    return { matchdayId: id, homeTeamId: heim ? TEAM : gegner, awayTeamId: heim ? gegner : TEAM, disciplineId: "tdm" };
  });
  return { ...gs, seasonState: { ...gs.seasonState, schedule: [...schedule, ...(gs.seasonState.schedule ?? [])] } } as GameState;
}

function modell(gs: GameState) {
  return buildFinanzSeiteModell(gs, TEAM, { status: "not_ready" });
}

describe("Finanzseite: Prognose-Linie", () => {
  const basis = stempleFinanzenJeSpieltagBeimAnlegen(createFreshSeasonOneGameState());

  it("der Endbalken ist Kasse Ende minus Kasse des letzten Spieltags", () => {
    const m = modell(basis);
    const ende = m.verlauf[m.verlauf.length - 1]!;
    const letzter = m.verlauf[m.verlauf.length - 2]!;
    expect(ende.art).toBe("ende");
    expect(ende.balken).toBeCloseTo(Math.round((m.prognoseEnde - letzter.kasse) * 100) / 100, 2);
  });

  it("Heimspieltage tragen die Ticket-Erwartung, Auswaertsspieltage nicht (mit Arena-Regel)", () => {
    const gs = mitSpielplan(stempleArenaBeimAnlegen(basis), true);
    expect(arenaAktiv(gs)).toBe(true);
    const m = modell(gs);
    const offen = m.verlauf.filter((p) => p.art === "spieltag" && !p.gebucht);
    expect(offen.length).toBeGreaterThan(2);
    const heim = offen.filter((p) => (p.spieltag ?? 0) % 2 === 1).map((p) => p.bewegung);
    const aus = offen.filter((p) => (p.spieltag ?? 0) % 2 === 0).map((p) => p.bewegung);
    expect(erwartungJeHeimspiel(gs, TEAM)).toBeGreaterThan(0);
    expect(Math.min(...heim)).toBeGreaterThan(Math.max(...aus));
    expect(Math.min(...heim) - Math.max(...aus)).toBeCloseTo(erwartungJeHeimspiel(gs, TEAM), 1);
  });

  it("ohne Spielplan bleibt es beim Mittel: alle offenen Spieltage gleich", () => {
    const m = modell(basis);
    const offen = m.verlauf.filter((p) => p.art === "spieltag" && !p.gebucht);
    expect(new Set(offen.map((p) => p.bewegung)).size).toBe(1);
  });

  it("schon gebuchte Transfers werden von der Prognose nicht noch einmal abgezogen (GuV zählt sie nicht)", () => {
    const ohne = buildFinanzSeiteModell(basis, TEAM, { status: "not_ready" });
    const fake = { status: "ready", team: { guv: -10, guvPosten: [], transfer: { net: -300 } } } as never;
    const mit = buildFinanzSeiteModell(basis, TEAM, fake);
    const teamKasse = basis.teams.find((t) => t.teamId === TEAM)!.cash;
    expect(mit.prognoseEnde - teamKasse).toBeLessThan(5);
    expect(mit.prognoseEnde).toBeCloseTo(ohne.prognoseEnde - 10 + 0, 0);
  });
});
