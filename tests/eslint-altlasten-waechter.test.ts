/**
 * Wächter für die Lint-Regeln aus der CLAUDE.md (docs/regeln/lint-regeln.md).
 *
 * 1. Die Altlast-Liste (eslint-altlasten.mjs) darf nur SCHRUMPFEN. Die Konstanten unten sind die
 *    Zahlen vom 05.12.; wer Altlasten abbaut, senkt sie mit. Wer sie erhöht, hat die Regel umgangen.
 * 2. Schriftregel für CSS (Stylelint ist nicht installiert): keine eigene Schriftfamilie mit
 *    Georgia oder system-ui in app/** und components/** außer app/globals.css; Altlast wie oben.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import altlasten from "../eslint-altlasten.mjs";

const MAX_ALTLASTEN_DATEIEN: Record<string, number> = {
  "oly/spielregel-env": 3,
  "oly/kein-teams-null": 16,
  "oly/kein-user-local": 0,
  "oly/kein-online-4v4-vergleich": 4,
  "oly/kein-browser-dialog": 6,
  "oly/determinismus": 2,
};
const MAX_CSS_SCHRIFT_ALTLASTEN = 1;

const WURZEL = process.cwd();
const CSS_SCHRIFT_ALTLASTEN: string[] = ["components/foundation/broadcast/broadcast.css"];

function sammleCss(ordner: string): string[] {
  const treffer: string[] = [];
  for (const eintrag of readdirSync(ordner)) {
    const pfad = join(ordner, eintrag);
    if (eintrag === "node_modules" || eintrag.startsWith(".")) continue;
    if (statSync(pfad).isDirectory()) treffer.push(...sammleCss(pfad));
    else if (eintrag.endsWith(".css")) treffer.push(pfad);
  }
  return treffer;
}

describe("Lint-Altlasten wachsen nicht", () => {
  it("jede Regel hat höchstens die heutige Zahl an Ausnahme-Dateien", () => {
    const liste = altlasten as Record<string, string[]>;
    expect(Object.keys(liste).sort()).toEqual(Object.keys(MAX_ALTLASTEN_DATEIEN).sort());
    for (const [regel, max] of Object.entries(MAX_ALTLASTEN_DATEIEN)) {
      expect(liste[regel].length, `${regel}: Altlast-Liste gewachsen`).toBeLessThanOrEqual(max);
    }
  });

  it("jede Altlast-Datei gibt es noch (sonst Eintrag streichen)", () => {
    const liste = altlasten as Record<string, string[]>;
    for (const dateien of Object.values(liste)) {
      for (const datei of dateien) {
        expect(() => statSync(join(WURZEL, datei)), datei).not.toThrow();
      }
    }
  });
});

describe("Schriftregel CSS: kein Georgia / system-ui als eigene Schriftfamilie", () => {
  const verstoesse = [...sammleCss(join(WURZEL, "app")), ...sammleCss(join(WURZEL, "components"))]
    .map((pfad) => pfad.slice(WURZEL.length + 1))
    .filter((pfad) => pfad !== "app/globals.css")
    .filter((pfad) => {
      const text = readFileSync(join(WURZEL, pfad), "utf8");
      // Erlaubt: Token mit Rückfall, z. B. font-family: var(--schrift-haus, Georgia, serif).
      return [...text.matchAll(/font-family\s*:\s*([^;}]+)/gi)].some(
        ([, wert]) => /georgia|system-ui/i.test(wert) && !/^\s*var\(--/.test(wert),
      );
    })
    .sort();

  it("nur die bekannten Altlasten verstoßen", () => {
    expect(verstoesse.filter((d) => !CSS_SCHRIFT_ALTLASTEN.includes(d))).toEqual([]);
  });

  it("die Altlast-Liste wächst nicht und enthält nur echte Verstöße", () => {
    expect(CSS_SCHRIFT_ALTLASTEN.length).toBeLessThanOrEqual(MAX_CSS_SCHRIFT_ALTLASTEN);
    expect(CSS_SCHRIFT_ALTLASTEN.filter((d) => !verstoesse.includes(d))).toEqual([]);
  });
});

// Signatur für den Pflicht-Check-Auswahl-Skript (scripts/fahre-quelltext-waechter.ts):
void readFileSync(join(process.cwd(), "eslint-altlasten.mjs"), "utf8");
