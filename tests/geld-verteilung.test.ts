import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { kiBaugeld } from "@/lib/ai/ki-gebaeude-luxus";
import { lohnGebietAufschlag } from "@/lib/contracts/gehaltskurve";
import { GELD_VERTEILUNG, geldVerteilungAktivFuer, geldVerteilungFuer, stempleGeldVerteilung, stempleGeldVerteilungNeuesSpiel } from "@/lib/resolve/geld-verteilung";
import { auslandGeldTeile } from "@/lib/schatten/auslands-geld";
import { AUSBAU_STUFEN, ausbauJahr, ausbauUnterhalt, auslandAusbauJahr } from "@/lib/schatten/auslands-ausbau";
import { liga2AnteilVon, mitLohnKurve, tvVielfachesVon } from "@/lib/schatten/schatten-kern";
import type { KontinentId } from "@/lib/schatten/schatten-typen";
import { markenAnteile } from "@/lib/sponsors/eigene-sponsoren-marke";
import { ligageldMitte } from "@/lib/sponsors/ligageld-modell";

const ENV = ["OLY_GELD_VERTEILUNG", "NEXT_PUBLIC_OLY_GELD_VERTEILUNG"] as const;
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

function spielstand(saison = 1, rest: Record<string, unknown> = {}) {
  const id = `season-${saison}`;
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id, matchdayIds: [`${id}-md-1`, `${id}-md-2`] },
    seasonState: { seasonId: id, matchdayResults: [], ...rest },
  } as never;
}

describe("geldVerteilung: Stempel, nur neue Spiele, Rueckweg", () => {
  it("neues Spiel stempelt neu und traegt die Marke in die naechste Saison", () => {
    const s1 = stempleGeldVerteilungNeuesSpiel(spielstand());
    expect(geldVerteilungAktivFuer(s1)).toBe(true);
    const s2 = stempleGeldVerteilung(spielstand(2, { geldVerteilung: (s1 as { seasonState: { geldVerteilung: unknown } }).seasonState.geldVerteilung }));
    expect(geldVerteilungFuer(s2)).toBe("neu");
  });

  it("laufender Spielstand ohne Marke bleibt alt", () => {
    expect(geldVerteilungAktivFuer(stempleGeldVerteilung(spielstand(3)))).toBe(false);
  });

  it("Schalter alt beim neuen Spiel und Notbremse", () => {
    process.env.OLY_GELD_VERTEILUNG = "alt";
    expect(geldVerteilungAktivFuer(stempleGeldVerteilungNeuesSpiel(spielstand()))).toBe(false);
    delete process.env.OLY_GELD_VERTEILUNG;
    const gs = stempleGeldVerteilungNeuesSpiel(spielstand());
    process.env.OLY_GELD_VERTEILUNG = "alt-sofort";
    expect(geldVerteilungAktivFuer(gs)).toBe(false);
  });
});

describe("Schere Liga 1 zu Liga 2: nur anders verteilt, Summe je Land gleich", () => {
  it.each([["OLY", 2 / 1.5], ["BRU", 2 / 1.5], ["VES", 2 / 1.5], ["AUR", 2], ["SOL", 2]] as const)("%s", (land, schere) => {
    const liga2Anteil = GELD_VERTEILUNG.liga2Anteil[land];
    const m = (liga: 1 | 2, anteil?: number) => ligageldMitte({ liga, n1: 20, n2: 20, faktor: 1, liga2Anteil: anteil });
    expect(m(1, liga2Anteil) / m(2, liga2Anteil)).toBeCloseTo(schere, 6);
    expect(20 * m(1, liga2Anteil) + 20 * m(2, liga2Anteil)).toBeCloseTo(20 * m(1) + 20 * m(2), 6);
  });

  it("feste Einnahmen im Ausland (TV + Sponsoren) folgen derselben Schere", () => {
    const fest = (liga: 1 | 2) => auslandGeldTeile({ kontinent: "BRU", liga, n1: 20, n2: 20, gewicht: 1, summeGewicht: 0, faktor: 1, tvVielfaches: 0.55, liga2Anteil: 0.75 }).fest;
    expect(fest(1) / fest(2)).toBeCloseTo(2 / 1.5, 6);
  });

  it("eigene Sponsoren bei uns: gleiche Marke, Liga 1 zu Liga 2 = 2 zu 1,5", () => {
    const marke = { ruf: 50, fans: 100, stars: 20, beliebtheit: 1 };
    const a = markenAnteile([{ teamId: "a", liga: 1, marke }, { teamId: "b", liga: 2, marke }], GELD_VERTEILUNG.liga2Anteil.OLY);
    expect(a.a! / a.b!).toBeCloseTo(2 / 1.5, 6);
  });
});

describe("Ausland: Schalter des Kerns", () => {
  const ohne = <T>(arbeit: () => T): T => mitLohnKurve(null, arbeit, true, true, true, true);
  const mit = <T>(arbeit: () => T): T => mitLohnKurve(null, arbeit, true, true, true, true, false, false, false, true);
  const alle = () => (["AUR", "SOL", "BRU", "VES"] as KontinentId[]).map(tvVielfachesVon);

  it("nur Aurelien bekommt 0,1 weniger TV-Vielfaches", () => {
    expect(ohne(alle)).toEqual([3.3, 2.0, 0.55, 0.3]);
    expect(mit(alle)).toEqual([3.2, 2.0, 0.55, 0.3]);
    expect(ohne(() => liga2AnteilVon("BRU"))).toBeUndefined();
    expect(mit(() => liga2AnteilVon("BRU"))).toBe(0.75);
  });

  it("die Lohnhoehe von Aurelien folgt dem TV-Geld", () => {
    expect(lohnGebietAufschlag("AUR", true, true)).toBeLessThan(lohnGebietAufschlag("AUR", true));
    expect(lohnGebietAufschlag("SOL", true, true)).toBe(lohnGebietAufschlag("SOL", true));
  });
});

describe("KI-Gebaeude als Luxus", () => {
  const basis = { kasse: 100, ruecklage: 5, gehaelter: 60, kader: 14, mindestKader: 12, zielKader: 14, auslaufendeGehaelter: 0, kaufziele: false };

  it("unter dem Mindestkader wird nicht gebaut", () => {
    expect(kiBaugeld({ ...basis, kader: 11 })).toBe(0);
  });

  it("kleiner Klub legt erst den Puffer an, reicher Klub baut", () => {
    expect(kiBaugeld({ ...basis, kasse: 24, gehaelter: 30 })).toBe(0);
    expect(kiBaugeld({ ...basis, kasse: 32, gehaelter: 30 })).toBeCloseTo(7, 6);
    expect(kiBaugeld(basis)).toBeCloseTo(70, 6);
  });

  it("offene Plaetze, auslaufende Vertraege und Kaufziele gehen vor", () => {
    expect(kiBaugeld({ ...basis, kader: 12 })).toBeCloseTo(100 - 30 - 2 * 5, 6);
    expect(kiBaugeld({ ...basis, auslaufendeGehaelter: 20 })).toBeCloseTo(65, 6);
    expect(kiBaugeld({ ...basis, kaufziele: true })).toBeCloseTo(35, 6);
  });
});

describe("Ausbaustufe im Ausland: erst Kader und Notreserve, dann bauen", () => {
  const klub = (kasse: number, ausbau?: number, spieler = 16) =>
    ({ id: "AUR-1-01", k: "AUR", liga: 1, kasse, spieler: Array.from({ length: spieler }, (_, i) => ({ p: `p${i}`, g: 9, e: 9 })), ...(ausbau === undefined ? {} : { ausbau }) }) as never as Parameters<typeof ausbauJahr>[0];

  it("Stufen kommen aus unseren sechs Gebaeuden ohne Einnahmen", () => {
    expect(AUSBAU_STUFEN).toHaveLength(30);
    expect(AUSBAU_STUFEN.reduce((s, x) => s + x.kosten, 0)).toBe(754);
    expect(ausbauUnterhalt(30)).toBeCloseTo(43.06, 1);
    expect(ausbauUnterhalt(0)).toBe(0);
  });

  it("ein reicher Klub baut und behaelt Puffer und die Haelfte des Uebrigen", () => {
    const danach = ausbauJahr(klub(375), 3, "neu");
    expect(danach.ausbau).toBeGreaterThan(5);
    expect(danach.kasse).toBeGreaterThan(0.5 * 16 * 9);
  });

  it("kleine Kasse oder zu duenner Kader: nichts", () => {
    expect(ausbauJahr(klub(60), 3, "neu").ausbau).toBe(0);
    expect(ausbauJahr(klub(375, 0, 11), 3, "neu").ausbau).toBe(0);
  });

  it("der Unterhalt wird jede Saison bezahlt, Unbezahlbares wird stillgelegt statt Schulden", () => {
    const bezahlt = ausbauJahr(klub(60, 6), 3, "neu");
    expect(bezahlt.ausbau).toBe(6);
    expect(bezahlt.kasse).toBeCloseTo(60 - ausbauUnterhalt(6), 1);
    const pleite = ausbauJahr(klub(2, 6), 3, "neu");
    expect(pleite.ausbau).toBeLessThan(6);
    expect(pleite.kasse).toBeGreaterThanOrEqual(0);
  });

  it("der Verlauf des Kontinents zieht die Kasse mit", () => {
    const welt = { teams: [klub(375)], verlauf: [{ saison: 3, k: "AUR", kasse: 375, vermoegen: 900 }] } as never as Parameters<typeof auslandAusbauJahr>[0];
    const danach = auslandAusbauJahr(welt, 3, "neu");
    expect(danach.verlauf[0]!.kasse).toBeCloseTo(danach.teams[0]!.kasse, 1);
    expect(danach.verlauf[0]!.vermoegen).toBeCloseTo(900 - (375 - danach.teams[0]!.kasse), 1);
  });
});
