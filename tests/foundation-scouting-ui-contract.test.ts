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

  /**
   * DIE ZUSICHERUNG HIESS FRUEHER „compact lineup portrait cards" und suchte
   * `FoundationPlayerPortraitCard`, `density="compact"` und
   * `legacy-matchday-player-card` in LegacyLineupLabClient.tsx.
   *
   * Der Spielerpool sieht heute anders aus, und zwar mit Absicht: gerendert wird
   * `LineupNewLook.tsx`, und dort steht statt eines Karten-Rasters ein 22px-Avatar am
   * Namen (Portrait, sonst Initialen) plus eine Hover-Vorschau. Die Vorschau reicht
   * dieselbe geteilte Portraitkarte durch — `FoundationPlayerPortraitPreview` rendert
   * intern `FoundationPlayerPortraitCard`. Es ist also nicht die Karte verschwunden,
   * sondern das Raster; die Karte kommt jetzt beim Hovern.
   *
   * `legacy-matchday-player-card` gibt es nur noch als CSS-Regel ohne Benutzer —
   * vermerkt in docs/ROTE_TESTS_TRIAGE.md.
   *
   * Was hier bleibt, ist die Zusage, die dem Spieler etwas verspricht: im Pool ist ein
   * GESICHT zu sehen, mit Rueckfall auf Initialen, wenn kein Bild da ist, und die
   * Vorschau erfindet keine eigene Kartendarstellung, sondern nimmt die geteilte.
   */
  it("der Einsatzlisten-Pool zeigt Portraits mit Initialen-Rueckfall und teilt sich die Portraitkarte", async () => {
    const [poolText, previewText] = await Promise.all([
      fs.readFile(path.join(root, "app/foundation/legacy-lineup-lab/LineupNewLook.tsx"), "utf8"),
      fs.readFile(
        path.join(root, "components/foundation/player-portrait-card/FoundationPlayerPortraitPreview.tsx"),
        "utf8",
      ),
    ]);

    // Portrait am Spieler, Initialen als Rueckfall — ohne den Rueckfall bleibt bei
    // fehlendem Bild ein leerer Kreis stehen.
    expect(poolText).toContain("getPlayerPortraitInitials");
    expect(poolText).toContain("portraitUrl");
    // Die Hover-Vorschau ist die GETEILTE, keine zweite Bauart daneben.
    expect(poolText).toContain("FoundationPlayerPortraitPreview");
    expect(previewText).toContain("FoundationPlayerPortraitCard");
    expect(previewText).toContain("density");
  });

});
