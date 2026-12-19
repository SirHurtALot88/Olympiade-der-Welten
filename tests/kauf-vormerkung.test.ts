/**
 * KAUF VORMERKEN (Chris 18.12., Stempel `transferMitte`): rein auf Spielstand-Attrappen. Kein Sofort-Kauf: im offenen Fenster wird
 * nicht vorgemerkt, nach der Saisonhaelfte auch nicht (kein Kauffenster mehr in dieser Saison). Die Ausfuehrung am Abbild wurde von Hand gemessen.
 */
import { afterEach, describe, expect, it } from "vitest";

import {
  istKaufVorgemerkt,
  kaufVormerkungenFuer,
  merkeKaufVor,
  mittelFensterLiegtVoraus,
  nimmKaufVormerkungZurueck,
} from "@/lib/market/kauf-vormerkung";

const MD = Array.from({ length: 20 }, (_, i) => `matchday-${i + 1}`);

// `wechsel` (Stempel `transferWechsel`, Fenster zum Saisonwechsel, 19.12.): Standard "alt", damit diese Datei die Saisonmitte-Regel prueft;
// das Vormerken zum Saisonwechsel steht in tests/transfer-wechsel-fenster.test.ts.
function spielstand(opt: { aktuell: number; stempel?: "neu" | "alt" | null; ergebnisse?: number[]; wechsel?: "neu" | "alt" }) {
  const stempel = opt.stempel === undefined ? "neu" : opt.stempel;
  return {
    gamePhase: "season_active",
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-2", currentMatchday: opt.aktuell, matchdayIds: MD },
    matchdayState: { matchdayId: MD[opt.aktuell - 1], status: "planning" },
    seasonState: {
      seasonId: "season-2",
      matchdayResults: (opt.ergebnisse ?? []).map((n) => ({ seasonId: "season-2", matchdayId: MD[n - 1] })),
      transferMitte: stempel ? { seasonId: "season-2", wechsel: [{ ab: null, format: stempel }] } : undefined,
      transferWechsel: { seasonId: "season-2", wechsel: [{ ab: null, format: opt.wechsel ?? "alt" }] },
      kaufVormerkungen: [],
    },
    rosters: [{ id: "r1", playerId: "p-vergeben", teamId: "T2" }],
    teams: [],
    players: [{ id: "p-frei" }, { id: "p-vergeben" }],
    logs: [],
  } as never;
}

afterEach(() => {
  delete process.env.OLY_TRANSFER_MITTE;
});

describe("Kauf vormerken", () => {
  it("merkt einen freien Spieler vor, je Team getrennt, und nimmt ihn zurueck", () => {
    const start = spielstand({ aktuell: 4 });
    const a = merkeKaufVor(start, { teamId: "T1", playerId: "p-frei", marktwert: 12 });
    expect(a.ok).toBe(true);
    if (!a.ok) return;
    expect(istKaufVorgemerkt(a.gameState, "T1", "p-frei")).toBe(true);
    expect(istKaufVorgemerkt(a.gameState, "T3", "p-frei")).toBe(false);
    const b = merkeKaufVor(a.gameState, { teamId: "T3", playerId: "p-frei" });
    expect(b.ok).toBe(true);
    const zurueck = nimmKaufVormerkungZurueck(a.gameState, "T1", "p-frei");
    expect(kaufVormerkungenFuer(zurueck, "T1")).toHaveLength(0);
  });

  it("lehnt ab: doppelt, vergebener Spieler, Regel aus", () => {
    const a = merkeKaufVor(spielstand({ aktuell: 4 }), { teamId: "T1", playerId: "p-frei" });
    if (!a.ok) throw new Error("erwartet ok");
    expect(merkeKaufVor(a.gameState, { teamId: "T1", playerId: "p-frei" })).toEqual({ ok: false, grund: "schon_vorgemerkt" });
    expect(merkeKaufVor(spielstand({ aktuell: 4 }), { teamId: "T1", playerId: "p-vergeben" })).toEqual({ ok: false, grund: "spieler_nicht_frei" });
    expect(merkeKaufVor(spielstand({ aktuell: 4, stempel: "alt" }), { teamId: "T1", playerId: "p-frei" })).toEqual({ ok: false, grund: "regel_aus" });
  });

  it("kein Sofort-Kauf: im offenen Fenster wird nicht vorgemerkt", () => {
    const offen = spielstand({ aktuell: 11, ergebnisse: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] });
    expect(merkeKaufVor(offen, { teamId: "T1", playerId: "p-frei" })).toEqual({ ok: false, grund: "fenster_offen_direkt_kaufen" });
  });

  it("nach der Saisonhaelfte kein Vormerken mehr (kein Kauffenster in dieser Saison)", () => {
    const spaet = spielstand({ aktuell: 13, ergebnisse: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] });
    expect(mittelFensterLiegtVoraus(spaet)).toBe(false);
    expect(merkeKaufVor(spaet, { teamId: "T1", playerId: "p-frei" })).toEqual({ ok: false, grund: "kein_kauffenster_mehr_in_dieser_saison" });
    expect(mittelFensterLiegtVoraus(spielstand({ aktuell: 10 }))).toBe(true);
  });

  it("zuruecknehmen ohne Vormerkung aendert nichts (gleiche Referenz)", () => {
    const start = spielstand({ aktuell: 4 });
    expect(nimmKaufVormerkungZurueck(start, "T1", "p-frei")).toBe(start);
  });
});
