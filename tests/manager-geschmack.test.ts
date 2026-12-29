import { describe, expect, it } from "vitest";

import { geschmackFaktoren, mitGeschmack, type ManagerGeschmack } from "@/lib/ai/manager-geschmack";
import type { GameState, Player } from "@/lib/data/olyDataTypes";

const stand = { season: { id: "season-1", name: "S1", year: 1 }, seasonState: {} } as unknown as GameState;
const spieler = (id: string, extra: Partial<Player> = {}) =>
  ({ id, traitsPositive: [], traitsNegative: [], disciplineRatings: {}, injuryHistory: [], ...extra }) as unknown as Player;
const geschmack = (extra: Partial<ManagerGeschmack>): ManagerGeschmack => ({ staerke: 1, preis: 0, alter: 0, risiko: 0, breite: 0, harmonie: 0, kader: 0, traits: new Set(), ...extra });

const billig = { spieler: spieler("billig"), marktwert: 5 };
const mittel = { spieler: spieler("mittel"), marktwert: 20 };
const teuer = { spieler: spieler("teuer", { traitsNegative: ["Lazy"], injuryHistory: [{}, {}] as never }), marktwert: 60 };
const alle = [billig, mittel, teuer];

describe("Manager-Geschmack", () => {
  it("ohne Geschmack ist jeder Faktor 1", () => {
    const faktor = geschmackFaktoren(stand, null, alle);
    expect(alle.map((k) => faktor(k.spieler.id))).toEqual([1, 1, 1]);
  });

  it("der Star-GM hebt Teure, der Sparer Billige", () => {
    const star = geschmackFaktoren(stand, geschmack({ preis: 1 }), alle);
    expect(star("teuer")).toBeGreaterThan(star("mittel"));
    expect(star("mittel")).toBeGreaterThan(star("billig"));
    const sparer = geschmackFaktoren(stand, geschmack({ preis: -1 }), alle);
    expect(sparer("billig")).toBeGreaterThan(sparer("teuer"));
  });

  it("Vorsicht meidet Verletzte und schwierige Spieler, der Zocker sucht sie", () => {
    const vorsichtig = geschmackFaktoren(stand, geschmack({ risiko: -1 }), alle);
    expect(vorsichtig("teuer")).toBeLessThan(vorsichtig("mittel"));
    const zocker = geschmackFaktoren(stand, geschmack({ risiko: 1 }), alle);
    expect(zocker("teuer")).toBeGreaterThan(zocker("mittel"));
  });

  it("mehr Einfluss wirkt stärker, gleicher Einfluss gleich", () => {
    const schwach = geschmackFaktoren(stand, geschmack({ preis: 1, staerke: 0.75 }), alle);
    const stark = geschmackFaktoren(stand, geschmack({ preis: 1, staerke: 1.25 }), alle);
    expect(stark("teuer")).toBeGreaterThan(schwach("teuer"));
    expect(stark("billig")).toBeLessThan(schwach("billig"));
  });

  it("Geschmack zieht keinen Ersatzmann an einer echten Verstärkung vorbei", () => {
    const kandidaten = [
      { spieler: spieler("verstaerkung"), nutzen: 100 },
      { spieler: spieler("ersatz"), nutzen: 20 },
      { spieler: spieler("andere-luecke"), nutzen: 20 },
    ];
    mitGeschmack(kandidaten, () => 2.8, (k) => (k.spieler.id === "andere-luecke" ? "b" : "a"));
    expect(kandidaten.map((k) => k.nutzen)).toEqual([280, 20, 56]);
  });
});
