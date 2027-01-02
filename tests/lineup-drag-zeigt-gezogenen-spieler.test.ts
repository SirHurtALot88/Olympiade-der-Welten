import fs from "node:fs/promises";
import path from "node:path";

import { describe, expect, it } from "vitest";

/**
 * GEMELDET VON CHRIS: „wenn ich einen spieler in der einsatzliste per drag and drop irgendwo rein
 * ziehen will, müsste während des drags seine stats pro slot kommen, aktuell wird immernoch nur der
 * beste spieler angezeigt."
 *
 * BEFUND: die Slot-Karten zeigten unverändert ihren „Best Fit" — den Vorschlag der Liste, nicht den
 * Spieler in der Hand. Wer jemanden über das Feld zog, las überall die Zahlen eines ANDEREN.
 *
 * Die Zahlen lagen bereits vor: `buildPlayerBestSlotSummaryByActivePlayerId` rechnet jeden Spieler
 * gegen JEDEN Slot und trägt die volle Rangliste, nicht nur die Spitze. Diese Datei hält fest, dass
 * die Ansicht sie während des Drags auch benutzt — und dass am Modell die Voraussetzung dafür
 * bestehen bleibt (volle Liste, mit Delta).
 */

const root = process.cwd();

async function lies(relativerPfad: string) {
  return fs.readFile(path.join(root, relativerPfad), "utf8");
}

describe("Einsatzliste · während des Drags zählt der gezogene Spieler", () => {

  it("laesst den Slot unter der Zeile weiter annehmen", async () => {
    // `pointer-events: none`: die Zeile ist kein Knopf. Ohne sie schluckte sie das dragover des
    // Slots darunter — die Ablage haette ausgerechnet an ihrem eigenen Hinweis nicht mehr
    // funktioniert.
    const css = await lies("app/globals.css");
    expect(css).toMatch(/\.nl-lineup-dragfit \{[\s\S]{0,120}pointer-events: none;/);
  });

  it("haelt am Modell die volle Slot-Liste mit Delta", async () => {
    // Die Voraussetzung fuer die Nachschlage-Loesung: kein `.slice(...)` auf die Spitze, und ein
    // `projectedDelta` je Slot. Faellt eines davon weg, zeigt die Drag-Zeile Luecken.
    const model = await lies("lib/lineups/lineup-candidate-model.ts");
    const start = model.indexOf("export function buildPlayerBestSlotSummaryByActivePlayerId");
    const ende = model.indexOf("export function buildActiveSlotCandidateByActivePlayerId");
    expect(start).toBeGreaterThan(-1);
    const abschnitt = model.slice(start, ende);
    expect(abschnitt).toContain("projectedDelta");
    expect(abschnitt).not.toMatch(/\.slice\(0,\s*\d+\)/);
  });
});
