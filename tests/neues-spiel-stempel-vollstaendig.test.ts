import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * WAECHTER (23.12.): jede Funktion `stemple…NeuesSpiel` / `strecke…NeuesSpiel` in lib/ muss in der Kette `mitNeuStempeln` stehen.
 * Fehlt sie dort, bleibt die Regel im echten neuen Spiel aus, obwohl ihre eigenen Tests gruen sind.
 */
const SETUP = "lib/game/new-game-setup-service.ts";

function quellen(ordner: string): string[] {
  return readdirSync(ordner, { withFileTypes: true }).flatMap((eintrag) => {
    const pfad = join(ordner, eintrag.name);
    if (eintrag.isDirectory()) return quellen(pfad);
    return /\.tsx?$/.test(eintrag.name) ? [pfad] : [];
  });
}

describe("neues Spiel: Stempel-Kette", () => {
  it("enthaelt jede Stempel-Funktion fuer neue Spiele", () => {
    const setup = readFileSync(SETUP, "utf8");
    const start = setup.indexOf("const mitNeuStempeln");
    expect(start).toBeGreaterThan(-1);
    // Kommentare zaehlen nicht: ein auskommentierter Aufruf stempelt nichts.
    const kette = setup.slice(start, setup.indexOf(";", start)).replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");

    const stempler = quellen("lib").flatMap((pfad) =>
      [...readFileSync(pfad, "utf8").matchAll(/^export (?:async )?(?:function|const) ((?:stemple|strecke)\w*NeuesSpiel)\b/gm)].map((treffer) => treffer[1]!),
    );
    expect(stempler.length).toBeGreaterThan(50);

    expect(stempler.filter((name) => !new RegExp(`\\b${name}\\(`).test(kette))).toEqual([]);
  });
});
