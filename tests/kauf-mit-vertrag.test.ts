import { describe, expect, it } from "vitest";
import { KAUF_MIT_VERTRAG_WERTE, kaufMitVertragLaufzeit, type KaufMitVertragFrage } from "@/lib/market/kauf-mit-vertrag";
import { stempleKaufMitVertragNeuesSpiel } from "@/lib/resolve/kauf-mit-vertrag";

const alt = {
  scenarioMeta: { gameMode: "battle" },
  season: { id: "season-2", matchdayIds: ["season-2-matchday-1", "season-2-matchday-2"] },
  matchdayState: { matchdayId: "season-2-matchday-11" },
  seasonState: { seasonId: "season-2", matchdayResults: [], teamControlSettings: {} },
  teams: [{ teamId: "Z-H" }],
} as never;
const neu = stempleKaufMitVertragNeuesSpiel(alt);

const frage: KaufMitVertragFrage = {
  teamId: "Z-H", preis: 29, marktwert: 30, kaderVorher: 13, kaderMinimum: 12, laufzeit: 1, fenster: null, plan: null,
};

describe("kauf mit vertrag", () => {
  it("KI bindet einen bezahlten Spieler laenger als bis Saisonende", () => {
    expect(kaufMitVertragLaufzeit(neu, frage)).toEqual({ laufzeit: KAUF_MIT_VERTRAG_WERTE.mindestLaufzeit, gesperrt: false });
  });
  it("ohne laengeren Vertrag (Klub-Plan: sehr alt) kauft er nicht", () => {
    const plan = { band: { rolle: "alt", min: 1, ziel: 1, max: 1 }, enden: new Map() } as never;
    expect(kaufMitVertragLaufzeit(neu, { ...frage, plan }).gesperrt).toBe(true);
  });
  it("kleiner Betrag, Pflichtkader, Startdraft und alte Spiele bleiben", () => {
    const gleich = { laufzeit: 1, gesperrt: false };
    expect(kaufMitVertragLaufzeit(neu, { ...frage, preis: 7 })).toEqual(gleich);
    expect(kaufMitVertragLaufzeit(neu, { ...frage, kaderVorher: 11 })).toEqual(gleich);
    expect(kaufMitVertragLaufzeit(neu, { ...frage, draftFestkonditionen: true })).toEqual(gleich);
    expect(kaufMitVertragLaufzeit(alt, frage)).toEqual(gleich);
  });
  it("Menschen-Klub bleibt frei", () => {
    const mensch = { ...(neu as object), seasonState: { ...(neu as { seasonState: object }).seasonState, teamControlSettings: { "Z-H": { teamId: "Z-H", controlMode: "manual" } } } } as never;
    expect(kaufMitVertragLaufzeit(mensch, frage)).toEqual({ laufzeit: 1, gesperrt: false });
  });
});
