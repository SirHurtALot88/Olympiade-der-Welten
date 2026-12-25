import { describe, expect, it } from "vitest";

import { spielFuerStart } from "@/lib/pc-abgleich/spielwahl";

// Die Liste kommt vom Server, zuletzt geändert zuerst.
const spiele = [{ saveId: "neu" }, { saveId: "alt", zuletztGewaehlt: true }];

describe("Spielwahl beim PC-Start", () => {
  it("nimmt ohne Frage immer Nummer 1", () => {
    expect(spielFuerStart(spiele)?.saveId).toBe("neu");
  });

  it("nimmt das per --spiel verlangte Spiel, ein unbekanntes nicht", () => {
    expect(spielFuerStart(spiele, "alt")?.saveId).toBe("alt");
    expect(spielFuerStart(spiele, "geloescht")?.saveId).toBe("neu");
  });

  it("findet in einer leeren Liste nichts", () => {
    expect(spielFuerStart([])).toBeUndefined();
  });
});
