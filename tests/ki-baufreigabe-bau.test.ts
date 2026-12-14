/**
 * KI NUTZT DIE BAUFREIGABE (13.12.): die Wahl der Stufe (`waehleKiBauAusBaufreigabe`). Gebaut wird nur, was die nutzbare Baufreigabe traegt,
 * nur was in der Saison fertig wird, nie ein Gebaeude im Bau; mit Merklisten-Zielen hoechstens die Haelfte der Saison-Freigabe.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const plan = vi.hoisted(() => ({ rows: [] as Array<Record<string, unknown>> }));
const stand = vi.hoisted(() => ({ bau: { gesamt: 10, verbaut: 0, offen: 10, nutzbar: 10, sicherheitsboden: 5, termine: [] as unknown[] }, gedeckelt: true }));
const merkliste = vi.hoisted(() => ({ ziele: 0 }));
const bauzeit = vi.hoisted(() => ({ passt: true, imBau: null as unknown }));

vi.mock("@/lib/ai/ai-team-management-preview-service", () => ({ buildAiTeamManagementPreview: () => ({ buildingPlan: plan.rows }) }));
vi.mock("@/lib/ai/ki-merkliste-lesen", () => ({ kiMerklisteFuerTeam: () => Array.from({ length: merkliste.ziele }, () => ({})) }));
vi.mock("@/lib/finance/vorstand-budgetfreigabe", () => ({ berechneVorstandBudgetStand: () => stand, lesVorstandZustand: () => ({}) }));
vi.mock("@/lib/facilities/facility-bauzeit", () => ({
  bauzeitAktiv: () => true,
  bauzeitFuerStufe: (s: number) => s,
  bauzeitPasstInSaison: () => bauzeit.passt,
  leseGebaeudeBau: () => bauzeit.imBau,
}));
vi.mock("@/lib/facilities/facility-upgrade-service", () => ({ applyFacilityUpgrade: vi.fn(), previewFacilityUpgrade: vi.fn() }));
vi.mock("@/lib/persistence/persistence-service", () => ({ createPersistenceService: () => ({}) }));
vi.mock("@/lib/persistence/capture-batch-persistence", () => ({ createCaptureBatchPersistence: vi.fn() }));

import { waehleKiBauAusBaufreigabe } from "@/lib/ai/ai-baufreigabe-bau-service";

const zeile = (buildingType: string, cost: number, score: number, action = "upgrade_existing", currentLevel = 1) => ({ buildingType, cost, score, action, currentLevel });

beforeEach(() => {
  plan.rows = [zeile("analytics_room", 4, 5), zeile("recovery_center", 8, 9), zeile("scouting_office", 12, 20), zeile("lagerhalle", 3, 1, "maintain")];
  stand.bau = { gesamt: 10, verbaut: 0, offen: 10, nutzbar: 10, sicherheitsboden: 5, termine: [] };
  stand.gedeckelt = true;
  merkliste.ziele = 0;
  bauzeit.passt = true;
  bauzeit.imBau = null;
});

describe("waehleKiBauAusBaufreigabe", () => {
  it("nimmt die Stufe mit dem besten Score, die die nutzbare Baufreigabe traegt", () => {
    expect(waehleKiBauAusBaufreigabe({} as never, "K-1")).toEqual({ facilityId: "recovery_center", kosten: 8 });
  });

  it("ohne nutzbare Baufreigabe oder ohne Topf-Regime baut sie nicht", () => {
    stand.bau = { ...stand.bau, nutzbar: 0 };
    expect(waehleKiBauAusBaufreigabe({} as never, "K-1")).toBeNull();
    stand.bau = { ...stand.bau, nutzbar: 10 };
    stand.gedeckelt = false;
    expect(waehleKiBauAusBaufreigabe({} as never, "K-1")).toBeNull();
  });

  it("mit Merklisten-Zielen verbaut sie hoechstens die Haelfte der Saison-Freigabe", () => {
    merkliste.ziele = 2;
    // Haelfte von 10 = 5: nur die 4-C-Stufe passt.
    expect(waehleKiBauAusBaufreigabe({} as never, "K-1")).toEqual({ facilityId: "analytics_room", kosten: 4 });
  });

  it("was nicht mehr vor dem letzten Spieltag fertig wird, wird nicht gebaut: die Freigabe wird aufgespart", () => {
    bauzeit.passt = false;
    expect(waehleKiBauAusBaufreigabe({} as never, "K-1")).toEqual({ aufsparen: true });
  });

  it("ein Gebaeude im Bau wird uebersprungen", () => {
    bauzeit.imBau = { zielStufe: 2 };
    expect(waehleKiBauAusBaufreigabe({} as never, "K-1")).toBeNull();
  });
});
