import { describe, expect, it } from "vitest";

import { entzerreKreise, kreisRadius, landkartenAchsen, landkartenKenndaten, platziereNamen } from "@/lib/foundation/kader-landkarte-modell";

describe("Kader-Landkarte: Achsen", () => {
  it("y ist mindestens 0 bis 100, x folgt dem Kader mit Marken im Fünferschritt", () => {
    const a = landkartenAchsen([
      { alter: 20, ovr: 84 },
      { alter: 36, ovr: 39 },
    ]);
    expect(a.ovrMin).toBe(0);
    expect(a.ovrMax).toBe(100);
    expect(a.ovrMarken).toEqual([0, 25, 50, 75, 100]);
    expect(a.alterMin).toBeLessThanOrEqual(18);
    expect(a.alterMax).toBeGreaterThanOrEqual(37);
    expect(a.alterMarken.every((m) => m % 5 === 0)).toBe(true);
  });

  it("kein Deckel: ein Auslandsstar über 100 und ein Wert unter 0 weiten die y-Achse", () => {
    const a = landkartenAchsen([
      { alter: 25, ovr: 112 },
      { alter: 26, ovr: -8 },
    ]);
    expect(a.ovrMax).toBe(125);
    expect(a.ovrMin).toBe(-25);
  });

  it("wenige junge Spieler: Spannweite nie unter 15 Jahre, nie unter 14 Jahren Anfang", () => {
    const a = landkartenAchsen([{ alter: 16, ovr: 50 }]);
    expect(a.alterMax - a.alterMin).toBeGreaterThanOrEqual(15);
    expect(a.alterMin).toBeGreaterThanOrEqual(14);
  });
});

describe("Kader-Landkarte: Kreisgröße", () => {
  it("Fläche folgt dem Gehalt, Höchstgehalt = größter Kreis, ohne Gehalt mittlerer Kreis", () => {
    expect(kreisRadius(12, 12, 8, 24)).toBe(24);
    expect(kreisRadius(3, 12, 8, 24)).toBeCloseTo(16, 5);
    expect(kreisRadius(0, 12, 8, 24)).toBe(8);
    expect(kreisRadius(null, 12, 8, 24)).toBe(16);
  });
});

describe("Kader-Landkarte: Namen", () => {
  const bild = { breite: 400, hoehe: 200 };
  it("Name steht rechts, wenn Platz ist, links am rechten Rand", () => {
    const m = platziereNamen(
      [
        { id: "a", x: 100, y: 100, r: 10 },
        { id: "b", x: 380, y: 50, r: 10 },
      ],
      () => 60,
      14,
      bild,
    );
    expect(m.get("a")?.seite).toBe("rechts");
    expect(m.get("b")?.seite).toBe("links");
  });

  it("zwei Kreise dicht beieinander: Namen überdecken weder sich noch einen Kreis", () => {
    const kreise = [
      { id: "a", x: 100, y: 100, r: 12 },
      { id: "b", x: 140, y: 104, r: 10 },
      { id: "c", x: 180, y: 100, r: 10 },
    ];
    const m = platziereNamen(kreise, () => 50, 14, bild);
    const kaesten = [...m.values()].filter((x): x is NonNullable<typeof x> => x != null);
    for (let i = 0; i < kaesten.length; i++) {
      for (let j = i + 1; j < kaesten.length; j++) {
        const p = kaesten[i]!;
        const q = kaesten[j]!;
        const trifft = p.x < q.x + q.breite && p.x + p.breite > q.x && p.y < q.y + q.hoehe && p.y + p.hoehe > q.y;
        expect(trifft).toBe(false);
      }
    }
    for (const n of kaesten) {
      for (const k of kreise) {
        const trifft = n.x < k.x + k.r && n.x + n.breite > k.x - k.r && n.y < k.y + k.r && n.y + n.hoehe > k.y - k.r;
        expect(trifft).toBe(false);
      }
    }
  });

  it("findet ein Name keinen Platz, fehlt er (Hover zeigt ihn immer)", () => {
    const m = platziereNamen([{ id: "a", x: 20, y: 20, r: 18 }], () => 500, 14, bild);
    expect(m.get("a")).toBeNull();
  });
});

describe("Kader-Landkarte: Kenndaten", () => {
  it("zählt Spieler ohne Alter und rechnet den Schnitt über alle mit OVR", () => {
    const k = landkartenKenndaten([
      { id: "1", name: "A", alter: 20, ovr: 80, gehalt: 5 },
      { id: "2", name: "B", alter: null, ovr: 40, gehalt: 2 },
      { id: "3", name: "C", alter: 30, ovr: null, gehalt: 2 },
    ]);
    expect(k.gesetzt.map((s) => s.id)).toEqual(["1"]);
    expect(k.ohneAlter).toBe(2);
    expect(k.schnittOvr).toBe(60);
  });
});

describe("Kader-Landkarte: überdeckende Kreise", () => {
  const bild = { breite: 400, hoehe: 300 };
  const abstand = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

  it("zwei überdeckende Kreise rücken auseinander, bleiben aber nahe am wahren Platz", () => {
    const wahr = [
      { id: "a", x: 100, y: 100, r: 20 },
      { id: "b", x: 100, y: 125, r: 20 },
    ];
    const neu = entzerreKreise(wahr, 30, bild);
    expect(abstand(neu[0]!, neu[1]!)).toBeGreaterThanOrEqual(40);
    neu.forEach((k, i) => expect(abstand(k, wahr[i]!)).toBeLessThanOrEqual(30 + 1e-6));
  });

  it("freie Kreise bleiben genau dort, wo sie sind", () => {
    const wahr = [
      { id: "a", x: 50, y: 50, r: 10 },
      { id: "b", x: 300, y: 200, r: 10 },
    ];
    expect(entzerreKreise(wahr, 30, bild)).toEqual(wahr);
  });

  it("gleicher Platz: kein Absturz, beide getrennt", () => {
    const neu = entzerreKreise(
      [
        { id: "a", x: 100, y: 100, r: 15 },
        { id: "b", x: 100, y: 100, r: 15 },
      ],
      40,
      bild,
    );
    expect(abstand(neu[0]!, neu[1]!)).toBeGreaterThan(29);
  });

  it("bleibt im Bild", () => {
    const neu = entzerreKreise(
      [
        { id: "a", x: 5, y: 5, r: 20 },
        { id: "b", x: 8, y: 8, r: 20 },
      ],
      40,
      bild,
    );
    for (const k of neu) {
      expect(k.x - k.r).toBeGreaterThanOrEqual(0);
      expect(k.y - k.r).toBeGreaterThanOrEqual(0);
    }
  });
});
