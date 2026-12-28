/**
 * KI-EINKAUFSRUNDE ZUR SAISONMITTE UEBERLEBT EINEN NEUSTART (23.12.).
 *
 * Ein kleiner Markt (2 KI-Klubs, 1 Mensch) und eine nachgestellte Transfersitzung, die Buchung fuer Buchung speichert. Der „Neustart“
 * bricht nach der k-ten Buchung ab (die Sitzung kommt nie zurueck), verwirft alles im Prozess und laedt die Module neu; uebrig bleibt nur der
 * Spielstand. Verlangt: Ergebnis wie beim ununterbrochenen Lauf, jeder Verkauf und Kauf genau einmal -- fuer JEDE Abbruchstelle.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { makeRosterEntry, makeTeam, makeTeamIdentity } from "./_fixtures/game-entity-fixtures";

const ablage = vi.hoisted(() => ({
  stand: null as unknown as { saveId: string; name: string; status: "active"; updatedAt: string; gameState: unknown },
  buchungen: 0,
  abbruchNach: Number.POSITIVE_INFINITY,
  abgebrochen: false,
  nurImSpeicher: false,
  sitzungen: [] as string[],
  managerTeams: [] as string[],
}));

function persistenz() {
  return {
    getSaveById: (id: string) => (id === "s" ? structuredClone(ablage.stand) : null),
    saveSingleplayerState: (_id: string, gameState: unknown) => {
      ablage.stand = { ...ablage.stand, gameState: structuredClone(gameState) };
      return structuredClone(ablage.stand);
    },
    listSaves: () => [{ saveId: "s", name: "s", status: "active" }],
  };
}

/** Eine Buchung speichern; ist die Abbruchstelle erreicht, antwortet der „Prozess“ nie mehr. */
async function buche(aendern: (gameState: GameState) => GameState) {
  if (ablage.abgebrochen) await new Promise(() => undefined);
  persistenz().saveSingleplayerState("s", aendern(persistenz().getSaveById("s")!.gameState as GameState));
  ablage.buchungen += 1;
  if (ablage.buchungen >= ablage.abbruchNach) {
    ablage.abgebrochen = true;
    await new Promise(() => undefined);
  }
}

const kader = (gs: GameState, teamId: string) => gs.rosters.filter((r) => r.teamId === teamId);

function transfer(gs: GameState, art: "buy" | "sell", teamId: string, playerId: string): GameState {
  const rosters =
    art === "sell"
      ? gs.rosters.filter((r) => r.playerId !== playerId)
      : [...gs.rosters, makeRosterEntry({ id: `r-${playerId}`, teamId, playerId })];
  return {
    ...gs,
    rosters,
    transferHistory: [
      ...gs.transferHistory,
      {
        id: `${art}-${playerId}-${gs.transferHistory.length}`,
        playerId,
        seasonId: gs.season.id,
        seasonLabel: "1",
        transferType: art,
        fromTeamId: art === "sell" ? teamId : null,
        toTeamId: art === "buy" ? teamId : null,
        source: art === "sell" ? "ai_organic_squad_sell" : "ai_preseason_market_buy",
        fee: 1,
        salary: 1,
        marketValue: 1,
        remainingContractLength: 1,
        happenedAt: new Date().toISOString(),
      },
    ],
  };
}

vi.mock("@/lib/persistence/persistence-service", () => ({ createPersistenceService: () => persistenz() }));
vi.mock("@/lib/persistence/gesammelt-speichern", () => ({
  gesammeltSpeichern: (_id: string, ablauf: () => unknown) => ablauf(),
  istNurImSpeicher: () => ablage.nurImSpeicher,
  // Bündeln selbst prüft `tests/gebuendelt-speichern.test.ts`; hier bucht jeder Schritt direkt (der strengere Fall für den Neustart).
  gebuendeltSpeichern: (_id: string, ablauf: () => unknown) => ablauf(),
  gebuendelteAtempause: (pause: () => unknown) => pause(),
  istGebuendelt: () => false,
}));
vi.mock("@/lib/ai/ai-transfer-window-session-service", () => ({
  runTransferWindowSession: async (input: { phase: string; targetTeamIds: string[] }) => {
    ablage.sitzungen.push(input.phase);
    let anzahl = 0;
    for (const teamId of input.targetTeamIds) {
      const stand = () => persistenz().getSaveById("s")!.gameState as GameState;
      if (input.phase === "fenster_verkauf") {
        // Je Sitzung hoechstens ein Verkauf je Team (wie die Obergrenze der echten Sitzung).
        const erster = kader(stand(), teamId)[0];
        if (erster) {
          await buche((gs) => transfer(gs, "sell", teamId, erster.playerId));
          anzahl += 1;
        }
      } else {
        while (kader(stand(), teamId).length < 3) {
          const gs = stand();
          const vergeben = new Set([...gs.rosters.map((r) => r.playerId), ...gs.transferHistory.map((t) => t.playerId)]);
          const frei = Array.from({ length: 20 }, (_, i) => `frei-${i}`).find((id) => !vergeben.has(id))!;
          await buche((aktuell) => transfer(aktuell, "buy", teamId, frei));
          anzahl += 1;
        }
      }
    }
    return { appliedBuys: input.phase === "fenster_verkauf" ? 0 : anzahl, appliedSells: input.phase === "fenster_verkauf" ? anzahl : 0, warnings: [], blockingReasons: [] };
  },
}));
vi.mock("@/lib/ai/ai-market-plan-apply-service", () => ({ applyAiMarketPlanLocally: vi.fn() }));
vi.mock("@/lib/ai/ai-manager-apply-service", () => ({
  applyAiManagerPlan: (input: { teamIds: string[] }) => {
    ablage.managerTeams.push(...input.teamIds);
    return { actions: [], warnings: [], blockers: [] };
  },
}));
vi.mock("@/lib/ai/ai-team-management-preview-service", () => ({
  buildAiLeagueManagementPreviewMitLuft: async (gameState: GameState) => ({ teams: gameState.teams.map((team) => ({ teamId: team.teamId })), generatedAt: "" }),
}));
vi.mock("@/lib/ai/ai-injury-depth-topup-service", () => ({ applyAiInjuryDepthTopup: () => ({ playersBoughtTotal: 0, warnings: [] }) }));
vi.mock("@/lib/ai/ai-mindestkader-service", () => ({ applyAiMindestkader: () => ({ playersBoughtTotal: 0, warnings: [] }) }));
vi.mock("@/lib/ai/ki-kassensturz", () => ({
  fuehreKiKassensturzAus: () => ({ notkredite: [], kredite: [], imMinus: [], notverkaeufe: [], nochImMinus: [], warnings: [] }),
}));
vi.mock("@/lib/finance/saison-kredit", () => ({ sichereKiZahlungsfaehigkeit: (gs: unknown) => ({ gameState: gs, kredite: [] }) }));
vi.mock("@/lib/ai/ai-notkader-service", () => ({ fuelleKiNotkader: () => ({ teams: [] }) }));
vi.mock("@/lib/ai/ai-picks-run-service", () => ({ runAiPicksExecutePreview: vi.fn() }));
vi.mock("@/lib/ai/ai-loan-decision-service", () => ({ resolveAiLoanDecision: () => ({ shouldBorrow: false }) }));

function ausgangsstand(): GameState {
  return {
    gamePhase: "season_active",
    season: { id: "season-1", name: "Season 1", currentMatchday: 11, matchdayIds: Array.from({ length: 20 }, (_, i) => `md-${i + 1}`) },
    matchdayState: { matchdayId: "md-11", status: "planning" },
    teams: [makeTeam({ teamId: "A" }), makeTeam({ teamId: "B" }), makeTeam({ teamId: "M", humanControlled: true })],
    teamIdentities: ["A", "B", "M"].map((teamId) => makeTeamIdentity({ teamId })),
    rosters: ["A", "B", "M"].flatMap((teamId) => [1, 2].map((n) => makeRosterEntry({ id: `r-${teamId}${n}`, teamId, playerId: `${teamId}${n}` }))),
    players: [],
    transferHistory: [],
    seasonState: {
      matchdayResults: [],
      transferMitte: { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] },
    },
  } as unknown as GameState;
}

const gs = () => ablage.stand.gameState as GameState;
const ergebnis = () => ({
  kader: gs().rosters.map((r) => `${r.teamId}:${r.playerId}`).sort(),
  transfers: gs().transferHistory.map((t) => `${t.transferType}:${t.fromTeamId ?? t.toTeamId}:${t.playerId}`),
});

/** Frischer Prozess: nichts im Speicher ausser dem Spielstand. */
async function neuerProzess() {
  delete (globalThis as { __olyKiLaeufe?: unknown }).__olyKiLaeufe;
  ablage.abgebrochen = false;
  ablage.abbruchNach = Number.POSITIVE_INFINITY;
  vi.resetModules();
  return {
    runde: await import("@/lib/ai/ki-mittelrunde"),
    lauf: await import("@/lib/ai/ai-preseason-background-service"),
    nachholen: await import("@/lib/ai/ki-mittelrunde-nachholen"),
  };
}

async function zuerstAbbrechen(nachBuchung: number) {
  const prozess = await neuerProzess();
  ablage.abbruchNach = ablage.buchungen + nachBuchung;
  prozess.lauf.starteKiMittelFensterLaufImHintergrund({ saveId: "s", logPrefix: "[test]", persistence: persistenz() as never });
  await vi.waitFor(() => expect(ablage.abgebrochen).toBe(true));
}

beforeEach(async () => {
  ablage.buchungen = 0;
  ablage.sitzungen = [];
  ablage.managerTeams = [];
  const { runde } = await neuerProzess();
  ablage.stand = { saveId: "s", name: "s", status: "active", updatedAt: "", gameState: runde.merkeMittelRundeOffen(ausgangsstand()) };
});
afterEach(() => vi.restoreAllMocks());

describe("KI-Mittelrunde nach einem Neustart", () => {
  it("der Spieltagsabschluss merkt die Runde als offen", () => {
    expect(gs().seasonState.kiMittelRunde).toMatchObject({ seasonId: "season-1", status: "offen", versuche: 0 });
  });

  it("ununterbrochen: Runde fertig", async () => {
    const { nachholen } = await neuerProzess();
    await nachholen.holeOffeneMittelRundenNach(persistenz() as never);
    expect(gs().seasonState.kiMittelRunde).toMatchObject({ status: "fertig", kaeufe: 4, verkaeufe: 2 });
    // 2 Verkaeufe, dann je Klub von 1 auf 3 Spieler.
    expect(ergebnis().transfers).toHaveLength(6);
    // Manager-Aktionen nur fuer die KI-Klubs, jeder genau einmal; der Klub des Menschen bleibt unangetastet.
    expect(ablage.managerTeams).toEqual(["A", "B"]);
    expect(gs().seasonState.aiPreseasonAutomationRuns?.["season-1@mitte"]).toMatchObject({ status: "completed", transferBuysApplied: 4, transferSellsApplied: 2 });
  });

  it("Abbruch nach JEDER Buchung: nachgeholt gleicht dem ununterbrochenen Lauf, nichts doppelt", async () => {
    const start = structuredClone(ablage.stand);
    const { nachholen } = await neuerProzess();
    await nachholen.holeOffeneMittelRundenNach(persistenz() as never);
    const soll = ergebnis();
    const buchungen = ablage.buchungen;
    expect(buchungen).toBe(6);

    for (let k = 1; k <= buchungen; k += 1) {
      ablage.stand = structuredClone(start);
      await zuerstAbbrechen(k);
      expect(gs().seasonState.kiMittelRunde?.status, `k=${k}`).toBe("offen");
      expect(gs().seasonState.aiPreseasonAutomationRuns?.["season-1@mitte"]?.status).toBe("running");

      const neu = await neuerProzess();
      expect(await neu.nachholen.holeOffeneMittelRundenNach(persistenz() as never)).toEqual(["s"]);
      expect(ergebnis(), `k=${k}`).toEqual(soll);
      expect(gs().seasonState.kiMittelRunde?.status).toBe("fertig");

      // Ein weiterer Neustart holt nichts mehr nach.
      const nochmal = await neuerProzess();
      expect(await nochmal.nachholen.holeOffeneMittelRundenNach(persistenz() as never)).toEqual([]);
    }
  });

  it("fertige Abschnitte laufen nicht noch einmal", async () => {
    await zuerstAbbrechen(3); // nach der Verkaufsrunde, im ersten Kauf
    const { nachholen } = await neuerProzess();
    ablage.sitzungen = [];
    await nachholen.holeOffeneMittelRundenNach(persistenz() as never);
    expect(ablage.sitzungen).toEqual(["preseason", "preseason"]);
  });

  it("nach drei abgebrochenen Anlaeufen gibt die Runde den Spielstand frei", async () => {
    for (let i = 0; i < 3; i += 1) await zuerstAbbrechen(1);
    const { nachholen, runde } = await neuerProzess();
    await nachholen.holeOffeneMittelRundenNach(persistenz() as never);
    expect(gs().seasonState.kiMittelRunde).toMatchObject({ status: "fertig", aufgegeben: true });
    expect(runde.mittelRundeOffen(gs())).toBe(false);
  });

  it("Weiterspielen ist gesperrt, solange die Runde offen ist", async () => {
    await zuerstAbbrechen(1);
    await neuerProzess();
    const { runLocalMatchdayAutoRun, MATCHDAY_AUTO_RUN_CONFIRM_TOKEN } = await import("@/lib/season/matchday-auto-run-service");
    ablage.abgebrochen = false;
    const antwort = await runLocalMatchdayAutoRun(
      { saveId: "s", seasonId: "season-1", matchdayId: "md-11", execute: true, confirmToken: MATCHDAY_AUTO_RUN_CONFIRM_TOKEN, options: { arenaModus: "hintergrund" } },
      persistenz() as never,
    );
    expect(antwort).toMatchObject({ ok: false, status: "blocked", blockingReasons: ["ki_mittelrunde_laeuft"] });
    // Die Sperre hat den Lauf zugleich wieder angestossen; er wird fertig und gibt frei.
    await vi.waitFor(() => expect(gs().seasonState.kiMittelRunde?.status).toBe("fertig"));
  });

  it("Vorrechnen im Speicher bleibt gesperrt und stoesst keinen Lauf an", async () => {
    const { nachholen } = await neuerProzess();
    ablage.nurImSpeicher = true;
    const offen = await nachholen.holeMittelRundeNach({ saveId: "s", persistence: persistenz() as never, logPrefix: "[test]" });
    await offen!.lauf;
    ablage.nurImSpeicher = false;
    expect(offen).not.toBeNull();
    expect(ablage.buchungen).toBe(0);
    expect(gs().seasonState.kiMittelRunde).toMatchObject({ status: "offen", versuche: 0 });
  });

  it("alter Spielstand ohne Marke: nichts wird nachgeholt, ein liegengebliebenes „running“ bleibt", async () => {
    const alt = ausgangsstand();
    alt.seasonState.aiPreseasonAutomationRuns = {
      "season-1@mitte": { status: "running", startedAt: new Date().toISOString() },
    } as never;
    ablage.stand.gameState = alt;
    const { nachholen, lauf, runde } = await neuerProzess();
    expect(await nachholen.holeOffeneMittelRundenNach(persistenz() as never)).toEqual([]);
    expect(lauf.starteKiMittelFensterLaufImHintergrund({ saveId: "s", logPrefix: "[test]", persistence: persistenz() as never })).toMatchObject({
      gestartet: false,
      grund: "lauf_running",
    });
    expect(runde.merkeMittelRundeOffen(alt)).toBe(alt);
    expect(ablage.buchungen).toBe(0);
  });
});
