import { MINDESTKADER } from "@/lib/resolve/kader-regel";
import { describe, expect, it } from "vitest";
import { auslandFesteEinnahmen, auslandGeldTeile } from "@/lib/schatten/auslands-geld";
import { auslandsEinnahmen, erzeugeSchattenWelt, mitLohnKurve, zufall, type SpielerMw, type TeamStammKurz } from "@/lib/schatten/schatten-kern";
import { AUSLAND_SPONSOR_MITTE, AUSLAND_TV_VIELFACHES } from "@/lib/schatten/schatten-parameter";
import { SCHATTEN_STAMM } from "@/lib/schatten/schatten-spielstand";
import type { SchattenTeam } from "@/lib/schatten/schatten-typen";

const KONTINENTE = ["AUR", "SOL", "BRU", "VES"] as const;

function pool(n = 2400): SpielerMw[] {
  const r = zufall(7);
  return Array.from({ length: n }, (_, i) => ({ id: `p${i}`, mw: Math.round((2.5 + 112 * r() ** 2.2) * 10) / 10 }));
}

function kleineWelt(gehalt: number): { teams: SchattenTeam[]; stammVon: Map<string, TeamStammKurz> } {
  const stamm: TeamStammKurz[] = [];
  const teams: SchattenTeam[] = [];
  for (const k of KONTINENTE) {
    for (const stufe of [1, 2] as const) {
      for (let i = 0; i < 4; i += 1) {
        const id = `${k}-${stufe}-${i}`;
        stamm.push({ id, kontinent: k, ligaStufe: stufe, ruf: 50 } as TeamStammKurz);
        teams.push({ id, k, liga: stufe, kasse: 100, spieler: [{ p: `${id}-a`, g: gehalt, e: 3 }, { p: `${id}-b`, g: gehalt, e: 3 }] } as SchattenTeam);
      }
    }
  }
  return { teams, stammVon: new Map(stamm.map((s) => [s.id, s] as const)) };
}

describe("Ausland-Geld: dieselben Regeln wie unsere Liga (Stempel auslandGeld)", () => {
  it("TV-Geld ist ein Vielfaches des Kontinents, Sponsoren sind fuer alle gleich", () => {
    const teile = Object.fromEntries(KONTINENTE.map((k) => [k, auslandGeldTeile({ kontinent: k, liga: 1, n1: 20, n2: 20, gewicht: 1, summeGewicht: 20, faktor: 1 })]));
    for (const k of KONTINENTE) {
      expect(teile[k]!.sponsor).toBeCloseTo(teile.AUR!.sponsor, 6);
      expect(teile[k]!.puffer).toBeCloseTo(teile.AUR!.puffer, 6);
      expect(teile[k]!.tv / teile.SOL!.tv).toBeCloseTo(AUSLAND_TV_VIELFACHES[k] / AUSLAND_TV_VIELFACHES.SOL, 1);
    }
    // Sponsoren: bei 20/20 Klubs Liga 1 = 18 x 40 / 30
    expect(teile.AUR!.sponsor).toBeCloseTo((AUSLAND_SPONSOR_MITTE * 40) / 30, 6);
    // Rangfolge des festen Gelds wie gewollt: AUR > SOL > BRU > VES, unsere Liga (Vielfaches 1) liegt dazwischen
    const fest = (k: (typeof KONTINENTE)[number]) => teile[k]!.fest;
    expect(fest("AUR")).toBeGreaterThan(fest("SOL"));
    expect(fest("SOL")).toBeGreaterThan(fest("BRU"));
    expect(fest("BRU")).toBeGreaterThan(fest("VES"));
  });

  it("Liga 2 bekommt halb so viel feste Einnahmen wie Liga 1, der Puffer (Fans) zaehlt nicht zu den festen", () => {
    const l1 = auslandFesteEinnahmen("SOL", 1, 20, 20);
    const l2 = auslandFesteEinnahmen("SOL", 2, 20, 20);
    expect(l2 / l1).toBeCloseTo(0.5, 6);
    const t = auslandGeldTeile({ kontinent: "SOL", liga: 1, n1: 20, n2: 20, gewicht: 1, summeGewicht: 20, faktor: 1 });
    expect(t.ist).toBeCloseTo(t.fest + t.puffer, 0);
  });

  it("Preisgeld nach Platz wirkt auf `ist`, nicht auf die festen Einnahmen (Planung mit Ligamitte)", () => {
    const eins = auslandGeldTeile({ kontinent: "AUR", liga: 1, n1: 20, n2: 20, gewicht: 1, summeGewicht: 20, platz: 1, faktor: 1 });
    const letzter = auslandGeldTeile({ kontinent: "AUR", liga: 1, n1: 20, n2: 20, gewicht: 1, summeGewicht: 20, platz: 20, faktor: 1 });
    expect(eins.ist).toBeGreaterThan(letzter.ist);
    expect(eins.fest).toBeCloseTo(letzter.fest, 6);
  });

  it("Einnahmen folgen nicht den Gehaeltern (alt: Topf = Gehaltssumme), Rahmenbasis = feste Einnahmen / Fuellanteil", () => {
    const klein = kleineWelt(5);
    const gross = kleineWelt(50);
    const rechne = (w: ReturnType<typeof kleineWelt>, geld: boolean) =>
      mitLohnKurve(null, () => auslandsEinnahmen({ teams: w.teams, stammVon: w.stammVon, faktor: 1, modus: "neu", ligageld: {} }), false, geld);
    const altKlein = rechne(klein, false);
    const altGross = rechne(gross, false);
    const neuKlein = rechne(klein, true);
    const neuGross = rechne(gross, true);
    const id = "AUR-1-0";
    expect(altGross.ist.get(id)).toBeGreaterThan(altKlein.ist.get(id)!);
    expect(neuGross.ist.get(id)).toBeCloseTo(neuKlein.ist.get(id)!, 6);
    expect(neuGross.plan.get(id)).toBeCloseTo(neuKlein.plan.get(id)!, 6);
    // 0,9 x Rahmenbasis = 100 % der festen Einnahmen
    const t = auslandGeldTeile({ kontinent: "AUR", liga: 1, n1: 4, n2: 4, gewicht: 1, summeGewicht: 4, faktor: 1 });
    expect(0.9 * neuKlein.plan.get(id)!).toBeCloseTo(t.fest, 6);
    // arme Liga hat weniger feste Einnahmen als reiche, unabhaengig von den Gehaeltern
    expect(neuGross.plan.get("VES-1-0")).toBeLessThan(neuGross.plan.get("AUR-1-0")!);
  });

  it("ohne Modus bleibt die Rechnung bit-gleich (Rueckweg)", () => {
    const w = kleineWelt(20);
    const a = auslandsEinnahmen({ teams: w.teams, stammVon: w.stammVon, faktor: 1, modus: "neu", ligageld: {} });
    const b = mitLohnKurve(null, () => auslandsEinnahmen({ teams: w.teams, stammVon: w.stammVon, faktor: 1, modus: "neu", ligageld: {} }), false, false);
    expect(JSON.stringify([...a.ist])).toBe(JSON.stringify([...b.ist]));
  });

  it("Erstverteilung: der Gehaltsrahmen folgt den festen Einnahmen, reiche Kontinente leisten sich mehr", () => {
    const eingabe = { stamm: SCHATTEN_STAMM, pool: pool(), unserBestes6: 300, saison: 1, seed: "w", bremse: "neu" as const, ligageld: true };
    const alt = erzeugeSchattenWelt(eingabe);
    const neu = mitLohnKurve(null, () => erzeugeSchattenWelt(eingabe), true, true);
    expect(JSON.stringify(neu)).not.toBe(JSON.stringify(alt));
    const schnitt = (w: typeof neu, k: string) => {
      const t = w.teams.filter((x) => x.k === k && x.liga === 1);
      return t.reduce((a, x) => a + x.spieler.reduce((b, v) => b + v.g, 0), 0) / t.length;
    };
    expect(schnitt(neu, "AUR")).toBeGreaterThan(schnitt(neu, "BRU"));
    expect(schnitt(neu, "BRU")).toBeGreaterThan(schnitt(neu, "VES"));
    // Gehalt je Klub nie ueber dem Rahmen (feste Einnahmen), ausser der Pflichtkader (Mindestkader 12) geht vor
    for (const t of neu.teams.filter((x) => x.spieler.length > MINDESTKADER)) {
      const s = SCHATTEN_STAMM.find((x) => x.id === t.id)!;
      const n = (k: string, st: number) => SCHATTEN_STAMM.filter((x) => x.kontinent === k && x.ligaStufe === st).length;
      const rahmen = auslandFesteEinnahmen(t.k, t.liga === 2 ? 2 : 1, n(t.k, 1), n(t.k, 2), 0.8 + (0.4 * s.ruf) / 100);
      expect(t.spieler.reduce((a, v) => a + v.g, 0)).toBeLessThanOrEqual(rahmen * 1.05);
    }
  });
});
