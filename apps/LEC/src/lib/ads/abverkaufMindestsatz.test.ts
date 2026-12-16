import { describe, expect, it } from "vitest";
import { ABVERKAUF_ARTIKEL, abverkaufMindestsatz, ladenhueterTestArm } from "./abverkaufMindestsatz";
import { clampRate, mitAbverkaufMindestsatz } from "./rates";
import { HAND_RATE_MAX, RATE_MAX } from "./step";

const id = [...ABVERKAUF_ARTIKEL][0];

describe("Ladenhüter-Werbung (Chris 15.12.2026)", () => {
  it("hat genau die 225 besprochenen Ladenhüter", () => expect(ABVERKAUF_ARTIKEL.size).toBe(225));
  it("gilt bis einschließlich 13.02.2027", () => {
    expect(abverkaufMindestsatz(id, "2027-02-13")).toBe(15);
    expect(abverkaufMindestsatz(id, "2027-02-14")).toBeNull();
    expect(abverkaufMindestsatz("anderer", "2026-12-20")).toBeNull();
  });
  it("lässt jede Senkung weg (unter 15 % und unter einen höheren Handsatz), Anheben und andere Artikel bleiben", () => {
    const out = mitAbverkaufMindestsatz(
      [
        { articleId: id, newRate: 14, reason: "senken" },
        { articleId: id, newRate: 15.5, reason: "anheben" },
        { articleId: "anderer", newRate: 5, reason: "senken" },
      ],
      "2026-12-21",
      () => 15
    );
    expect(out.map((c) => c.reason)).toEqual(["anheben", "senken"]);
    expect(mitAbverkaufMindestsatz([{ articleId: id, newRate: 15, reason: "x" }], "2026-12-21", () => 20)).toHaveLength(0);
    expect(mitAbverkaufMindestsatz([{ articleId: id, newRate: 9, reason: "x" }], "2027-02-14", () => 20)).toHaveLength(1);
  });
  it("Handsatz bis 20 %, Regeln bleiben bei 15 %", () => {
    expect(HAND_RATE_MAX).toBe(20);
    expect(clampRate(20)).toBe(RATE_MAX);
    expect(clampRate(20, HAND_RATE_MAX)).toBe(20);
    expect(clampRate(25, HAND_RATE_MAX)).toBe(20);
  });
});

describe("Test-Los 15 % gegen 20 %", () => {
  const arme = [...ABVERKAUF_ARTIKEL].map(ladenhueterTestArm);
  it("ist deterministisch und liefert nur 15 oder 20", () => {
    expect(ladenhueterTestArm(id)).toBe(ladenhueterTestArm(id));
    expect(arme.every((a) => a === 15 || a === 20)).toBe(true);
  });
  it("kennt FNV-1a: leere Id (0x811c9dc5, ungerade) = 20, Id „a“ (0xe40c292c, gerade) = 15", () => {
    expect(ladenhueterTestArm("")).toBe(20);
    expect(ladenhueterTestArm("a")).toBe(15);
  });
  it("teilt die 225 Ladenhüter grob halb und halb", () => {
    const zwanzig = arme.filter((a) => a === 20).length;
    expect(zwanzig).toBeGreaterThan(75);
    expect(zwanzig).toBeLessThan(150);
  });
});
