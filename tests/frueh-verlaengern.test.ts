import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  fruehGehaltsBoden,
  fruehSperrGrund,
  fruehStatus,
  gewaehlteLaufzeit,
  istFruehFall,
  schonVerlaengertImFenster,
} from "@/lib/contracts/frueh-verlaengern";
import { verlaengernStatus } from "@/lib/foundation/team-seite-karten";
import { stempleFruehVerlaengernNeuesSpiel } from "@/lib/resolve/frueh-verlaengern";

const ENV = ["OLY_FRUEH_VERLAENGERN", "NEXT_PUBLIC_OLY_FRUEH_VERLAENGERN"] as const;
const gemerkt: Record<string, string | undefined> = {};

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

function spielstand(events: Array<{ seasonId: string }> = [], gewertet = 0) {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-2", matchdayIds: ["md-1", "md-2", "md-3"] },
    seasonState: {
      seasonId: "season-2",
      matchdayResults: Array.from({ length: gewertet }, (_, i) => ({ seasonId: "season-2", matchdayId: `md-${i + 1}` })),
      contractEvents: events.map((e) => ({ ...e, eventType: "contract_renewed", teamId: "A", playerId: "p1" })),
    },
  } as never;
}
const eintrag = (rest: number) => ({ teamId: "A", playerId: "p1", contractLength: rest, salary: 8 });

describe("vorzeitig verlaengern", () => {
  it("frueher Fall ab zwei Saisons Rest", () => {
    expect(istFruehFall(eintrag(1))).toBe(false);
    expect(istFruehFall(eintrag(2))).toBe(true);
    expect(istFruehFall({ ...eintrag(2), contractStatus: "out_of_contract" })).toBe(false);
  });

  it("nur neue Spiele: ohne Stempel bleibt der Knopf zu, mit Stempel geht er auf", () => {
    expect(fruehStatus(spielstand(), eintrag(3))).toBeNull();
    const neu = stempleFruehVerlaengernNeuesSpiel(spielstand() as never) as never;
    expect(fruehStatus(neu, eintrag(3))).toEqual({ sperrText: null });
    expect(fruehStatus(neu, eintrag(1))).toBeNull();
    const basis = { restSaisons: 3, darfVerwalten: true, aktionenFrei: true, inSaisonOffen: true, beschaeftigt: false, phasenHinweis: null };
    expect(verlaengernStatus(basis).aktiv).toBe(false);
    expect(verlaengernStatus({ ...basis, frueh: fruehStatus(neu, eintrag(3)) }).aktiv).toBe(true);
    expect(verlaengernStatus({ ...basis, frueh: { sperrText: "gesperrt" } })).toEqual({ aktiv: false, titel: "gesperrt" });
  });

  it("neue Laufzeit: ohne Wahl laenger als der Rest, nie ueber 5", () => {
    const neu = stempleFruehVerlaengernNeuesSpiel(spielstand() as never) as never;
    expect(gewaehlteLaufzeit(neu, eintrag(3), null, 2)).toBe(4);
    expect(gewaehlteLaufzeit(neu, eintrag(1), null, 2)).toBe(2);
    expect(gewaehlteLaufzeit(neu, eintrag(5), null, 2)).toBe(5);
    expect(fruehSperrGrund(neu, eintrag(5))).toBe("early_renewal_max_length");
  });

  it("einmal je Fenster: diese Saison, oder die vorige vor dem ersten Spieltag", () => {
    expect(schonVerlaengertImFenster(spielstand(), "A", "p1")).toBe(false);
    expect(schonVerlaengertImFenster(spielstand([{ seasonId: "season-2" }], 2), "A", "p1")).toBe(true);
    expect(schonVerlaengertImFenster(spielstand([{ seasonId: "season-1" }]), "A", "p1")).toBe(true);
    expect(schonVerlaengertImFenster(spielstand([{ seasonId: "season-1" }], 1), "A", "p1")).toBe(false);
  });

  it("Boden ist das heutige Jahresgehalt", () => {
    expect(fruehGehaltsBoden(eintrag(3))).toBe(8);
    expect(fruehGehaltsBoden({ ...eintrag(3), negotiatedAnnualSalary: 9 })).toBe(9);
  });
});
