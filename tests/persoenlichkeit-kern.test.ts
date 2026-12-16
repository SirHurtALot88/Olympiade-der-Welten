/**
 * Persoenlichkeitswerte, Kern (16.12., Konzept docs/design/persoenlichkeitswerte-16-12.md): Zeilen aus Abschnitt 6, Verteilung der Begriffe
 * ueber die ganze Liga (Chris 16.12.: kein Begriff ueber 10 %, Hitzkopf erst ab Aggressivitaet 80), Reinheit, Fuehrung in der Kapitaenswahl.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  PERSOENLICHKEITS_WERTE,
  UNAUFFAELLIG,
  berechnePersoenlichkeitsWerte,
  kapitaensFuehrungsZuschlag,
  persoenlichkeitVon,
  persoenlichkeitsText,
  type PersoenlichkeitsSpieler,
} from "@/lib/persoenlichkeit/persoenlichkeit-kern";

type Zeile = PersoenlichkeitsSpieler & { name: string };
const spieler = JSON.parse(readFileSync("data/generated/oly-player-stats.json", "utf8")) as Zeile[];
const von = (name: string) => {
  const p = spieler.find((x) => x.name === name);
  if (!p) throw new Error(`Spieler fehlt: ${name}`);
  return p;
};
const reihe = (name: string) => Object.values(persoenlichkeitVon(von(name)).werte);

describe("Persoenlichkeitswerte: Zeilen aus dem Konzept (Abschnitt 6)", () => {
  // AGG PRO EHR NER FAI LOY TEA RAM FUE, Begriff
  const soll: Array<[string, number[], string]> = [
    ["Lava Golem", [90, 35, 62, 58, 23, 38, 45, 90, 67], "Hitzkopf, laut"],
    ["Umbros", [84, 53, 65, 79, 23, 28, 45, 56, 45], "Hitzkopf, nervenstark"],
    ["The D", [98, 69, 75, 85, 14, 34, 37, 51, 42], "Hitzkopf, nervenstark"],
    ["Krolach", [70, 55, 50, 58, 42, 66, 62, 58, 63], "Treue Seele, hitzig"],
    ["Tidesprinter", [67, 47, 83, 57, 17, 47, 51, 48, 42], "Schlitzohr, ehrgeizig"],
    ["Draco", [63, 69, 67, 56, 60, 60, 36, 70, 65], "Perfektionist, laut"],
    ["Johanna", [56, 81, 70, 53, 60, 78, 67, 49, 56], "Treue Seele, fleißig"],
    ["Sir Percival", [34, 56, 50, 36, 77, 81, 87, 41, 42], "Mannschaftsspieler, treu"],
    ["Cloud Strife", [57, 61, 90, 46, 54, 37, 18, 94, 69], "Egomane, führungsstark"],
    ["Kiti", [50, 45, 68, 35, 21, 33, 54, 37, 48], "Ehrgeizling, dreckig"],
    ["Camille", [50, 67, 55, 49, 41, 47, 46, 61, 47], "Unauffällig, fleißig"],
  ];
  it.each(soll)("%s", (name, werte, text) => {
    // Das Konzept rechnet Unterklassen-Deckel und Attribute genau so; eine Abweichung um 1 waere ein Rundungsfehler, hier zaehlt jede Zahl.
    expect(reihe(name)).toEqual(werte);
    expect(persoenlichkeitsText(persoenlichkeitVon(von(name)))).toBe(text);
  });

  it("Renegade und Scandalous heben die Aggressivitaet (Chris' Beispiel): mit beiden ueber dem Schnitt aller", () => {
    const alle = spieler.map((p) => persoenlichkeitVon(p).werte.AGG);
    const schnitt = alle.reduce((s, x) => s + x, 0) / alle.length;
    const mitBeiden = spieler.filter((p) => [...(p.traitsPositive ?? []), ...(p.traitsNegative ?? [])].filter((t) => /^(renegade|scandalous)$/i.test(t)).length === 2);
    expect(mitBeiden.length).toBeGreaterThan(5);
    const s2 = mitBeiden.reduce((s, p) => s + persoenlichkeitVon(p).werte.AGG, 0) / mitBeiden.length;
    expect(s2).toBeGreaterThan(schnitt + 15);
  });
});

describe("Persoenlichkeitswerte: Verteilung ueber alle Spieler", () => {
  const zaehl = new Map<string, number>();
  for (const p of spieler) {
    const b = persoenlichkeitVon(p).begriff;
    zaehl.set(b, (zaehl.get(b) ?? 0) + 1);
  }

  it("alle Werte liegen zwischen 1 und 100", () => {
    for (const p of spieler) for (const k of PERSOENLICHKEITS_WERTE) expect(persoenlichkeitVon(p).werte[k]).toBeGreaterThanOrEqual(1), expect(persoenlichkeitVon(p).werte[k]).toBeLessThanOrEqual(100);
  });

  it("kein Begriff trifft mehr als 10 Prozent, Hitzkopf nur ab Aggressivitaet 80", () => {
    for (const [b, n] of zaehl) expect(n / spieler.length, b).toBeLessThanOrEqual(0.1);
    expect(spieler.filter((p) => persoenlichkeitVon(p).begriff === "Hitzkopf").every((p) => persoenlichkeitVon(p).werte.AGG >= 80)).toBe(true);
    expect(spieler.filter((p) => persoenlichkeitVon(p).begriff === "Schlitzohr").every((p) => persoenlichkeitVon(p).werte.FAI <= 27)).toBe(true);
  });

  it("Unauffaellig bleibt selten (um 5,6 Prozent) und jeder Spieler hat einen Begriff", () => {
    const u = (zaehl.get(UNAUFFAELLIG) ?? 0) / spieler.length;
    expect(u).toBeGreaterThan(0.03);
    expect(u).toBeLessThan(0.09);
    expect([...zaehl.keys()].length).toBeGreaterThanOrEqual(18);
  });
});

describe("Persoenlichkeitswerte: rein, robust", () => {
  it("rechnet ohne Attributblatt, Unterklassen und Gesinnung (leerer Spieler = lauter Mitte)", () => {
    const w = berechnePersoenlichkeitsWerte({ traitsPositive: [], traitsNegative: [] });
    for (const k of PERSOENLICHKEITS_WERTE) expect(w[k]).toBe(50);
    expect(persoenlichkeitVon({ traitsPositive: [], traitsNegative: [] }).begriff).toBe(UNAUFFAELLIG);
  });

  it("Schreibfehler im Bestand (klein geschrieben, Tippfehler) zaehlen mit", () => {
    const a = berechnePersoenlichkeitsWerte({ traitsPositive: [], traitsNegative: ["renegade", "Maniupulative"] });
    const b = berechnePersoenlichkeitsWerte({ traitsPositive: [], traitsNegative: ["Renegade", "Manipulative"] });
    expect(a).toEqual(b);
    expect(a.AGG).toBe(60);
  });

  it("veraendert den Spieler nicht und haengt nichts an ihn", () => {
    const p = von("Lava Golem");
    const vorher = JSON.stringify(p);
    persoenlichkeitVon(p);
    expect(JSON.stringify(p)).toBe(vorher);
    expect(persoenlichkeitVon(p)).toBe(persoenlichkeitVon(p));
  });
});

describe("Kapitaenswahl: Fuehrung und Teamgeist", () => {
  it("Zuschlag: Fuehrung je 10 Punkte eine Stufe, Teamgeist halb so viel", () => {
    expect(kapitaensFuehrungsZuschlag(von("King Arlen Morgolor"))).toBeCloseTo(3.4 + 1.1, 1);
    expect(kapitaensFuehrungsZuschlag(von("Cloud Strife"))).toBeCloseTo(1.9 - 1.6, 1);
    expect(kapitaensFuehrungsZuschlag(von("Sir Percival"))).toBeCloseTo(-0.8 + 1.85, 1);
  });
});
