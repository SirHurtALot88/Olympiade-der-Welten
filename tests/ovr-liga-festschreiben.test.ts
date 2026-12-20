import { describe, expect, it } from "vitest";
import { ovrLigaWert, ovrLigaWertOffen } from "@/lib/foundation/ovr-sicht";
import { projiziereSaisonHistorie, alsSchnappschussErsatz } from "@/lib/persistence/foundation-season-history-projection";
import { leseOvrLiga } from "@/lib/season/ovr-liga-festschreiben";

describe("OVR auf der Skala unserer Liga, ungekappt (Chris, 20.12.)", () => {
  const skala = { min: 20, max: 60 };
  it("Beste 100, Schwächste 0, in der Mitte dieselbe Kurve wie die Anzeige", () => {
    expect(ovrLigaWertOffen(60, skala)).toBe(100);
    expect(ovrLigaWertOffen(20, skala)).toBe(0);
    expect(ovrLigaWertOffen(40, skala)).toBe(ovrLigaWert(40, skala));
  });
  it("besser als unser Bester gibt über 100, schwächer als unser Schwächster unter 0", () => {
    expect(ovrLigaWertOffen(70.4, skala)).toBeGreaterThan(100);
    expect(ovrLigaWertOffen(70.4, skala)).toBeCloseTo(112.25, 1);
    expect(ovrLigaWertOffen(10, skala)).toBeLessThan(0);
    expect(ovrLigaWertOffen(10, skala)).toBeCloseTo(-50, 5);
    // Die Anzeige-Funktion bleibt gekappt.
    expect(ovrLigaWert(70.4, skala)).toBe(100);
  });
  it("lesen: Einsatzzeile zuerst, sonst die Karte ohne Einsatz, sonst null (kein erfundener Wert)", () => {
    const snap = {
      playerPerformances: [{ playerId: "a", ovrLiga: 55.5 }],
      ovrLigaOhneEinsatz: { b: 112.3 },
    } as never;
    expect(leseOvrLiga(snap, "a")).toBe(55.5);
    expect(leseOvrLiga(snap, "b")).toBe(112.3);
    expect(leseOvrLiga(snap, "c")).toBeNull();
    expect(leseOvrLiga({ playerPerformances: [] } as never, "a")).toBeNull();
  });

  it("die Kurzfassung für den Browser trägt den Wert mit; ohne Wert bleibt das Feld weg", () => {
    const snap = {
      seasonId: "season-1", seasonName: "Season 1", archivedAt: "x", finalStandings: [], transferSnapshots: [],
      playerPerformances: [{ playerId: "a", ovrLiga: 112.4 }, { playerId: "b" }],
    } as never;
    const historie = projiziereSaisonHistorie([snap]);
    expect(historie[0]!.players.find((z) => z.playerId === "a")!.ovrLiga).toBe(112.4);
    expect("ovrLiga" in historie[0]!.players.find((z) => z.playerId === "b")!).toBe(false);
    expect(leseOvrLiga(alsSchnappschussErsatz(historie)[0]!, "a")).toBe(112.4);
  });
});
