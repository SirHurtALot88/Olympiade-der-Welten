import { describe, expect, it } from "vitest";
import { kontobuchAuswerten, mitKontobuch, neuesKontobuch } from "@/lib/schatten/kontobuch";
import { erzeugeSchattenWelt, schattenJahresabschluss, zufall, type SpielerMw } from "@/lib/schatten/schatten-kern";
import { SCHATTEN_STAMM } from "@/lib/schatten/schatten-spielstand";
import type { SchattenWeltDaten } from "@/lib/schatten/schatten-typen";

/**
 * APRON IM AUSLAND (Stempel `apronRegel`, Chris 20.12.): neu rechnet der Jahresabschluss je Auslandsliga denselben Apron wie bei uns (Linien 1,05/1,20 x Median).
 * Der Topf bleibt in der Liga, jede Kassenänderung ist gebucht, ohne den Stempel bleibt alles wie vorher.
 */
const pool = (n = 2400): SpielerMw[] => {
  const r = zufall(7);
  return Array.from({ length: n }, (_, i) => ({ id: `p${i}`, mw: Math.round((2.5 + 112 * r() ** 2.2) * 10) / 10 }));
};
const ALLE = pool();
const MW = new Map(ALLE.map((s) => [s.id, s.mw] as const));
const mwVon = (id: string) => MW.get(id);

function jahr(welt: SchattenWeltDaten, saison: number, apron?: "alt" | "neu", faktor = 1.1) {
  const belegt = new Set(welt.teams.flatMap((t) => t.spieler.map((v) => v.p)));
  return schattenJahresabschluss({ welt, stamm: SCHATTEN_STAMM, mwVon, freiePool: ALLE.filter((s) => !belegt.has(s.id)), besetzt: new Set(), unserBestes6: 300, faktor, saison, seed: "w", ...(apron ? { apron } : {}) }).welt;
}
const start = () => erzeugeSchattenWelt({ stamm: SCHATTEN_STAMM, pool: ALLE, unserBestes6: 300, saison: 1, seed: "w" });

describe("Apron im Ausland", () => {
  it("ohne Stempel (oder alt) ist der Jahresabschluss unverändert", () => {
    const w = start();
    expect(JSON.stringify(jahr(w, 2, "alt"))).toBe(JSON.stringify(jahr(w, 2)));
  });

  it("neu: Abgaben und Ausgleiche sind gebucht, heben sich je Liga auf und mindestens ein Klub zahlt", () => {
    let welt = start();
    let gezahlt = 0;
    let ausgleich = 0;
    for (let saison = 2; saison <= 7; saison += 1) {
      const vorher = welt;
      const buch = neuesKontobuch();
      welt = mitKontobuch(buch, () => jahr(vorher, saison, "neu"));
      const a = kontobuchAuswerten({ vorher, nachher: welt, buch });
      expect(a.verstoesse, `Saison ${saison}`).toEqual([]);
      const gruppen = new Map<string, number>();
      for (const b of buch.buchungen) {
        if (b.art !== "apron_gezahlt" && b.art !== "apron_erhalten") continue;
        gruppen.set(b.gruppe!, (gruppen.get(b.gruppe!) ?? 0) + b.betrag);
        if (b.art === "apron_gezahlt") gezahlt -= b.betrag;
        else ausgleich += b.betrag;
      }
      expect(gruppen.size).toBeGreaterThan(0);
      expect(gruppen.size).toBeLessThanOrEqual(8);
      for (const saldo of gruppen.values()) expect(Math.abs(saldo)).toBeLessThan(1e-6);
    }
    expect(gezahlt).toBeGreaterThan(0);
    expect(ausgleich).toBeCloseTo(gezahlt, 6);
  });

  it("bei Konjunktur 0,85 (unter 0,88) zahlt niemand", () => {
    const welt = start();
    const buch = neuesKontobuch();
    mitKontobuch(buch, () => jahr(welt, 2, "neu", 0.85));
    expect(buch.buchungen.filter((b) => b.art === "apron_gezahlt")).toHaveLength(0);
  });
});
