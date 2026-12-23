/**
 * Fehlende Tabellen-Spalten (14.12., Sichtung offene Punkte, Meldungen M28/M39/M41/M63):
 * Saisonstand mit Spalte „Verl." und Disziplin-Platz in der Matrix, Spielerprofil mit All-Time-PP je Disziplin,
 * Team-Historie mit Spalte „Verl." — nur Anzeige, am Quelltext abgesichert (kein jsdom in dieser Suite).
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const lies = (pfad: string) => readFileSync(join(process.cwd(), pfad), "utf8");
const SAISONSTAND = lies("app/foundation/season-v2/SeasonStandingsModern.tsx");
const SAISONSTAND_CSS = lies("app/foundation/season-v2/saisonstand-modern.css");
const TABELLE = lies("app/foundation/season-v2/saisonstand/Tabelle.tsx");
const DISZI_TABELLE = lies("app/foundation/spielerprofil/disziplinen/DisziplinTabelle.tsx");
const DISZI_HOVER = lies("app/foundation/spielerprofil/disziplinen/hover.tsx");
const DISZI_MODELL = lies("lib/foundation/spielerprofil-disziplinen-modell.ts");
const HISTORIE = lies("components/foundation/historie/HistorieTeamHistorie.tsx");

describe("Saisonstand modern: Spalte Verl. und Platz je Disziplin", () => {
  it("Verl. kommt aus der Zeile (`injuries`), ist sortierbar, weniger ist besser, nicht gezählt bleibt hinten", () => {
    expect(TABELLE).toMatch(/k: "verl", gruppe: "Kader", kopf: "Verl\."/);
    expect(TABELLE).toContain("aufsteigend: true, titel: \"Verletzungen\"");
    expect(TABELLE).toContain("wert: (t: Team) => t.zeile.injuries ?? null");
    expect(TABELLE).not.toMatch(/countTeamSeasonInjuries/);
  });
  it("Hover und Kopf nennen Saison-Verletzungen (nicht Verletzte im Kader), 0 steht als Strich", () => {
    expect(TABELLE).toContain("Verletzungen in dieser Saison.");
    expect(TABELLE).not.toContain("Verletzte im Kader");
    expect(TABELLE).toContain('t.zeile.injuries ? t.zeile.injuries : <span className="bl-m0">–</span>');
  });
  it("die Matrix zeigt den Platz je Disziplin als Zahl (nicht nur als Farbe), im Duell- wie im Alt-Modus", () => {
    expect(SAISONSTAND).toMatch(/matrixRaenge/);
    expect(SAISONSTAND.match(/ssm-zelle__rang/g)?.length).toBeGreaterThanOrEqual(2);
    expect(SAISONSTAND_CSS).toContain(".ssm-zelle__rang");
  });
});

describe("Spielerprofil, Tab Disziplinen: All-Time", () => {
  it("die Laufbahn-Spalten kommen aus All-Time-Daten der Disziplin, auch bei fremden Spielern (Ergebnisse sind öffentlich)", () => {
    expect(DISZI_MODELL).toMatch(/zeile\.allTimePoints\b/);
    expect(DISZI_MODELL).toMatch(/zeile\.allTimePointsRank/);
    expect(DISZI_MODELL).toContain("laufbahn: laufbahnZeile(zeile)");
  });
  it("der Hover der Laufbahn-PP nennt All-Time-PP und Rang", () => {
    expect(DISZI_TABELLE).toContain("tipLaufbahn(ktx, d)");
    expect(DISZI_TABELLE).toContain("spielerprofil-diszi-alltime");
    expect(DISZI_HOVER).toContain("All-Time Player Points");
    expect(DISZI_HOVER).toContain("All-Time-Rang");
  });
});

describe("Team-Historie: Spalte Verl.", () => {
  it("zählt wie der Saisonstand (`countTeamSeasonInjuries`), ist sortierbar, weniger zuerst", () => {
    expect(HISTORIE).toMatch(/countTeamSeasonInjuries\(gameState, z\.teamId, s\.seasonId\)/);
    expect(HISTORIE).toMatch(/\{ text: "Verl\.", \.\.\.kopfTeam\("verletzungen"\) \}/);
    expect(HISTORIE).toMatch(/ab: key === "verletzungen"/);
  });
  it("Spaltenraster und Kopfzeile haben gleich viele Spalten (15)", () => {
    const raster = HISTORIE.match(/const teamCols = `([^`]+)`/)?.[1] ?? "";
    const spalten = raster.replace("${spalteSaison}", "X").trim().split(/\s+/).length;
    const kopf = HISTORIE.slice(HISTORIE.indexOf("raster={teamCols}"), HISTORIE.indexOf("{teamSortiert.length === 0"));
    expect(spalten).toBe(15);
    expect((kopf.match(/\{ text: /g) ?? []).length).toBe(15);
  });
});
