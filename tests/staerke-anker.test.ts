import { describe, expect, it } from "vitest";

import { messeStaerkeAnker, stempleStaerkeAnker, staerkeAnkerFuer, staerkeAufSkala, mittelDerZwoelfAttribute, STAERKE_KNOTEN_ZIELE } from "@/lib/resolve/staerke-anker";

const ATTR = ["power", "health", "determination", "stamina", "speed", "dexterity", "awareness", "intelligence", "will", "charisma", "spirit", "torment"];
const spieler = (id: string, wert: number) => ({ id, attributeSheetStats: Object.fromEntries(ATTR.map((a) => [a, wert])) });
const welt = (werte: number[]) =>
  ({
    players: werte.map((w, i) => spieler(`p${i}`, w)),
    season: { id: "s1" },
    seasonState: {},
  }) as never;

describe("Stärke-Anker", () => {
  it("misst Median und Besten über die Mittel der zwölf Attribute (ohne Größe)", () => {
    const p = { id: "x", attributeSheetStats: { ...Object.fromEntries(ATTR.map((a) => [a, 40])), height: 190, heightIsEstimate: true } };
    expect(mittelDerZwoelfAttribute(p as never)).toBe(40);
    const a = messeStaerkeAnker(welt([30, 40, 50, 60, 90]));
    expect(a).toMatchObject({ median: 50, best: 90, anzahl: 5, gemessenIn: "s1" });
    expect(messeStaerkeAnker(welt([30, 40, 50, 60]))!.median).toBe(45);
  });

  it("ohne Spreizung oder ohne Spieler gibt es keinen Anker", () => {
    expect(messeStaerkeAnker(welt([50, 50, 50]))).toBeNull();
    expect(messeStaerkeAnker(welt([50]))).toBeNull();
  });

  it("stempelt einmal und rührt einen vorhandenen Anker nicht an", () => {
    const gs = welt([30, 40, 50, 60, 90]);
    const gestempelt = stempleStaerkeAnker(gs) as { seasonState: { staerkeAnker: { median: number } } };
    expect(gestempelt.seasonState.staerkeAnker.median).toBe(50);
    // später entwickeln sich die Spieler weiter; der gespeicherte Anker bleibt
    const spaeter = { ...gestempelt, players: welt([60, 70, 80, 90, 99]).players };
    expect(stempleStaerkeAnker(spaeter as never)).toBe(spaeter);
    expect(staerkeAnkerFuer(spaeter as never)!.median).toBe(50);
  });

  it("ohne gespeicherten Anker misst die Anzeige im Speicher, ohne zu schreiben", () => {
    const gs = welt([30, 40, 50, 60, 90]) as { seasonState: Record<string, unknown> };
    expect(staerkeAnkerFuer(gs as never)!.best).toBe(90);
    expect(gs.seasonState.staerkeAnker).toBeUndefined();
  });

  describe("gestreckte Fassung (21.12.)", () => {
    // 1001 Spieler, Mittel von 20 bis 80 gleichmäßig, dazu ein langer oberer Rand
    const werte = Array.from({ length: 1001 }, (_, i) => 20 + (i / 1000) * 60);
    const gs = welt(werte);

    it("misst neun Knoten, die streng wachsen, und die Mitte ist der Median", () => {
      const a = messeStaerkeAnker(gs)!;
      expect(a.knoten).toHaveLength(STAERKE_KNOTEN_ZIELE.length);
      expect(a.knoten![4]).toBeCloseTo(a.median, 9);
      expect(a.knoten![8]).toBeCloseTo(a.best, 9);
      for (let i = 1; i < a.knoten!.length; i++) expect(a.knoten![i]).toBeGreaterThan(a.knoten![i - 1]!);
    });

    it("bildet die Knoten auf die Zielwerte ab: Mitte 60, p10 40, p90 80, Schwächster 6, Bester 98", () => {
      const a = messeStaerkeAnker(gs)!;
      expect(staerkeAufSkala(a.median, a)).toBeCloseTo(60, 6);
      expect(staerkeAufSkala(a.knoten![2]!, a)).toBeCloseTo(40, 6);
      expect(staerkeAufSkala(a.knoten![6]!, a)).toBeCloseTo(80, 6);
      expect(staerkeAufSkala(a.knoten![0]!, a)).toBeCloseTo(6, 6);
      expect(staerkeAufSkala(a.best, a)).toBeCloseTo(98, 6);
    });

    it("ist rangtreu, läuft nach unten ungekappt weiter und endet oben beim Schnitt 78 mit 100 (Chris, 22.12.)", () => {
      const a = messeStaerkeAnker(gs)!;
      let vorher = -Infinity;
      for (let roh = 10; roh <= 90; roh += 0.5) {
        const v = staerkeAufSkala(roh, a);
        if (v < 100) expect(v).toBeGreaterThan(vorher);
        expect(v).toBeLessThanOrEqual(100);
        vorher = v;
      }
      // Anker wie in einem echten neuen Spiel (Bester 75): 75 ist 98, ab 78 steht 100
      const echt = { median: 50.5, best: 75, knoten: [14, 32, 40, 45, 50.5, 55.5, 60, 67, 75] };
      expect(staerkeAufSkala(75, echt)).toBeCloseTo(98, 6);
      expect(staerkeAufSkala(76.5, echt)).toBeCloseTo(99, 6);
      expect(staerkeAufSkala(78, echt)).toBeCloseTo(100, 6);
      expect(staerkeAufSkala(90, echt)).toBe(100);
      expect(staerkeAufSkala(a.knoten![0]! - 10, a)).toBeLessThan(6);
    });

    it("macht die Mitte steiler als die alte lineare Skala und verändert die Reihenfolge nicht", () => {
      // Welt mit dicker Mitte und dünnen Rändern (Mittel 50 ± 25 · t^5)
      const glocke = welt(Array.from({ length: 1001 }, (_, i) => 50 + 25 * (((i / 1000) * 2 - 1) ** 5)));
      const neu = messeStaerkeAnker(glocke)!;
      const alt = messeStaerkeAnker(glocke, { streckung: false })!;
      expect(alt.knoten).toBeUndefined();
      const breite = (a: typeof neu) => staerkeAufSkala(neu.knoten![6]!, a) - staerkeAufSkala(neu.knoten![2]!, a);
      expect(breite(neu)).toBeGreaterThan(breite(alt) * 1.2);
      // Mitte bleibt in beiden bei 60
      expect(staerkeAufSkala(alt.median, alt)).toBeCloseTo(60, 6);
    });

    it("ohne Knoten rechnet die Skala linear wie vorher (alte Anker laufen weiter)", () => {
      expect(staerkeAufSkala(75, { median: 50.5, best: 75 })).toBeCloseTo(100, 6);
      expect(staerkeAufSkala(50.5, { median: 50.5, best: 75, knoten: [1, 2, 3] })).toBeCloseTo(60, 6);
    });

    it("hebt einen alten linearen Anker einmal auf die gestreckte Fassung, danach nicht mehr", () => {
      const alt = { ...(gs as object), seasonState: { staerkeAnker: { gemessenIn: "s0", median: 50, best: 80, anzahl: 1001 } } } as never;
      const neu = stempleStaerkeAnker(alt) as { seasonState: { staerkeAnker: { knoten?: number[] } } };
      expect(neu.seasonState.staerkeAnker.knoten).toHaveLength(STAERKE_KNOTEN_ZIELE.length);
      expect(stempleStaerkeAnker(neu as never)).toBe(neu);
    });

    it("Rückweg OLY_STAERKE_SKALA=alt: kein Knoten, ein alter Anker bleibt", () => {
      const vorher = process.env.OLY_STAERKE_SKALA;
      process.env.OLY_STAERKE_SKALA = "alt";
      try {
        expect(messeStaerkeAnker(gs)!.knoten).toBeUndefined();
        const alt = { ...(gs as object), seasonState: { staerkeAnker: { gemessenIn: "s0", median: 50, best: 80, anzahl: 1001 } } } as never;
        expect(stempleStaerkeAnker(alt)).toBe(alt);
      } finally {
        if (vorher === undefined) delete process.env.OLY_STAERKE_SKALA;
        else process.env.OLY_STAERKE_SKALA = vorher;
      }
    });
  });
});
