import { describe, expect, it } from "vitest";
import { ABVERKAUF_ARTIKEL, abverkaufMindestsatz } from "./abverkaufMindestsatz";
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
