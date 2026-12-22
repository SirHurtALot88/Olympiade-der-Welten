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
  it("bindet Leistungstraeger und Talente lang", () => {
    expect(laufzeitBand({ alter: 26, rang: 2 })).toMatchObject({ rolle: "traeger", min: 3, max: 5 });
    expect(laufzeitBand({ alter: 20, rang: 8 })).toMatchObject({ rolle: "talent", min: 3, max: 5 });
    expect(laufzeitBand({ alter: 22, rang: 12, erwartung: "besser" }).rolle).toBe("talent");
  });
  it("haelt unsichere, aeltere und Ergaenzungsspieler kurz", () => {
    for (const s of [
      { alter: 34, rang: 1 },
      { alter: 32, rang: 3 },
      { alter: 26, rang: 2, erwartung: "schlechter" as const },
    ]) {
      expect(laufzeitBand(s).max).toBeLessThanOrEqual(2);
    }
    // Ergaenzung: Wunsch zwei Saisons, drei nur, wenn die naechsten Jahre voll sind.
    expect(laufzeitBand({ alter: 26, rang: 13 })).toMatchObject({ rolle: "ergaenzung", ziel: 2, max: 3 });
    // Junge Spieler ohne Stammplatz bleiben mittellang.
    expect(laufzeitBand({ alter: 21, rang: 13 })).toMatchObject({ rolle: "talent", ziel: 3 });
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
    expect(waehleStaffelLaufzeit(laufzeitBand({ alter: 35, rang: 1 }), new Map(), [3, 4])).toBe(3);
  });
  it("verteilt einen ganzen Kader, der gleichzeitig auslaeuft", () => {
    const enden = new Map<number, number>();
    for (let rang = 1; rang <= 14; rang += 1) {
      const laufzeit = waehleStaffelLaufzeit(laufzeitBand({ alter: 26, rang }), enden);
      enden.set(laufzeit, (enden.get(laufzeit) ?? 0) + 1);
    }
    expect(Math.max(...enden.values())).toBeLessThanOrEqual(4);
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
    mitSchattenLaufzeitPlan(() => 34, () => laufzeitFuerKlub(mit, eingabe));
    expect(mit()).toBe(ohne());
  });
  it("haelt Alte kurz", () => {
    expect(mitSchattenLaufzeitPlan(() => 35, () => laufzeitFuerKlub(zufall(3), eingabe))).toBeLessThanOrEqual(2);
  });
});
