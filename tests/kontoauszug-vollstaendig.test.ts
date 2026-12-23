import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { createFreshSeasonOneGameState } from "@/lib/game-state/singleplayer-state";
import { buildKontoauszuege } from "@/lib/finance/kontoauszug";
import { berechneVorstandBudgetStand } from "@/lib/finance/vorstand-budgetfreigabe";
import { applyEarlyPayoff, originateLoan } from "@/lib/finance/loan-service";
import { buildFinanzSeiteModell } from "@/lib/finance/finanzseite-modell";
import { buildFinancesViewModel } from "@/lib/foundation/finances/finances-view-model";

/**
 * KONTOAUSZUG VOLLSTAENDIG (Backlog O6): Startkasse + Summe aller Zeilen = Kassenstand, je Team. Nur Anzeige, keine Buchung geaendert.
 * Quelle der Zeilen sind dieselben Ledger, die die Buchung schreibt (Kredit, Gebaeude, Sponsor-Ereignis, Startkasse).
 */

/** Rundungsrauschen: jede Zeile ist auf 0,01 gerundet, die Kasse bei jeder Buchung einzeln. */
const TOLERANZ = 0.15;

function rest(gs: GameState, teamId: string) {
  const a = buildKontoauszuege(gs).get(teamId)!;
  const cash = gs.teams.find((t) => t.teamId === teamId)!.cash;
  const summeAlle = a.zeilen.reduce((x, z) => x + z.betrag, 0);
  return { a, cash, restStartPlusSaldo: cash - a.startkasse - a.saldo, restSummeAlle: cash - summeAlle };
}

/** Neues Spiel wie `applyNewGameSetup`: Kasse = Budget + Staffel-Aufschlag, Stempel im Spielstand. */
function neuesSpiel(): GameState {
  const gs = createFreshSeasonOneGameState();
  const aufschlag: Record<string, number> = {};
  gs.teams.forEach((t, i) => (aufschlag[t.teamId] = 20 + 2 * (gs.teams.length - 1 - i)));
  return {
    ...gs,
    teams: gs.teams.map((t) => ({ ...t, cash: t.budget + aufschlag[t.teamId]! })),
    seasonState: { ...gs.seasonState, startbudgetStaffel: { regel: "neu", aufschlag, kaderStartkasse: 0 } },
  };
}

describe("Kontoauszug geht auf (O6)", () => {
  it("frisches Spiel: Startkasse = Kasse, keine Bewegung, je Team", () => {
    const gs = neuesSpiel();
    for (const t of gs.teams) {
      const r = rest(gs, t.teamId);
      expect(r.a.startkasse).toBeCloseTo(t.cash, 2);
      expect(r.a.zeilen.filter((z) => z.art === "startkasse")).toHaveLength(1);
      expect(Math.abs(r.restStartPlusSaldo)).toBeLessThan(TOLERANZ);
      expect(Math.abs(r.restSummeAlle)).toBeLessThan(TOLERANZ);
      // Die Startkasse ist keine Einnahme.
      expect(r.a.summeZufluss).toBe(0);
    }
  });

  it("Kredit (Bank und Team), Ablösung, Gebäudebau mit Bauzeit, Rückbau, Sponsor-Ereignis: jede Buchung hat ihre Zeile", () => {
    let gs = neuesSpiel();
    const [A, B] = [gs.teams[0]!.teamId, gs.teams[1]!.teamId];
    const bank = originateLoan(gs, { borrowerTeamId: A, principal: 12, termSeasons: 3, lenderType: "bank" }, { execute: true, emergency: true });
    expect(bank.ok).toBe(true);
    gs = bank.gameState;
    const team = originateLoan(gs, { borrowerTeamId: B, principal: 9, termSeasons: 2, lenderType: "team", lenderTeamId: A }, { execute: true, emergency: true });
    expect(team.ok).toBe(true);
    gs = team.gameState;
    const loanB = (gs.seasonState.loans ?? []).find((l) => l.borrowerTeamId === B)!;
    const abl = applyEarlyPayoff(gs, loanB.loanId, { execute: true });
    expect(abl.ok).toBe(true);
    gs = abl.gameState;

    // Gebaeude: Baubeginn (mit Bauzeit, Stufe bleibt), sofortiger Ausbau, Rueckbau mit Erstattung, Sponsor-Ereignis. Kasse wie die Buchung.
    const ev = (source: string, cost: number, id: string) => ({
      eventId: id, seasonId: gs.season.id, teamId: A, facilityId: "scouting_office", previousLevel: 1, nextLevel: source === "facility_build_started" ? 1 : 2,
      cost, timestamp: `2026-01-01T00:00:0${id.length % 10}.000Z`, source,
    });
    gs = {
      ...gs,
      teams: gs.teams.map((t) => (t.teamId === A ? { ...t, cash: t.cash - 7.5 - 4 + 2 + 3 } : t)),
      seasonState: {
        ...gs.seasonState,
        facilityEvents: [
          ev("facility_build_started", 7.5, "e1"),
          ev("manual_facility_upgrade", 4, "e22"),
          ev("manual_facility_downgrade", -2, "e333"),
          // Arena-Ausbau steht schon als `arena_ausbau`: nicht doppelt zaehlen (kein Cash hier, nur das Ereignis).
          { ...ev("manual_facility_upgrade", 99, "e4444"), facilityId: "arena_upgrade" },
        ] as never,
        sponsorEvents: [
          { eventId: "s1", saveId: "x", seasonId: gs.season.id, teamId: A, matchday: 1, eventType: "bonus", sponsorName: "Test", cashDelta: 3, status: "resolved", createdAt: "2026-01-02T00:00:00.000Z", message: "Bonus" },
          { eventId: "s2", saveId: "x", seasonId: gs.season.id, teamId: A, matchday: 2, eventType: "bonus", sponsorName: "Test", cashDelta: 50, status: "open", createdAt: "2026-01-03T00:00:00.000Z", message: "offen" },
        ] as never,
      },
    };

    const arten = (teamId: string) => new Set(buildKontoauszuege(gs).get(teamId)!.zeilen.map((z) => z.art));
    for (const art of ["startkasse", "kredit_aufnahme", "kredit_vergabe", "kredit_abloesung", "gebaeude_bau", "gebaeude_rueckbau", "sponsor_ereignis"]) {
      expect(arten(A).has(art as never), `Team A: ${art}`).toBe(true);
    }
    expect(arten(B).has("kredit_aufnahme")).toBe(true);
    expect(arten(B).has("kredit_abloesung")).toBe(true);
    expect(buildKontoauszuege(gs).get(A)!.zeilen.some((z) => z.text.includes("Baubeginn"))).toBe(true);
    for (const t of gs.teams) {
      const r = rest(gs, t.teamId);
      expect(Math.abs(r.restStartPlusSaldo), t.teamId).toBeLessThan(TOLERANZ);
      expect(Math.abs(r.restSummeAlle), t.teamId).toBeLessThan(TOLERANZ);
    }
  });

  it("Kredit zählt nicht unter „Einnahmen bisher“, steht aber im Kontoauszug (Spieltest 22.12.)", () => {
    const gs0 = neuesSpiel();
    const A = gs0.teams[0]!.teamId;
    const bank = originateLoan(gs0, { borrowerTeamId: A, principal: 12, termSeasons: 3, lenderType: "bank" }, { execute: true, emergency: true });
    expect(bank.ok).toBe(true);
    const gs = bank.gameState;
    expect(buildKontoauszuege(gs).get(A)!.summeZufluss).toBeCloseTo(12, 2);
    expect(buildFinanzSeiteModell(gs, A, buildFinancesViewModel(gs, A)).einnahmenBisher).toBeCloseTo(0, 2);
  });

  it("Sponsor-Ereignis nennt den Sponsor nur einmal", () => {
    const gs0 = neuesSpiel();
    const A = gs0.teams[0]!.teamId;
    const event = { saveId: "x", seasonId: gs0.season.id, teamId: A, matchday: 1, eventType: "bonus", sponsorName: "Cisko Networking", cashDelta: 3, status: "resolved", createdAt: "2026-01-02T00:00:00.000Z" };
    const gs: GameState = {
      ...gs0,
      seasonState: { ...gs0.seasonState, sponsorEvents: [{ ...event, eventId: "s1", message: "Cisko Networking: Bonus" }, { ...event, eventId: "s2", message: "Bonus zwei" }] as never },
    };
    const texte = buildKontoauszuege(gs).get(A)!.zeilen.filter((z) => z.art === "sponsor_ereignis").map((z) => z.text).sort();
    expect(texte).toEqual(["Cisko Networking: Bonus", "Cisko Networking: Bonus zwei"]);
  });

  it("Nula-Sonderregel: ein Kauf mit netCashImpact = -fee ist ein Abfluss, kein Zufluss", () => {
    const gs0 = neuesSpiel();
    const t = gs0.teams[0]!;
    const gs: GameState = {
      ...gs0,
      teams: gs0.teams.map((x) => (x.teamId === t.teamId ? { ...x, cash: x.cash - 4.63 } : x)),
      transferHistory: [
        { transferType: "buy", source: "nula_mascot_rule_buy", fee: 4.63, netCashImpact: -4.63, toTeamId: t.teamId, fromTeamId: null, seasonId: gs0.season.id,
          matchdayId: "matchday-1", playerId: "p-nula", playerName: "Nula", happenedAt: "2026-01-01T00:00:00.000Z" } as never,
      ],
    };
    const r = rest(gs, t.teamId);
    expect(Math.abs(r.restStartPlusSaldo)).toBeLessThan(TOLERANZ);
  });
});

describe("Vorstand-Budget zaehlt Kaeufe mit fee", () => {
  it("ein Nula-Kauf (netCashImpact = -fee) senkt die Ausgaben nicht", () => {
    const gs0 = neuesSpiel();
    const t = gs0.teams[0]!;
    const kauf = (netCashImpact?: number) => ({
      transferType: "buy", source: "nula_mascot_rule_buy", fee: 6, ...(netCashImpact != null ? { netCashImpact } : {}), toTeamId: t.teamId, fromTeamId: null,
      seasonId: gs0.season.id, matchdayId: "matchday-1", playerId: "p-nula", playerName: "Nula", happenedAt: "2026-01-01T00:00:00.000Z",
    }) as never;
    const mit = (e: never): GameState => ({ ...gs0, transferHistory: [e] });
    const ohne = berechneVorstandBudgetStand(mit(kauf()), t.teamId).investition.ausgegeben;
    const nula = berechneVorstandBudgetStand(mit(kauf(-6)), t.teamId).investition.ausgegeben;
    expect(ohne).toBeCloseTo(6, 2);
    expect(nula).toBeCloseTo(ohne, 2);
  });
});

/**
 * Gegen den echten Spielstand (Abbild aus `live-save`): `OLY_KONTO_ABBILD=/pfad/abbild.sqlite`. Ohne die Variable uebersprungen.
 * Die Datei wird KOPIERT (der Test-Aufraeumer loescht den Datenbankpfad der Testdatei), das Abbild bleibt unberuehrt.
 */
describe.skipIf(!process.env.OLY_KONTO_ABBILD)("Kontoauszug am Abbild des echten Spielstands", () => {
  it("die beiden neuesten Spielstaende gehen fuer jedes Team auf (Startkasse + Zeilen = Kasse)", async () => {
    const kopie = path.join(os.tmpdir(), `oly-konto-abbild-${process.pid}-${Date.now()}.sqlite`);
    fs.copyFileSync(process.env.OLY_KONTO_ABBILD!, kopie);
    process.env.OLY_APP_SQLITE_PATH = kopie;
    const { createPersistenceService } = await import("@/lib/persistence/persistence-service");
    const p = createPersistenceService();
    const saves = p.listSaves().slice(0, 2);
    expect(saves.length).toBeGreaterThan(0);
    for (const s of saves) {
      const gs = p.getSaveById(s.saveId)!.gameState;
      expect(gs.teams.length).toBeGreaterThan(0);
      for (const t of gs.teams) {
        const r = rest(gs, t.teamId);
        expect(Math.abs(r.restStartPlusSaldo), `${s.saveId} ${t.teamId}`).toBeLessThan(TOLERANZ);
        expect(Math.abs(r.restSummeAlle), `${s.saveId} ${t.teamId}`).toBeLessThan(TOLERANZ);
      }
    }
  });
});
