import { describe, expect, it } from "vitest";

import { nurGruppenName, podArt, podErklaerung, podKurz } from "@/app/foundation/spielplan-modern/spielplan-teile";

describe("Spielplan: Gruppen-Disziplinen (Vierergruppe und große Staffel) erkennbar", () => {
  it("Duell hat keine Gruppenart", () => {
    expect(podArt({ pod: false, podGroesse: null })).toBeNull();
    expect(podKurz(podArt({ pod: false }))).toBe("");
  });

  it("vier Teams je Pod = Vierergruppe, 16 oder 20 Teams = alle Teams der Liga", () => {
    expect(podArt({ pod: true, podGroesse: 4 })).toBe("vier");
    expect(podArt({ pod: true, podGroesse: null })).toBe("vier");
    expect(podArt({ pod: true, podGroesse: 16 })).toBe("alle");
    expect(podArt({ pod: true, podGroesse: 20 })).toBe("alle");
    expect(podKurz("vier")).toBe("4ER");
    expect(podKurz("alle")).toBe("ALLE");
  });

  it("Erklärung nennt Teamzahl und was zählt", () => {
    expect(podErklaerung({ pod: true, podGroesse: 20, name: "Staffel" })).toContain("alle 20 Teams");
    expect(podErklaerung({ pod: true, podGroesse: 4, name: "Battlefield" })).toContain("Vierergruppe");
    expect(podErklaerung({ pod: false })).toBe("");
  });

  it("Tag ohne Duell: Name je nach Gruppenart", () => {
    expect(nurGruppenName([{ pod: true, podGroesse: 4 }, { pod: true, podGroesse: 4 }])).toBe("4er-Gruppen");
    expect(nurGruppenName([{ pod: true, podGroesse: 4 }, { pod: true, podGroesse: 20 }])).toBe("Gruppe + alle");
  });
});
