/** Volle Kader in den Auslands-Ligen 1 (Stempel `auslandVolleKader`, 22.12.): Wunschkader je Gebiet, Rangfolge beim Auffuellen, der freie Markt bleibt. */
import { describe, expect, it } from "vitest";

import { erzeugeSchattenWelt, kaderWunschVon, kaderZielVon, mitLohnKurve, schattenNachruecken, type LandLohn, type SpielerMw, type TeamStammKurz } from "@/lib/schatten/schatten-kern";
import { VOLLE_KADER_FREI_REST, VOLLE_KADER_ZIEL, type KontinentId } from "@/lib/schatten/schatten-parameter";

const lohn: LandLohn = { forderung: () => 2, fuellJeMw: 0.1, handgeld: () => 0, loyal: () => false, wunschLaufzeit: () => 2 };
const mit = <T>(voll: boolean, arbeit: () => T): T => mitLohnKurve(null, arbeit, true, true, false, false, true, false, false, false, false, lohn, false, voll);

const klub = (k: KontinentId, liga: 1 | 2, nr: number): TeamStammKurz => ({ id: `${k}-${liga}-0${nr}`, kontinent: k, ligaStufe: liga, ruf: 60, geldkraft: 1 }) as unknown as TeamStammKurz;
const stamm = (["AUR", "SOL", "BRU", "VES"] as const).flatMap((k) => [klub(k, 1, 1), klub(k, 1, 2), klub(k, 2, 1), klub(k, 2, 2)]);
const pool = (anzahl: number): SpielerMw[] => Array.from({ length: anzahl }, (_, i) => ({ id: `p${String(i).padStart(4, "0")}`, mw: 8 + (i % 5) }));

const welt = (voll: boolean, anzahl: number) => mit(voll, () => erzeugeSchattenWelt({ stamm, pool: pool(anzahl), unserBestes6: 300, saison: 0, seed: "t", bremse: "neu", ligageld: true }));
const gebunden = (w: ReturnType<typeof welt>) => w.teams.reduce((a, t) => a + t.spieler.length, 0);
const kader = (w: ReturnType<typeof welt>, k: KontinentId, liga: 1 | 2) => w.teams.filter((t) => t.k === k && t.liga === liga).map((t) => t.spieler.length);

describe("auslandVolleKader", () => {
  it("Ziel nur in Liga 1 und nur mit Stempel; liegt es unter dem Gebietswert, gilt das Ziel", () => {
    const l1 = { id: "AUR-1-01", liga: 1 };
    const l2 = { id: "AUR-2-01", liga: 2 };
    expect(mit(true, () => kaderWunschVon("AUR", "neu", l1))).toBe(VOLLE_KADER_ZIEL.AUR);
    expect(mit(true, () => kaderZielVon("AUR", "neu", l1))).toBe(VOLLE_KADER_ZIEL.AUR);
    expect(mit(true, () => kaderWunschVon("BRU", "neu", { id: "BRU-1-01", liga: 1 }))).toBe(VOLLE_KADER_ZIEL.BRU);
    expect(mit(true, () => kaderWunschVon("AUR", "neu", l2))).toBe(mit(true, () => kaderZielVon("AUR", "neu", l2)));
    expect(mit(false, () => kaderWunschVon("AUR", "neu", l1))).toBe(mit(false, () => kaderZielVon("AUR", "neu", l1)));
  });

  it("bei genug Spielern erreicht Liga 1 ihr Ziel, Liga 2 bleibt", () => {
    const ohne = welt(false, 600);
    const mitStempel = welt(true, 600);
    for (const k of ["AUR", "SOL", "BRU"] as const) expect(kader(mitStempel, k, 1)).toEqual([VOLLE_KADER_ZIEL[k], VOLLE_KADER_ZIEL[k]]);
    expect(Math.max(...kader(ohne, "BRU", 1))).toBeLessThan(VOLLE_KADER_ZIEL.BRU);
    expect(kader(mitStempel, "AUR", 2)).toEqual(kader(ohne, "AUR", 2));
  });

  it("knapper Markt: Brumeval vor Vesperia, der freie Markt bleibt", () => {
    const basis = gebunden(welt(false, 600));
    const anzahl = basis + VOLLE_KADER_FREI_REST + 6;
    const w = welt(true, anzahl);
    expect(anzahl - gebunden(w)).toBeGreaterThanOrEqual(VOLLE_KADER_FREI_REST);
    const summe = (x: ReturnType<typeof welt>, k: KontinentId) => kader(x, k, 1).reduce((a, b) => a + b, 0);
    expect(summe(w, "BRU")).toBeGreaterThan(summe(welt(false, anzahl), "BRU"));
    expect(summe(w, "VES")).toBeLessThanOrEqual(summe(welt(false, anzahl), "VES"));
  });

  it("Fenster: wer unter dem Ziel liegt, rueckt nach, aber nur ueber dem freien Markt", () => {
    const start = welt(false, 600);
    const belegt = new Set(start.teams.flatMap((t) => t.spieler.map((v) => v.p)));
    const frei = pool(600).filter((s) => !belegt.has(s.id));
    const nach = (voll: boolean, freie: SpielerMw[]) => mit(voll, () => schattenNachruecken({ welt: start, stamm, freiePool: freie, saison: 1, kennung: "1:mitte", seed: "t", bremse: "neu" }));
    expect(kader(nach(true, frei), "BRU", 1)).toEqual([VOLLE_KADER_ZIEL.BRU, VOLLE_KADER_ZIEL.BRU]);
    expect(gebunden(nach(true, frei.slice(0, VOLLE_KADER_FREI_REST)))).toBe(gebunden(nach(false, frei.slice(0, VOLLE_KADER_FREI_REST))));
  });
});
