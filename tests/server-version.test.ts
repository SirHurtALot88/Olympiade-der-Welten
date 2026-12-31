/** Nur übernehmen, was man auch gesehen hat (`lib/foundation/server-version.ts`) und der Transfer-Wächter am ganzen Speichern. */
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { browserStandFehltTransfer } from "@/lib/draft/liga-draft-veralteter-stand";
import { setzeStandSchutz, uebernimmServerVersion, versionFuerWartendesSpeichern } from "@/lib/foundation/server-version";

describe("uebernimmServerVersion", () => {
  it("übernimmt den eigenen Schritt", () => {
    expect(uebernimmServerVersion(7, 8)).toBe(8);
    expect(uebernimmServerVersion(7, 9, 7)).toBe(9);
  });

  it("bleibt alt, wenn dazwischen jemand anders geschrieben hat", () => {
    expect(uebernimmServerVersion(7, 9)).toBe(7);
    expect(uebernimmServerVersion(7, 9, 8)).toBe(7);
  });

  it("Notschalter: jede neuere Nummer gilt wieder", () => {
    setzeStandSchutz(false);
    expect(uebernimmServerVersion(7, 9, 8)).toBe(9);
    setzeStandSchutz(true);
  });

  it("geht nie zurück", () => {
    expect(uebernimmServerVersion(9, 8, 7)).toBe(9);
    expect(uebernimmServerVersion(9, null)).toBe(9);
  });
});

describe("versionFuerWartendesSpeichern", () => {
  it("hebt ein wartendes Speichern auf die eigene bestätigte Version", () => {
    expect(versionFuerWartendesSpeichern({ stand: 5, bestaetigt: 6, geladen: 5 })).toBe(6);
  });

  it("hebt nie einen Stand von vor dem letzten Laden", () => {
    expect(versionFuerWartendesSpeichern({ stand: 5, bestaetigt: 9, geladen: 9 })).toBe(5);
  });
});

describe("browserStandFehltTransfer", () => {
  const stand = (saison: string, ids: string[]) => ({ season: { id: saison }, transferHistory: ids.map((id) => ({ id })) }) as unknown as GameState;

  it("sperrt nicht, wenn der Browser alles kennt (oder mehr)", () => {
    expect(browserStandFehltTransfer(stand("s1", ["a"]), stand("s1", ["a"]))).toBe(false);
    expect(browserStandFehltTransfer(stand("s1", ["a", "b"]), stand("s1", ["a"]))).toBe(false);
  });

  it("sperrt, wenn ein Wechsel oder ein Saisonwechsel fehlt", () => {
    expect(browserStandFehltTransfer(stand("s1", ["a"]), stand("s1", ["a", "b"]))).toBe(true);
    expect(browserStandFehltTransfer(stand("s1", []), stand("s2", []))).toBe(true);
  });
});

describe("kein Browser-Code übernimmt eine Server-Version blind", () => {
  const dateien = (ordner: string): string[] =>
    readdirSync(ordner).flatMap((name) => {
      const pfad = path.join(ordner, name);
      return statSync(pfad).isDirectory() ? dateien(pfad) : /\.tsx?$/.test(name) ? [pfad] : [];
    });

  it("saveVersion aus einer Antwort läuft immer über uebernimmServerVersion", () => {
    const blind = ["lib/foundation", "components", "app/foundation"]
      .flatMap(dateien)
      .flatMap((datei) =>
        readFileSync(datei, "utf8")
          .split("\n")
          .flatMap((zeile, i) => (/saveVersion: (payload|antwort|data)\.(save\??\.)?saveVersion\s*(\?\?[^,}]*)?[,}]/.test(zeile) && !/LegacyLineupLabClient|teil-speichern-client/.test(datei) ? [`${datei}:${i + 1}`] : [])),
      );
    expect(blind).toEqual([]);
  });
});
