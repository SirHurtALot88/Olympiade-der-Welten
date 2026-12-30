import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  EINNAHMEN_FANS,
  einnahmenFansAktivFuer,
  einnahmenFansSchalter,
  fanEinnahmenFaktorFuer,
  stempleEinnahmenFans,
  stempleEinnahmenFansNeuesSpiel,
} from "@/lib/resolve/einnahmen-fans";
import { berechneGeldRest } from "@/lib/sponsors/geld-rest-modell";

const ENV = ["OLY_EINNAHMEN_FANS", "NEXT_PUBLIC_OLY_EINNAHMEN_FANS"] as const;
const gemerkt: Record<string, string | undefined> = {};

function spielstand() {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds: ["md-1", "md-2"] },
    seasonState: { seasonId: "season-1", matchdayResults: [] },
  } as never;
}

describe("einnahmen-fans: Stempel und Rueckweg", () => {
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

  it("Schalter: leer = neu, alt = alt", () => {
    expect(einnahmenFansSchalter()).toBe("neu");
    process.env.OLY_EINNAHMEN_FANS = "alt";
    expect(einnahmenFansSchalter()).toBe("alt");
  });

  it("nur neue Spiele: Laden macht einen laufenden Spielstand nie neu", () => {
    const geladen = stempleEinnahmenFans(spielstand());
    expect(einnahmenFansAktivFuer(geladen)).toBe(false);
    expect(fanEinnahmenFaktorFuer(geladen, "arena")).toBe(1);
  });

  it("neues Spiel: Tickets und Marketing tragen den Aufschlag, auch nach dem Laden", () => {
    const neu = stempleEinnahmenFans(stempleEinnahmenFansNeuesSpiel(spielstand()));
    expect(einnahmenFansAktivFuer(neu)).toBe(true);
    expect(fanEinnahmenFaktorFuer(neu, "arena")).toBeCloseTo(EINNAHMEN_FANS.ertragFaktor);
    expect(fanEinnahmenFaktorFuer(neu, "marketing")).toBeCloseTo(EINNAHMEN_FANS.ertragFaktor);
  });

  it("mehr eigene Einnahmen senken TV und Sponsor um dieselbe Summe, die Liga-Schere ist eine Zahl", () => {
    const liga = (planEigen: number) => ({ klubs: 20, kosten: 1000, kassen: 500, planEigen, tvAlt: 2, festAlt: 1 });
    const vorher = berechneGeldRest({ faktor: 1, liga: { 1: liga(300), 2: liga(200) } });
    const mehr = berechneGeldRest({ faktor: 1, liga: { 1: liga(420), 2: liga(280) } });
    expect(vorher.restJeLiga[1] - mehr.restJeLiga[1]).toBeCloseTo(120, 0);
    expect(vorher.restJeLiga[2] - mehr.restJeLiga[2]).toBeCloseTo(80, 0);
    const enger = berechneGeldRest({ faktor: 1, schere: 1.5, liga: { 1: liga(300), 2: liga(200) } });
    expect(enger.sollJeLiga[1] / enger.sollJeLiga[2]).toBeCloseTo(1.5, 2);
  });
});
