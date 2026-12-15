import { describe, expect, it } from "vitest";
import { aktionsAenderungen, letzteEchteAenderung } from "./aktionspreis";

const d = (s: string) => new Date(s + "T12:00:00Z");

describe("Aktionspreis zählt nicht als Preisänderung", () => {
  it("Abschlag und Rücksprung um 15 % werden übersprungen", () => {
    const l = [
      { at: d("2026-12-06"), before: 4.49, after: 3.82 },
      { at: d("2026-12-15"), before: 3.82, after: 4.49 },
    ];
    expect([...aktionsAenderungen(l)]).toEqual([0, 1]);
  });
  it("echte Änderung davor bleibt die letzte", () => {
    const m = letzteEchteAenderung([
      { articleId: "a", at: d("2026-11-01"), before: 5.99, after: 4.49 },
      { articleId: "a", at: d("2026-12-06"), before: 4.49, after: 3.82 },
      { articleId: "a", at: d("2026-12-15"), before: 3.82, after: 4.49 },
      { articleId: "b", at: d("2026-12-15"), before: 3.82, after: 4.49 }, // ohne Gegenstück: zählt
    ]);
    expect(m.get("a")).toEqual(d("2026-11-01"));
    expect(m.get("b")).toEqual(d("2026-12-15"));
  });
  it("echte Preiserhöhung ohne Aktionsfaktor zählt", () => {
    expect([...aktionsAenderungen([{ at: d("2026-12-06"), before: 4.99, after: 6.99 }])]).toEqual([]);
  });
});
