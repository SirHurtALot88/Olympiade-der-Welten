import { describe, expect, it } from "vitest";

import { kapitaenRat } from "@/lib/lineups/kapitaen-rat";

describe("kapitaenRat", () => {
  it("lohnt im engen Duell", () => {
    expect(kapitaenRat({ zuschlag: 12, abstand: -5, frei: 4 })?.urteil).toBe("lohnt");
    expect(kapitaenRat({ zuschlag: 12, abstand: 12, frei: 4 })?.urteil).toBe("lohnt");
  });
  it("rät zum Sparen bei klarer Führung oder großem Rückstand", () => {
    expect(kapitaenRat({ zuschlag: 12, abstand: 30, frei: 4 })?.urteil).toBe("sparen");
    expect(kapitaenRat({ zuschlag: 12, abstand: -25, frei: 4 })?.urteil).toBe("sparen");
  });
  it("sagt nichts ohne Gegner-Schätzung oder ohne freien Kapitän", () => {
    expect(kapitaenRat({ zuschlag: 12, abstand: null, frei: 4 })).toBeNull();
    expect(kapitaenRat({ zuschlag: 12, abstand: 0, frei: 0 })).toBeNull();
    expect(kapitaenRat({ zuschlag: null, abstand: 0, frei: 4 })).toBeNull();
  });
});
