import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { MW_ZAHLEN, aufschlagFaktorFuer, baueLwKurve, marktLueckeFuer, marktwertTeileFuer } from "@/lib/marktwert/marktwert-kern";
import { leistungswertFuer, marktwertFuer, marktwertZerlegungFuer } from "@/lib/marktwert/marktwert-spielstand";
import { stempleMarktwertAufschlagNeuesSpiel } from "@/lib/resolve/marktwert-aufschlag";
import { stempleMarktwertModellNeuesSpiel } from "@/lib/resolve/marktwert-modell";

const faktor = (alter: number, rating: number, pot: number, hype01 = 0.5) => aufschlagFaktorFuer({ alter, rating, wahreLuecke: Math.max(0, pot - rating), hype01 });

describe("Zukunftsaufschlag: Kern (aufschlagFaktorFuer)", () => {
  it("Richtwerte: Potenzial 80 bei 18 Jahren etwa x1,6 bis 2, Potenzial 95 und mehr etwa x3", () => {
    expect(faktor(18, 51, 80)).toBeGreaterThan(1.6);
    expect(faktor(18, 51, 80)).toBeLessThan(2);
    expect(faktor(18, 51, 95)).toBeGreaterThan(2.7);
    expect(faktor(18, 51, 99)).toBeGreaterThan(3);
    expect(faktor(18, 51, 99)).toBeLessThan(3.6);
  });

  it("durchschnittliche Junge bleiben unveraendert: uebliches Potenzial gibt genau 1", () => {
    for (const alter of [18, 19, 20, 21, 22, 23]) {
      expect(faktor(alter, 50, 66)).toBe(1);
      expect(faktor(alter, 55, 69)).toBe(1);
    }
  });

  it("nur unter 24: ab 24 immer 1, auch bei Potenzial 99", () => {
    expect(faktor(24, 51, 99)).toBe(1);
    expect(faktor(27, 40, 99)).toBe(1);
    expect(faktor(31.5, 40, 99)).toBe(1);
  });

  it("nimmt mit dem Alter ab und ist stetig (keine Klippe beim Gleiten des Alters, auch nicht bei 24)", () => {
    let vorher = Infinity;
    for (let alter = 18; alter <= 24.001; alter += 0.05) {
      const f = faktor(alter, 51, 90);
      expect(f).toBeLessThanOrEqual(vorher + 1e-9);
      if (Number.isFinite(vorher)) expect(vorher - f).toBeLessThan(0.08);
      vorher = f;
    }
    expect(faktor(23.999, 51, 99)).toBeLessThan(1.01);
  });

  it("waechst mit Potenzial und Staerke ohne Obergrenze", () => {
    let vorher = 0;
    for (const pot of [60, 70, 75, 80, 90, 99, 120, 150]) {
      const f = faktor(18, 51, pot);
      expect(f).toBeGreaterThanOrEqual(vorher);
      vorher = f;
    }
    expect(faktor(18, 51, 150)).toBeGreaterThan(faktor(18, 51, 99) + 2);
    expect(faktor(18, 58, 80)).toBeGreaterThan(faktor(18, 45, 80));
  });

  it("das Potenzial sickert nicht exakt durch: der feste Hype verschiebt den Faktor, sodass Potenzial 80 mit viel Hype ueber Potenzial 90 mit wenig Hype liegt", () => {
    expect(faktor(18, 51, 80, 1)).toBeGreaterThan(faktor(18, 51, 90, 0) - 0.3);
    expect(faktor(18, 51, 80, 1)).toBeGreaterThan(faktor(18, 51, 80, 0));
    expect(faktor(18, 51, 80, 1) - faktor(18, 51, 80, 0)).toBeGreaterThan(0.4);
  });

  it("ohne Aufschlag-Tabelle (Gewicht 0) gibt es nie einen Aufschlag", () => {
    const ohne = { ...MW_ZAHLEN, aufschlag: { ...MW_ZAHLEN.aufschlag, gewicht: [[18, 0], [24, 0]] as Array<[number, number]> } };
    expect(aufschlagFaktorFuer({ alter: 18, rating: 51, wahreLuecke: 48, hype01: 0.5 }, ohne)).toBe(1);
  });

  it("Teile: der Aufschlag ist ein eigener Malnehmer, ohne ihn bleibt alles beim Alten", () => {
    const kurve = baueLwKurve(Array.from({ length: 50 }, (_, i) => ({ staerke: 30 + i, lw: 3 + i * 1.5 })));
    const e = { lw: kurve(51), alter: 18, rating: 51, marktLuecke: marktLueckeFuer({ alter: 18, wahreLuecke: 40, hype01: 0.5 }), leistung: 0, ruf: MW_ZAHLEN.rufNull, lwVon: kurve };
    const alt = marktwertTeileFuer(e);
    const neu = marktwertTeileFuer({ ...e, aufschlag: 2 });
    expect(alt.aufschlag).toBe(1);
    expect(neu.ziel).toBeCloseTo(alt.ziel * 2, 9);
    expect(neu.zukunft).toBe(alt.zukunft);
    expect(neu.ziel).toBeCloseTo(e.lw * neu.zukunft * neu.aufschlag * neu.leistung * neu.ruf, 9);
  });
});

const ATTR = ["power", "health", "stamina", "speed", "dexterity", "awareness", "intelligence", "determination", "will", "charisma", "spirit", "torment"];
const spieler = (id: string, wert: number, mw: number) => ({ id, name: id, marketValue: mw, attributeSheetStats: Object.fromEntries(ATTR.map((a) => [a, wert])) });

function spielstand(modell: boolean, aufschlag: boolean) {
  const id = "season-1";
  const liste = Array.from({ length: 40 }, (_, i) => spieler(`p${i}`, 30 + i, 5 + i * 1.2));
  liste.push(spieler("wunder", 51, 13.7), spieler("normal", 51, 13.7), spieler("alt", 51, 13.7));
  const lebenslauf = (playerId: string, alter: number) => ({ playerId, alterBasis: alter, basisSaison: 1, entwicklung: "normal", verlauf: "regel", abbauStart: 33, abbauTempo: 0.045, karriereEnde: 38, leben: 1 });
  let gs = {
    scenarioMeta: { gameMode: "battle" },
    season: { id, totalMatchdays: 10, matchdayIds: Array.from({ length: 10 }, (_, i) => `${id}-md-${i + 1}`) },
    seasonState: { seasonId: id, matchdayResults: [], alterRegel: { seasonId: id, wechsel: [{ ab: null, format: "neu" }] } },
    players: liste,
    rosters: [],
    playerLifecycle: [...liste.map((p, i) => lebenslauf(p.id, 24 + (i % 5))), lebenslauf("wunder", 18), lebenslauf("normal", 18), lebenslauf("alt", 27)],
    playerPotential: [
      { playerId: "wunder", hiddenPotentialScore: 95, potentialBand: "high", confidence: 1, source: "generated" },
      { playerId: "normal", hiddenPotentialScore: 68, potentialBand: "mid", confidence: 1, source: "generated" },
      { playerId: "alt", hiddenPotentialScore: 95, potentialBand: "high", confidence: 1, source: "generated" },
    ],
  } as never;
  if (modell) gs = stempleMarktwertModellNeuesSpiel(gs as never) as never;
  if (aufschlag) gs = stempleMarktwertAufschlagNeuesSpiel(gs as never) as never;
  return gs as never as { players: Array<{ id: string; marketValue: number }> };
}

const ENV = ["OLY_MARKTWERT", "NEXT_PUBLIC_OLY_MARKTWERT", "OLY_MARKTWERT_AUFSCHLAG", "NEXT_PUBLIC_OLY_MARKTWERT_AUFSCHLAG"] as const;
const gemerkt: Record<string, string | undefined> = {};

describe("Zukunftsaufschlag im Spielstand (Stempel marktwertAufschlag)", () => {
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
  const mw = (gs: ReturnType<typeof spielstand>, id: string) => marktwertFuer(gs as never, gs.players.find((p) => p.id === id) as never);

  it("mit Stempel: Wunderkind (18, Potenzial 95) deutlich teurer, normaler Junge und 27-Jaehriger unveraendert", () => {
    const ohne = spielstand(true, false);
    const mit = spielstand(true, true);
    expect(mw(mit, "wunder")).toBeGreaterThan(mw(ohne, "wunder") * 2.4);
    expect(mw(mit, "normal")).toBeCloseTo(mw(ohne, "normal"), 6);
    expect(mw(mit, "alt")).toBeCloseTo(mw(ohne, "alt"), 6);
  });

  it("der Aufschlag steht in der Zerlegung und ist der einzige Unterschied zum Stand ohne Stempel", () => {
    const ohne = spielstand(true, false);
    const mit = spielstand(true, true);
    const zo = marktwertZerlegungFuer(ohne as never, ohne.players.find((p) => p.id === "wunder") as never);
    const zm = marktwertZerlegungFuer(mit as never, mit.players.find((p) => p.id === "wunder") as never);
    expect(zo.aufschlag).toBe(1);
    expect(zm.aufschlag).toBeGreaterThan(2.4);
    expect(zm.zukunft).toBeCloseTo(zo.zukunft, 9);
    expect(zm.ziel).toBeCloseTo(zm.lw * zm.zukunft * zm.aufschlag * zm.leistung * zm.ruf, 6);
  });

  it("Rueckweg OLY_MARKTWERT_AUFSCHLAG=alt-sofort: kein Aufschlag mehr, sofort", () => {
    const mit = spielstand(true, true);
    const vorher = mw(mit, "wunder");
    process.env.OLY_MARKTWERT_AUFSCHLAG = "alt-sofort";
    expect(mw(mit, "wunder")).toBeLessThan(vorher / 2.4);
  });

  it("Gehalt-Waechter: der Leistungswert (Quelle fuer Gehalt) bleibt unberuehrt, auch mit Aufschlag", () => {
    const mit = spielstand(true, true);
    const w = mit.players.find((p) => p.id === "wunder")!;
    expect(leistungswertFuer(w as never)).toBe(13.7);
  });

  it("ohne Marktwert-Modell (alter Stempel) gibt es keinen Marktwert und keinen Aufschlag: Leistungswert", () => {
    const gs = spielstand(false, true);
    expect(mw(gs, "wunder")).toBe(13.7);
  });
});
