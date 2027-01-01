import fs from "node:fs/promises";
import path from "node:path";

import { describe, expect, it } from "vitest";

const root = process.cwd();
// Scouting im neuen Stil (29.11.): EINE Komponente (Übersicht und Report), CSS daneben. Die alten Dateien (ScoutingCenterV2NewLook, ScoutingPriorityQueue,
// ScoutingReportPanel) sind weg; die Absichten dieser Zusicherungen stehen jetzt hier.
const scoutingPath = path.join(root, "app/foundation/scouting-modern/ScoutingModern.tsx");
const scoutingCssPath = path.join(root, "app/foundation/scouting-modern/scouting-modern.css");
const legacyLineupPath = path.join(root, "app/foundation/legacy-lineup-lab/LegacyLineupLabClient.tsx");

describe("foundation scouting and workflow portrait ui contract", () => {
  it("renders the scouting priority queue and report with portraits and scouting context stats", async () => {
    const [scoutingText, cssText] = await Promise.all([fs.readFile(scoutingPath, "utf8"), fs.readFile(scoutingCssPath, "utf8")]);

    // Wunschliste: Portrait, Fokus, Fertig-Status; Report: Portrait, CA/PO, gestufte Top-6-Wirkung, Disziplinen.
    expect(scoutingText).toContain('data-testid="scouting-queue"');
    expect(scoutingText).toContain("getPlayerPortraitBrowserUrl");
    expect(scoutingText).toContain("isFocusTarget");
    expect(scoutingText).toContain("isFullyScouted");
    expect(scoutingText).toContain("caDisplay");
    expect(scoutingText).toContain("poDisplay");
    expect(scoutingText).toContain("formatScoutedImpactDelta");
    expect(scoutingText).toContain('data-testid="scouting-report-disciplines"');
    expect(cssText).toContain(".scm-wz");
    expect(cssText).toContain(".scm-pan-bericht");
    expect(cssText).toContain(".scm-kopf3");
  });

});
