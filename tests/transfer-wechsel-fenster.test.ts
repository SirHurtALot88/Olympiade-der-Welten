/**
 * TRANSFERFENSTER ZUM SAISONWECHSEL (Chris 19.12., Stempel `transferWechsel`): rein auf Spielstand-Attrappen.
 * Fenster je Station der Saisonende-Kette, Rueckweg, Vormerken in der zweiten Saisonhaelfte. Die Ausfuehrung am echten Abbild
 * wurde von Hand gemessen (siehe docs/regeln/transfer-wechsel.md).
 */
import { describe, expect, it } from "vitest";

import { merkeKaufVor, naechstesKaufFenster } from "@/lib/market/kauf-vormerkung";
import { istWechselFensterOffen, wechselFensterLiegtVoraus } from "@/lib/market/transfer-wechsel-fenster";
import { getTransferWindowStatus, isTransferBuyPhaseOpen, isTransferSellPhaseOpen } from "@/lib/market/transfer-window-policy";

const MD = Array.from({ length: 20 }, (_, i) => `matchday-${i + 1}`);

function spielstand(opt: {
  phase: string;
  wechsel?: "neu" | "alt" | null;
  mitte?: "neu" | "alt" | null;
  aktuell?: number;
  ergebnisse?: number;
  buchung?: boolean;
}) {
  const wechsel = opt.wechsel === undefined ? "neu" : opt.wechsel;
  const mitte = opt.mitte === undefined ? "neu" : opt.mitte;
  const aktuell = opt.aktuell ?? 20;
  return {
    gamePhase: opt.phase,
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-2", currentMatchday: aktuell, matchdayIds: MD },
    matchdayState: { matchdayId: MD[aktuell - 1], status: "planning" },
    seasonTransition: opt.buchung ? { status: "applying" } : undefined,
    seasonState: {
      seasonId: "season-2",
      matchdayResults: Array.from({ length: opt.ergebnisse ?? 20 }, (_, i) => ({ seasonId: "season-2", matchdayId: MD[i] })),
      transferWechsel: wechsel ? { seasonId: "season-2", wechsel: [{ ab: null, format: wechsel }] } : undefined,
      transferMitte: mitte ? { seasonId: "season-2", wechsel: [{ ab: null, format: mitte }] } : undefined,
      kaufVormerkungen: [],
    },
    rosters: [{ id: "r1", playerId: "p-vergeben", teamId: "T2" }],
    teams: [],
    players: [{ id: "p-frei" }, { id: "p-vergeben" }],
    logs: [],
  } as never;
}

describe("Fenster zum Saisonwechsel", () => {
  it("Kaufen offen ab der Station nach den Vertraegen, Verkaufen schon vorher", () => {
    for (const phase of ["transfer_sell_phase", "transfer_buy_phase", "lineup_setup", "next_season_ready"]) {
      const gs = spielstand({ phase });
      expect(istWechselFensterOffen(gs), phase).toBe(true);
      expect(isTransferBuyPhaseOpen(gs), phase).toBe(true);
      expect(isTransferSellPhaseOpen(gs), phase).toBe(true);
    }
    for (const phase of ["season_completed", "season_review", "season_rewards", "player_development", "season_end_management"]) {
      const gs = spielstand({ phase });
      expect(istWechselFensterOffen(gs), phase).toBe(false);
      expect(isTransferBuyPhaseOpen(gs), phase).toBe(false);
      expect(isTransferSellPhaseOpen(gs), phase).toBe(true);
    }
  });

  it("Beschriftung und eigenes Feld; Saisonstart-Setup und Saisonmitte bleiben getrennt", () => {
    const status = getTransferWindowStatus(spielstand({ phase: "transfer_buy_phase" }));
    expect(status.isWechselFenster).toBe(true);
    expect(status.isSeasonStartSetup).toBe(false);
    expect(status.isMitteFenster).toBe(false);
    expect(status.label).toBe("Transferfenster Saisonwechsel");
    expect(status.canBuy && status.canSell).toBe(true);
  });

  it("Rueckweg: Stempel alt oder fehlend = am Saisonende nur Verkauf, kein Kauf", () => {
    for (const wechsel of ["alt", null] as const) {
      const gs = spielstand({ phase: "transfer_sell_phase", wechsel });
      expect(istWechselFensterOffen(gs)).toBe(false);
      expect(isTransferBuyPhaseOpen(gs)).toBe(false);
      expect(isTransferSellPhaseOpen(gs)).toBe(true);
    }
  });

  it("waehrend die Saisonwechsel-Buchung laeuft, bleibt Kaufen zu", () => {
    expect(isTransferBuyPhaseOpen(spielstand({ phase: "transfer_buy_phase", buchung: true }))).toBe(false);
  });

  it("mitten in der Saison oeffnet das Fenster nie", () => {
    const gs = spielstand({ phase: "season_active", aktuell: 5, ergebnisse: 4 });
    expect(istWechselFensterOffen(gs)).toBe(false);
    expect(isTransferBuyPhaseOpen(gs)).toBe(false);
  });
});

describe("Kauf vormerken zum Saisonwechsel", () => {
  it("nach der Saisonhaelfte: Vormerken fuer das Fenster zum Saisonwechsel", () => {
    const spaet = spielstand({ phase: "season_active", aktuell: 13, ergebnisse: 12 });
    expect(wechselFensterLiegtVoraus(spaet)).toBe(true);
    expect(naechstesKaufFenster(spaet)).toBe("wechsel");
    expect(merkeKaufVor(spaet, { teamId: "T1", playerId: "p-frei" }).ok).toBe(true);
  });

  it("vor der Haelfte bleibt die Saisonmitte das naechste Fenster", () => {
    expect(naechstesKaufFenster(spielstand({ phase: "season_active", aktuell: 4, ergebnisse: 3 }))).toBe("mitte");
  });

  it("am Saisonende vor den Vertraegen noch vormerkbar, danach nicht mehr (Fenster offen = direkt kaufen)", () => {
    expect(merkeKaufVor(spielstand({ phase: "season_end_management" }), { teamId: "T1", playerId: "p-frei" }).ok).toBe(true);
    expect(merkeKaufVor(spielstand({ phase: "transfer_sell_phase" }), { teamId: "T1", playerId: "p-frei" })).toEqual({
      ok: false,
      grund: "fenster_offen_direkt_kaufen",
    });
  });

  it("ohne die Regel kein Vormerken nach der Haelfte (wie bisher)", () => {
    const spaet = spielstand({ phase: "season_active", aktuell: 13, ergebnisse: 12, wechsel: "alt" });
    expect(naechstesKaufFenster(spaet)).toBeNull();
    expect(merkeKaufVor(spaet, { teamId: "T1", playerId: "p-frei" })).toEqual({ ok: false, grund: "kein_kauffenster_mehr_in_dieser_saison" });
  });
});
