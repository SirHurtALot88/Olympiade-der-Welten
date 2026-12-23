import { describe, expect, it, vi } from "vitest";

import { gemerkt, gemerktJe, mitRechenMerker, schalterGemerkt } from "@/lib/foundation/rechen-merker";

describe("Rechen-Merker", () => {
  it("rechnet ausserhalb des Blocks jedes Mal", () => {
    const rechne = vi.fn(() => 1);
    const stand = {};
    gemerkt("a", stand, rechne);
    gemerkt("a", stand, rechne);
    expect(rechne).toHaveBeenCalledTimes(2);
  });

  it("merkt im Block je Fach und Objekt, auch verschachtelt, und vergisst danach", () => {
    const rechne = vi.fn(() => 1);
    const stand = {};
    mitRechenMerker(() => {
      gemerkt("a", stand, rechne);
      mitRechenMerker(() => gemerkt("a", stand, rechne));
      gemerkt("b", stand, rechne);
      gemerkt("a", {}, rechne);
    });
    expect(rechne).toHaveBeenCalledTimes(3);
    mitRechenMerker(() => gemerkt("a", stand, rechne));
    expect(rechne).toHaveBeenCalledTimes(4);
  });

  it("merkt je Eingabe viele Ergebnisse und Server-Schalter nur im Block", () => {
    const rechne = vi.fn(() => 1);
    const stand = {};
    gemerktJe("a", stand, "x", rechne);
    schalterGemerkt("s", rechne);
    schalterGemerkt("s", rechne);
    expect(rechne).toHaveBeenCalledTimes(3);
    mitRechenMerker(() => {
      gemerktJe("a", stand, "x", rechne);
      gemerktJe("a", stand, "x", rechne);
      gemerktJe("a", stand, "y", rechne);
      schalterGemerkt("s", rechne);
      schalterGemerkt("s", rechne);
    });
    expect(rechne).toHaveBeenCalledTimes(6);
  });
});
