/**
 * TRANSFER-BILANZ: Schreib- und Lieferweg (Review 07.12.) und Rueckweg/Notbremse nach gebuchter Halbzeit.
 * B1: der Browser darf `transferBilanzen`/`transferErwartungen` nie schreiben. S3: fremde Teams liefern nur Rang und Gesamt-Stufe.
 * S1: ein Ende-Urteil ohne Wirkung nimmt die Halbzeit-Wirkung aus der Abrechnung. S2: die Notbremse blendet alles aus und wirkt 0.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { buildTeamSeasonObjectiveSettlement, refreshTeamObjectiveState } from "@/lib/board/team-season-objectives-service";
import { bucheTransferBilanzNachSpieltag, friereTransferErwartungenEin } from "@/lib/board/transfer-bilanz";
import { transferBilanzenDesTeams, transferBilanzGebucht, transferBilanzZielEntwurf } from "@/lib/board/transfer-bilanz-ziel";
import type { GameState, TransferBilanzRecord } from "@/lib/data/olyDataTypes";
import { nebelKasseFuerBrowser, uebernehmeServerKassen } from "@/lib/finance/nebel-kasse-filter";
import { buildGameInboxItems } from "@/lib/foundation/game-inbox-service";

import { baueTransferBilanzSpielstand } from "./helpers/transfer-bilanz-spielstand";

const ENV = ["OLY_TRANSFER_BILANZ", "NEXT_PUBLIC_OLY_TRANSFER_BILANZ"] as const;
const gemerkt: Record<string, string | undefined> = {};
beforeEach(() => {
  for (const n of ENV) {
    gemerkt[n] = process.env[n];
    delete process.env[n];
  }
});
afterEach(() => {
  for (const n of ENV) {
    if (gemerkt[n] === undefined) delete process.env[n];
    else process.env[n] = gemerkt[n];
  }
});

/** Zwei Menschen: das erste Team gehoert user_local, das zweite Franky; der Rest ist KI. Beide haben Neuzugaenge. */
function zweiMenschen() {
  const { gs, tage, team, teams } = baueTransferBilanzSpielstand();
  const fremd = gs.rosters.find((r) => r.teamId === teams[1]!.teamId)!;
  const mitZweitem = {
    ...gs,
    rosters: gs.rosters.map((r) => (r.id === fremd.id ? { ...r, joinedSeasonId: gs.season.id, purchasePrice: 15 } : r)),
    seasonState: {
      ...gs.seasonState,
      teamControlSettings: {
        ...gs.seasonState.teamControlSettings,
        [team.teamId]: { teamId: team.teamId, controlMode: "manual", ownerId: "user_local", ownerSlot: "user_local" },
        [teams[1]!.teamId]: { teamId: teams[1]!.teamId, controlMode: "manual", ownerId: "franky_remote_placeholder", ownerSlot: "franky_remote_placeholder" },
      },
    },
  } as unknown as GameState;
  const server = bucheTransferBilanzNachSpieltag(friereTransferErwartungenEin(mitZweitem, tage[0]!), tage[9]!, "t");
  return { server, tage, team, fremdTeam: teams[1]!, fremdSpielerId: fremd.playerId };
}

describe("Transfer-Bilanz: Schreibweg (B1)", () => {
  it("der Browser kann Bilanzen und Erwartungen weder fuer fremde noch fuer eigene Teams ueberschreiben", () => {
    const { server, team } = zweiMenschen();
    expect(server.seasonState.transferBilanzen!.length).toBeGreaterThan(0);
    const gefaelscht = {
      ...server,
      seasonState: {
        ...server.seasonState,
        transferBilanzen: server.seasonState.transferBilanzen!.map((b) => ({ ...b, vertrauen: { ...b.vertrauen, wirkt: true, gebuchtGesamt: 0.3 } })),
        transferErwartungen: {},
      },
    } as GameState;
    const gespeichert = uebernehmeServerKassen(gefaelscht, server, "user_local");
    expect(gespeichert.seasonState.transferBilanzen).toBe(server.seasonState.transferBilanzen);
    expect(gespeichert.seasonState.transferErwartungen).toBe(server.seasonState.transferErwartungen);
    expect(transferBilanzGebucht(gespeichert, team.teamId)).toBe(transferBilanzGebucht(server, team.teamId));
  });

  it("auch ohne fremde Teams (Solo, alles gehoert dem Besitzer) und ein geloeschtes Feld kommt vom Server zurueck", () => {
    const { server } = zweiMenschen();
    const alleEigen = {
      ...server,
      seasonState: { ...server.seasonState, teamControlSettings: Object.fromEntries(server.teams.map((t) => [t.teamId, { teamId: t.teamId, controlMode: "manual", ownerId: "user_local", ownerSlot: "user_local" }])) },
    } as unknown as GameState;
    const geloescht = { ...alleEigen, seasonState: { ...alleEigen.seasonState, transferBilanzen: undefined, transferErwartungen: undefined } } as GameState;
    const gespeichert = uebernehmeServerKassen(geloescht, alleEigen, "user_local");
    expect(gespeichert.seasonState.transferBilanzen).toBe(alleEigen.seasonState.transferBilanzen);
    expect(gespeichert.seasonState.transferErwartungen).toBe(alleEigen.seasonState.transferErwartungen);
  });
});

describe("Transfer-Bilanz: Lieferweg (S3)", () => {
  it("fremde Teams liefern nur Rang und Gesamt-Stufe, das eigene Team alles", () => {
    const { server, team, fremdTeam, fremdSpielerId } = zweiMenschen();
    const browser = nebelKasseFuerBrowser(server, "user_local");
    const fremdeName = server.players.find((p) => p.id === fremdSpielerId)!.name;
    const fremd = browser.seasonState.transferBilanzen!.find((b) => b.teamId === fremdTeam.teamId)!;
    const original = server.seasonState.transferBilanzen!.find((b) => b.teamId === fremdTeam.teamId)!;
    expect(fremd.zeilen).toEqual([]);
    expect(fremd.rang).toEqual(original.rang);
    expect(fremd.gesamt.stufe).toBe(original.gesamt.stufe);
    expect(fremd.vertrauen.gebuchtGesamt).toBe(0);
    const fremdeErwartungen = Object.values(browser.seasonState.transferErwartungen ?? {}).filter((e) => e.teamId !== team.teamId);
    expect(fremdeErwartungen).toEqual([]);
    const rohText = JSON.stringify([browser.seasonState.transferBilanzen!.filter((b) => b.teamId !== team.teamId), browser.seasonState.transferErwartungen]);
    expect(rohText).not.toContain(fremdeName);
    const eigen = browser.seasonState.transferBilanzen!.find((b) => b.teamId === team.teamId)!;
    expect(eigen).toBe(server.seasonState.transferBilanzen!.find((b) => b.teamId === team.teamId));
    expect(eigen.zeilen.length).toBeGreaterThan(0);
    expect(Object.values(browser.seasonState.transferErwartungen ?? {}).some((e) => e.teamId === team.teamId)).toBe(true);
  });
});

/** Haelt die Halbzeit von Hand auf "wirkt, +0,15" und legt ein Ende-Urteil ohne Wirkung dahinter. */
function halbzeitGebuchtDannEndeOhneWirkung() {
  const { server, team, tage } = zweiMenschen();
  const halb = server.seasonState.transferBilanzen!.find((b) => b.teamId === team.teamId)!;
  const mitWirkung: TransferBilanzRecord = { ...halb, gesamt: { ...halb.gesamt, stufe: 5 }, vertrauen: { ...halb.vertrauen, wirkt: true, gebuchtGesamt: 0.15, saisonSumme: 0.3, gebuchtNeu: 0.15 } };
  const ende: TransferBilanzRecord = { ...mitWirkung, anlass: "ende", matchdayId: tage[19]!, vertrauen: { ...mitWirkung.vertrauen, wirkt: false, gebuchtGesamt: 0, saisonSumme: 0, gebuchtNeu: -0.15 } };
  const bilanzen = server.seasonState.transferBilanzen!.map((b) => (b === halb ? mitWirkung : b));
  const gs = (bis: TransferBilanzRecord[]) => ({ ...server, seasonState: { ...server.seasonState, transferBilanzen: bis } }) as GameState;
  return { halbGs: gs(bilanzen), endeGs: gs([...bilanzen, ende]), team };
}

const abrechnung = (g: GameState, teamId: string) => buildTeamSeasonObjectiveSettlement(g).rows.filter((r) => r.teamId === teamId && r.objectiveId === "vorstand-transfer-bilanz").reduce((s, r) => s + r.boardConfidenceDelta, 0);

describe("Transfer-Bilanz: Rueckweg nach der Halbzeit (S1)", () => {
  it("ein Ende-Urteil ohne Wirkung nimmt die Halbzeit-Wirkung auch aus dem gespeicherten Ziel und der Abrechnung", () => {
    const { halbGs, endeGs, team } = halbzeitGebuchtDannEndeOhneWirkung();
    // Zuerst steht die Halbzeit-Wirkung im gespeicherten Ziel ...
    const mitHalb = refreshTeamObjectiveState(halbGs);
    expect(mitHalb.seasonState.teamSeasonObjectives!.find((o) => o.teamId === team.teamId && o.objectiveId === "vorstand-transfer-bilanz")!.boardConfidenceDelta).toBe(0.15);
    expect(abrechnung(mitHalb, team.teamId)).toBe(0.15);
    // ... dann kommt das Ende ohne Wirkung: der Eintrag bleibt, traegt aber 0 (kein "status_stale" mit altem Delta).
    const nachEnde = refreshTeamObjectiveState({ ...mitHalb, seasonState: { ...mitHalb.seasonState, transferBilanzen: endeGs.seasonState.transferBilanzen } } as GameState);
    const eintrag = nachEnde.seasonState.teamSeasonObjectives!.find((o) => o.teamId === team.teamId && o.objectiveId === "vorstand-transfer-bilanz")!;
    expect(eintrag.boardConfidenceDelta).toBe(0);
    expect(abrechnung(nachEnde, team.teamId)).toBe(0);
    expect(transferBilanzZielEntwurf(endeGs, team.teamId)!.boardConfidenceDelta).toBe(0);
  });
});

describe("Transfer-Bilanz: Notbremse aus-sofort (S2)", () => {
  it("blendet Reiter, Karte und Meldung aus und die gebuchte Wirkung faellt auf 0", () => {
    const { halbGs, team } = halbzeitGebuchtDannEndeOhneWirkung();
    const mitHalb = refreshTeamObjectiveState(halbGs);
    expect(abrechnung(mitHalb, team.teamId)).toBe(0.15);
    process.env.OLY_TRANSFER_BILANZ = "aus-sofort";
    expect(transferBilanzenDesTeams(mitHalb, team.teamId)).toEqual([]);
    expect(transferBilanzGebucht(mitHalb, team.teamId)).toBe(0);
    expect(transferBilanzZielEntwurf(mitHalb, team.teamId)!.boardConfidenceDelta).toBe(0);
    const nachBremse = refreshTeamObjectiveState(mitHalb);
    expect(abrechnung(nachBremse, team.teamId)).toBe(0);
    const meldungen = buildGameInboxItems({ gameState: nachBremse, saveId: "s", activeTeamId: team.teamId, hostMode: true, now: "2026-12-07T10:00:00.000Z" }).filter((i) => i.source === "transfer_bilanz");
    expect(meldungen).toEqual([]);
  });
});

describe("Transfer-Bilanz: Notbremse im Lieferweg", () => {
  it("unter aus-sofort liefert der Server keine Bilanzen aus, auch nicht die eigenen und auch nicht bei Nebel aus", () => {
    const { server } = zweiMenschen();
    expect(nebelKasseFuerBrowser(server, "user_local").seasonState.transferBilanzen!.length).toBeGreaterThan(0);
    process.env.OLY_TRANSFER_BILANZ = "aus-sofort";
    expect(nebelKasseFuerBrowser(server, "user_local").seasonState.transferBilanzen).toEqual([]);
    const nebelAus = { ...server, scenarioMeta: { ...server.scenarioMeta, scoutingNebelAus: true } } as GameState;
    expect(nebelKasseFuerBrowser(nebelAus, "user_local").seasonState.transferBilanzen).toEqual([]);
  });
});
