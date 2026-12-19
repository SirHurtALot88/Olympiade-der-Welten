/**
 * WÄCHTER: VERKAUFEN NACH DEM SAISONABSCHLUSS (Auftrag 0c, Chris 28.11.).
 *
 * „nach der season kann ich nach dem abschluss in der teams ansicht oder über den drawer keine spieler verkaufen … hohe prio“
 * und die Regel „Verkaufen ist immer erlaubt“ (24.11.). Die Sperre sass in `isTransferSellPhaseOpen`
 * (`lib/market/transfer-window-policy.ts`): im gemeinsamen Fenster galt Verkaufen nur vor Spieltag 1 der neuen Saison,
 * am Saisonende stand es auf „Verträge öffnen … Kaufen und Verkaufen gehen zusammen im Transferfenster der neuen Saison“.
 *
 * Geprüft wird in vier Blöcken:
 *  1. Phasenpolitik über ALLE Phasen (Saison, Saisonende-Kette, Off-Season, Draft/Saisonstart) — dasselbe Tor, das die
 *     Route, die Teams-Ansicht und der Drawer fragen.
 *  2. Technische Sperre nur während der laufenden Saisonwechsel-Buchung, mit eigenem, benanntem Grund.
 *  3. Die Route (Mensch): Verkauf geht in jeder offenen Phase durch, im Raum/Mehrspieler entscheidet weiter der Besitz
 *     (`authorizeServerRoomWrite`) — Franky verkauft nicht für Chris' Team.
 *  4. KI: die KI-Verkaufswege laufen über Systemquellen am Tor vorbei und sind von der Phasenregel nicht betroffen.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { GamePhase, GameState } from "@/lib/data/olyDataTypes";
import { evaluateGamePhaseAction } from "@/lib/foundation/game-phase-action-policy";
import {
  getTransferWindowStatus,
  isSeasonTransitionBookingRunning,
  isTransferBuyPhaseOpen,
  isTransferSellPhaseOpen,
  SELL_BLOCKED_TRANSITION_RUNNING,
} from "@/lib/market/transfer-window-policy";
import { SEASON_TRANSITION_STEPS } from "@/lib/season/season-transition-steps";
import { getPhaseAfterStep } from "@/lib/season/season-transition-chain";

const SCHALTER = "OLY_TRANSFERFENSTER_GEMEINSAM";

const speicher = vi.hoisted(() => ({ save: null as unknown, eigentuemer: "user_local" }));
const execute = vi.hoisted(() => vi.fn());
const preview = vi.hoisted(() => vi.fn());

vi.mock("@/lib/market/transfermarkt-local-service", () => ({
  previewLocalTransfermarktSell: preview,
  executeLocalTransfermarktSell: execute,
}));
vi.mock("@/lib/persistence/persistence-service", () => ({
  createPersistenceService: () => ({ getSaveById: () => speicher.save }),
}));
vi.mock("@/lib/auth/session", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  resolveAuthoritativeWriteOwnerId: async () => speicher.eigentuemer,
}));


function stand(input: {
  gamePhase: GamePhase;
  currentMatchday?: number;
  matchdayStatus?: string;
  transition?: "applying" | "applied" | "idle";
  besitzer?: Record<string, string>;
  /** Stempel `transferWechsel` (19.12.): Standard "alt" = am Saisonende nur Verkauf; "neu" steht in tests/transfer-wechsel-fenster.test.ts. */
  wechsel?: "alt" | "neu";
}): GameState {
  const seasonId = "season-1";
  const md = input.currentMatchday ?? 10;
  return {
    gamePhase: input.gamePhase,
    ...(input.transition ? { seasonTransition: { status: input.transition } } : {}),
    season: { id: seasonId, currentMatchday: md, matchdayIds: Array.from({ length: 10 }, (_, i) => `${seasonId}-matchday-${i + 1}`) },
    matchdayState: { matchdayId: `${seasonId}-matchday-${md}`, status: input.matchdayStatus ?? "resolved" },
    teams: [
      { teamId: "D-P", name: "Death Peaches" },
      { teamId: "M-M", name: "Mayhem Mavericks" },
    ],
    seasonState: {
      matchdayResults: md > 1 || input.matchdayStatus === "resolved" ? [{ seasonId, matchdayId: `${seasonId}-matchday-${md}` }] : [],
      transferWechsel: { seasonId, wechsel: [{ ab: null, format: input.wechsel ?? "alt" }] },
      teamControlSettings: {
        "D-P": { teamId: "D-P", controlMode: "manual", ownerId: input.besitzer?.["D-P"] ?? "user_local" },
        "M-M": { teamId: "M-M", controlMode: "manual", ownerId: input.besitzer?.["M-M"] ?? "franky_remote_placeholder" },
      },
    },
  } as unknown as GameState;
}

/** Jede Station der Saisonende-Kette plus der Einstieg und der Altstand-Aufbau. */
const OFFSEASON_PHASEN: GamePhase[] = [
  "season_completed",
  ...SEASON_TRANSITION_STEPS.map(getPhaseAfterStep).filter((phase): phase is GamePhase => phase !== null),
  "preseason_management",
];

describe("Verkaufen in allen Phasen (gemeinsames Transferfenster, Standard)", () => {
  const vorher = process.env[SCHALTER];
  beforeEach(() => {
    delete process.env[SCHALTER];
  });
  afterEach(() => {
    if (vorher === undefined) delete process.env[SCHALTER];
    else process.env[SCHALTER] = vorher;
  });

  it("die Off-Season-Liste deckt die ganze Saisonende-Kette ab", () => {
    // Fällt eine Station aus der Kette heraus oder kommt eine dazu, soll dieser Test sie mitprüfen.
    expect(OFFSEASON_PHASEN).toEqual(expect.arrayContaining(["season_completed", "season_end_management", "transfer_sell_phase", "next_season_ready"]));
    expect(OFFSEASON_PHASEN.length).toBeGreaterThanOrEqual(10);
  });

  it.each(OFFSEASON_PHASEN)("Saisonende/Off-Season %s: Verkaufen offen, Kaufen zu", (phase) => {
    const s = stand({ gamePhase: phase });
    expect(isTransferSellPhaseOpen(s)).toBe(true);
    expect(evaluateGamePhaseAction(s, "sell_players")).toMatchObject({ allowed: true, reason: null });
    expect(isTransferBuyPhaseOpen(s)).toBe(false);
    expect(getTransferWindowStatus(s)).toMatchObject({ canSell: true, canBuy: false });
  });

  it("Saisonstart/Draft-Fenster der neuen Saison (vor Spieltag 1): Verkaufen UND Kaufen offen", () => {
    const s = stand({ gamePhase: "season_active", currentMatchday: 1, matchdayStatus: "open" });
    expect(evaluateGamePhaseAction(s, "sell_players").allowed).toBe(true);
    expect(evaluateGamePhaseAction(s, "buy_players").allowed).toBe(true);
    expect(getTransferWindowStatus(s).label).toBe("Transferfenster offen");
  });

  it("mitten in der Saison bleibt Verkaufen zu — mit lesbarem Grund-Code", () => {
    const s = stand({ gamePhase: "season_active", currentMatchday: 5, matchdayStatus: "open" });
    expect(evaluateGamePhaseAction(s, "sell_players")).toMatchObject({
      allowed: false,
      reason: "phase_blocked:sell_players:season_active",
    });
  });

  it("Schalter OLY_TRANSFERFENSTER_GEMEINSAM=0 stellt den alten Ablauf her (Verkauf nur am Saisonende)", () => {
    process.env[SCHALTER] = "0";
    expect(isTransferSellPhaseOpen(stand({ gamePhase: "season_end_management" }))).toBe(true);
    expect(isTransferSellPhaseOpen(stand({ gamePhase: "season_completed" }))).toBe(false);
    expect(isTransferSellPhaseOpen(stand({ gamePhase: "season_active", currentMatchday: 1, matchdayStatus: "open" }))).toBe(false);
  });
});

describe("Technische Sperre: nur während die Saisonwechsel-Buchung läuft", () => {
  it.each(OFFSEASON_PHASEN)("%s: bei laufender Buchung zu, mit benanntem Grund", (phase) => {
    const s = stand({ gamePhase: phase, transition: "applying" });
    expect(isSeasonTransitionBookingRunning(s)).toBe(true);
    expect(isTransferSellPhaseOpen(s)).toBe(false);
    expect(evaluateGamePhaseAction(s, "sell_players")).toMatchObject({ allowed: false, reason: SELL_BLOCKED_TRANSITION_RUNNING });
  });

  it.each(["applied", "idle"] as const)("Buchung %s: sofort wieder offen", (status) => {
    const s = stand({ gamePhase: "season_end_management", transition: status });
    expect(isSeasonTransitionBookingRunning(s)).toBe(false);
    expect(isTransferSellPhaseOpen(s)).toBe(true);
  });

  it("die Oberfläche nennt den Grund statt still zu sperren", () => {
    const labels = readFileSync(join(process.cwd(), "app/foundation/transfermarkt-v2/transfer-sell-view-labels.ts"), "utf8");
    expect(labels).toContain("sell_blocked:season_transition_running");
    expect(labels).toContain("sell_blocked_season_transition_running");
    const blocker = readFileSync(join(process.cwd(), "lib/foundation/game-flow-blocker-labels.ts"), "utf8");
    expect(blocker).toContain("sell_blocked:season_transition_running");
    const drawer = readFileSync(join(process.cwd(), "app/foundation/transfermarkt-modern/VerkaufsEinschaetzung.tsx"), "utf8");
    expect(drawer).toContain("roster-sell-peek-sperre");
  });
});

describe("Route: Mensch und Mehrspieler-Besitz in jeder Phase", () => {
  const erfolg = {
    canSell: true,
    blockingReasons: [],
    warnings: [],
    player: { id: "p1", name: "Selene Dusk", className: "Overseer", race: "Human" },
    team: { id: "D-P", name: "Death Peaches", shortCode: "D-P" },
    activePlayer: { id: "active-1", playerId: "p1" },
    cashBefore: 100,
    cashAfter: 150,
    activePlayerRemoved: true,
    transferCreated: true,
  };

  async function verkaufe(teamId: string, dryRun = false) {
    const { POST } = await import("@/app/api/transfermarkt/sell/route");
    const antwort = await POST(
      new Request("http://localhost/api/transfermarkt/sell", {
        method: "POST",
        body: JSON.stringify({ saveId: "save-x", seasonId: "season-1", teamId, activePlayerId: "active-1", dryRun, idempotencyKey: "k1" }),
      }),
    );
    return { status: antwort.status, body: await antwort.json() };
  }

  beforeEach(() => {
    delete process.env[SCHALTER];
    execute.mockReset();
    preview.mockReset();
    execute.mockReturnValue(erfolg);
    preview.mockReturnValue(erfolg);
    speicher.eigentuemer = "user_local";
  });

  it.each(OFFSEASON_PHASEN)("%s: Chris verkauft aus seinem Team (200, gebucht)", async (phase) => {
    speicher.save = { saveId: "save-x", status: "active", gameState: stand({ gamePhase: phase }) };
    const { status, body } = await verkaufe("D-P");
    expect(status).toBe(200);
    expect(body.success).toBe(true);
    expect(execute).toHaveBeenCalledTimes(1);
    expect(execute.mock.calls[0]?.[0]).toMatchObject({ idempotencyKey: "k1" });
  }, 30000);

  it("Draft/Saisonstart (neue Saison vor Spieltag 1): Verkauf geht durch", async () => {
    speicher.save = { saveId: "save-x", status: "active", gameState: stand({ gamePhase: "season_active", currentMatchday: 1, matchdayStatus: "open" }) };
    expect((await verkaufe("D-P")).status).toBe(200);
  });

  it("mitten in der Saison: 409 phase_blocked, kein Schreibvorgang — die Vorschau darf trotzdem lesen", async () => {
    speicher.save = { saveId: "save-x", status: "active", gameState: stand({ gamePhase: "season_active", currentMatchday: 5, matchdayStatus: "open" }) };
    const echt = await verkaufe("D-P");
    expect(echt.status).toBe(409);
    expect(echt.body.error).toBe("phase_blocked:sell_players:season_active");
    expect(execute).not.toHaveBeenCalled();
    const lesen = await verkaufe("D-P", true);
    expect(lesen.status).toBe(200);
    expect(preview).toHaveBeenCalled();
  });

  it("während der Saisonwechsel-Buchung: 409 mit dem benannten Grund", async () => {
    speicher.save = { saveId: "save-x", status: "active", gameState: stand({ gamePhase: "season_end_management", transition: "applying" }) };
    const { status, body } = await verkaufe("D-P");
    expect(status).toBe(409);
    expect(body.error).toBe(SELL_BLOCKED_TRANSITION_RUNNING);
    expect(execute).not.toHaveBeenCalled();
  });

  it.each(OFFSEASON_PHASEN)("%s: Mehrspieler-Besitz — Franky darf nicht für Chris' Team verkaufen", async (phase) => {
    speicher.save = { saveId: "save-x", status: "active", gameState: stand({ gamePhase: phase }) };
    speicher.eigentuemer = "franky_remote_placeholder";
    const fremd = await verkaufe("D-P");
    expect(fremd.status).toBe(403);
    expect(execute).not.toHaveBeenCalled();
    // …aber aus dem eigenen Team schon.
    const eigen = await verkaufe("M-M");
    expect(eigen.status).toBe(200);
    expect(execute).toHaveBeenCalledTimes(1);
  }, 30000);
});

describe("KI: Verkäufe laufen über Systemquellen am Fenster-Tor vorbei", () => {
  it("die KI-Quellen stehen in der Systemliste, das Tor lässt sie durch", () => {
    const text = readFileSync(join(process.cwd(), "lib/market/transfermarkt-local-service.ts"), "utf8");
    for (const quelle of ["ai_preseason_market_sell", "ai_organic_squad_sell", "ai_organic_squad_upgrade_sell"]) {
      expect(text).toContain(`"${quelle}"`);
    }
    expect(text).toContain("!isLocalTransferSellWindowOpen(gameState) && !isSystemTransferSellSource(params.transferSource)");
  });
});
