import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { tdmSkillsFuer, tdmSkillsSchalter, tdmSkillsUmschlag, stempleTdmSkills } from "@/lib/resolve/tdm-skills";

const ENV = ["OLY_TDM_SKILLS", "NEXT_PUBLIC_OLY_TDM_SKILLS"] as const;
const gemerkt: Record<string, string | undefined> = {};

function spielstand(gewertet: string[] = []) {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds: ["md-1", "md-2", "md-3"] },
    seasonState: {
      seasonId: "season-1",
      matchdayResults: gewertet.map((matchdayId) => ({ seasonId: "season-1", matchdayId })),
    },
  } as never;
}

describe("tdm-skills: Stempel und Rueckweg", () => {
  beforeEach(() => {
    for (const n of ENV) {
      gemerkt[n] = process.env[n];
      delete process.env[n];
    }
  });
  afterEach(() => {
    for (const n of ENV) {
      if (gemerkt[n] === undefined) delete process.env[n];
      else process.env[n] = gemerkt[n];
    }
  });

  it("Schalter: Standard aus, an/neu schaltet ein", () => {
    expect(tdmSkillsSchalter()).toBe("alt");
    process.env.OLY_TDM_SKILLS = "an";
    expect(tdmSkillsSchalter()).toBe("neu");
    process.env.OLY_TDM_SKILLS = "aus";
    expect(tdmSkillsSchalter()).toBe("alt");
  });

  it("ohne Schalter bleibt alles beim Alten: kein Umschlag-Feld", () => {
    const gs = stempleTdmSkills(spielstand(["md-1"]));
    expect(tdmSkillsFuer(gs, "md-2")).toBe("alt");
    expect(tdmSkillsUmschlag(gs, "md-2")).toEqual({});
  });

  it("eingeschaltet mitten in der Saison: der laufende Spielstand bleibt ohne Skills", () => {
    const gestempelt = stempleTdmSkills(spielstand(["md-1"]));
    process.env.OLY_TDM_SKILLS = "an";
    const gs = stempleTdmSkills(gestempelt);
    expect(tdmSkillsFuer(gs, "md-2")).toBe("alt");
    expect(tdmSkillsUmschlag(gs, "md-2")).toEqual({});
  });

  it("nachruesten am Saisonwechsel und im neuen Spiel: ab dem ersten Spieltag an", () => {
    const vorher = stempleTdmSkills(spielstand());
    expect(tdmSkillsFuer(vorher, "md-1")).toBe("alt");
    process.env.OLY_TDM_SKILLS = "an";
    const gs = stempleTdmSkills(vorher);
    expect(tdmSkillsFuer(gs, "md-1")).toBe("neu");
    expect(tdmSkillsUmschlag(gs, "md-1")).toEqual({ tdmSkills: "an" });
  });
});
