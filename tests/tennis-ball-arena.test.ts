/**
 * TENNIS-BALL (02.01., lib/resolve/tennis-ball.ts): das Auslosen des Ballgewinners aendert nur den Duell-Ausgang,
 * nie den Spielerwert (u.summe traegt rho und Pp).
 */
import path from "node:path";
import { describe, expect, it } from "vitest";
// @ts-ignore -- Mess-Helfer ohne Typen
import { oeffneNodeSeite } from "../scripts/lib/node-arena-seite.mjs";

type Lauf = { seiten: [number, number]; boxscore: Array<{ name: string; wert: number }> };

async function lauf(formatByDisciplineId?: Record<string, unknown>): Promise<Lauf[]> {
  if (formatByDisciplineId) process.env.OLY_MESS_UMSCHLAG = JSON.stringify(formatByDisciplineId);
  const seite = await oeffneNodeSeite(path.join(process.cwd(), "public/mockups"));
  try {
    return (await seite.evaluate(() => Array.from({ length: 12 }, (_, i) => (window as any).__arena.spieleBuehneDuell("tennis", 100 + i)))) as Lauf[];
  } finally {
    seite.schliessen();
    delete process.env.OLY_MESS_UMSCHLAG;
  }
}

describe("tennis-ball im Motor", () => {
  it("gleiche Spielerwerte, andere Duell-Ausgaenge, wiederholbar", async () => {
    const alt = await lauf();
    const neu = await lauf({ tennisBall: "neu" });
    expect(neu.map((l) => l.boxscore)).toEqual(alt.map((l) => l.boxscore));
    expect(neu.map((l) => l.seiten)).not.toEqual(alt.map((l) => l.seiten));
    expect(await lauf({ tennisBall: "neu" })).toEqual(neu);
  }, 120_000);
});
