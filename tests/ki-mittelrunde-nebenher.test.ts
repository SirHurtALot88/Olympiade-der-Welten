/**
 * WAEHREND DER KI-RUNDE WEITERSPIELEN (23.12.): Die Runde gibt nach jedem Haeppchen ab. Speichert in dieser Zeit ein Mensch, darf die KI ihn nicht
 * mit ihrem alten Stand ueberschreiben, und ein Browser, der die neuen Kaeufe noch nicht kennt, darf die Kaeufe nicht zuruecknehmen.
 */
import { describe, expect, it, vi } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { makeRosterEntry, makeTeam } from "./_fixtures/game-entity-fixtures";

vi.mock("@/lib/market/transfermarkt-local-service", () => ({
  flushLocalTransfermarktRunContext: (context: {
    save: { saveId: string; gameState: unknown };
    deferredWrites: number;
    persistence: { saveSingleplayerState: (id: string, gs: unknown) => unknown };
  }) => {
    context.save = context.persistence.saveSingleplayerState(context.save.saveId, context.save.gameState) as typeof context.save;
    context.deferredWrites = 0;
  },
}));

const { kiAtempause } = await import("@/lib/ai/ki-atempause");
const { istHinterKiRunde, mitNaechstemStand } = await import("@/lib/ai/ki-mittelrunde");
const { mischeEigeneEingabenAufServerstand } = await import("@/lib/foundation/fremde-teams-schutz");

function stand(): GameState {
  return {
    season: { id: "season-1" },
    teams: [makeTeam({ teamId: "KI" }), makeTeam({ teamId: "M", humanControlled: true })],
    teamIdentities: [],
    rosters: [makeRosterEntry({ id: "r1", teamId: "KI", playerId: "k1" }), makeRosterEntry({ id: "r2", teamId: "M", playerId: "m1" })],
    players: [
      { id: "k1", name: "K1" },
      { id: "m1", name: "M1", trainingMode: "leicht" },
    ],
    transferHistory: [],
    seasonState: {
      teamControlSettings: { KI: { controlMode: "ai" }, M: { controlMode: "manual", ownerId: "user_local" } },
      lineupDrafts: [],
      kiMittelRunde: { seasonId: "season-1", status: "offen", seit: "", versuche: 1, fertigePhasen: [], kaeufe: 0, verkaeufe: 0, stand: 1 },
    },
  } as unknown as GameState;
}

/** Die KI kauft einen Spieler. */
const kiKauft = (gs: GameState, playerId: string): GameState => ({
  ...gs,
  rosters: [...gs.rosters, makeRosterEntry({ id: `r-${playerId}`, teamId: "KI", playerId })],
});
/** Der Mensch speichert seine Aufstellung. */
const menschStelltAuf = (gs: GameState): GameState =>
  ({ ...gs, seasonState: { ...gs.seasonState, lineupDrafts: [{ teamId: "M", playerId: "m1" }] } }) as unknown as GameState;

describe("KI-Runde neben dem Menschen", () => {
  it("speichert der Mensch waehrend der Atempause, rechnet die KI auf seinem Stand weiter", async () => {
    let zaehler = 0;
    let platte = { saveId: "s", updatedAt: "0", gameState: stand() };
    const persistence = {
      getSaveById: () => structuredClone(platte),
      getSaveVersionMetadata: () => ({ updatedAt: platte.updatedAt }),
      saveSingleplayerState: (_id: string, gameState: GameState) => {
        platte = { saveId: "s", updatedAt: String(++zaehler), gameState: structuredClone(gameState) };
        return structuredClone(platte);
      },
    };
    const context = { save: persistence.getSaveById(), persistence, deferredWrites: 0, pendingDerivationPlayerIds: [] as string[] };
    const buche = (playerId: string) => {
      context.save = { ...context.save, gameState: kiKauft(context.save.gameState, playerId) };
      context.deferredWrites += 1;
    };

    buche("neu1");
    const pause = kiAtempause(context as never, mitNaechstemStand);
    // Die Pause hat schon gespeichert und abgegeben: jetzt kommt die Anfrage des Menschen dran.
    persistence.saveSingleplayerState("s", menschStelltAuf(persistence.getSaveById().gameState));
    await pause;
    buche("neu2");
    await kiAtempause(context as never, mitNaechstemStand);

    expect(platte.gameState.seasonState.lineupDrafts).toHaveLength(1);
    expect(platte.gameState.rosters.map((r) => r.playerId)).toEqual(["k1", "m1", "neu1", "neu2"]);
    expect(platte.gameState.seasonState.kiMittelRunde?.stand).toBe(3);
  });

  it("ohne Buchung wird nicht geschrieben", async () => {
    const speichern = vi.fn();
    const persistence = { saveSingleplayerState: speichern, getSaveVersionMetadata: () => ({ updatedAt: "0" }) };
    await kiAtempause({ save: { saveId: "s", updatedAt: "0", gameState: stand() }, persistence, deferredWrites: 0 } as never, mitNaechstemStand);
    expect(speichern).not.toHaveBeenCalled();
  });

  it("veralteter Browser-Stand: eigene Eingaben gelten, die Kaeufe der KI bleiben", () => {
    const browser = menschStelltAuf(stand());
    browser.players = browser.players.map((p) => (p.id === "m1" ? { ...p, trainingMode: "hart" } : p)) as GameState["players"];
    const server = mitNaechstemStand(kiKauft(stand(), "neu1"));

    expect(istHinterKiRunde(browser, server)).toBe(true);
    const gemischt = mischeEigeneEingabenAufServerstand(browser, server, null);

    expect(gemischt.rosters.map((r) => r.playerId)).toEqual(["k1", "m1", "neu1"]);
    expect(gemischt.seasonState.lineupDrafts).toEqual([{ teamId: "M", playerId: "m1" }]);
    expect(gemischt.players.find((p) => p.id === "m1")).toMatchObject({ trainingMode: "hart" });
    expect(gemischt.seasonState.kiMittelRunde?.stand).toBe(2);
  });

  it("aktueller Browser-Stand: alles wie immer", () => {
    expect(istHinterKiRunde(stand(), stand())).toBe(false);
  });
});
