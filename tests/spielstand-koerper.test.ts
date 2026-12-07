/**
 * FORM-PRUEFUNG FUER DEN GANZ-BLOB-PUT (Stabilitaet 07.12., Befund B1): ein unvollstaendiger Koerper ist kein Spielstand und fuehrt
 * zu 400 statt zu einem 500 aus der Rehydrierung.
 */
import { describe, expect, it } from "vitest";

import { istSpielstandKoerper } from "@/lib/persistence/spielstand-koerper";

const voll = { players: [], teams: [], rosters: [], season: { id: "season-1" }, seasonState: {}, matchdayState: { matchdayId: "matchday-1" } };

describe("istSpielstandKoerper", () => {
  it("nimmt einen Spielstand mit allen Grundlisten an", () => {
    expect(istSpielstandKoerper(voll)).toBe(true);
  });
  it("lehnt leere oder unvollstaendige Koerper ab", () => {
    expect(istSpielstandKoerper({})).toBe(false);
    expect(istSpielstandKoerper(null)).toBe(false);
    expect(istSpielstandKoerper([])).toBe(false);
    expect(istSpielstandKoerper("x")).toBe(false);
    for (const k of Object.keys(voll)) {
      const ohne = { ...voll } as Record<string, unknown>;
      delete ohne[k];
      expect(istSpielstandKoerper(ohne), k).toBe(false);
    }
    expect(istSpielstandKoerper({ ...voll, players: {} })).toBe(false);
    expect(istSpielstandKoerper({ ...voll, seasonState: [] })).toBe(false);
  });
});
