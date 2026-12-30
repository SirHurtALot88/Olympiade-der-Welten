/** Probelauf 30.12.: „am Limit“ unter der Stärke, obwohl die Prognose noch Zuwachs zeigte. */
import { describe, expect, it } from "vitest";

import { potenzialKurzwort } from "@/lib/foundation/spielerprofil-potenzial-modell";

describe("potenzialKurzwort", () => {
  it("nennt das Ziel, solange Luft ist", () => expect(potenzialKurzwort(3, "62", null)).toBe("bis 62"));
  it("sagt nicht „am Limit“, wenn die Prognose noch Zuwachs zeigt", () => expect(potenzialKurzwort(0, "62", 16.1)).toBe("wächst noch"));
  it("bleibt „am Limit“ ohne Zuwachs oder ohne Prognose", () => {
    expect(potenzialKurzwort(null, "62", 0)).toBe("am Limit");
    expect(potenzialKurzwort(0, "62", null)).toBe("am Limit");
  });
});
