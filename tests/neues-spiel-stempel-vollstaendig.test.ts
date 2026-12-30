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

    // Zieht wahre Werte je Spieler und laeuft deshalb erst NACH der Kette, wenn auch die Werkstatt-Figuren fertig sind.
    const nachDerKette = "stemplePotenzialUnsicherNeuesSpiel";
    expect(setup).toContain(`const gameState: GameState = ${nachDerKette}(`);

    expect(stempler.filter((name) => name !== nachDerKette && !new RegExp(`\\b${name}\\(`).test(kette))).toEqual([]);
  });
});

/**
 * Die Regel-Liste "Neues Spiel" (neues-spiel-regelstand) und die echte Anlage (new-game-setup-service,
 * `mitNeuStempeln`) müssen dieselben `stemple…NeuesSpiel` kennen: sonst zeigt die Startseite eine Regel an,
 * die das angelegte Spiel nie bekommt (22.12.: KI-Marktliste fehlte nach einem Zusammenführen).
 */
describe("Neues Spiel: keine Regel wird nur angezeigt", () => {
  const namen = (text: string) => new Set(text.match(/\bstemple\w+NeuesSpiel(?=\()/g) ?? []);

  it("jeder angezeigte NeuesSpiel-Stempel steht auch in mitNeuStempeln", () => {
    const anzeige = namen(readFileSync("lib/game/neues-spiel-regelstand.ts", "utf8"));
    const anlage = readFileSync("lib/game/new-game-setup-service.ts", "utf8")
      .split("\n")
      .find((zeile) => zeile.includes("const mitNeuStempeln"));
    const gebaut = namen(anlage ?? "");
    expect(anzeige.size).toBeGreaterThan(50);
    expect([...anzeige].filter((name) => !gebaut.has(name))).toEqual([]);
  });
});
