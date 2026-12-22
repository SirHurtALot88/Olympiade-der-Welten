import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { bucheAbfindungsRaten, legeAbfindungsPlanAn, zahlungFuer } from "@/lib/finance/abfindungs-raten";
import { bucheSpieltagFinanzen } from "@/lib/finance/finanzen-je-spieltag-buchung";
import { summeSpieltagBuchungen } from "@/lib/finance/finanzen-je-spieltag";
import { abfindungFuer, aufloesungsJahreFuer, aufloesungsKostenFuer } from "@/lib/market/abgabe-aufloesung";
import { abfindungAnteilFuer, stempleVertragAufloesen, stempleVertragAufloesenNeuesSpiel, vertragAufloesenFuer } from "@/lib/resolve/vertrag-aufloesen";

const ENV = ["OLY_VERTRAG_AUFLOESEN", "NEXT_PUBLIC_OLY_VERTRAG_AUFLOESEN"] as const;
const leeren = () => {
  for (const n of ENV) delete process.env[n];
};

const MD = ["md-1", "md-2", "md-3", "md-4"];

function spielstand(gebucht = 0, rest: Record<string, unknown> = {}) {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", name: "Season 1", matchdayIds: MD },
    seasonState: {
      seasonId: "season-1",
      finanzenJeSpieltag: { seasonId: "season-1", version: "v1" },
      standings: {},
      spieltagFinanzen: MD.slice(0, gebucht).map((matchdayId, i) => ({
        id: `z-${i}`, seasonId: "season-1", matchdayId, matchdayIndex: i + 1, matchdayCount: 4, teamId: "T1",
        gehalt: 0, sponsorBasis: 0, gebaeudeEinnahme: 0, gebaeudeUnterhalt: 0, rangAbschlag: 0, rang: null, cashDelta: 0,
        rest: { gehalt: 0, sponsorBasis: 0, gebaeudeEinnahme: 0, gebaeudeUnterhalt: 0 }, createdAt: "",
      })),
      ...rest,
    },
    matchdayState: { matchdayId: "md-1" },
    teams: [{ teamId: "T1", shortCode: "T1", name: "T1", cash: 0 }],
    teamIdentities: [], players: [], disciplines: [], rosters: [], contracts: [], transferHistory: [], logs: [],
  } as never;
}
const neuesSpiel = (gebucht = 0, rest: Record<string, unknown> = {}) => stempleVertragAufloesenNeuesSpiel(spielstand(gebucht, rest)) as never;
const vertrag = (jahre: number[], salary = jahre[0] ?? 0) =>
  ({ teamId: "T1", contractLength: jahre.length, salary, contractShape: "balanced", yearlySalarySchedule: jahre.map((s) => ({ salary: s })) }) as never;

describe("vertragAufloesen", () => {
  beforeEach(leeren);
  afterEach(leeren);

  it("nur neue Spiele; laufende bleiben alt, auch beim Saisonwechsel; Rueckweg", () => {
    expect(vertragAufloesenFuer(spielstand())).toBe("alt");
    expect(vertragAufloesenFuer(stempleVertragAufloesen(spielstand()) as never)).toBe("alt");
    expect(vertragAufloesenFuer(neuesSpiel())).toBe("neu");
    expect(abfindungAnteilFuer(neuesSpiel())).toBe(0.8);
    expect(abfindungAnteilFuer(spielstand())).toBe(0.5);
    process.env.OLY_VERTRAG_AUFLOESEN = "alt-sofort";
    expect(aufloesungsKostenFuer(neuesSpiel(), vertrag([10]))).toBeNull();
  });

  it("Chris 22.12.: 80 % der restlichen Spieltage plus aller Vertragsjahre", () => {
    // Saisonmitte, ein Jahr: 80 % eines halben Jahresgehalts
    expect(aufloesungsKostenFuer(neuesSpiel(2), vertrag([10]))?.abfindung).toBe(4);
    // vier volle Jahre: 80 % von vier Jahresgehaeltern
    expect(aufloesungsKostenFuer(neuesSpiel(0), vertrag([10, 10, 10, 10]))?.abfindung).toBe(32);
    // ungleicher Zahlungsplan: die echten Jahresraten
    expect(aufloesungsJahreFuer(neuesSpiel(2), vertrag([10, 12, 14]))).toEqual([4, 9.6, 11.2]);
    // nach dem letzten Spieltag nur noch die Folgejahre
    expect(aufloesungsJahreFuer(neuesSpiel(4), vertrag([10, 12]))).toEqual([9.6]);
    // dieselbe Zahl fuer die KI und den Verkaufsweg
    expect(abfindungFuer(neuesSpiel(2), vertrag([10]))).toBe(4);
  });

  it("sofort, wenn die Kasse reicht, sonst die ganze Summe in Raten", () => {
    expect(zahlungFuer(neuesSpiel(), 20, [4, 8])).toEqual({ sofort: 12, raten: null });
    expect(zahlungFuer(neuesSpiel(), 11.9, [4, 8])).toEqual({ sofort: 0, raten: [4, 8] });
    expect(zahlungFuer(neuesSpiel(), -5, [4])).toEqual({ sofort: 0, raten: [4] });
  });

  it("Raten je Spieltag: nie ueber dem Gehalt, die Summe geht auf, dann ist der Plan weg", () => {
    // Saisonmitte: Rest 0,8 x 5 = 4 in dieser Saison, 8 in der naechsten; Gehalt je Spieltag 2,5
    let plaene = legeAbfindungsPlanAn(neuesSpiel(2), { id: "p", teamId: "T1", playerId: "x", playerName: "X", seasonId: "season-1", matchdayId: "md-2", jahre: [4, 8], createdAt: "" }).seasonState.abfindungsRaten!;
    const raten: number[] = [];
    for (const index of [3, 4, 1, 2, 3, 4]) {
      const r = bucheAbfindungsRaten({ seasonState: { abfindungsRaten: plaene } } as never, new Set(["T1"]), index, 4);
      raten.push(r.jeTeam.get("T1") ?? 0);
      plaene = r.plaene ?? plaene;
    }
    expect(raten).toEqual([2, 2, 2, 2, 2, 2]);
    expect(plaene).toEqual([]);
  });

  it("die Spieltagsbuchung bucht die Rate: Kasse = Summe der Buchungen, auch ins Minus", () => {
    const start = legeAbfindungsPlanAn(neuesSpiel(0), { id: "p", teamId: "T1", playerId: "x", playerName: "X", seasonId: "season-1", matchdayId: null, jahre: [4], createdAt: "" });
    const nach = bucheSpieltagFinanzen(start, "md-1", "2026-12-22T00:00:00.000Z");
    expect(summeSpieltagBuchungen(nach, "T1").abfindungRate).toBe(-1);
    expect(nach.teams[0]!.cash).toBe(summeSpieltagBuchungen(nach, "T1").cashDelta);
    expect(nach.seasonState.abfindungsRaten?.[0]?.jahre).toEqual([3]);
  });
});
