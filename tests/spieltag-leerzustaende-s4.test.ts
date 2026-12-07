/**
 * S4 · disciplineStage-Redirect (Audit Spieltag A4). Der A5-Teil (Leerzustand der Alt-Ansicht `matchdayResult`) entfiel mit der Alt-Ansicht (07.12.).
 *
 * A4: der Standalone-View `disciplineStage` war seit dem Arena-Umbau (S3, PR #? —
 * die Bühne rendert seither im `matchdayArena`-View) eine leere Content-Fläche ohne
 * Text, ohne Hinweis, ohne Weg zurück — eine echte Sackgasse für alte Links/Lesezeichen.
 *

 * Die Stelle nutzt dasselbe geteilte Primitive `VeloPendingRanking` — kein neuer Leerzustands-Look.
 * Der Test hält die Struktur-Aussagen fest UND dass jede benutzte CSS-Klasse
 * wirklich in globals.css existiert (CSS fällt still durch).
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

const quelle = (pfad: string) => readFileSync(join(process.cwd(), pfad), "utf8");

const SHELL = quelle("app/foundation/FoundationShellRouterBody.tsx");
const KATALOG = quelle("components/foundation/velo-ui/index.ts");
const CSS = quelle("app/globals.css");

describe("A4: disciplineStage-Redirect statt leerer Fläche", () => {
  it("die Ansicht nutzt VeloPendingRanking statt still `null` zu rendern", () => {
    expect(SHELL).toContain('activeView === "disciplineStage"');
    const start = SHELL.indexOf('activeView === "disciplineStage"');
    const block = SHELL.slice(start, start + 1200);
    expect(block).toContain("<VeloPendingRanking");
    expect(block).toContain("Diese Ansicht ist umgezogen");
  });

  it("es gibt einen echten Weg zurück (CTA in die Arena, kein toter Link)", () => {
    const start = SHELL.indexOf('activeView === "disciplineStage"');
    const block = SHELL.slice(start, start + 1200);
    expect(block).toContain('setFoundationView("matchdayArena", setActiveView, { push: true })');
    expect(block).toContain("Zur Arena");
  });

  it("beide neu benutzten Klassen sind in globals.css definiert", () => {
    expect(SHELL).toContain("foundation-discipline-stage-redirect");
    expect(CSS).toMatch(/\.foundation-discipline-stage-redirect[\s.,:{[>)]/);
  });
});

describe("VeloPendingRanking bleibt eine geteilte Katalog-Komponente (S3 → S4)", () => {
  it("die Stelle importiert aus dem Katalog, keine eigene Nachbau-Komponente", () => {
    expect(SHELL).toContain('import { VeloPendingRanking } from "@/components/foundation/velo-ui"');
    expect(KATALOG).toContain("VeloPendingRanking");
  });
});
