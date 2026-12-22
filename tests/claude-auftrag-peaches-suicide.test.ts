import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/foundation/team-strategy-profiles", () => ({
  getTeamStrategyProfile: (_gs: unknown, teamId: string) =>
    teamId === "D-P" ? { strategySummary: "Succubi", preferredRaces: ["demon"] } : teamId === "P-S" ? { strategySummary: "Melancholie", preferredTraits: ["Fearless", "FanFavorite"] } : null,
}));
vi.mock("@/lib/ai/team-theme-composition-service", () => ({
  getTeamThemeCompositionTarget: () => null,
  derivePlayerThemeTags: () => ({ playerThemeTags: [] }),
  derivePlayerThemeTagsCached: () => ({ playerThemeTags: [] }),
}));
// Teil-Mock: `auslands-gm` liest die GM-Profile schon beim Laden (ueber den Schatten-Kern), sie muessen erhalten bleiben.
vi.mock("@/lib/foundation/team-general-managers", async (importOriginal) => ({ ...(await importOriginal<object>()), getTeamGeneralManager: () => null }));

import { istAusgeschlossen, kandidatenOhneAusschluss, storyUrteil, teamGeschichte } from "@/lib/draft/claude-auftrag";
import { rollenText } from "@/lib/draft/claude-draft-rollen";

const gs = (teams: string[]) => ({ teams: teams.map((teamId) => ({ teamId, name: teamId })), teamIdentities: [], players: [], rosters: [] }) as never;
const spieler = (teil: Record<string, unknown>) => ({ id: "p", name: "P", race: "Human", className: "Mage", subclasses: [], traitsPositive: [], traitsNegative: [], ...teil }) as never;

describe("Claude-Auftrag: Death Peaches und Project Suicide", () => {
  it("Rollentexte gibt es für beide Teams", () => {
    expect(rollenText("D-P")).toContain("Bad Bitches");
    expect(rollenText("P-S")).toContain("gibt nie auf");
  });

  it("Auftrag zeigt Unterklassen, Eigenschaften und Gesinnung als Listen", () => {
    const text = teamGeschichte(gs(["D-P"]), "D-P").text;
    expect(text).toContain("Vorliebe-Liste (Unterklassen): Succubus");
    expect(text).toContain("Meiden-Liste (Unterklassen): God, Knight, Guardian");
    expect(text).toContain("AUSGESCHLOSSEN (Unterklassen, nie wählen): Healer, Cleric, Angel, Monk");
    expect(text).toContain("AUSGESCHLOSSEN (Eigenschaften, nie wählen): Caring, Altruistic");
    expect(text).toContain("Meiden-Liste (Gesinnung): jede Ordnung, gut (*-G)");
    expect(text).toContain("Vorliebe-Liste (Gesinnung): jede Ordnung, boese (*-B)");
    expect(text).toContain("Meiden-Liste (Eigenschaften): Fair");
  });

  it("Teams ohne Faktor behalten ihre Listen unverändert", () => {
    const text = teamGeschichte(gs(["V-V"]), "V-V").text;
    expect(text).not.toContain("(Gesinnung)");
    expect(text).not.toContain("(Unterklassen)");
    expect(text).not.toContain("AUSGESCHLOSSEN");
  });

  it("Die Story-Tabelle gewinnt: Publikumsliebling steht bei Suicide nicht als Vorliebe, sondern als Ausschluss", () => {
    const text = teamGeschichte(gs(["P-S"]), "P-S").text;
    expect(text).toMatch(/Vorliebe-Liste \(Eigenschaften\): .*Fearless/);
    expect(text).not.toMatch(/Vorliebe-Liste \(Eigenschaften\): .*FanFavorite/);
    expect(text).toContain("AUSGESCHLOSSEN (Eigenschaften, nie wählen): FanFavorite");
  });

  it("Hinweis: Heilerin und gute Gesinnung stehen auf der Meiden-Liste, Sukkubus passt zur Vorliebe", () => {
    const g = teamGeschichte(gs(["D-P"]), "D-P");
    expect(storyUrteil(gs(["D-P"]), g, spieler({ subclasses: ["Healer"], alignment: "N-G" }), true).verstoss).toBe(true);
    expect(storyUrteil(gs(["D-P"]), g, spieler({ alignment: "R-G" }), false).verstoss).toBe(true);
    const bitch = storyUrteil(gs(["D-P"]), g, spieler({ subclasses: ["Succubus"], alignment: "C-B" }), true);
    expect(bitch.bevorzugt).toBe(true);
    expect(bitch.verstoss).toBe(false);
  });

  it("Ausschluss: Eigenschaften nur bei bekannten Traits, Favoritenliste ohne Ausgeschlossene (nie unter drei)", () => {
    const g = teamGeschichte(gs(["D-P"]), "D-P");
    const fuersorglich = spieler({ id: "a", subclasses: ["Assassin"], traitsPositive: ["Caring"], alignment: "C-B" });
    expect(istAusgeschlossen(g, fuersorglich, false)).toBe(false);
    expect(istAusgeschlossen(g, fuersorglich, true)).toBe(true);
    const heilerin = spieler({ id: "b", subclasses: ["Healer"] });
    const ok = (id: string) => spieler({ id, subclasses: ["Succubus"], alignment: "C-B" });
    const karte = new Map([["b", heilerin], ["1", ok("1")], ["2", ok("2")], ["3", ok("3")]].map(([id, p]) => [id as string, p as never]));
    const top = ["b", "1", "2", "3"].map((playerId, i) => ({ playerId, nutzen: 10 - i })) as never;
    expect(kandidatenOhneAusschluss(gs(["D-P"]), g, null, top, karte as never).map((k) => k.playerId)).toEqual(["1", "2", "3"]);
    const knapp = ["b", "1"].map((playerId) => ({ playerId, nutzen: 1 })) as never;
    expect(kandidatenOhneAusschluss(gs(["D-P"]), g, null, knapp, karte as never)).toHaveLength(2);
  });
});
