import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Chris, 16.12.: nur zwei Schriften, RaniraSeason (--schrift-haus) und Barlow Condensed (--schrift-zahl).
// Die vielen Seiten-Namen (--haus, --zahl, --bc-haus, --fb-zahl ...) sind nur noch Aliase auf diese beiden Tokens.
const WURZEL = process.cwd();

function cssDateien(ordner: string, aus: string[] = []): string[] {
  for (const name of readdirSync(join(WURZEL, ordner))) {
    const rel = `${ordner}/${name}`;
    if (statSync(join(WURZEL, rel)).isDirectory()) cssDateien(rel, aus);
    else if (name.endsWith(".css")) aus.push(rel);
  }
  return aus;
}

describe("Schrift: zwei Tokens, alles andere Alias", () => {
  it("globals.css legt die beiden Tokens fest", () => {
    const g = readFileSync(join(WURZEL, "app/globals.css"), "utf8");
    expect(g).toMatch(/--schrift-haus:\s*"RaniraSeason"/);
    expect(g).toMatch(/--schrift-zahl:\s*"Barlow Condensed"/);
  });

  it("keine Seiten-CSS legt unter einem eigenen Namen (…haus/…zahl) eine Schriftliste fest", () => {
    const funde: string[] = [];
    for (const datei of [...cssDateien("app"), ...cssDateien("components")]) {
      if (datei === "app/globals.css") continue;
      const quelle = readFileSync(join(WURZEL, datei), "utf8");
      for (const m of quelle.matchAll(/(--[a-z0-9-]*(?:haus|zahl))\s*:\s*([^;{}]*);/g)) {
        if (/RaniraSeason|Barlow Condensed|Georgia|Arial|sans-serif|serif/.test(m[2]!)) funde.push(`${datei}: ${m[1]}`);
      }
    }
    expect(funde).toEqual([]);
  });
});

describe("Schrift: keine direkt hingeschriebene Schriftfamilie (außer @font-face und Arena-Canvas)", () => {
  it("jede font-family/font-Angabe liest ein Token, inherit oder Mono-frei", () => {
    const funde: string[] = [];
    for (const datei of [...cssDateien("app"), ...cssDateien("components")]) {
      const quelle = readFileSync(join(WURZEL, datei), "utf8").replace(/@font-face\s*\{[^}]*\}/g, "").replace(/\/\*[\s\S]*?\*\//g, "");
      for (const m of quelle.matchAll(/(?<![-a-z])(font-family|font)\s*:\s*([^;}{]*)/g)) {
        const wert = m[2]!;
        if (/"RaniraSeason"|"Barlow Condensed"|"Barlow"|ui-monospace|system-ui|Segoe UI|Georgia|Helvetica|Arial/.test(wert.replace(/var\(--schrift-(?:haus|zahl)[^)]*\)/g, ""))) {
          funde.push(`${datei}: ${m[1]}: ${wert.trim().slice(0, 80)}`);
        }
      }
    }
    expect(funde).toEqual([]);
  });
});
