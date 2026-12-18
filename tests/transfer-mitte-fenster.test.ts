/**
 * ZWEITES TRANSFERFENSTER ZUR SAISONMITTE + VERKAUF VORMERKEN (Chris 18.12., Stempel `transferMitte`).
 * Rein auf Spielstand-Attrappen: Fenster-Regel, Rueckweg, Vormerken/Zuruecknehmen. Die Ausfuehrung am echten Abbild wurde
 * von Hand gemessen (siehe docs/regeln/transfer-mitte.md).
 */
import { afterEach, describe, expect, it } from "vitest";

import { istMittelFensterOffen, mittelSpieltagNummer, sofortVerkaufMoeglich } from "@/lib/market/transfer-mitte-fenster";
import { getTransferWindowStatus, isTransferBuyPhaseOpen, isTransferSellPhaseOpen } from "@/lib/market/transfer-window-policy";
import { merkeVerkaufVor, nimmVormerkungZurueck, vormerkungenFuer } from "@/lib/market/verkauf-vormerkung";

const MD = Array.from({ length: 20 }, (_, i) => `matchday-${i + 1}`);

function spielstand(opt: { aktuell: number; stempel?: "neu" | "alt" | null; phase?: string; ergebnisse?: number[]; status?: string }) {
  const stempel = opt.stempel === undefined ? "neu" : opt.stempel;
  return {
    gamePhase: opt.phase ?? "season_active",
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-2", currentMatchday: opt.aktuell, matchdayIds: MD },
    matchdayState: { matchdayId: MD[opt.aktuell - 1], status: opt.status ?? "planning" },
    seasonState: {
      seasonId: "season-2",
      matchdayResults: (opt.ergebnisse ?? []).map((n) => ({ seasonId: "season-2", matchdayId: MD[n - 1] })),
      transferMitte: stempel ? { seasonId: "season-2", wechsel: [{ ab: null, format: stempel }] } : undefined,
      verkaufVormerkungen: [],
    },
    rosters: [
      { id: "r1", playerId: "p1", teamId: "T1" },
      { id: "r2", playerId: "p2", teamId: "T2" },
    ],
    teams: [],
    players: [],
    logs: [],
  } as never;
}

afterEach(() => {
  delete process.env.OLY_TRANSFER_MITTE;
});

describe("Fenster zur Saisonmitte", () => {
  it("Mitte bei 20 Spieltagen = Spieltag 10", () => {
    expect(mittelSpieltagNummer(spielstand({ aktuell: 1 }))).toBe(10);
  });

  it("offen genau vor Spieltag 11, solange nichts gewertet ist; Kauf und Verkauf", () => {
    const offen = spielstand({ aktuell: 11, ergebnisse: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] });
    expect(istMittelFensterOffen(offen)).toBe(true);
    expect(isTransferSellPhaseOpen(offen)).toBe(true);
    expect(isTransferBuyPhaseOpen(offen)).toBe(true);
    const status = getTransferWindowStatus(offen);
    expect(status.isMitteFenster).toBe(true);
    expect(status.isSeasonStartSetup).toBe(false);
    expect(status.label).toBe("Transferfenster Saisonmitte");
  });

  it("zu vor Spieltag 10, nach der Wertung von Spieltag 11 und bei laufender Wertung", () => {
    expect(istMittelFensterOffen(spielstand({ aktuell: 10 }))).toBe(false);
    expect(istMittelFensterOffen(spielstand({ aktuell: 12, ergebnisse: [11] }))).toBe(false);
    expect(istMittelFensterOffen(spielstand({ aktuell: 11, ergebnisse: [11] }))).toBe(false);
    expect(istMittelFensterOffen(spielstand({ aktuell: 11, status: "resolved" }))).toBe(false);
    expect(isTransferSellPhaseOpen(spielstand({ aktuell: 5 }))).toBe(false);
    expect(isTransferBuyPhaseOpen(spielstand({ aktuell: 5 }))).toBe(false);
  });

  it("Rueckweg: Stempel alt schliesst das Fenster und den Sofort-Verkauf", () => {
    const alt = spielstand({ aktuell: 11, stempel: "alt" });
    expect(istMittelFensterOffen(alt)).toBe(false);
    expect(isTransferSellPhaseOpen(alt)).toBe(false);
    expect(sofortVerkaufMoeglich(alt)).toBe(false);
  });

  it("gebuchter Spielstand behaelt seine Regel auch bei umgestelltem Schalter", () => {
    const stand = spielstand({ aktuell: 11 });
    process.env.OLY_TRANSFER_MITTE = "alt";
    expect(istMittelFensterOffen(stand)).toBe(true);
  });

  it("Sofort-Verkauf nur in der laufenden Saison", () => {
    expect(sofortVerkaufMoeglich(spielstand({ aktuell: 5 }))).toBe(true);
    expect(sofortVerkaufMoeglich(spielstand({ aktuell: 5, phase: "season_completed" }))).toBe(false);
  });
});

describe("Verkauf vormerken", () => {
  it("merkt vor, nimmt zurueck, je Team getrennt", () => {
    const stand = spielstand({ aktuell: 5 });
    const ergebnis = merkeVerkaufVor(stand, { teamId: "T1", activePlayerId: "r1", marktwert: 12 });
    expect(ergebnis.ok).toBe(true);
    if (!ergebnis.ok) return;
    expect(vormerkungenFuer(ergebnis.gameState, "T1")).toHaveLength(1);
    expect(vormerkungenFuer(ergebnis.gameState, "T2")).toHaveLength(0);
    expect(vormerkungenFuer(ergebnis.gameState, "T1")[0]).toMatchObject({ playerId: "p1", marktwertDamals: 12 });
    const zurueck = nimmVormerkungZurueck(ergebnis.gameState, "T1", "r1");
    expect(vormerkungenFuer(zurueck, "T1")).toHaveLength(0);
  });

  it("lehnt ab: fremdes Team, doppelt, offenes Fenster, Regel aus", () => {
    const stand = spielstand({ aktuell: 5 });
    expect(merkeVerkaufVor(stand, { teamId: "T2", activePlayerId: "r1" })).toEqual({ ok: false, grund: "spieler_nicht_im_team" });
    const erst = merkeVerkaufVor(stand, { teamId: "T1", activePlayerId: "r1" });
    if (!erst.ok) throw new Error("erwartet ok");
    expect(merkeVerkaufVor(erst.gameState, { teamId: "T1", activePlayerId: "r1" })).toEqual({ ok: false, grund: "schon_vorgemerkt" });
    expect(merkeVerkaufVor(spielstand({ aktuell: 11 }), { teamId: "T1", activePlayerId: "r1" })).toEqual({ ok: false, grund: "fenster_offen_direkt_verkaufen" });
    expect(merkeVerkaufVor(spielstand({ aktuell: 5, stempel: "alt" }), { teamId: "T1", activePlayerId: "r1" })).toEqual({ ok: false, grund: "regel_aus" });
  });

  it("zuruecknehmen ohne Vormerkung aendert nichts (gleiche Referenz)", () => {
    const stand = spielstand({ aktuell: 5 });
    expect(nimmVormerkungZurueck(stand, "T1", "r1")).toBe(stand);
  });
});
