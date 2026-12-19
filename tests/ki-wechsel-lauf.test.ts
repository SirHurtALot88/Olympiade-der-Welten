/**
 * KI-LAUF IM FENSTER ZUM SAISONWECHSEL (19.12., Stempel `kiWechselLauf`): die Entscheidung, wann die KI in den Stationen der
 * Saisonende-Kette kaufen darf, rein auf Spielstand-Attrappen; dazu der Wortlaut der vier Sperrstellen und des Ausloesers.
 * Die Ausfuehrung am echten Abbild steht in docs/regeln/transfer-wechsel.md (Probe).
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { istKiWechselFensterOffen, kiWechselLaufAktiv } from "@/lib/market/transfer-wechsel-fenster";

const lies = (pfad: string) => readFileSync(join(process.cwd(), pfad), "utf8");

function spielstand(opt: { phase: string; wechsel?: "neu" | "alt" | null; kiWechsel?: "neu" | "alt" | null }) {
  const wechsel = opt.wechsel === undefined ? "neu" : opt.wechsel;
  const kiWechsel = opt.kiWechsel === undefined ? "neu" : opt.kiWechsel;
  return {
    gamePhase: opt.phase,
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-2", currentMatchday: 20, matchdayIds: Array.from({ length: 20 }, (_, i) => `matchday-${i + 1}`) },
    matchdayState: { matchdayId: "matchday-20", status: "resolved" },
    seasonState: {
      seasonId: "season-2",
      matchdayResults: Array.from({ length: 20 }, (_, i) => ({ seasonId: "season-2", matchdayId: `matchday-${i + 1}` })),
      transferWechsel: wechsel ? { seasonId: "season-2", wechsel: [{ ab: null, format: wechsel }] } : undefined,
      kiWechselLauf: kiWechsel ? { seasonId: "season-2", wechsel: [{ ab: null, format: kiWechsel }] } : undefined,
    },
  } as never;
}

describe("KI-Lauf im Fenster zum Saisonwechsel: wann darf die KI kaufen?", () => {
  it("offen in den Stationen nach den Vertraegen, davor und danach nicht", () => {
    for (const phase of ["transfer_sell_phase", "transfer_buy_phase", "lineup_setup", "next_season_ready"]) {
      expect(istKiWechselFensterOffen(spielstand({ phase })), phase).toBe(true);
    }
    for (const phase of ["season_completed", "season_review", "season_rewards", "player_development", "season_end_management", "season_active"]) {
      expect(istKiWechselFensterOffen(spielstand({ phase })), phase).toBe(false);
    }
  });

  it("Rueckweg: Stempel kiWechselLauf alt schliesst die KI aus, das Fenster der Menschen bleibt", () => {
    const gs = spielstand({ phase: "transfer_buy_phase", kiWechsel: "alt" });
    expect(kiWechselLaufAktiv(gs)).toBe(false);
    expect(istKiWechselFensterOffen(gs)).toBe(false);
  });

  it("ohne Fenster der Menschen (transferWechsel alt) gibt es auch keinen KI-Lauf", () => {
    const gs = spielstand({ phase: "transfer_buy_phase", wechsel: "alt" });
    expect(kiWechselLaufAktiv(gs)).toBe(false);
    expect(istKiWechselFensterOffen(gs)).toBe(false);
  });
});

describe("KI-Lauf im Fenster zum Saisonwechsel: die vier Sperrstellen und der Ausloeser", () => {
  const SPERRSTELLEN: Array<[string, string]> = [
    ["lib/ai/ai-preseason-background-service.ts", "isSeasonEndPhase(protectedSave.gameState.gamePhase) && !(fenster === \"wechsel\" && istKiWechselFensterOffen("],
    ["lib/ai/ai-market-plan-preview-service.ts", "isSeasonEndPhase(gameState?.gamePhase) && !(gameState && istKiWechselFensterOffen(gameState))"],
    ["lib/ai/ai-market-plan-apply-service.ts", "isSeasonEndPhase(preflightGameState.gamePhase) && !istKiWechselFensterOffen(preflightGameState)"],
    ["lib/ai/ai-transfer-window-session-service.ts", "isSeasonEndPhase(liveGameStateForPhase.gamePhase) && !istKiWechselFensterOffen(liveGameStateForPhase)"],
  ];

  for (const [datei, wortlaut] of SPERRSTELLEN) {
    it(`${datei} oeffnet die Sperre nur ueber istKiWechselFensterOffen`, () => {
      expect(lies(datei)).toContain(wortlaut);
    });
  }

  it("der Ausloeser haengt am Schritt season_end_management, im Hintergrund und nie beim Klick", () => {
    const text = lies("lib/season/season-transition-service.ts");
    const ausloeser = text.indexOf("starteKiWechselFensterLaufImHintergrund");
    expect(ausloeser).toBeGreaterThan(-1);
    const davor = text.slice(Math.max(0, ausloeser - 500), ausloeser);
    expect(davor).toContain('computed.appliedStep === "season_end_management"');
    expect(davor).toContain("void import(");
    expect(davor).not.toContain("await starteKiWechselFensterLaufImHintergrund");
  });

  it("der Saisonstart-Lauf wartet, solange der Wechsel-Lauf laeuft, ohne Lauf-Datensatz", () => {
    const text = lies("lib/ai/ai-preseason-background-service.ts");
    const stelle = text.indexOf("wechselLaufImProzess(saveId)");
    expect(stelle).toBeGreaterThan(-1);
    const block = text.slice(stelle, stelle + 400);
    expect(block).toContain('reason: "ki_wechsel_lauf_laeuft"');
    expect(block).toContain("run: null");
  });
});
