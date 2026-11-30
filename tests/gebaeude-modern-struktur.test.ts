/**
 * Gebaeude-Seite im neuen Stil (30.11., docs/design/gebaeude-modern-bau-30-11.md): Struktur-Waechter und Rechenteil.
 * Die alte Fassung (FacilitiesV2NewLook, facility-ui-shared, facilities-overview-v2, nl-facility*-CSS) darf nicht zurueckkommen.
 */
import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import type { FacilityRowView } from "@/app/foundation/facilities-v2/facilities-v2-types";
import {
  C,
  PHASE_TEXT,
  formatFacilityActionReason,
  rueckbauErstattung,
  zustandsTon,
  wirksameVariante,
  berechnePortfolio,
  effektText,
} from "@/app/foundation/facilities-v2/gebaeude-modell";
import { getFacilityLevelDefinition } from "@/lib/facilities/facility-catalog";

const root = process.cwd();
const lies = (p: string) => fs.readFileSync(path.join(root, p), "utf8");

function zeile(o: Partial<FacilityRowView> = {}): FacilityRowView {
  return {
    id: "fan_shop", name: "Fan Shop", description: "", effect: "", level: 0, nextLevel: 1, upgradeCost: 10, stufenKosten: [10, 19, 23, 36, 56],
    currentUpkeep: 0, nextUpkeep: 0.4, currentIncome: 0, nextIncome: 3.9, conditionPct: 0, efficiencyPct: 0, conditionStatus: "unbuilt",
    maintenanceCost: 0, sourceStatus: "ok", currentEffect: "", nextLevelEffect: "", ...o,
  };
}

describe("Gebaeude modern: Struktur", () => {
  it("die Shell rendert die neue Seite, die alte Fassung ist weg", () => {
    expect(lies("app/foundation/facilities-v2/FacilitiesV2Client.tsx")).toContain("GebaeudeModern");
    for (const alt of ["FacilitiesV2NewLook.tsx", "facility-ui-shared.tsx"]) expect(fs.existsSync(path.join(root, "app/foundation/facilities-v2", alt))).toBe(false);
    expect(fs.existsSync(path.join(root, "app/foundation/facilities-overview-v2"))).toBe(false);
    const css = lies("app/globals.css");
    expect(css).not.toContain(".nl-facility-card {");
    expect(css).not.toContain(".facilities-v2-grid");
  });

  it("die Seite nutzt Tokens, sortierbare Tabelle, Freigabe und den Arena-Schreibweg der Shell", () => {
    const seite = lies("app/foundation/facilities-v2/GebaeudeModern.tsx");
    expect(seite).toContain('data-testid="foundation-facilities-v2"');
    expect(seite).toContain("useTabellenSortierung");
    expect(seite).toContain("freigabeAnsicht");
    const css = lies("app/foundation/facilities-v2/gebaeude-modern.css");
    expect(css).not.toMatch(/font-family:\s*(Georgia|system-ui)/);
    expect(lies("app/foundation/FoundationShellRouterBody.tsx")).toContain("onArenaAktion={arenaAktion}");
    // Die Arena-Platzarten und die Freigabe nutzen dieselben Funktionen wie der Schreibweg.
    expect(lies("app/foundation/facilities-v2/GebaeudeArena.tsx")).toContain('aktion: "ausbau"');
    expect(lies("app/foundation/facilities-v2/gebaeude-modell.ts")).toContain("pruefeGebaeudeGegenStand");
  });

  it("die Gebaeude-Seite schreibt nicht selbst (kein fetch)", () => {
    for (const d of ["GebaeudeModern", "GebaeudeBlatt", "GebaeudeArena", "gebaeude-bits"]) {
      const t = lies(`app/foundation/facilities-v2/${d}.tsx`);
      expect(t).not.toContain("fetch(");
    }
  });
});

describe("Gebaeude modern: Rechenteil", () => {
  it("Zustand: nicht gebaut ist kein Risiko", () => {
    expect(zustandsTon(zeile())).toBe("ng");
    expect(zustandsTon(zeile({ level: 2, conditionPct: 30, efficiencyPct: 40 }))).toBe("warn");
    expect(zustandsTon(zeile({ level: 2, conditionPct: 70, efficiencyPct: 95 }))).toBe("acht");
    expect(zustandsTon(zeile({ level: 3, conditionPct: 95, efficiencyPct: 100 }))).toBe("gut");
  });

  it("Rueckbau-Erstattung ist ein Viertel der Katalog-Baukosten der Stufe", () => {
    const k = getFacilityLevelDefinition("fan_shop", 2)!.upgradeCost;
    expect(rueckbauErstattung({ id: "fan_shop", level: 2 })).toBeCloseTo(k * 0.25, 2);
    expect(rueckbauErstattung({ id: "fan_shop", level: 0 })).toBe(0);
  });

  it("Summen: Unterhalt der Arena zaehlt mit, Null hat kein Vorzeichen", () => {
    const p = berechnePortfolio([zeile({ level: 1, currentUpkeep: 0.4, currentIncome: 3.9, efficiencyPct: 100 })], null, 0.3);
    expect(p.unterhalt).toBeCloseTo(0.7, 5);
    expect(p.einnahmen).toBeCloseTo(3.9, 5);
    expect(C(0)).toBe("0,0 C");
    expect(C(-0.01)).toBe("0,0 C");
    expect(effektText("+3.25 Cash/Saison")).toBe("+3,25 Cash/Saison");
  });

  it("Sperrgruende stehen im Klartext", () => {
    expect(formatFacilityActionReason("vorstand_gebaeude_sparauflage")).toContain("Sparauflage");
    expect(formatFacilityActionReason("phase_blocked:facility_apply:season_active")).toBe(PHASE_TEXT);
  });
});

describe("Gebaeude modern: Specialist Wing und Meldungen", () => {
  it("ab Stufe 1 gilt die gebaute Variante, nicht der Entwurf", () => {
    expect(wirksameVariante({ level: 2, variant: "mind_lab" }, "power_gym")).toBe("mind_lab");
    expect(wirksameVariante({ level: 0, variant: null }, "power_gym")).toBe("power_gym");
    expect(wirksameVariante({ level: 2, variant: "kaputt" }, "power_gym")).toBe("power_gym");
  });

  it("Zeilen tragen die gebaute Variante, die Vorschau nutzt sie, Meldungen sagen Stufe, Kasse und C", () => {
    expect(lies("lib/foundation/tabs/use-foundation-cross-tab-training.ts")).toContain("state?.activeVariant");
    const scope = lies("lib/foundation/tabs/use-foundation-shell-router-body-scope.tsx");
    expect(scope).toContain("?.variant ?? specialistWingVariantDraft");
    expect(scope).toContain("Stufe ${payload.summary.currentLevel}");
    expect(scope).toContain("Kasse ${gebaeudeC(");
    expect(lies("app/foundation/facilities-v2/GebaeudeBlatt.tsx")).not.toContain("replaceAll");
  });
});
