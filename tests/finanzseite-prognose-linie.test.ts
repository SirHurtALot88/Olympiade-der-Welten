import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { createFreshSeasonOneGameState } from "@/lib/game-state/singleplayer-state";
import { stempleFinanzenJeSpieltagBeimAnlegen } from "@/lib/finance/finanzen-je-spieltag";
import { arenaAktiv, stempleArenaBeimAnlegen } from "@/lib/arena/arena-regel";
import { erwartungJeHeimspiel } from "@/lib/arena/arena-guv";
import { buildFinanzSeiteModell } from "@/lib/finance/finanzseite-modell";
import { sponsorBasisJahr } from "@/lib/sponsor/sponsor-settlement-service";
import { stempleLigageldNeuesSpiel } from "@/lib/resolve/ligageld";
import { stempleSponsorRegelBeimAnlegen } from "@/lib/resolve/sponsor-regel";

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

  it("eine Buchung für einen späteren Spieltag steckt schon in der Kasse: die Station „heute“ zeigt die Kasse (30.12.)", () => {
    const spaeter = { id: "t-spaeter", playerId: "p-x", seasonId: basis.season.id, matchdayId: basis.season.matchdayIds[2], transferType: "buy", fromTeamId: null, toTeamId: TEAM, fee: 3, salary: 0, happenedAt: "2026-12-30T00:00:00.000Z" };
    const gs = { ...basis, transferHistory: [...(basis.transferHistory ?? []), spaeter] } as unknown as GameState;
    const m = modell(gs);
    expect(m.verlauf[0]!.kasse).toBeCloseTo(m.kasse, 2);
    expect(m.verlauf[0]!.zeilen.length).toBeGreaterThan(modell(basis).verlauf[0]!.zeilen.length);
  });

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

  it("schon bezahlte Ereignis-Briefe stehen nicht noch einmal unter „Noch zu buchen“, offene Vorschuss-Raten schon (Generalprobe 23.12.)", () => {
    const brief = { id: "e1", teamId: TEAM, seasonId: basis.seasonState.seasonId, matchdayId: basis.season.matchdayIds[0], titel: "Spielschulden", zurueck: 1,
      antwort: { spieltag: 1, wirkung: [{ art: "kasse", betrag: 3, an: "x" }, { art: "vorschuss", spielerId: "p", wer: "x", betrag: 3, raten: 5 }] } };
    const gs = { ...basis, seasonState: { ...basis.seasonState, ereignisBuch: { version: 1, eintraege: [brief] } } } as unknown as GameState;
    const fake = (mitBrief: boolean) => ({ status: "ready", team: { guv: mitBrief ? -13 : -10, guvPosten: mitBrief ? [{ key: "ereignisse", label: "Ereignis-Briefe", amount: -3, counted: true }] : [], transfer: { net: 0 } } }) as never;
    const ohne = buildFinanzSeiteModell(basis, TEAM, fake(false));
    const mit = buildFinanzSeiteModell(gs, TEAM, fake(true));
    expect(mit.prognoseEnde - ohne.prognoseEnde).toBeCloseTo(2.4, 6);
    const posten = mit.verlauf[mit.verlauf.length - 1]!.prognosePosten ?? [];
    expect(posten.some((p) => p.key === "ereignisse")).toBe(false);
    expect(posten.find((p) => p.key === "vorschuss_raten")?.betrag).toBeCloseTo(2.4, 6);
  });

  it("vor dem Draft ohne Gehälter ist die Lage nicht „Knapp“ (Rundgang 3, M5)", () => {
    const m = modell(basis);
    expect(m.gehaltSaison).toBe(0);
    expect(m.lage.titel).toBe("Solide");
    expect(m.lage.text).toContain("Noch keine Gehälter");
  });

  it("TV-Gelder, die je Spieltag auch ohne Sponsorvertrag gebucht werden, stehen in GuV und Saisonende (Rundgang 3, M5)", () => {
    const battle = { ...basis, scenarioMeta: { ...(basis.scenarioMeta ?? {}), gameMode: "battle" } } as GameState;
    const gs = stempleLigageldNeuesSpiel(stempleSponsorRegelBeimAnlegen(battle));
    const tv = sponsorBasisJahr(gs, TEAM);
    expect(tv).toBeGreaterThan(0);
    const bereit = { status: "ready", team: { guv: 10, totalIncome: 10, totalExpenses: 0, guvPosten: [], transfer: { net: 0 } } } as never;
    const m = buildFinanzSeiteModell(gs, TEAM, bereit);
    expect(m.guvPrognose).toBeCloseTo(10 + tv, 1);
    expect(m.finanzen!.totalIncome).toBeCloseTo(10 + tv, 1);
    expect(m.prognoseEnde - gs.teams.find((t) => t.teamId === TEAM)!.cash).toBeCloseTo(10 + tv, 1);
  });
});
