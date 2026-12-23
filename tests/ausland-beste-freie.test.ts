/** Beste Freie zuerst (Stempel `auslandBesteFreie`, 22.12.): gleiche Kadergroessen, die staerkeren Spieler sind gebunden, niemand mit laufendem Vertrag geht. */
import { describe, expect, it } from "vitest";

import { erzeugeSchattenWelt, mitLohnKurve, schattenNachruecken, type LandLohn, type SpielerMw, type TeamStammKurz } from "@/lib/schatten/schatten-kern";
import type { KontinentId } from "@/lib/schatten/schatten-parameter";

// Staerkere kosten etwas mehr: ohne die Regel nehmen die Klubs beim Auffuellen die billigsten (schwaechsten) zuerst.
const stark = (id: string) => Number(id.slice(1)) % 10;
const lohn: LandLohn = { forderung: (id) => 1 + stark(id) / 10, fuellJeMw: 0.1, handgeld: () => 0, loyal: () => false, wunschLaufzeit: () => 2 };
const mit = <T>(beste: boolean, arbeit: () => T): T => mitLohnKurve(null, arbeit, true, true, false, false, true, false, false, false, false, lohn, false, false, beste);

const klub = (k: KontinentId, liga: 1 | 2, nr: number): TeamStammKurz => ({ id: `${k}-${liga}-0${nr}`, kontinent: k, ligaStufe: liga, ruf: 60, geldkraft: 1 }) as unknown as TeamStammKurz;
const stamm = (["AUR", "SOL", "BRU", "VES"] as const).flatMap((k) => [klub(k, 1, 1), klub(k, 1, 2), klub(k, 2, 1), klub(k, 2, 2)]);
const pool = (anzahl: number): SpielerMw[] => Array.from({ length: anzahl }, (_, i) => ({ id: `p${String(i).padStart(4, "0")}`, mw: 8 + (i % 10) }));

const welt = (beste: boolean) => mit(beste, () => erzeugeSchattenWelt({ stamm, pool: pool(600), unserBestes6: 300, saison: 0, seed: "t", bremse: "neu", ligageld: true }));
const gebunden = (w: ReturnType<typeof welt>) => new Set(w.teams.flatMap((t) => t.spieler.map((v) => v.p)));
const freieStaerke = (w: ReturnType<typeof welt>) => {
  const belegt = gebunden(w);
  return pool(600).filter((s) => !belegt.has(s.id)).map((s) => s.mw).sort((a, b) => b - a).slice(0, 20).reduce((a, b) => a + b, 0);
};

describe("auslandBesteFreie", () => {
  it("Start: gleiche Kadergroessen, die besten Freien sind schwaecher", () => {
    const ohne = welt(false);
    const mitStempel = welt(true);
    expect(mitStempel.teams.map((t) => t.spieler.length)).toEqual(ohne.teams.map((t) => t.spieler.length));
    expect(gebunden(mitStempel).size).toBe(gebunden(ohne).size);
    expect(freieStaerke(mitStempel)).toBeLessThan(freieStaerke(ohne));
  });

  it("Fenster: nur die eben besetzten Plaetze, wer unter Vertrag steht, bleibt", () => {
    const start = welt(false);
    // Jeder Klub verliert zwei Spieler; sie und die Freien stehen zum Nachruecken bereit.
    const luecke = { ...start, teams: start.teams.map((t) => ({ ...t, spieler: t.spieler.slice(2) })) };
    const belegt = gebunden(luecke);
    const frei = pool(600).filter((s) => !belegt.has(s.id));
    const nach = (beste: boolean) => mit(beste, () => schattenNachruecken({ welt: luecke, stamm, freiePool: frei, saison: 1, kennung: "1:mitte", seed: "t", bremse: "neu" }));
    const ohne = nach(false);
    const mitStempel = nach(true);
    expect(mitStempel.teams.map((t) => t.spieler.length)).toEqual(ohne.teams.map((t) => t.spieler.length));
    for (const [i, t] of luecke.teams.entries()) {
      const danach = new Set(mitStempel.teams[i]!.spieler.map((v) => v.p));
      expect(t.spieler.every((v) => danach.has(v.p))).toBe(true);
    }
    expect(freieStaerke(mitStempel)).toBeLessThan(freieStaerke(ohne));
    const alle = mitStempel.teams.flatMap((t) => t.spieler.map((v) => v.p));
    expect(new Set(alle).size).toBe(alle.length);
  });
});
