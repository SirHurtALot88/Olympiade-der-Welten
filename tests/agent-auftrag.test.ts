import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { execFileSync, spawnSync } from "node:child_process";
import path from "node:path";
// @ts-expect-error reines ES-Modul ohne Typen
import * as baukasten from "../scripts/agent-auftrag.mjs";

// Auftrags-Baukasten (Chris, 12.12.): Bereich + Grundregeln + Steckbrief + Aufgabe.
const WURZEL = path.resolve(__dirname, "..");
const SKRIPT = path.join(WURZEL, "scripts", "agent-auftrag.mjs");

describe("Bereichs-Steckbriefe", () => {
  const liste: string[] = baukasten.bereiche();

  it("alle elf Bereiche sind da und im README-Index genannt", () => {
    expect(liste.length).toBe(11);
    const readme = readFileSync(path.join(WURZEL, "docs/bereiche/README.md"), "utf8");
    for (const b of liste) expect(readme).toContain(`\`${b}.md\``);
  });

  it("jeder Steckbrief hat die feste Gliederung und höchstens 60 Zeilen", () => {
    for (const b of liste) {
      const text = readFileSync(path.join(WURZEL, "docs/bereiche", `${b}.md`), "utf8");
      for (const h of ["## Ziel", "## Bibel-Leitplanken", "## Chris-Entscheidungen", "## Stand", "## Offene Aufgaben", "## Wichtige Dateien und Regeln", "## Was ein Agent hier NIE tun darf"]) {
        expect(text, `${b}: ${h}`).toContain(h);
      }
      expect(text.trimEnd().split("\n").length, b).toBeLessThanOrEqual(60);
    }
  });

  it("die Grundregeln liegen im Repo", () => {
    expect(existsSync(path.join(WURZEL, baukasten.GRUNDREGELN_DATEI))).toBe(true);
  });
});

describe("agent-auftrag", () => {
  it("Sonnet ohne Konzept: Bereich-Zeile, Grundregeln, Steckbrief, Aufgabe, kein Modell-Grund", () => {
    const t: string = baukasten.baueAuftrag({ bereich: "mehrspieler", aufgabe: "Messe die Rechenzeit." });
    expect(t.split("\n")[0]).toBe("Bereich: mehrspieler");
    expect(t).not.toContain("Lies zuerst docs/design/spiel-bibel.md");
    expect(t).not.toContain("Modell-Grund:");
    expect(t).toContain("## Grundregeln");
    expect(t).toContain("# Steckbrief: Mehrspieler");
    expect(t.trimEnd().endsWith("Messe die Rechenzeit.")).toBe(true);
  });

  it("--konzept setzt die Bibel-Zeile", () => {
    const t: string = baukasten.baueAuftrag({ bereich: "kern-kampf-kontakt", aufgabe: "Konzept.", konzept: true });
    expect(t).toContain("Lies zuerst docs/design/spiel-bibel.md");
  });

  it("Opus und Fable brauchen einen Grund, mit Grund erscheint die Zeile", () => {
    expect(() => baukasten.baueAuftrag({ bereich: "ki-gm", aufgabe: "x", modell: "opus" })).toThrow(/grund/i);
    expect(() => baukasten.baueAuftrag({ bereich: "ki-gm", aufgabe: "x", modell: "fable", grund: "  " })).toThrow(/grund/i);
    const t: string = baukasten.baueAuftrag({ bereich: "ki-gm", aufgabe: "x", modell: "fable", grund: "Konzept Schwierigkeitsgrade" });
    expect(t).toContain("Modell-Grund: Konzept Schwierigkeitsgrade");
  });

  it("unbekannter Bereich, fehlende Aufgabe und unbekanntes Modell sind Fehler", () => {
    expect(() => baukasten.baueAuftrag({ bereich: "gibtsnicht", aufgabe: "x" })).toThrow(/Unbekannter Bereich/);
    expect(() => baukasten.baueAuftrag({ bereich: "ki-gm", aufgabe: " " })).toThrow(/Aufgabe/);
    expect(() => baukasten.baueAuftrag({ bereich: "ki-gm", aufgabe: "x", modell: "gpt" })).toThrow(/Modell/);
  });

  it("Befehlszeile: gültiger Aufruf druckt, ungültiger endet mit Fehlercode", () => {
    const ok = execFileSync("node", [SKRIPT, "assets-pixellab", "Prüfe Porträts.", "--konzept"], { encoding: "utf8" });
    expect(ok).toContain("Bereich: assets-pixellab");
    expect(ok).toContain("Lies zuerst docs/design/spiel-bibel.md");
    const schlecht = spawnSync("node", [SKRIPT, "assets-pixellab", "x", "--modell", "opus"], { encoding: "utf8" });
    expect(schlecht.status).toBe(1);
    expect(schlecht.stderr).toContain("--grund");
  });
});
