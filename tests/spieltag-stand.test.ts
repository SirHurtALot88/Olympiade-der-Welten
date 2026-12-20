import { describe, expect, it } from "vitest";
import { spieltagKurz, spieltagMitLaufendem, spieltagStand } from "@/lib/season/spieltag-stand";

function gs(currentMatchday: number, status: string, gesamt = 20) {
  return {
    season: { currentMatchday, totalMatchdays: gesamt, matchdayIds: Array.from({ length: gesamt }, (_, i) => `md-${i + 1}`) },
    matchdayState: { status },
  } as never;
}

describe("spieltagStand: eine Zaehlung fuer alle Anzeigen", () => {
  it("laufender Tag 4: 3 abgeschlossen, Tag 4 laeuft", () => {
    const s = spieltagStand(gs(4, "ready"));
    expect(s).toEqual({ abgeschlossen: 3, laeuft: 4, gesamt: 20 });
    expect(spieltagKurz(s)).toBe("Spieltag 4 von 20");
    expect(spieltagMitLaufendem(s)).toBe("nach Spieltag 3 von 20 · Tag 4 läuft");
  });
  it("gewerteter Tag 4: 4 abgeschlossen, kein Tag laeuft", () => {
    const s = spieltagStand(gs(4, "resolved"));
    expect(s).toEqual({ abgeschlossen: 4, laeuft: null, gesamt: 20 });
    expect(spieltagKurz(s)).toBe("nach Spieltag 4 von 20");
  });
  it("vor Spieltag 1", () => {
    const s = spieltagStand(gs(1, "ready"));
    expect(s.abgeschlossen).toBe(0);
    expect(spieltagKurz(s)).toBe("vor Spieltag 1 von 20");
    expect(spieltagMitLaufendem(s)).toBe("vor Spieltag 1 von 20");
  });
  it("Saisonende: alles abgeschlossen", () => {
    const s = spieltagStand(gs(20, "resolved"));
    expect(s).toEqual({ abgeschlossen: 20, laeuft: null, gesamt: 20 });
    expect(spieltagKurz(s)).toBe("nach Spieltag 20 von 20");
  });
});
