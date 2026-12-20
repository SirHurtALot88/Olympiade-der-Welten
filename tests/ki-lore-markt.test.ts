import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/foundation/team-strategy-profiles", () => ({
  getTeamStrategyProfile: () => null,
}));

import {
  LORE_MARKT,
  loreMarktAktiv,
  loreMarktPassung,
  loreVerkaufsAnpassung,
  storyAktiv,
} from "@/lib/ai/organic-squad/draft-story";

const wechsel = (format: "alt" | "neu") => ({ seasonId: "season-1", wechsel: [{ ab: null, format }] });
const stand = (markt: "alt" | "neu", story: "alt" | "neu" = "neu") =>
  ({
    season: { id: "season-1", matchdayIds: ["md-1"] },
    seasonState: { seasonId: "season-1", kiLoreMarkt: wechsel(markt), kiDraftStory: wechsel(story), kiDraftLore: wechsel("neu") },
  }) as never;

const spieler = (teil: Record<string, unknown>) =>
  ({ id: "p", name: "P", race: "Human", className: "Tank", subclasses: [], traitsPositive: [], traitsNegative: [], disciplineRatings: { tdm: 70 }, ...teil }) as never;

describe("ki-lore-markt: Regel", () => {
  it("braucht beide Stempel (Markt und Draft-Geschichte)", () => {
    expect(loreMarktAktiv(stand("neu"))).toBe(true);
    expect(loreMarktAktiv(stand("alt"))).toBe(false);
    expect(loreMarktAktiv(stand("neu", "alt"))).toBe(false);
  });

  it("Story-Zusatz ohne Draft-Saat nur im Markt-Modus", () => {
    expect(storyAktiv(stand("neu"), null)).toBe(false);
    expect(storyAktiv(stand("neu"), null, true)).toBe(true);
    expect(storyAktiv(stand("alt"), null, true)).toBe(false);
    expect(storyAktiv(stand("neu"), "save:V-V")).toBe(true);
  });

  it("Verkauf: Passung schuetzt, Fehlgriff geht eher, hoechstens 9 % Marktwert", () => {
    expect(loreVerkaufsAnpassung(2, 100)).toBeLessThan(0);
    expect(loreVerkaufsAnpassung(-2, 100)).toBeGreaterThan(0);
    expect(loreVerkaufsAnpassung(0, 100) + 0).toBe(0);
    expect(loreVerkaufsAnpassung(-LORE_MARKT.passungDeckel, 100)).toBeCloseTo(9, 5);
  });

  it("Passung: Wikinger bleibt bei den Vikings, Aengstlicher geht; ohne Regel 0", () => {
    const bjorn = spieler({ subclasses: ["Viking"], traitsPositive: ["Fearless"] });
    const sarah = spieler({ traitsNegative: ["FaintHearted"], subclasses: ["Viking"] });
    expect(loreMarktPassung(stand("neu"), "V-V", bjorn)).toBeGreaterThan(loreMarktPassung(stand("neu"), "V-V", sarah));
    expect(loreMarktPassung(stand("neu"), "V-V", bjorn)).toBeLessThanOrEqual(LORE_MARKT.passungDeckel);
    expect(loreMarktPassung(stand("alt"), "V-V", bjorn)).toBe(0);
  });
});
