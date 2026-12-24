/**
 * TEAM-SEITE (06.12.): Klassen-Kollisions-Waechter. Ursache der Chris-Meldung „Team › Verträge: Laufzeit-Zelle füllt die ganze
 * Tabellenhöhe“ (01.12.): die Laufzeit trug die Klasse `aus` („läuft aus“). Next.js bündelt alle CSS-Dateien global, und
 * `app/foundation/ausruestung/ausruestung-modern.css` hat eine Wurzelklasse `.aus` (display:flex, height: max(660px, 100dvh − 152px),
 * Rand, overflow:hidden; seit 24.12. heisst sie `.ausr-seite`). Sobald ein Vertrag ≤ 1 Saison Rest hatte, wurde die kleine Laufzeit-Marke zur Seitenschale aufgeblasen.
 *
 * Regel: Kein Klassenname in den Team-Komponenten darf einer Klasse entsprechen, die irgendwo ausserhalb von `team-modern/`
 * als blosse Einzelklasse (`.name { … }`, `.name:hover`, `.name,`) gestylt wird. Ausnahme: die gewollten Bausteine `bc` und `bc-*`.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

const WURZEL = process.cwd();
const TEAM_DIR = "app/foundation/team-modern";

function dateien(dir: string, endung: string, aus: string[] = []): string[] {
  for (const name of readdirSync(join(WURZEL, dir))) {
    if (name === "node_modules" || name === ".next") continue;
    const rel = `${dir}/${name}`;
    if (statSync(join(WURZEL, rel)).isDirectory()) dateien(rel, endung, aus);
    else if (name.endsWith(endung)) aus.push(rel);
  }
  return aus;
}

/** Klassen, die ausserhalb der Team-Seite als Einzelklasse (Selektor beginnt mit `.name`, ohne Vorfahren) gestylt werden. */
function fremdeEinzelklassen(): Map<string, string> {
  const karte = new Map<string, string>();
  const dateienCss = [...dateien("app", ".css"), ...dateien("components", ".css")].filter((f) => !f.startsWith(`${TEAM_DIR}/`));
  for (const datei of dateienCss) {
    const text = readFileSync(join(WURZEL, datei), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    for (const m of text.matchAll(/(?:^|[},;])\s*\.([A-Za-z][\w-]*)(?=\s*(?:[:.[]|,|\{))/g)) {
      if (!karte.has(m[1])) karte.set(m[1], datei);
    }
  }
  return karte;
}

function teamKlassen(): Set<string> {
  const klassen = new Set<string>();
  for (const datei of dateien(TEAM_DIR, ".tsx")) {
    const text = readFileSync(join(WURZEL, datei), "utf8");
    for (const m of text.matchAll(/className=(?:"([^"]*)"|\{`([^`]*)`\})/g)) {
      const roh = (m[1] ?? m[2] ?? "").replace(/\$\{[^}]*\}/g, " ");
      for (const c of roh.split(/\s+/)) if (/^[a-z][\w-]*$/.test(c)) klassen.add(c);
    }
    // Klassen, die in Ausdruecken wie `rest <= 1 ? " ist-aus" : ""` oder `i === 0 ? " w" : ""` stehen.
    for (const m of text.matchAll(/\?\s*"\s*([a-z][\w-]*)"\s*:/g)) klassen.add(m[1]);
    for (const m of text.matchAll(/\?\s*`\s*([a-z][\w-]*)`\s*:/g)) klassen.add(m[1]);
  }
  return klassen;
}

describe("Team-Seite: Klassennamen kollidieren nicht mit fremden Seiten-CSS", () => {
  it("keine Team-Klasse ist eine fremde Einzelklasse (ausser bc, bc-*)", () => {
    const fremd = fremdeEinzelklassen();
    const kollisionen = [...teamKlassen()]
      .filter((c) => c !== "bc" && !c.startsWith("bc-") && fremd.has(c))
      .map((c) => `${c} (gestylt in ${fremd.get(c)})`);
    expect(kollisionen).toEqual([]);
  });

  it("die alte Ursache ist weg: keine Seite stylt `.aus` oder `.ein` als blosse Wurzelklasse", () => {
    const fremd = fremdeEinzelklassen();
    expect(fremd.get("aus")).toBeUndefined();
    expect(fremd.get("ein")).toBeUndefined();
  });

  it("die Laufzeit-Marke heisst `ist-aus` und trägt kein blosses `aus`", () => {
    const tsx = readFileSync(join(WURZEL, `${TEAM_DIR}/TeamVertraege.tsx`), "utf8");
    expect(tsx).toContain('" ist-aus"');
    expect(tsx).not.toMatch(/rest <= 1 \? " aus"/);
    const css = readFileSync(join(WURZEL, `${TEAM_DIR}/team-ansichten.css`), "utf8");
    expect(css).toContain(".tsv-lz.ist-aus");
    expect(css).not.toMatch(/\.tsv-lz\.aus\b/);
  });
});
