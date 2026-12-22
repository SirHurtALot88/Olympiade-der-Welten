/**
 * LAUFZEIT-PLAN (Stempel `laufzeitPlan`, 22.12.): Rolle und Alter bestimmen die Spanne, die Endsaisons werden verteilt, lange Vertraege geben nur noch wenig nach,
 * und nur neue Spiele bekommen die Regel.
 */
import { afterEach, describe, expect, it } from "vitest";

import { laufzeitBand, laufzeitNachlassFaktor, LAUFZEIT_PLAN, waehleStaffelLaufzeit } from "@/lib/contracts/laufzeit-plan";
import { laufzeitPlanAktivFuer, laufzeitNachlassFuer, stempleLaufzeitPlan, stempleLaufzeitPlanNeuesSpiel } from "@/lib/resolve/laufzeit-plan";
import { resolveContractLengthSalaryFactor } from "@/lib/market/contract-negotiation-preview";
import { laufzeitFuerKlub, laufzeitZiehen, mitSchattenLaufzeitPlan, zufall } from "@/lib/schatten/schatten-kern";
import type { Player } from "@/lib/data/olyDataTypes";

const spielstand = () => ({ season: { id: "season-1", name: "Season 1" }, seasonState: { seasonId: "season-1" } }) as never;

afterEach(() => {
  delete process.env.OLY_LAUFZEIT_PLAN;
});

describe("laufzeitBand", () => {
  it("bindet Leistungstraeger bis 30 und echte Talente lang", () => {
    for (const alter of [20, 26, 30]) expect(laufzeitBand({ alter, rang: 2 })).toMatchObject({ rolle: "traeger", min: 4, max: 5 });
    expect(laufzeitBand({ alter: 26, rang: 6, erwartung: "schlechter" }).rolle).toBe("traeger");
    expect(laufzeitBand({ alter: 20, rang: 12, klaresPotenzial: true })).toMatchObject({ rolle: "talent", min: 3, max: 4 });
  });
  it("haelt Alte, Unsichere und Ergaenzung kurz", () => {
    expect(laufzeitBand({ alter: 31, rang: 1 })).toMatchObject({ min: 2, max: 2 });
    expect(laufzeitBand({ alter: 34, rang: 1 })).toMatchObject({ min: 1, max: 1 });
    expect(laufzeitBand({ alter: 32, rang: 12 })).toMatchObject({ min: 1, max: 2 });
    expect(laufzeitBand({ alter: 26, rang: 11, erwartung: "schlechter" })).toMatchObject({ rolle: "unsicher", max: 2 });
    // Ergaenzung ohne klares Potenzial: hoechstens zwei Saisons, egal wie jung.
    for (const alter of [19, 23, 26, 30]) expect(laufzeitBand({ alter, rang: 10 })).toMatchObject({ rolle: "ergaenzung", min: 1, max: 2 });
    expect(laufzeitBand({ alter: 26, rang: 12, klaresPotenzial: true }).rolle).toBe("ergaenzung");
  });
  it("gibt Kaderplatz 7 bis 9 drei Saisons, ab 31 weniger", () => {
    for (const erwartung of [null, "schlechter"] as const) {
      expect(laufzeitBand({ alter: 26, rang: 8, erwartung })).toMatchObject({ rolle: "stamm", min: 3, max: 3 });
    }
    expect(laufzeitBand({ alter: 32, rang: 8 }).max).toBe(2);
  });
});

describe("waehleStaffelLaufzeit", () => {
  const traeger = laufzeitBand({ alter: 26, rang: 1 });
  it("nimmt ohne belegte Jahre die Wunschlaenge", () => {
    expect(waehleStaffelLaufzeit(traeger, new Map())).toBe(4);
  });
  it("weicht einer vollen Endsaison aus", () => {
    expect(waehleStaffelLaufzeit(traeger, new Map([[4, 5]]))).not.toBe(4);
  });
  it("haelt sich an die erlaubten Laengen", () => {
    expect(waehleStaffelLaufzeit(traeger, new Map(), [1, 2])).toBe(2);
    // Will der Spieler nur anderes, gilt die naechste Laenge, die er unterschreibt.
    expect(waehleStaffelLaufzeit(traeger, new Map(), [3])).toBe(3);
    expect(waehleStaffelLaufzeit(laufzeitBand({ alter: 35, rang: 1 }), new Map(), [3, 4])).toBe(3);
  });
  it("weicht eine Saison aus, wenn die Spanne voll ist", () => {
    const stamm = laufzeitBand({ alter: 26, rang: 8 });
    expect(waehleStaffelLaufzeit(stamm, new Map([[3, 4]]))).toBe(3);
    expect(waehleStaffelLaufzeit(stamm, new Map([[3, 5]]))).toBe(4);
    expect(waehleStaffelLaufzeit(stamm, new Map([[3, 5], [4, 5]]))).toBe(2);
    // Ab 34: ist das naechste Jahr voll, werden es zwei Saisons.
    expect(waehleStaffelLaufzeit(laufzeitBand({ alter: 35, rang: 9 }), new Map([[1, 5]]))).toBe(2);
    // Alles voll: die Spanne bleibt.
    expect(waehleStaffelLaufzeit(stamm, new Map([[2, 5], [3, 5], [4, 5]]))).toBe(3);
  });
  it("verteilt einen ganzen Kader, der gleichzeitig auslaeuft", () => {
    const enden = new Map<number, number>();
    for (let rang = 1; rang <= 14; rang += 1) {
      const laufzeit = waehleStaffelLaufzeit(laufzeitBand({ alter: 26, rang }), enden);
      enden.set(laufzeit, (enden.get(laufzeit) ?? 0) + 1);
    }
    expect(Math.max(...enden.values())).toBeLessThanOrEqual(LAUFZEIT_PLAN.HOECHSTENS_JE_JAHR);
  });
});

describe("Nachlass", () => {
  const spieler = { id: "p1", name: "Probe", traitsPositive: [], traitsNegative: [] } as unknown as Player;
  it("gibt bei fuenf Saisons hoechstens 8 % gegenueber einer", () => {
    const eins = resolveContractLengthSalaryFactor({ player: spieler, contractLength: 1, laufzeitNachlass: "klein" });
    const fuenf = resolveContractLengthSalaryFactor({ player: spieler, contractLength: 5, laufzeitNachlass: "klein" });
    expect(1 - fuenf / eins).toBeGreaterThan(0.05);
    expect(1 - fuenf / eins).toBeLessThanOrEqual(0.08);
    expect((1 - LAUFZEIT_PLAN.NACHLASS[5]!) * (1 - LAUFZEIT_PLAN.TREUE_NACHLASS_MAX)).toBeGreaterThanOrEqual(0.92);
  });
  it("laesst den Ein-Saison-Preis unveraendert", () => {
    expect(resolveContractLengthSalaryFactor({ player: spieler, contractLength: 1, laufzeitNachlass: "klein" })).toBe(
      resolveContractLengthSalaryFactor({ player: spieler, contractLength: 1 }),
    );
    expect(laufzeitNachlassFaktor(1, false)).toBe(1);
  });
  it("ohne Stempel bleibt der grosse Nachlass wie bisher", () => {
    expect(resolveContractLengthSalaryFactor({ player: spieler, contractLength: 5 })).toBeLessThan(0.85);
  });
});

describe("Stempel laufzeitPlan", () => {
  it("gilt nur fuer neue Spiele und laesst sich zuruecknehmen", () => {
    expect(laufzeitPlanAktivFuer(stempleLaufzeitPlan(spielstand()))).toBe(false);
    const neu = stempleLaufzeitPlanNeuesSpiel(spielstand());
    expect(laufzeitPlanAktivFuer(neu)).toBe(true);
    expect(laufzeitNachlassFuer(neu)).toBe("klein");
    process.env.OLY_LAUFZEIT_PLAN = "alt-sofort";
    expect(laufzeitPlanAktivFuer(neu)).toBe(false);
  });
});

describe("Ausland", () => {
  const kader = [
    { p: "a", e: 1 },
    { p: "b", e: 4 },
  ];
  const eingabe = { spielerId: "a", kader, saison: 1, mw: () => 10 };
  it("zieht ohne Regel wie bisher und verbraucht mit Regel denselben Wurf", () => {
    expect(laufzeitFuerKlub(zufall(7), eingabe)).toBe(laufzeitZiehen(zufall(7)));
    const ohne = zufall(7);
    laufzeitFuerKlub(ohne, eingabe);
    const mit = zufall(7);
    mitSchattenLaufzeitPlan(() => ({ alter: 34, klaresPotenzial: false }), () => laufzeitFuerKlub(mit, eingabe));
    expect(mit()).toBe(ohne());
  });
  it("haelt Alte kurz", () => {
    expect(mitSchattenLaufzeitPlan(() => ({ alter: 35, klaresPotenzial: false }), () => laufzeitFuerKlub(zufall(3), eingabe))).toBe(1);
  });
});
