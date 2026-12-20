/**
 * TDM T3/T4 (20.12., Sichtung Runde 3): reine Anzeige, Quelltext-Wächter.
 * T4: Zielstriche im Respawn-Gefecht nur stark für Akteur und Ziel der gezeigten Aktion; alle anderen schwach und nur in Reichweite
 *     (vorher zwölf Striche quer über die Bühne).
 * T3: Kampf-HUD mit sechs Karten je Seite nutzt die flachen Karten, nur die auffälligste bleibt groß.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const lies = (p: string) => readFileSync(join(process.cwd(), p), "utf8");

describe("TDM Zielstriche (T4)", () => {
  const zeichner = lies("arena-engine/82-02-tdm-best-of-3-verdrahtung.js");
  const regie = lies("arena-engine/82-04-tdm-regie.js");
  const fn = zeichner.slice(zeichner.indexOf("function zeichneTdmZiele()"), zeichner.indexOf("function tdmLiveStand("));

  it("die Regie nennt Akteur und Ziel der gezeigten Aktion", () => {
    expect(regie).toMatch(/function tdmRegieAktionFiguren\(\)/);
    expect(regie).toMatch(/regieZ\.aktuell\.ereignisId/);
  });

  it("Zielstriche fragen die Aktion ab, nur im Respawn-Gefecht, und schneiden ferne Nebenstriche weg", () => {
    expect(fn).toMatch(/tdmReplay\.respawn&&typeof tdmRegieAktionFiguren==="function"/);
    expect(fn).toMatch(/aktion\.has\(iu\)\|\|aktion\.has\(it\)/);
    expect(fn).toMatch(/\(u\.reach\|\|78\)\+30\)continue/);
  });

  it("ohne Respawn bleibt der alte Strich (alpha 0.32)", () => {
    expect(fn).toMatch(/aktion\?0\.55:0\.32/);
  });

  it("der zusammengesetzte Motor enthält die Änderung", () => {
    expect(lies("public/mockups/battle-mode.engine.js")).toContain("function tdmRegieAktionFiguren()");
  });
});

describe("TDM-HUD flache Karten (T3)", () => {
  const hud = lies("app/foundation/battle-arena/ArenaHudErlebnis.tsx");
  const css = lies("app/foundation/battle-arena/arena-hud-kampf.css");

  it("flache Karten gelten auch mit Kampf-Daten", () => {
    expect(hud).toMatch(/const flach = seite\(x\.seite\)\.length >= 5;/);
    expect(hud).not.toMatch(/const flach = !k && /);
  });

  it("flache Kampf-Karten zeigen Bilanz und Puste, verstecken Balken und Support", () => {
    expect(css).toMatch(/\.sk\.flach \.na span\.kz/);
    expect(css).toMatch(/\.sk\.flach \.ib \.imb,\.oly-hud-erlebnis\.kampf \.sk\.flach \.ib \.sup\{display:none\}/);
  });
});
