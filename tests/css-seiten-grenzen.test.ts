/**
 * Stilblätter bleiben geladen, wenn man eine Seite verlässt. Zwei Fälle vom 23.12.: die Karriereenden verstellten die
 * Kredite (`.kre-…`), die Ausrüstung die Rangkästchen im Saisonstand (`.rr`).
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import postcss from "postcss";
import { describe, expect, it } from "vitest";

function selektoren(datei: string): string[] {
  const alle: string[] = [];
  postcss.parse(readFileSync(path.join(process.cwd(), datei), "utf8")).walkRules((regel) => {
    alle.push(...regel.selectors.map((s) => s.trim()));
  });
  return alle;
}
const klassen = (s: string) => [...s.matchAll(/\.([A-Za-z_][\w-]*)/g)].map((m) => m[1]);

describe("CSS: Seitenregeln bleiben auf ihrer Seite", () => {
  it("Karriereenden: Klassen, die auch die Kredite nutzen, gelten nur unter .kre", () => {
    const kredite = new Set(selektoren("app/foundation/finances/kredite-modern.css").flatMap(klassen));
    const offen = selektoren("app/foundation/karriereenden/karriereenden.css").filter((s) => {
      // Entscheidend ist die erste Klasse: ist sie eine geteilte und steht kein .kre davor, trifft die Regel auch die Kredite.
      const erste = klassen(s)[0];
      const zweite = klassen(s)[1];
      return erste !== "kre" && kredite.has(erste) && (!zweite || kredite.has(zweite));
    });
    expect(offen).toEqual([]);
  });

  it("Ausrüstung: die Wurzelklasse .rr gilt nur auf ihrem eigenen Behälter", () => {
    expect(selektoren("app/foundation/ausruestung/ruhm-truhen.css").filter((s) => /^\.rr$/.test(s))).toEqual([]);
  });
});
