import { describe, expect, it } from "vitest";
import { BEREICHE, bereichFuerPfad, unterTabFuerPfad } from "./navigation";

describe("Navigation (sechs Bereiche, 13.12.2026)", () => {
  it("hat genau sechs Bereiche in der Leiste, ohne Tests und Game Ranking", () => {
    expect(BEREICHE.map((b) => b.label)).toEqual(["Heute", "Sortiment", "Einstellen", "Bestellungen", "Einkauf", "Anzeigen", "Finanzen"]);
    expect(BEREICHE.some((b) => b.href === "/tests" || b.href === "/game-ranking")).toBe(false);
  });
  it("ordnet Pfade dem Bereich zu", () => {
    expect(bereichFuerPfad("/").key).toBe("heute");
    expect(bereichFuerPfad("/heute").key).toBe("heute");
    expect(bereichFuerPfad("/forecast").key).toBe("finanzen");
    expect(bereichFuerPfad("/steuer").key).toBe("finanzen");
    expect(bereichFuerPfad("/cockpit").key).toBe("finanzen");
    expect(bereichFuerPfad("/einkauf/gefragt").key).toBe("einkauf");
    expect(bereichFuerPfad("/tests").key).toBe("einstellungen");
    expect(bereichFuerPfad("/einstellungen/zugaenge").key).toBe("einstellungen");
    expect(bereichFuerPfad("/bestellungen/123").key).toBe("bestellungen");
    expect(bereichFuerPfad("/steuerXYZ").key).toBe("heute");
  });
  it("wählt den längsten passenden Unter-Tab", () => {
    expect(unterTabFuerPfad("/einkauf")?.label).toBe("Radar");
    expect(unterTabFuerPfad("/einkauf/gefragt")?.label).toBe("Gefragt und fehlt");
    expect(unterTabFuerPfad("/einstellungen")?.label).toBe("Kostensätze");
    expect(unterTabFuerPfad("/einstellungen/daten")?.label).toBe("Datenstand");
    expect(unterTabFuerPfad("/einstellungen/protokoll")?.label).toBe("Protokoll");
    expect(unterTabFuerPfad("/tests")?.label).toBe("Werkzeuge");
    expect(unterTabFuerPfad("/bestellungen")).toBeNull();
  });
});

import { seitenSuche } from "./navigation";

describe("seitenSuche", () => {
  it("findet Unterseiten nach Name und Bereich", () => {
    expect(seitenSuche("steuer").map((s) => s.href)).toContain("/steuer");
    expect(seitenSuche("ladenhüter").length).toBeGreaterThanOrEqual(2);
    expect(seitenSuche("anzeigen wochen")[0]?.href).toBe("/anzeigen/wochen");
    expect(seitenSuche("   ")).toEqual([]);
  });
});
