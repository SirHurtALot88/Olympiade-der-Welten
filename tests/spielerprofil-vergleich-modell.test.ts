/**
 * VERGLEICH-REITER (20.12.): Unterschied aus Sicht des offenen Profils, Farbe nach „mehr/weniger/neutral“, Nebel ohne Unterschied,
 * Sortierung nach Unterschied, Eckwert je Seite. Reine Anzeige, die Wertung bleibt unberührt.
 */
import { describe, expect, it } from "vitest";

import { NETZ_GRUPPEN, eckWert } from "@/lib/foundation/disziplin-netz-modell";
import { PLAYER_PROFILE_TABS, sichtbareProfilReiter } from "@/lib/foundation/player-profile-service";
import { naechsteSortierung, sortiereNachDiff, vergleichDiff } from "@/lib/foundation/spielerprofil-vergleich-modell";

describe("Vergleich: Unterschied", () => {
  it("A minus B, Vorzeichen und Farbe aus Sicht von A", () => {
    expect(vergleichDiff(53, 46)).toMatchObject({ wert: 7, ton: "plus", pfeil: "▲", text: "+7" });
    expect(vergleichDiff(39, 92)).toMatchObject({ wert: -53, ton: "minus", pfeil: "▼", text: "−53" });
    expect(vergleichDiff(40, 40)).toMatchObject({ wert: 0, ton: "null", pfeil: "=", text: "±0" });
  });

  it("rundet beide Seiten vor der Rechnung, damit das Bild aufgeht (45,4 gegen 44,6 sind 45 gegen 45)", () => {
    expect(vergleichDiff(45.4, 44.6)?.wert).toBe(0);
    expect(vergleichDiff(45.4, 44.6, { stellen: 1 })).toMatchObject({ wert: 0.8, text: "+0,8" });
  });

  it("bei „weniger ist besser“ dreht sich nur die Farbe, bei „neutral“ gibt es keine Wertung", () => {
    expect(vergleichDiff(5.95, 7.2, { art: "weniger", stellen: 2 })).toMatchObject({ wert: -1.25, ton: "plus", pfeil: "▼", text: "−1,25" });
    expect(vergleichDiff(3, 1, { art: "neutral" })).toMatchObject({ ton: "neutral", pfeil: "▲" });
  });

  it("fehlt eine Seite (Nebel, kein Wert), gibt es keinen Unterschied", () => {
    expect(vergleichDiff(null, 40)).toBeNull();
    expect(vergleichDiff(40, undefined)).toBeNull();
    expect(vergleichDiff(Number.NaN, 4)).toBeNull();
  });
});

describe("Vergleich: Sortierung", () => {
  const zeilen = [
    { id: "a", d: vergleichDiff(5, 4) },
    { id: "b", d: null },
    { id: "c", d: vergleichDiff(1, 9) },
    { id: "d", d: vergleichDiff(9, 1) },
  ];
  const ids = (art: Parameters<typeof sortiereNachDiff>[2]) => sortiereNachDiff(zeilen, (z) => z.d, art).map((z) => z.id);
  it("Standard behält die Reihenfolge, Vorsprung und Rückstand stellen Nebel-Zeilen ans Ende", () => {
    expect(ids("standard")).toEqual(["a", "b", "c", "d"]);
    expect(ids("vorsprung")).toEqual(["d", "a", "c", "b"]);
    expect(ids("rueckstand")).toEqual(["c", "a", "d", "b"]);
  });
  it("der Knopf läuft Standard, Vorsprung, Rückstand und wieder Standard", () => {
    expect(naechsteSortierung(naechsteSortierung(naechsteSortierung("standard")))).toBe("standard");
  });
});

describe("Vergleich: Eckwert je Seite und Reiter", () => {
  const kampf = NETZ_GRUPPEN[0]!;
  it("exakt der Schnitt, im Nebel aus den Untergrenzen, bei fehlender Disziplin leer", () => {
    const werte: Record<string, number> = { tdm: 40, "mini-dm": 47, hockey: 32 };
    expect(eckWert(kampf, (id) => werte[id], 0)).toBeCloseTo(39.67, 1);
    expect(eckWert(kampf, (id) => werte[id], 10)).toBe((40 + 40 + 30) / 3);
    expect(eckWert(kampf, (id) => (id === "tdm" ? undefined : werte[id]), 0)).toBeNull();
  });

  it("der Reiter „Vergleich“ steht in der Leiste, auch ohne Beziehungen", () => {
    expect(PLAYER_PROFILE_TABS.some((t) => t.id === "compare" && t.label === "Vergleich")).toBe(true);
    expect(sichtbareProfilReiter(false).some((t) => t.id === "compare")).toBe(true);
    expect(sichtbareProfilReiter(true, true).some((t) => t.id === "compare")).toBe(true);
  });
});
