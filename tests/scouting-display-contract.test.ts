import fs from "node:fs/promises";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { buildScoutedDisciplineTiers } from "@/lib/market/transfermarkt-scouting";
import { buildProjectedClassPreview } from "@/lib/foundation/projected-class-preview";

const root = process.cwd();

describe("scouting display contract", () => {
  it("renders VeloScoutMetric in scouting report and keeps recommendations tab", async () => {
    const [scoutingText, metricText, managerOfficeText] = await Promise.all([
      // Scouting im neuen Stil (29.11.): eine Komponente, Report und Übersicht darin; die Empfehlungen sind in die Übersicht gefaltet (Wunschliste + Kurzprofil).
      fs.readFile(path.join(root, "app/foundation/scouting-modern/ScoutingModern.tsx"), "utf8"),
      fs.readFile(path.join(root, "components/foundation/velo-ui/VeloScoutMetric.tsx"), "utf8"),
      fs.readFile(path.join(root, "app/foundation/home-v2/ManagerOfficeClient.tsx"), "utf8"),
    ]);

    expect(scoutingText).toContain('data-testid="scouting-kurzprofil"');
    /**
     * HIER STAND `toContain("FoundationSubNav")` — die Zusicherung ist UMGEDREHT, weil
     * die Entscheidung umgedreht wurde: die Unternavigation liegt seit dem Neuen Look
     * EINMAL in der Shell (FoundationShellRouterBody.tsx) und nicht mehr je Panel.
     *
     * Das ist keine Vermutung aus dem Ist-Zustand: drei weitere Zusicherungen fordern
     * genau diese Abwesenheit bereits ein — tests/facilities-v2-ui-contract.test.ts:23,
     * tests/foundation-v2-only-ui-contract.test.ts:35 und
     * tests/saisonstand-kopf-tabelle-s5.test.ts:118 („kein FoundationSubNav mit
     * Datenansicht/Manager mehr"). Diese Datei war die einzige, die noch das Gegenteil
     * verlangte. Zwei Navigationsebenen fuer dieselbe Frage waren genau der Befund, der
     * am Saisonstand zur toten Umschaltebene gefuehrt hat.
     */
    expect(scoutingText).not.toContain("FoundationSubNav");
    expect(scoutingText).not.toContain("scouting-top-disciplines");
    // Disziplin-Eignungen kommen schon gestuft (Scouting-Nebel) aus dem Report; die Seite rechnet nichts nach.
    expect(scoutingText).toContain("displayedScore");
    expect(scoutingText).toContain('data-testid="scouting-report-disciplines"');
    expect(managerOfficeText).toContain("VeloStatOrbitRow");
    expect(metricText).toContain('data-testid="velo-scout-metric"');
  });

  it("renders the scouting priority queue as a drag-and-drop reorderable wishlist", async () => {
    // Die Reihenfolge der Wunschliste ist ihre Prioritaet; geaendert wird sie jetzt mit den Pfeilen je Zeile (statt Ziehen), gleicher Schreibweg.
    const scoutingText = await fs.readFile(path.join(root, "app/foundation/scouting-modern/ScoutingModern.tsx"), "utf8");
    expect(scoutingText).toContain('data-testid="scouting-wunschliste"');
    expect(scoutingText).toContain('data-testid="scouting-queue"');
    expect(scoutingText).toContain("Scouting Report");
    expect(scoutingText).toContain("onReorderQueue");
    expect(scoutingText).toContain("onRemoveFromQueue");
    // Sortiert wird nach der SICHTBAREN Stufe, Umordnen nur in der Prioritaets-Sortierung.
    expect(scoutingText).toContain("umordnen");
  });

  it("shows fog-of-war gated top-6 impact, POW/SPE/MEN/SOC and traits in the scouting report panel", async () => {
    const reportText = await fs.readFile(path.join(root, "app/foundation/scouting-modern/ScoutingModern.tsx"), "utf8");
    expect(reportText).toContain("showAxisOrbit");
    expect(reportText).toContain("axisOrbitStats");
    expect(reportText).toContain("caDisplay");
    expect(reportText).toContain("poDisplay");
    expect(reportText).toContain("formatScoutedImpactDelta");
    expect(reportText).toContain('data-testid="scouting-report-panel"');
    expect(reportText).toContain('data-testid="scouting-report-top6-impact"');
    expect(reportText).toContain("impactIsExact");
    expect(reportText).toContain("disciplineImpact");
    expect(reportText).toContain("traits.visiblePositive");
  });

  it("scouting-modern-types extends watch target with CA/PO star fields", async () => {
    const typesText = await fs.readFile(
      path.join(root, "app/foundation/scouting-modern/scouting-modern-types.ts"),
      "utf8",
    );
    expect(typesText).toContain("pow?");
    expect(typesText).toContain("caOverall?");
    expect(typesText).toContain("poDisplay?");
    expect(typesText).toContain("potentialScore?");
    expect(typesText).toContain("potentialBand?");
  });

  it("keeps scouting noise wide enough at low levels", () => {
    const tiers = buildScoutedDisciplineTiers({
      saveId: "test-save",
      playerId: "player-noise-test",
      scoutingLevel: 1,
      disciplines: [{ disciplineId: "pow", disciplineName: "POW", score: 75 }],
      topN: 3,
    });

    const entry = tiers[0];
    expect(entry).toBeTruthy();
    if (!entry) return;
    expect(Math.abs(entry.displayedScore - 75)).toBeGreaterThan(3);
  });

  it("projects top classes without mutating current class mid-season preview", () => {
    const preview = buildProjectedClassPreview(
      {
        power: 80,
        health: 70,
        stamina: 72,
        intelligence: 65,
        awareness: 66,
        determination: 68,
        speed: 74,
        dexterity: 70,
        charisma: 60,
        will: 62,
        spirit: 58,
        torment: 78,
      },
      "Berserker",
    );

    expect(preview.currentClassName).toBe("Berserker");
    expect(preview.projectedTop3.length).toBe(3);
  });
});
