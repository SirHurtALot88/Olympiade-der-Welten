/** Ansage: zu beim Betreten der Arena, aber nicht für den nächsten Spieltag, der in offener Arena beginnt. */
import { describe, expect, it } from "vitest";

import { pruefeAnsageSchluss } from "@/app/foundation/start-kalender/use-ansage-schluss";

const spiele = (lagen: Parameters<typeof pruefeAnsageSchluss>[1][]) => {
  let betreten: string | null = null;
  return lagen.map((lage) => {
    const e = pruefeAnsageSchluss(betreten, lage);
    betreten = e.betreten;
    return e.schliessen;
  });
};
const draussen = { arenaOffen: false, schluessel: "s:M-M", offen: true };
const drin = { arenaOffen: true, schluessel: "s:M-M", offen: true };

describe("Ansage schließt mit dem Betreten der Arena", () => {
  it("schließt genau einmal je Besuch", () => {
    expect(spiele([draussen, drin, drin, { ...drin, offen: false }])).toEqual([false, true, false, false]);
  });

  it("lässt den nächsten Spieltag offen, der in offener Arena beginnt, und schließt ihn beim nächsten Besuch", () => {
    // gewertet (offen: false), dann „Weiter: Spieltag 2“ in der Arena (offen: true), Startseite, wieder Arena
    expect(spiele([drin, { ...drin, offen: false }, drin, draussen, drin])).toEqual([true, false, false, false, true]);
  });

  it("zählt Laden in der Arena und Teamwechsel als Betreten", () => {
    expect(spiele([{ ...drin, schluessel: null }, drin, { ...drin, schluessel: "s:A-A" }])).toEqual([false, true, true]);
  });
});
