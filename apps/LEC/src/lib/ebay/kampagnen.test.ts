import { describe, expect, it } from "vitest";
import { fazitKampagnen, parseKampagne } from "./kampagnen";

describe("Kampagnen-Prüfung (nur lesend)", () => {
  it("dynamische, regelbasierte Kampagne: einzelne Angebote nicht verschiebbar", () => {
    const k = parseKampagne({ campaignId: "1", campaignName: "Alle Karten", campaignStatus: "RUNNING", fundingStrategy: { fundingModel: "COST_PER_SALE", adRateStrategy: "DYNAMIC", dynamicAdRatePreferences: [{ adRateCapPercent: "11.0" }] }, campaignCriterion: { autoSelectFutureInventory: true, criterionType: "INVENTORY_PARTITION", selectionRules: [{}] } }, 1200);
    expect(k).toMatchObject({ satzArt: "dynamisch", deckel: 11, regelbasiert: true, anzeigen: 1200 });
    const f = fazitKampagnen([k]);
    expect(f.verschiebbar).toBe(false);
    expect(f.fazit).toContain("regelbasiert");
  });
  it("Kampagne mit einzeln ausgewählten Angeboten: verschiebbar", () => {
    const k = parseKampagne({ campaignId: "2", campaignName: "Handverlesen", campaignStatus: "RUNNING", fundingStrategy: { fundingModel: "COST_PER_SALE", bidPercentage: "9.0" } });
    expect(k).toMatchObject({ satzArt: "fest", satz: 9, regelbasiert: false });
    expect(fazitKampagnen([k]).verschiebbar).toBe(true);
  });
  it("beendete Kampagnen zählen nicht", () => {
    const k = parseKampagne({ campaignId: "3", campaignName: "Alt", campaignStatus: "ENDED", fundingStrategy: { fundingModel: "COST_PER_SALE" }, campaignCriterion: { criterionType: "INVENTORY_PARTITION" } });
    expect(fazitKampagnen([k]).verschiebbar).toBe(true);
  });
});
