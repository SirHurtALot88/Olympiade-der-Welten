import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { spieltagNummer, spieltagText } from "@/lib/season/spieltag-kennung";

describe("Spieltags-Kennung", () => {
  it("liest die Zahl am Ende, in jeder Form", () => {
    expect(spieltagNummer("matchday-5")).toBe(5);
    expect(spieltagNummer("season-3-matchday-12")).toBe(12);
    expect(spieltagNummer("md-7")).toBe(7);
    expect(spieltagNummer("season-3-playoff-2-r1")).toBeNull();
    expect(spieltagNummer("preseason")).toBeNull();
    expect(spieltagNummer(null)).toBeNull();
    expect(spieltagText("season-3-matchday-12", "Spieltag")).toBe("Spieltag 12");
    expect(spieltagText("season-3-playoff-2-r1")).toBe("Playoff");
  });
});

/**
 * WÄCHTER (28.12.): niemand sonst liest die Spieltags-Nummer selbst aus der Kennung. Wer hier rot wird: `spieltagNummer` bzw.
 * `spieltagText` aus `lib/season/spieltag-kennung.ts` nehmen.
 */
const ORDNER = ["app", "components", "lib", "server.ts"];
const DIE_EINE_STELLE = "lib/season/spieltag-kennung.ts";
/** Ausnahmen mit Grund: nur Stellen, die die FORM einer Kennung prüfen oder etwas anderes als die Spieltags-Nummer lesen. */
const AUSNAHMEN: Record<string, string> = {
  "lib/marktwert/marktwert-spielstand.ts": "sucht `-md-N` und bewegt Marktwerte; eigener PR mit Stempel",
  "lib/ausruestung/ausruestung-verlauf.ts": "fischt die ganze Kennung aus alten Verlaufstexten, die Nummer liest dann `spieltagNummer`",
  "lib/season/season-discipline-schedule.ts": "erkennt die alte Saison-1-Form, liest keine Nummer",
  "lib/season/playoff-spielstand.ts": "liest die Duell-Nummer eines Playoffs, nicht den Spieltag",
};

const WORT = /(matchday|spieltag|UntilMatchday|AtMatchdayId|\bmd\b)/i;
const MUSTER = [
  // Regulärer Ausdruck mit Ziffern, der auf eine Kennung angewendet wird.
  /\\[dD][^\n]*\/[gimu]*\.(exec|test)\([^)\n]*(matchday|spieltag)/i,
  /(matchday|spieltag)[\w?.\[\]!]*(\s*\?\?\s*"")?\)?\??\.(match|replace)\(\s*\/[^\n]*(\\[dD]|matchday|\[0-9\])/i,
  /\/[^/\n]*(matchday|\bmd)-?[^/\n]*\\d[^/\n]*\//i,
];

function dateien(ziel: string): string[] {
  if (statSync(ziel).isFile()) return [ziel];
  return readdirSync(ziel, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? (e.name === "node_modules" ? [] : dateien(path.join(ziel, e.name))) : /\.(ts|tsx)$/.test(e.name) ? [path.join(ziel, e.name)] : [],
  );
}

const liestSelbst = (zeile: string) => WORT.test(zeile) && MUSTER.some((m) => m.test(zeile));

describe("Wächter: Spieltags-Nummer nur über die gemeinsame Funktion", () => {
  it("erkennt die bisherigen Schreibweisen", () => {
    for (const zeile of [
      'const t = matchdayId ? /(\\d+)/.exec(matchdayId) : null;',
      'const n = /(\\d+)$/.exec(matchdayId ?? "");',
      'const s = matchdayId.match(/(\\d+)\\s*$/)?.[1];',
      'const x = Number.parseInt(state.matchdayId.replace(/\\D+/g, ""), 10);',
      'const m = /-md-(\\d+)$/.exec(id ?? ""); // matchday',
      'label: matchdayId.replace(/^matchday-/, "ST "),',
    ]) {
      expect(liestSelbst(zeile), zeile).toBe(true);
    }
  });

  it("findet keine neue eigene Lesart", () => {
    const funde = ORDNER.flatMap(dateien)
      .filter((datei) => datei !== DIE_EINE_STELLE && !AUSNAHMEN[datei])
      .flatMap((datei) =>
        readFileSync(datei, "utf8")
          .split("\n")
          .flatMap((zeile, i) => (liestSelbst(zeile) ? [`${datei}:${i + 1} ${zeile.trim()}`] : [])),
      );
    expect(funde).toEqual([]);
  });
});
