/**
 * AUSRUESTEN-SEITE (06.12.): Klassen-Praefix-Waechter (Muster `team-seite-klassen-kollision.test.ts`). Next.js buendelt alle CSS-Dateien global;
 * ein blosser Klassenname wie `.aus` (bis 24.12. Wurzelklasse der Ausruestungsseite) oder `.slot`/`.tz` bricht fremde Seiten. Darum tragen alle
 * Klassen der neuen Ausruesten-Ansicht das Praefix `ausr2-`, die geteilten Bausteine stehen nur unter `.rr` (ruhm-truhen.css).
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

const lies = (rel: string) => readFileSync(join(process.cwd(), rel), "utf8");

/** Bausteine, die `ruhm-truhen.css` schon unter `.rr` liefert (Seite, Kopf, Knopf, Marke ...). */
const GETEILT = new Set(["bc-hero", "elm", "rr", "rr-work", "ausruesten", "pan", "pk", "kb", "kf", "hin", "sp", "btn", "klein", "ja", "weg", "marke", "seg", "gk", "t", "plus", "minus", "null", "m"]);

function klassenImCss(css: string): string[] {
  const ohneKommentar = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const selektoren = [...ohneKommentar.matchAll(/(?:^|\})\s*([^{}@]+)\{/g)].map((m) => m[1]);
  return selektoren.flatMap((s) => [...s.matchAll(/\.([A-Za-z][\w-]*)/g)].map((m) => m[1]));
}

describe("Ausruesten-Ansicht: Klassen-Praefix", () => {
  it("jede Klasse im CSS ist `ausr2-*`, ein geteilter Baustein unter .rr oder der Hero-Kopf `.bc-hero`", () => {
    const css = lies("app/foundation/ausruestung/ausruesten-ansicht.css");
    const fremd = klassenImCss(css).filter((c) => !c.startsWith("ausr2-") && !GETEILT.has(c));
    expect([...new Set(fremd)]).toEqual([]);
  });

  it("kein Selektor beginnt mit einer blossen Einzelklasse (alles steht unter .rr, .bc-hero bzw. .elm)", () => {
    const css = lies("app/foundation/ausruestung/ausruesten-ansicht.css").replace(/\/\*[\s\S]*?\*\//g, "");
    const selektoren = [...css.matchAll(/(?:^|\})\s*([^{}@]+)\{/g)].flatMap((m) => m[1].split(","));
    const blank = selektoren.map((s) => s.trim()).filter((s) => s && !s.startsWith(".rr") && !s.startsWith(".bc-hero ") && !s.startsWith(".elm "));
    expect(blank).toEqual([]);
  });

  it("jede Klasse in den Komponenten ist `ausr2-*` oder ein geteilter Baustein", () => {
    for (const datei of ["app/foundation/ausruestung/AusruestenAnsicht.tsx", "app/foundation/ausruestung/TeilIcon.tsx"]) {
      const text = lies(datei);
      const klassen = new Set<string>();
      for (const m of text.matchAll(/className=(?:"([^"]*)"|\{`([^`]*)`\})/g)) {
        const roh = (m[1] ?? m[2] ?? "").replace(/\$\{[^}]*\}/g, " ");
        for (const c of roh.split(/\s+/)) if (/^[a-z][\w-]*$/.test(c)) klassen.add(c);
      }
      const falsch = [...klassen].filter((c) => !c.startsWith("ausr2-") && !GETEILT.has(c) && !["plus", "minus", "null"].includes(c));
      expect(falsch, datei).toEqual([]);
    }
  });

  it("die alte Skizze (Ausblick, Reiter Lager) ist weg", () => {
    const modern = lies("app/foundation/ausruestung/AusruestungModern.tsx");
    expect(modern).not.toContain("AusblickAusruesten");
    expect(modern).not.toContain('"lager"}');
    const ruhm = lies("app/foundation/ausruestung/ruhm-truhen.css");
    expect(ruhm).not.toMatch(/\.rr \.puppe|\.rr \.slot|\.rr \.sz\b|rr-work\.phase2/);
  });
});
