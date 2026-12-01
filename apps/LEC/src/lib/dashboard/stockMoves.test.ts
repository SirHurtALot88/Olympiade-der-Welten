import { describe, expect, it } from "vitest";
import { classifyStockLog } from "./stockMoves";

const log = [
  { at: "2026-11-30T17:05:00.000Z", before: 1, after: 0 },
  { at: "2026-11-30T09:00:00.000Z", before: 0, after: 1 },
];

describe("classifyStockLog", () => {
  it("erkennt den Abgang als Verkauf, wenn eine Bestellung dazu passt, und zeigt das Neueste oben", () => {
    const m = classifyStockLog(log, [{ soldAt: "2026-11-30T15:55:00.000Z", qty: 1 }]);
    expect(m.map((x) => x.kind)).toEqual(["verkauf", "zugang"]);
    expect(m[0]).toMatchObject({ delta: -1, before: 1, after: 0 });
  });

  it("ohne passenden Verkauf bleibt es ein ungeklärter Abgang", () => {
    const m = classifyStockLog(log, []);
    expect(m[0].kind).toBe("abgang");
    expect(m[0].after).toBe(0);
  });

  it("teilt einen Abgang in Verkauf und ungeklärten Rest", () => {
    const m = classifyStockLog([{ at: "2026-11-30T12:00:00.000Z", before: 5, after: 2 }], [{ soldAt: "2026-11-30T10:00:00.000Z", qty: 1 }]);
    expect(m.map((x) => [x.kind, x.delta, x.before, x.after])).toEqual([
      ["abgang", -2, 4, 2],
      ["verkauf", -1, 5, 4],
    ]);
  });

  it("ein Verkauf zählt nur einmal, auch bei zwei Abgängen kurz hintereinander", () => {
    const l = [
      { at: "2026-11-30T12:05:00.000Z", before: 1, after: 0 },
      { at: "2026-11-30T12:00:00.000Z", before: 2, after: 1 },
    ];
    const m = classifyStockLog(l, [{ soldAt: "2026-11-30T11:00:00.000Z", qty: 1 }]);
    expect(m.map((x) => x.kind)).toEqual(["abgang", "verkauf"]);
  });

  it("bei gleichem Zeitstempel entscheidet die Kette: der Eintrag mit dem aktuellen Bestand steht oben", () => {
    const same = "2026-11-30T17:05:00.000Z";
    const m = classifyStockLog(
      [
        { at: same, before: 0, after: 1 },
        { at: same, before: 1, after: 0 },
      ],
      [],
      0
    );
    // 0 → 1 und 1 → 0 zugleich: der Eintrag, der beim aktuellen Bestand 0 endet, steht oben
    expect(m[0]).toMatchObject({ before: 1, after: 0 });
    const m2 = classifyStockLog(
      [
        { at: same, before: 1, after: 0 },
        { at: same, before: 0, after: 1 },
      ],
      [],
      0
    );
    expect(m2[0]).toMatchObject({ before: 1, after: 0 });
  });

  it("Abgleich ohne Änderung bleibt als Abgleich", () => {
    expect(classifyStockLog([{ at: "2026-11-30T12:00:00.000Z", before: 3, after: 3 }], [])[0].kind).toBe("abgleich");
  });
});
