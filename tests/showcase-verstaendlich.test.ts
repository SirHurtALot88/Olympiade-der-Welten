/**
 * SHOWCASE VERSTAENDLICH (29.12.): die reinen Funktionen aus arena-engine/46-07 (Block VERSTAENDLICH-ANFANG/ENDE): die Schnittfolge einer Runde (kein Ausschnitt ueber 8 s, beide Acts abwechselnd,
 * am Ende die Totale zum Stand) und der Stand in Worten fuer das Kopfband (keine rohen Summen).
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

const quelle = readFileSync(join(process.cwd(), "arena-engine/46-07-showcase-iso-buehne.js"), "utf8");
const block = quelle.slice(quelle.indexOf("// VERSTAENDLICH-ANFANG"), quelle.indexOf("// VERSTAENDLICH-ENDE"));
type Schnitt = { art: string; seite: number | null; von: number; bis: number };
type Satz = (o: Record<string, unknown>) => string;
const { scSchnittFolge, scStandSatz } = new Function(`${block}; return { scSchnittFolge, scStandSatz };`)() as {
  scSchnittFolge: (n: number, runde: number) => Schnitt[];
  scStandSatz: Satz;
};

describe("Schnittfolge der Doppelbuehne", () => {
  it("deckt jeden Durchgang genau einmal ab, kein Ausschnitt ueber 4 Durchgaenge (8 s)", () => {
    for (const n of [5, 10, 20, 24]) {
      for (const runde of [0, 1, 2]) {
        const folge = scSchnittFolge(n, runde);
        let t = 0;
        for (const s of folge) {
          expect(s.von).toBe(t);
          expect(s.bis - s.von + 1).toBeLessThanOrEqual(4);
          t = s.bis + 1;
        }
        expect(t).toBe(n);
      }
    }
  });

  it("wechselt zwischen beiden Acts, zeigt Publikum und Jury und endet mit der Totale zum Stand", () => {
    const folge = scSchnittFolge(20, 0);
    expect(folge[0].art).toBe("beide");
    expect(folge.at(-1)!.art).toBe("stand");
    const acts = folge.filter((s) => s.art === "act").map((s) => s.seite);
    expect(new Set(acts)).toEqual(new Set([0, 1]));
    for (let i = 1; i < folge.length; i++) if (folge[i].art === "act" && folge[i - 1].art === "act") expect(folge[i].seite).not.toBe(folge[i - 1].seite);
    expect(folge.some((s) => s.art === "publikum")).toBe(true);
    expect(folge.some((s) => s.art === "jury")).toBe(true);
    // naechste Runde beginnt mit der anderen Seite
    expect(scSchnittFolge(20, 1).find((s) => s.art === "act")!.seite).toBe(1);
  });
});

describe("Stand in Worten", () => {
  const basis = { namen: ["Pirate Crew", "Crusaders"], rundeNr: 2, modusSolo: true, done: false, gunst: [1807, 1413], zahl: (v: number) => String(v) };

  it("nennt Fuehrung nach Runden und den Publikumsanteil, nie die rohen Summen", () => {
    const s = scStandSatz({ ...basis, siege: [1, 0], runde: { n: 7, h: 278, a: 103, fertig: false } });
    expect(s).toBe("Pirate Crew führt 1 : 0 nach Runden. Runde 2: Publikum 73 % für Pirate Crew.");
    expect(s).not.toMatch(/1807|1413|278|103/);
  });

  it("vor dem ersten Durchgang, bei Gleichstand und am Ende", () => {
    expect(scStandSatz({ ...basis, rundeNr: 1, siege: [0, 0], gunst: [0, 0], runde: { n: 0, h: 0, a: 0, fertig: false } })).toBe("Noch keine Runde entschieden. Runde 1 beginnt.");
    expect(scStandSatz({ ...basis, siege: [1, 1], runde: { n: 3, h: 50, a: 50, fertig: false } })).toBe("Gleichstand 1 : 1 nach Runden. Runde 2: Publikum noch unentschieden.");
    expect(scStandSatz({ ...basis, done: true, siege: [2, 1], runde: null })).toBe("Pirate Crew gewinnt 2 : 1 nach Runden");
    expect(scStandSatz({ ...basis, modusSolo: false, done: true, siege: [2, 1], gunst: [40, 60], runde: null })).toBe("Crusaders gewinnt mit 60 % der Publikumsgunst");
  });
});
