import { describe, expect, it } from "vitest";
import { absageSchwelle, lehntAb, moralWarnung } from "@/lib/morale/moral-absage-kern";

const spieler = (id: string, ...traits: string[]) => ({ id, traitsPositive: traits, traitsNegative: [] });

function stand(moral: number, traits: string[] = [], matchdayResults: unknown[] = []) {
  return {
    season: { id: "season-1", matchdayIds: ["md-1", "md-2"] },
    seasonState: { seasonId: "season-1", matchdayResults },
    players: [spieler("p", ...traits)],
    playerMoraleState: [{ playerId: "p", teamId: "t", morale: moral }],
  } as never;
}

describe("moral-absage: Schwellen und Warnung", () => {
  it("Schwellen nach Charakter", () => {
    expect(absageSchwelle(spieler("a", "Loyal", "Diva"))).toBe(22);
    expect(absageSchwelle(spieler("b", "Ambitious"))).toBe(36);
    expect(absageSchwelle(spieler("c"))).toBe(30);
  });

  it("Absage unter der Schwelle, darueber nicht", () => {
    const gs = stand(29);
    const p = (gs as { players: never[] }).players[0];
    expect(lehntAb(gs, p, "t", 29)).toBe(true);
    expect(lehntAb(gs, p, "t", 30)).toBe(false);
  });

  it("Warnung: unruhig, Absage, Soeldner, laufende Saison", () => {
    expect(moralWarnung(stand(60), "t", "p")).toBeNull();
    expect(moralWarnung(stand(33), "t", "p")?.stufe).toBe("unruhig");
    expect(moralWarnung(stand(25), "t", "p")?.kurz).toBe("Will nicht verlängern");
    expect(moralWarnung(stand(25, ["Mercenary"]), "t", "p")?.kurz).toBe("Bleibt nur für viel Geld");
    expect(moralWarnung(stand(25, [], [{ seasonId: "season-1", matchdayId: "md-1" }]), "t", "p")?.kurz).toBe("Ab nächster Saison: will nicht verlängern");
  });
});
