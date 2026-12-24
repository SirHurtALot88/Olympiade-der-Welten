import { describe, expect, it } from "vitest";

import { berechneHandgeld, handgeldAnteilAusMarktwert } from "@/lib/contracts/handgeld";
import { handgeldBlockiertNicht, handgeldFuerKauf, kiErsatzLohnt, verkaufLohntTrotzHandgeld } from "@/lib/contracts/handgeld-spielstand";
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { pflichtKaderFuer } from "@/lib/finance/vorstand-budgetfreigabe";
import { handgeldMarktwertFuer, stempleHandgeldMarktwert, stempleHandgeldMarktwertNeuesSpiel } from "@/lib/resolve/handgeld-marktwert";

/** REGEL HANDGELD_MARKTWERT (24.12.): Kurve, Ausnahmen, Stempel nur fuer neue Spiele und die Verkaufsfrage der KI. */
const stempel = { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" as const }] };
const spieler = (id: string, mw: number) => ({ id, name: id, marketValue: mw, displayMarketValue: mw }) as unknown as Player;

function stand(extra: { cash?: number; kader?: string[]; regel?: boolean; ziel?: number } = {}): GameState {
  const players = [spieler("frei", 15), spieler("star", 40), spieler("mein", 40), spieler("klein", 10)];
  return {
    players,
    rosters: (extra.kader ?? ["mein"]).map((playerId) => ({ id: `r-${playerId}`, teamId: "a", playerId })),
    teams: [{ teamId: "a", cash: extra.cash ?? 50 }],
    teamIdentities: [{ teamId: "a", playerOpt: extra.ziel ?? 14 }],
    season: { id: "season-1", matchdayIds: [] },
    matchdayState: {},
    seasonState: {
      seasonId: "season-1",
      matchdayResults: [],
      verhandlungRegel: stempel,
      handgeldRegel: stempel,
      ...(extra.regel === false ? {} : { handgeldMarktwert: { ...stempel, ursprung: "neu" } }),
    },
  } as unknown as GameState;
}

const kauf = (gs: GameState, id: string, extra: { mitAbloese?: boolean } = {}) =>
  handgeldFuerKauf(gs, gs.players.find((p) => p.id === id)!, { jahresgehalt: 8, laufzeit: 2, ...extra });

describe("Handgeld nach Marktwert: Kurve", () => {
  it("trifft die Stuetzpunkte und hat keine Spruenge", () => {
    expect([1, 5, 10, 15, 25, 40, 90].map((mw) => Math.round(handgeldAnteilAusMarktwert(mw) * 100))).toEqual([10, 10, 25, 35, 45, 55, 55]);
    for (let mw = 0.1; mw < 60; mw += 0.1) {
      expect(Math.abs(handgeldAnteilAusMarktwert(mw + 0.1) - handgeldAnteilAusMarktwert(mw))).toBeLessThan(0.0031);
    }
  });

  it("rechnet vom Marktwert, nicht vom Gehalt", () => {
    const h = berechneHandgeld({ perzentil: 0.1, jahresgehalt: 8, laufzeit: 2, marktwert: 15 });
    expect(h.betrag).toBe(5.25);
    expect(h.proJahr).toBe(2.63);
  });
});

describe("Handgeld nach Marktwert: wer zahlt", () => {
  it("jeder Abloesefreie zahlt, auch ein kleiner Spieler", () => {
    expect(kauf(stand(), "frei")?.betrag).toBe(5.25);
    expect(kauf(stand(), "klein")?.betrag).toBe(2.5);
  });

  it("kein Handgeld mit laufendem Vertrag, bei Abloese und im Startdraft", () => {
    expect(kauf(stand(), "mein")).toBeNull();
    expect(kauf(stand(), "star", { mitAbloese: true })).toBeNull();
    expect(kauf(stand({ kader: [] }), "frei")).toBeNull();
  });

  it("ohne Stempel bleibt die alte Regel (Rotation zahlt nichts)", () => {
    expect(kauf(stand({ regel: false }), "klein")?.marktwert).toBeUndefined();
  });

  it("nur neue Spiele stempeln, Laden schaltet nicht um", () => {
    const alt = stand({ regel: false });
    expect(handgeldMarktwertFuer(stempleHandgeldMarktwert(alt))).toBe("alt");
    expect(handgeldMarktwertFuer(stempleHandgeldMarktwertNeuesSpiel(alt))).toBe("neu");
  });

  it("unter dem Mindestkader haelt das Handgeld einen billigen Vertragslosen nicht auf", () => {
    const pflicht = pflichtKaderFuer(stand());
    expect(handgeldBlockiertNicht(stand(), pflicht - 1, 12)).toBe(true);
    expect(handgeldBlockiertNicht(stand(), pflicht, 12)).toBe(false);
    expect(handgeldBlockiertNicht(stand(), pflicht - 1, 40)).toBe(false);
  });
});

describe("Handgeld nach Marktwert: KI beim Verkaufen", () => {
  const star = spieler("mein", 40);

  it("verkauft nur, wenn hoechstens die Haelfte des Erloeses ins Ersatz-Handgeld geht", () => {
    expect(verkaufLohntTrotzHandgeld(stand(), star, 40)).toBe(false);
    expect(verkaufLohntTrotzHandgeld(stand(), star, 48)).toBe(true);
    expect(verkaufLohntTrotzHandgeld(stand({ regel: false }), star, 40)).toBe(true);
  });

  it("im Minus oder ueber dem Kaderziel wird trotzdem verkauft", () => {
    expect(kiErsatzLohnt(stand(), "a", "mein", 40)).toBe(false);
    expect(kiErsatzLohnt(stand({ cash: -1 }), "a", "mein", 40)).toBe(true);
    expect(kiErsatzLohnt(stand({ ziel: 1, kader: ["mein", "klein"] }), "a", "mein", 40)).toBe(true);
  });
});
