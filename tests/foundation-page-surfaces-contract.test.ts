import fs from "node:fs/promises";

import { describe, expect, it } from "vitest";

import { readFoundationOrchestratorSource, readFoundationSurfaceSource } from "./foundation-orchestrator-source";

const root = process.cwd();

describe("foundation page surfaces contract", () => {
  it("routes player and team identity to full pages instead of global drawers", async () => {
    const foundationText = await readFoundationSurfaceSource(root);
    const routingText = await fs.readFile(`${root}/lib/foundation/foundation-view-routing.ts`, "utf8");

    expect(foundationText).toContain("openPlayerProfileById");
    expect(foundationText).toContain("openTeamProfileById");
    expect(foundationText).toContain("<SpielerprofilSeite");
    expect(foundationText).toContain("<TeamProfileClient");
    expect(foundationText).not.toMatch(/<PlayerDetailDrawer[\s/>]/);
    // Listen öffnen das Kurzprofil (Drawer) als eigene Komponente, nicht die alte globale Schublade.
    expect(foundationText).toContain("<SpielerKurzprofilHost")
    expect(foundationText).not.toMatch(/<TeamDetailDrawer[\s/>]/);
    expect(routingText).toContain('"playerProfile"');
    expect(routingText).toContain('"teamProfile"');
  });

});

describe("team profile ui contract", () => {
  it("exposes full-page team dossier with roster navigation to player profile", async () => {
    const [teamProfileText, profilText] = await Promise.all([
      fs.readFile(`${root}/app/foundation/team-profile/TeamProfileClient.tsx`, "utf8"),
      fs.readFile(`${root}/app/foundation/team-modern/TeamProfil.tsx`, "utf8"),
    ]);

    // Seit 29.11. ist das Team-Dossier `TeamProfil` (neuer Stil), vom Client mit demselben Kopf wie die Team-Seite gerendert.
    expect(teamProfileText).toContain("<TeamProfil");
    expect(teamProfileText).toContain("<TeamKopf");
    expect(profilText).toContain('data-testid="team-profil"');
    expect(profilText).toContain("onOpenSpieler");
    expect(profilText).toContain('data-testid="team-beziehungen"');
    expect(profilText).toContain('data-testid="team-vorstand"');
    expect(profilText).toContain('data-testid="team-historie"');
  });
});

describe("drawer-to-page layout contract", () => {
  it("uses full-width page styles for converted drawer surfaces", async () => {
    const cssText = await fs.readFile(`${root}/app/globals.css`, "utf8");

    // Die Spielerseite trägt ihre Maße jetzt im eigenen `spielerprofil.css` (`.spr`), nicht mehr als `.player-drawer-page`.
    expect(cssText).toContain("max-width: none");
    expect(cssText).toContain(".foundation-player-profile-panel.panel");
    expect(cssText).toContain(".foundation-team-profile-panel.panel");
    expect(cssText).toContain(".foundation-drilldown-page");
    expect(cssText).toContain(".team-drawer-lead-summary");
    expect(cssText).toContain(".team-drawer-relations-panel");
    expect(cssText).toContain(".team-drawer-objective-board");
    expect(cssText).toContain(".team-drawer-objective-row-main");
  });
});
