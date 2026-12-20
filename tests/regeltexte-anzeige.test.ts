import { describe, expect, it } from "vitest";

import { siegRegelKurz } from "@/lib/resolve/drei-punkte";
import { saisonAnzeige } from "@/lib/season/season-label";

describe("Anzeige-Texte aus der zentralen Regelquelle", () => {
  it("siegRegelKurz nennt beide Siegwerte aus den Konstanten", () => {
    expect(siegRegelKurz()).toBe("Sieg 2 (3 bei 5er/6er)");
  });

  it("saisonAnzeige macht aus „Season N“ deutsches „Saison N“ und lässt anderes in Ruhe", () => {
    expect(saisonAnzeige("Season 1")).toBe("Saison 1");
    expect(saisonAnzeige("Endtabelle Season 12")).toBe("Endtabelle Saison 12");
    expect(saisonAnzeige("Saison 3")).toBe("Saison 3");
    expect(saisonAnzeige(null)).toBe("");
  });
});
