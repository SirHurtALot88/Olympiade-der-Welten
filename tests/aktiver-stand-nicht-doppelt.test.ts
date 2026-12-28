import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

/**
 * `bootstrapSingleplayerSave()` laedt den aktiven Spielstand ganz. Steht es VOR `getSaveById(saveId)`, liegen zwei ganze Staende im
 * Speicher, sobald der verlangte nicht der aktive ist. Darum nur als letzter Rueckfall (`getSaveById(..) ?? getActiveSave() ?? bootstrap..`).
 */
function quelltexte(ordner: string): string[] {
  return readdirSync(ordner, { withFileTypes: true }).flatMap((eintrag) => {
    const pfad = path.join(ordner, eintrag.name);
    return eintrag.isDirectory() ? quelltexte(pfad) : /\.tsx?$/.test(eintrag.name) ? [pfad] : [];
  });
}

describe("aktiver Spielstand wird nicht auf Vorrat geladen", () => {
  it("niemand merkt sich das Ergebnis von bootstrapSingleplayerSave() vor der Suche nach dem verlangten Stand", () => {
    const funde = [...quelltexte("lib"), ...quelltexte("app")].filter((datei) =>
      /(const|let)\s+\w+\s*=\s*persistence\.bootstrapSingleplayerSave\(\);[\s\S]{0,200}getSaveById\(/.test(readFileSync(datei, "utf8")),
    );
    expect(funde).toEqual([]);
  });
});
