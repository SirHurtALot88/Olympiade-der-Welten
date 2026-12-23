import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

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
