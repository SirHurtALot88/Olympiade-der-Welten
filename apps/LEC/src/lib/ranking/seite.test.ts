import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/** Wächter für public/game-ranking/index.html (alles inline): ein Syntaxfehler legt sonst die ganze Seite lahm, ohne dass ein Test es merkt. */
const html = readFileSync(join(__dirname, "../../../public/game-ranking/index.html"), "utf8");
const skripte = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);

describe("Game-Ranking-Seite", () => {
  it("hat ein Hauptskript", () => {
    expect(skripte.length).toBeGreaterThan(0);
  });
  it("alle Skripte sind syntaktisch gültig", () => {
    for (const code of skripte) expect(() => new Function(code)).not.toThrow();
  });
  it("jeder Reiter hat eine Render-Funktion", () => {
    const tabs = [...html.matchAll(/\['([a-z]+)','[^']+'\]/g)].map((m) => m[1]);
    const rahmen = html.match(/\(\{ranking:renderRanking[^}]*\}\)/)?.[0] ?? "";
    for (const k of ["ranking", "empf", "forecast", "profil", "koop", "steam", "kalib", "neu"]) {
      expect(tabs).toContain(k);
      expect(rahmen).toContain(`${k}:`);
    }
  });
  it("Film-Reiter: Skript gültig und im Rahmen eingehängt", () => {
    const filme = readFileSync(join(__dirname, "../../../public/game-ranking/filme.js"), "utf8");
    expect(() => new Function(filme)).not.toThrow();
    expect(html).toContain("window.renderFilme");
    expect(html).toContain("/game-ranking/filme.js");
  });
  it("Ansichten unter einem Reiter (Koop & Abend, Einstellungen, Als Nächstes im Forecast) haben eine Render-Funktion", () => {
    const rahmen = html.match(/\(\{ranking:renderRanking[^}]*\}\)/)?.[0] ?? "";
    for (const k of ["abend", "widget", "next"]) expect(rahmen).toContain(`${k}:`);
    expect(html).toContain("const GRUPPE={abend:'koop',widget:'kalib',next:'forecast'}");
    expect(html).toContain("function nextBlock()");
  });
});
