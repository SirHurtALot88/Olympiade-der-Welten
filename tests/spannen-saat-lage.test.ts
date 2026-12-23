import { describe, expect, it } from "vitest";

import { marktwertAnzeigeVon } from "@/lib/marktwert/marktwert-anzeige";
import { mitSpannenSaat } from "@/lib/resolve/spannen-saat";
import { scoutIrrtum } from "@/lib/scouting/scout-irrtum";
import { aufdeckReihenfolge, spanneUm } from "@/lib/scouting/scout-spanne";

/** Ein Spiel mit fester Saat (wie nach `stempleSpannenSaatNeuesSpiel`). */
const spiel = (saat: number) =>
  ({
    season: { id: "season-1" },
    seasonState: { seasonId: "season-1", spannenSaat: { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu", saat } },
  }) as never;

const spieler = Array.from({ length: 4000 }, (_, i) => `p-${i}`);
const lagen = (saat: number) => spieler.map((id) => 50 - spanneUm(50, 20, { playerId: id, groesse: "staerke", saat: mitSpannenSaat(spiel(saat), "W-D") }).von);

describe("Spannen-Lage je Spiel (Chris 23.12.: es muss mal treffen und mal nicht)", () => {
  it("dasselbe Team sieht in zwei Spielen andere Lagen, im selben Spiel immer dieselbe", () => {
    const eins = lagen(1234);
    expect(lagen(1234)).toEqual(eins);
    const zwei = lagen(98765);
    const gleich = eins.filter((wert, i) => wert === zwei[i]).length;
    // 21 moegliche Stellen: nur etwa jede zwanzigste trifft zufaellig dieselbe.
    expect(gleich / spieler.length).toBeLessThan(0.1);
  });

  it("der wahre Wert liegt weiter an jeder Stelle etwa gleich oft, auch ganz am Rand", () => {
    const zaehler = new Array<number>(21).fill(0);
    for (const saat of [1, 2, 3, 4, 5]) for (const stelle of lagen(saat)) zaehler[stelle]! += 1;
    const erwartet = (spieler.length * 5) / 21;
    for (const anzahl of zaehler) {
      expect(anzahl).toBeGreaterThan(erwartet * 0.8);
      expect(anzahl).toBeLessThan(erwartet * 1.2);
    }
  });

  it("auch Aufdeck-Reihenfolge, Marktwertspanne und Scout-Irrtum wechseln mit dem Spiel", () => {
    const a = spiel(11);
    const b = spiel(22);
    const reihen = (gs: never) => spieler.slice(0, 50).map((id) => aufdeckReihenfolge(id, mitSpannenSaat(gs, "W-D")).join(","));
    expect(reihen(a)).not.toEqual(reihen(b));
    const mw = (gs: never) => spieler.slice(0, 50).map((id) => marktwertAnzeigeVon(30, mitSpannenSaat(gs, id), { exakt: false, stufe: 0 }).von);
    expect(mw(a)).not.toEqual(mw(b));
    for (const spanne of spieler.slice(0, 200).map((id) => marktwertAnzeigeVon(30, mitSpannenSaat(a, id), { exakt: false, stufe: 0 }))) {
      expect(spanne.von).toBeLessThanOrEqual(30);
      expect(spanne.bis).toBeGreaterThanOrEqual(30);
    }
    const irrtum = (gs: never) => spieler.slice(0, 50).map((id) => scoutIrrtum(mitSpannenSaat(gs, "W-D"), id, 0));
    expect(irrtum(a)).not.toEqual(irrtum(b));
  });
});
