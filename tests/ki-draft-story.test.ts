import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/foundation/team-strategy-profiles", () => ({
  getTeamStrategyProfile: (_gs: unknown, teamId: string) =>
    teamId === "D-L" ? { preferredRaces: ["human"], avoidedRaces: ["elf", "orc"] } : null,
}));

import {
  baueStoryKontext,
  EINSETZBAR_MIN,
  fuellerMalus,
  storyAktiv,
  storyDelta,
  storyPosten,
  storyVerstoss,
  TEAM_STORY,
} from "@/lib/ai/organic-squad/draft-story";

const gs = (n = 0) => ({ seasonState: { n }, season: { id: "season-1" } }) as never;

function spieler(teil: Record<string, unknown>) {
  return {
    id: "p",
    name: "P",
    race: "Human",
    className: "Tank",
    subclasses: [],
    traitsPositive: [],
    traitsNegative: [],
    disciplineRatings: { tdm: 70, hockey: 60 },
    ...teil,
  } as never;
}

describe("ki-draft-story: Signale", () => {
  it("ängstlicher Frontkämpfer wird bei den Vikings abgewertet, ein Wikinger aufgewertet", () => {
    const k = baueStoryKontext(gs(1), "V-V");
    const sarah = spieler({ traitsNegative: ["FaintHearted", "Obsessive"], subclasses: ["Viking"] });
    const bjorn = spieler({ subclasses: ["Viking"], traitsPositive: ["Fearless"] });
    expect(storyVerstoss(k, sarah).verstoss).toBe(true);
    expect(storyVerstoss(k, bjorn).verstoss).toBe(false);
    expect(storyDelta(k, bjorn)).toBeGreaterThan(storyDelta(k, sarah));
    expect(storyDelta(k, bjorn)).toBeGreaterThan(0);
  });

  it("Größe: Riesen-Team meidet Größe 1, mag Größe 9", () => {
    const k = baueStoryKontext(gs(2), "T-G");
    const klein = spieler({ race: "Animal", attributeSheetStats: { height: 1 } });
    const gross = spieler({ race: "Dragon", attributeSheetStats: { height: 9 } });
    expect(storyDelta(k, klein)).toBeLessThan(0);
    expect(storyDelta(k, gross)).toBeGreaterThan(0);
  });

  it("Teams ohne Rassenliste tragen Merkmals-Regeln (Terrible Teachers: Meuterer raus)", () => {
    for (const id of ["P-S", "T-T", "U-A", "C-C", "V-W", "B-P", "Z-H"]) {
      const r = TEAM_STORY[id]!;
      expect(r.gernEigen?.length ?? 0).toBeGreaterThan(0);
      expect(r.meidenEigen?.length ?? 0).toBeGreaterThan(0);
      expect(r.gernRassen?.length ?? 0).toBeLessThanOrEqual(1);
    }
    const k = baueStoryKontext(gs(3), "T-T");
    const zedd = spieler({ traitsNegative: ["Renegade", "Scandalous", "ColdBlooded"], traitsPositive: ["Ambitious"] });
    expect(storyVerstoss(k, zedd).gruende.join(" ")).toContain("renegade");
    expect(storyDelta(k, zedd)).toBeLessThan(-0.5);
  });

  it("Strategieprofil: Listen werden gelesen (Dire Legion: Elf ist Meiden, Mensch gern)", () => {
    const k = baueStoryKontext(gs(4), "D-L");
    expect(storyDelta(k, spieler({ race: "Elf" }))).toBeLessThan(0);
    expect(storyDelta(k, spieler({ race: "Human" }))).toBeGreaterThan(0);
  });

  it("elite Teams meiden flache Spitze", () => {
    const k = baueStoryKontext(gs(5), "B-P");
    const flach = spieler({ disciplineRatings: { tdm: 46, hockey: 44 } });
    const spitze = spieler({ disciplineRatings: { tdm: 90, hockey: 70 } });
    expect(storyDelta(k, flach)).toBeLessThan(storyDelta(k, spitze));
  });

  it("Füller ohne einsetzbare Disziplin wird bei JEDEM Team abgewertet", () => {
    const fueller = spieler({ disciplineRatings: { tdm: 22, hockey: 18 } });
    const ok = spieler({ disciplineRatings: { tdm: EINSETZBAR_MIN + 3 } });
    expect(fuellerMalus(fueller)).toBeLessThan(-2);
    expect(fuellerMalus(ok)).toBe(0);
    const ohneTabelle = baueStoryKontext(gs(6), "XX");
    expect(storyDelta(ohneTabelle, fueller)).toBeLessThan(-2);
    expect(storyDelta(ohneTabelle, ok)).toBe(0);
  });

  it("Bildbeschreibung ist optional: ohne Datei kein Signal, mit Text Gern und Meiden", () => {
    const k = baueStoryKontext(gs(7), "S-S");
    const sp = spieler({ id: "x1" });
    expect(storyDelta(k, sp, null)).toBe(0);
    const optik = new Map([["x1", "ein steingolem mit moos und ranken"]]);
    expect(storyDelta(k, sp, optik)).toBeLessThan(0);
    const optikGern = new Map([["x1", "ein glänzender stahl-roboter"]]);
    expect(storyDelta(k, sp, optikGern)).toBeGreaterThan(0);
    // Spieler fehlt in der Datei: wie ohne.
    expect(storyDelta(k, spieler({ id: "x2" }), optik)).toBe(0);
  });

  it("Zusatz ist gedeckelt", () => {
    const k = baueStoryKontext(gs(8), "G-G");
    const boese = spieler({
      subclasses: ["Fallen Angel", "Prime Evil", "Undead", "Succubus", "Vampire"],
      traitsNegative: ["Cruel", "Cheater", "Scandalous", "Vindictive"],
      disciplineRatings: { tdm: 10 },
    });
    expect(storyPosten(k, boese).summe).toBe(-2.5);
  });
});

describe("ki-draft-story: die acht neuen Teams (40-Teams-Format)", () => {
  const NEUE = ["L-D", "C-K", "C-D", "L-B", "H-T", "P-I", "W-D", "S-E"];

  it("jedes neue Team hat Typ-Regeln (gern und meiden) und einen Grund", () => {
    for (const id of NEUE) {
      const r = TEAM_STORY[id]!;
      expect(r, id).toBeDefined();
      expect(r.grund?.length ?? 0, id).toBeGreaterThan(20);
      expect(r.gernUnter?.length ?? 0, id).toBeGreaterThan(0);
      expect(r.meidenUnter?.length ?? 0, id).toBeGreaterThan(0);
      // Ein Typ ist nie zugleich gern und meiden.
      const gern = new Set((r.gernUnter ?? []).map((x) => x.toLowerCase()));
      for (const m of r.meidenUnter ?? []) expect(gern.has(m.toLowerCase()), `${id}: ${m}`).toBe(false);
    }
  });

  it("Loaded Dice: Trickser steigt, Ritter fällt; Catch of the Day: Späher steigt, Jäger fällt", () => {
    const ld = baueStoryKontext(gs(10), "L-D");
    expect(storyDelta(ld, spieler({ subclasses: ["Trickster"] }))).toBeGreaterThan(storyDelta(ld, spieler({ subclasses: ["Knight"] })));
    expect(storyDelta(ld, spieler({ subclasses: ["Knight"] }))).toBeLessThan(0);
    const cd = baueStoryKontext(gs(11), "C-D");
    expect(storyDelta(cd, spieler({ subclasses: ["Scout"] }))).toBeGreaterThan(0);
    expect(storyDelta(cd, spieler({ subclasses: ["Hunter"] }))).toBeLessThan(0);
  });
});

describe("ki-draft-story: Stempel gilt nur im Draft", () => {
  const ENV = "OLY_KI_DRAFT_STORY";
  let alt: string | undefined;
  beforeEach(() => {
    alt = process.env[ENV];
    delete process.env[ENV];
  });
  afterEach(() => {
    if (alt === undefined) delete process.env[ENV];
    else process.env[ENV] = alt;
  });
  const stand = { season: { id: "season-1", matchdayIds: ["md-1"] }, seasonState: { seasonId: "season-1", kiDraftStory: { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] } } } as never;
  const standAlt = { season: { id: "season-1", matchdayIds: ["md-1"] }, seasonState: { seasonId: "season-1", kiDraftStory: { seasonId: "season-1", wechsel: [{ ab: null, format: "alt" }] } } } as never;

  it("neu im Draft an, ohne Saat (Merkliste, Chefscout) aus, mit Rückweg alt aus", () => {
    expect(storyAktiv(stand, "save:V-V")).toBe(true);
    expect(storyAktiv(stand, null)).toBe(false);
    expect(storyAktiv(standAlt, "save:V-V")).toBe(false);
  });
});
