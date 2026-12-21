import { describe, expect, it } from "vitest";
import { erzeugeSchattenWelt, reichtumGewicht, reichtumVon, reichtumZiele, zufall, type SpielerMw } from "@/lib/schatten/schatten-kern";
import { SCHATTEN_STAMM } from "@/lib/schatten/schatten-spielstand";
import { KADER_ZIEL_NEU, REICHTUM } from "@/lib/schatten/schatten-parameter";

/** Erfundener Pool wie im Spiel: 2.500 Spieler, Marktwert 2,5 bis 114. */
const POOL: SpielerMw[] = (() => {
  const r = zufall(11);
  return Array.from({ length: 2500 }, (_, i) => ({ id: `p${i}`, mw: Math.round((2.5 + 112 * r() ** 2.2) * 10) / 10 }));
})();
const MW = new Map(POOL.map((s) => [s.id, s.mw] as const));
const stamm = (kontinent: "AUR" | "SOL" | "BRU" | "VES", ligaStufe: 1 | 2 = 1, ruf = 50) => ({ id: `${kontinent}-${ligaStufe}`, kontinent, ligaStufe, ruf });

const welt = (reichtum: boolean) => erzeugeSchattenWelt({ stamm: SCHATTEN_STAMM, pool: POOL, unserBestes6: 300, saison: 0, seed: "r", bremse: "neu", reichtum });
const top3 = (w: ReturnType<typeof welt>, k: string, liga: number) =>
  w.teams
    .filter((t) => t.k === k && t.liga === liga)
    .flatMap((t) => t.spieler.map((v) => MW.get(v.p) ?? 0))
    .sort((a, b) => b - a)
    .slice(0, 3);

describe("Ausland-Reichtum: Stars in die reichsten Ligen (Stempel auslandReichtum)", () => {
  it("Reichtum: Aurelien vor Solmara vor Brumeval vor Vesperia, Liga 2 deutlich darunter, hoher Ruf etwas mehr", () => {
    expect(reichtumVon(stamm("AUR"))).toBeCloseTo(1, 6);
    expect(reichtumVon(stamm("SOL"))).toBeLessThan(reichtumVon(stamm("AUR")));
    expect(reichtumVon(stamm("BRU"))).toBeLessThan(reichtumVon(stamm("SOL")));
    expect(reichtumVon(stamm("VES"))).toBeLessThan(reichtumVon(stamm("BRU")));
    // Liga 2 deutlich unter der eigenen Liga 1, aber (liga2 0,55, Eichung 21.12.) die Liga 2 der reichen Gebiete ueber der Liga 1 von Vesperia: so bleiben Brumeval und Vesperia schwaecher (Ziel 0,85 / 0,65).
    expect(reichtumVon(stamm("AUR", 2))).toBeLessThan(reichtumVon(stamm("AUR", 1)) * 0.65);
    expect(reichtumVon(stamm("AUR", 2))).toBeGreaterThan(reichtumVon(stamm("VES", 1)));
    expect(reichtumVon(stamm("AUR", 2))).toBeLessThan(reichtumVon(stamm("SOL", 1)));
    expect(reichtumVon(stamm("AUR", 1, 90))).toBeGreaterThan(reichtumVon(stamm("AUR", 1, 20)));
  });

  it("Zielstaerke: der reichste Klub zielt oben, der aermste unten; Gewicht nie null", () => {
    const ziele = reichtumZiele(SCHATTEN_STAMM, (k) => KADER_ZIEL_NEU[k], POOL.length);
    const reich = SCHATTEN_STAMM.filter((s) => s.kontinent === "AUR" && s.ligaStufe === 1).map((s) => ziele.get(s.id)!);
    const arm = SCHATTEN_STAMM.filter((s) => s.kontinent === "VES" && s.ligaStufe === 2).map((s) => ziele.get(s.id)!);
    expect(Math.min(...reich)).toBeGreaterThan(Math.max(...arm));
    expect(Math.max(...reich)).toBeLessThanOrEqual(1);
    expect(reichtumGewicht(0, 1)).toBeGreaterThanOrEqual(REICHTUM.boden);
    expect(reichtumGewicht(0.5, 0.5)).toBeCloseTo(1, 6);
  });

  it("ohne Angabe rechnet der Kern wie vorher (gleiche Welt Bit fuer Bit)", () => {
    const alt = welt(false);
    const nochmal = erzeugeSchattenWelt({ stamm: SCHATTEN_STAMM, pool: POOL, unserBestes6: 300, saison: 0, seed: "r", bremse: "neu" });
    expect(JSON.stringify(nochmal)).toBe(JSON.stringify(alt));
  });

  it("mit Reichtum: die Besten stehen in Aurelien Liga 1, Liga 2 und arme Gebiete haben kaum Spitze, kein Kader leidet", () => {
    const alt = welt(false);
    const neu = welt(true);
    expect(top3(neu, "AUR", 1)[0]!).toBeGreaterThanOrEqual(top3(alt, "AUR", 1)[0]!);
    for (const k of ["AUR", "SOL", "BRU", "VES"]) expect(top3(neu, k, 2)[0]!).toBeLessThan(top3(neu, k, 1)[0]!);
    expect(top3(neu, "VES", 1)[0]!).toBeLessThan(top3(neu, "AUR", 1)[2]!);
    const besetzt = neu.teams.map((t) => t.spieler.length);
    // die Kader werden nicht kleiner als ohne Regel (Zufallsstreuung eines Klubs erlaubt)
    expect(Math.min(...besetzt)).toBeGreaterThanOrEqual(Math.min(...alt.teams.map((t) => t.spieler.length)) - 1);
    // kein Spieler doppelt
    const alle = neu.teams.flatMap((t) => t.spieler.map((v) => v.p));
    expect(new Set(alle).size).toBe(alle.length);
  });
});
