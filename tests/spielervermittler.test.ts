/**
 * SPIELERVERMITTLER (Chris 19.12., Stempel `spielervermittler`): Preisspanne, Zusage, Verbindlichkeit, Rueckweg, KI.
 * Rein auf Spielstand-Attrappen; die Ausfuehrung im Fenster laeuft ueber die vorhandene Verkaufs-Vormerkung (tests/transfer-mitte-fenster.test.ts).
 */
import { afterEach, describe, expect, it } from "vitest";

import {
  bucheVermittler,
  kiVermittlerAbschluss,
  vermittlerAngebotFuer,
  vermittlerAktiv,
  VERMITTLER_MAX_JE_TEAM,
} from "@/lib/market/spielervermittler";
import { nimmVormerkungZurueck, vormerkungenFuer } from "@/lib/market/verkauf-vormerkung";

const MD = Array.from({ length: 20 }, (_, i) => `matchday-${i + 1}`);

function spielstand(opt: { aktuell?: number; stempel?: "neu" | "alt"; verletzt?: string[]; endSaison?: number; teams?: number } = {}) {
  const aktuell = opt.aktuell ?? 5;
  const stempel = opt.stempel ?? "neu";
  const rosters = [1, 2, 3, 4].map((n) => ({
    id: `r${n}`,
    playerId: `p${n}`,
    teamId: "T1",
    contractLength: n,
    contractEndSeasonNumber: opt.endSaison ?? 1 + n,
    salary: 2,
    marketValue: 20 * n,
  }));
  return {
    gamePhase: "season_active",
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", currentMatchday: aktuell, matchdayIds: MD, seasonNumber: 1 },
    matchdayState: { matchdayId: MD[aktuell - 1], status: "planning" },
    seasonState: {
      seasonId: "season-1",
      matchdayResults: [],
      transferMitte: { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] },
      spielervermittler: { seasonId: "season-1", wechsel: [{ ab: null, format: stempel }] },
      verkaufVormerkungen: [],
      playerAvailabilityState: (opt.verletzt ?? []).map((playerId) => ({ playerId, teamId: "T1", injuryStatus: "injured" })),
    },
    rosters,
    teams: [{ teamId: "T1", name: "Test", cash: 10, humanControlled: true }],
    players: rosters.map((r) => ({ id: r.playerId, name: `Spieler ${r.playerId}`, marketValue: r.marketValue })),
    logs: [],
  } as never;
}

afterEach(() => {
  delete process.env.OLY_SPIELERVERMITTLER;
});

describe("Spielervermittler: Preisspanne", () => {
  it("liegt zwischen 55 und 75 Prozent und wird mit der Restlaufzeit hoeher", () => {
    const stand = spielstand();
    const spannen = ["r1", "r2", "r3", "r4"].map((id) => vermittlerAngebotFuer(stand, id));
    for (const s of spannen) {
      expect(s).not.toBeNull();
      expect(s!.faktorMin).toBeGreaterThanOrEqual(0.55);
      expect(s!.faktorMax).toBeLessThanOrEqual(0.75);
      expect(s!.faktorMax - s!.faktorMin).toBeCloseTo(0.04, 3);
      expect(s!.preisMin).toBeLessThan(s!.preisMax);
      expect(s!.preisMax).toBeLessThan(s!.mwFix);
    }
    const faktoren = spannen.map((s) => s!.faktorMin);
    expect([...faktoren].sort((a, b) => a - b)).toEqual(faktoren);
    expect(new Set(faktoren).size).toBeGreaterThan(1);
  });
});

describe("Spielervermittler: Auftrag", () => {
  it("bucht einen Auftrag mit der Spanne von heute, ohne festen Preis und ohne Garantie", () => {
    const stand = spielstand();
    const erg = bucheVermittler(stand, { teamId: "T1", activePlayerId: "r2", quelle: "mensch" });
    expect(erg.ok).toBe(true);
    if (!erg.ok) return;
    const v = erg.vormerkung.vermittler!;
    expect(v.preisMin).toBeLessThan(v.preisMax);
    expect(v).not.toHaveProperty("preis");
    expect(v).not.toHaveProperty("faktor");
    expect(vormerkungenFuer(erg.gameState, "T1")).toHaveLength(1);
    expect(bucheVermittler(erg.gameState, { teamId: "T1", activePlayerId: "r2", quelle: "mensch" })).toEqual({ ok: false, grund: "schon_beauftragt" });
  });

  it("laesst sich bis zum Fenster zuruecknehmen (keine Zusage)", () => {
    const erg = bucheVermittler(spielstand(), { teamId: "T1", activePlayerId: "r2", quelle: "mensch" });
    expect(erg.ok).toBe(true);
    if (!erg.ok) return;
    expect(vormerkungenFuer(nimmVormerkungZurueck(erg.gameState, "T1", "r2"), "T1")).toHaveLength(0);
  });

  it("macht aus einer normalen Vormerkung einen Auftrag, ohne einen zweiten Eintrag", () => {
    const stand = spielstand();
    (stand as { seasonState: { verkaufVormerkungen: unknown[] } }).seasonState.verkaufVormerkungen = [
      { id: "vormerkung-T1-r1", teamId: "T1", activePlayerId: "r1", playerId: "p1", seasonId: "season-1", vorgemerktAm: null, marktwertDamals: 20 },
    ];
    const erg = bucheVermittler(stand, { teamId: "T1", activePlayerId: "r1", quelle: "mensch" });
    expect(erg.ok).toBe(true);
    if (erg.ok) expect(vormerkungenFuer(erg.gameState, "T1")).toHaveLength(1);
  });

  it("nimmt Auftraege auch im offenen Fenster an (kein Sofortverkauf an niemanden, Chris 22.12.)", () => {
    expect(bucheVermittler(spielstand({ aktuell: 11 }), { teamId: "T1", activePlayerId: "r1", quelle: "mensch" }).ok).toBe(true);
  });

  it("lehnt ab: Verletzte, fremdes Team, Rueckweg", () => {
    expect(bucheVermittler(spielstand({ verletzt: ["p1"] }), { teamId: "T1", activePlayerId: "r1", quelle: "mensch" })).toEqual({ ok: false, grund: "verletzt" });
    expect(bucheVermittler(spielstand(), { teamId: "T2", activePlayerId: "r1", quelle: "mensch" })).toEqual({ ok: false, grund: "spieler_nicht_im_team" });
    expect(bucheVermittler(spielstand({ stempel: "alt" }), { teamId: "T1", activePlayerId: "r1", quelle: "mensch" })).toEqual({ ok: false, grund: "regel_aus" });
    expect(vermittlerAktiv(spielstand({ stempel: "alt" }))).toBe(false);
  });

  it("hoechstens drei Auftraege je Team", () => {
    let stand = spielstand();
    for (const id of ["r1", "r2", "r3"]) {
      const e = bucheVermittler(stand, { teamId: "T1", activePlayerId: id, quelle: "mensch" });
      expect(e.ok).toBe(true);
      if (e.ok) stand = e.gameState;
    }
    expect(VERMITTLER_MAX_JE_TEAM).toBe(3);
    expect(bucheVermittler(stand, { teamId: "T1", activePlayerId: "r4", quelle: "mensch" })).toEqual({ ok: false, grund: "zu_viele" });
  });

  it("ein verkaufter Spieler zaehlt nicht mehr gegen die Grenze", () => {
    let stand = spielstand();
    for (const id of ["r1", "r2", "r3"]) {
      const e = bucheVermittler(stand, { teamId: "T1", activePlayerId: id, quelle: "mensch" });
      if (e.ok) stand = e.gameState;
    }
    const nachVerkauf = { ...(stand as { rosters: Array<{ id: string }> }), rosters: (stand as { rosters: Array<{ id: string }> }).rosters.filter((r) => r.id !== "r1") } as never;
    expect(vormerkungenFuer(nachVerkauf, "T1").map((v) => v.activePlayerId)).toEqual(["r2", "r3"]);
    expect(bucheVermittler(nachVerkauf, { teamId: "T1", activePlayerId: "r4", quelle: "mensch" }).ok).toBe(true);
  });

  it("gebuchter Spielstand behaelt seine Regel bei umgestelltem Schalter", () => {
    const stand = spielstand();
    process.env.OLY_SPIELERVERMITTLER = "alt";
    expect(vermittlerAktiv(stand)).toBe(true);
  });
});

describe("Spielervermittler: KI", () => {
  it("Menschen-Teams fasst die KI nicht an; ohne aktive Regel dieselbe Referenz", () => {
    const stand = spielstand();
    expect(kiVermittlerAbschluss(stand)).toBe(stand);
    const alt = spielstand({ stempel: "alt" });
    expect(kiVermittlerAbschluss(alt)).toBe(alt);
  });
});
