import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

/**
 * T7 (20.12.): Im Test ohne Spieltag (keine Live-Tabelle) zeigt die rechte Tafel des Endbilds das Spiel statt einer leeren Tabelle;
 * mit Spieltag bleibt die Tafel "Fuer den Spieltag" unveraendert.
 */
const quelle = readFileSync(join(process.cwd(), "app/foundation/battle-arena/ArenaSpielende.tsx"), "utf8");
const css = readFileSync(join(process.cwd(), "app/foundation/battle-arena/arena-spielende.css"), "utf8");

describe("Spielende ohne Spieltag (T7)", () => {
  it("ohne Live-Tabelle kommt TafelDiesesSpiel, mit Live-Tabelle TafelSpieltag", () => {
    expect(quelle).toMatch(/p\.liveTabelle\.length === 0 \? <TafelDiesesSpiel p=\{p\} stern=\{stern\?\.key \?\? null\} \/> : <TafelSpieltag p=\{p\} \/>/);
  });
  it("die Tafel nennt Endstand, Dauer, Spieler des Spiels und beste Leistungen, ohne Tabelle", () => {
    const teil = /function TafelDiesesSpiel[\s\S]*?\n}\n/.exec(quelle)![0];
    for (const t of ["Endstand", "Dauer", "Spieler des Spiels", "Beste Leistungen", "Testspiel"]) expect(teil).toContain(t);
    expect(teil).not.toContain("arena-spielende-tabelle");
    expect(teil).toContain('data-testid="arena-spielende-beste"');
  });
  it("die Tafel hat Stil (Liste, Zeile, Seitenfarbe)", () => {
    for (const k of [".dsp-liste", ".dsp-zeile", ".dsp-zeile.s0", ".dsp-zeile.s1"]) expect(css).toContain(k);
  });
});
