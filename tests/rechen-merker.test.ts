import { describe, expect, it, vi } from "vitest";

import { gemerkt, mitRechenMerker } from "@/lib/foundation/rechen-merker";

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
});
