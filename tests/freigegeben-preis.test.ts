/**
 * Wer freigegeben ist („Wird nicht verlängert“, `verlaengerungPlan`), zählt in der Preisrechnung wie „Klub hat ihn übrig“ (PM 22.12.):
 * derselbe gedämpfte Aufschlag für Wichtigkeit (`willAbgeben`), auch wenn er Leistungsträger ist.
 */
import { describe, expect, it, vi } from "vitest";
import type { GameState } from "@/lib/data/olyDataTypes";

vi.mock("@/lib/market/abloese-modell", () => ({
  abloeseFuerMitStufe: () => ({ ergebnis: { richtpreis: 10, marktwert: 10, abloesefrei: false }, stufe: null }),
}));
vi.mock("@/lib/ai/kaeufer-gebot", () => ({ kaeuferVerfuegbarkeitAktiv: () => false }));
vi.mock("@/lib/market/spieler-wichtigkeit", async (original) => {
  const echt = await original<typeof import("@/lib/market/spieler-wichtigkeit")>();
  return {
    ...echt,
    wichtigkeitFuer: (_: unknown, e: { willAbgeben?: boolean }) => ({
      stufe: "leistungstraeger" as const,
      punktwert: 1,
      faktor: echt.wichtigkeitFaktor("leistungstraeger", { restSaisonen: 2, willAbgeben: e.willAbgeben === true, wechsel: "keiner", kasse: "sonst", saisonziel: false }),
      satz: "",
    }),
  };
});

import { verkaeuferPreis } from "@/lib/market/angebot-preis";

const marke = { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" };
function stand(freigegeben: boolean): GameState {
  const rosters = Array.from({ length: 20 }, (_, i) => ({ id: `r${i}`, teamId: "V1", playerId: `p${i}`, contractLength: 1 }));
  if (freigegeben) Object.assign(rosters[0]!, { nichtVerlaengern: { seasonId: "season-1", teamId: "V1" } });
  return {
    season: { id: "season-1", matchdayIds: [] },
    seasonState: { seasonId: "season-1", matchdayResults: [], verlaengerungPlan: marke },
    rosters,
    players: rosters.map((r) => ({ id: r.playerId, name: r.playerId })),
    teams: [{ teamId: "V1" }],
  } as unknown as GameState;
}

describe("Preis eines freigegebenen Spielers", () => {
  it("trägt nur den kleinen Aufschlag wie bei „Klub hat ihn übrig“", () => {
    const preis = (freigegeben: boolean) => {
      const p = verkaeuferPreis(stand(freigegeben), "V1", "p0", null, null, null, false, true);
      if (!p.ok) throw new Error(p.grund);
      return p;
    };
    expect(preis(false).wichtigkeit!.faktor).toBe(2.3);
    expect(preis(true).wichtigkeit!.faktor).toBeLessThan(1.5);
    expect(preis(true).richtpreis).toBeLessThan(preis(false).richtpreis);
  });
});
