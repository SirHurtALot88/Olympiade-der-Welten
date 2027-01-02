import { readFile } from "node:fs/promises";
import path from "node:path";
import fs from "node:fs/promises";

import { describe, expect, it } from "vitest";

import { readFoundationOrchestratorSource, readFoundationSurfaceSource } from "./foundation-orchestrator-source";

const root = process.cwd();

describe("foundation v2-only ui contract", () => {
  it("uses shell subnav for home and season without duplicate player profile tabs", async () => {
    const foundationText = await readFoundationOrchestratorSource(root);
    const playerProfileText = await fs.readFile(`${root}/app/foundation/spielerprofil/SpielerprofilSeite.tsx`, "utf8");
    const homeText = await fs.readFile(`${root}/app/foundation/home-v2/HomeV2Client.tsx`, "utf8");
    const routingText = await fs.readFile(`${root}/lib/foundation/foundation-view-routing.ts`, "utf8");

    expect(foundationText).toContain('activeView === "homeV2"');
    expect(foundationText).toContain('activeView === "seasonV2"');
    expect(foundationText).toContain("seasonStandingsMode");
    expect(foundationText).toContain('activeView === "teams" && selectedTeam');
    expect(playerProfileText).not.toContain("FoundationSubNav");
    expect(foundationText).not.toContain("onOpenClassicHome={()");
    expect(foundationText).not.toContain("onOpenHomeV2={()");
    expect(foundationText).not.toContain('activeView === "home" ? (');
    expect(foundationText).not.toContain('data-testid="foundation-home"');
    expect(homeText).not.toContain("onOpenClassicHome");
    expect(routingText).toContain('if (view === "home") return "homeV2"');
  });

  it("uses classic teams v1 with league table, history and economy tiles", async () => {
    const foundationText = await readFoundationOrchestratorSource(root);
    const teamsPanelText = await fs.readFile(`${root}/app/foundation/teams-v2/FoundationTeamsDetailPanel.tsx`, "utf8");
    const teamsHostText = await fs.readFile(`${root}/app/foundation/teams-v2/FoundationTeamsViewHost.tsx`, "utf8");

    expect(foundationText).not.toContain("TeamsV2Client");
    expect(foundationText).not.toContain("teamsViewMode");
    expect(foundationText).not.toContain("V2 Übersicht");
    expect(teamsPanelText).toContain('id="teams-league-overview"');
    expect(teamsPanelText).toContain('selectedTeamDetailTab === "roster"');
    expect(teamsHostText).toContain("teamEconomyTiles");
    expect(teamsPanelText).toContain("teams-v2-focus-card");
    expect(teamsPanelText).toContain("TeamDrawerHistoryTable");
    expect(teamsPanelText).toContain("injuriesCount");
    expect(teamsPanelText).toContain("averageFatigue");
    expect(teamsPanelText).toContain("isSeasonDisciplineKey");
    expect(teamsPanelText).toContain('data-testid="team-board-objectives"');
    expect(foundationText).not.toMatch(/\{false\s*\?\s*\([\s\S]*foundation-inbox-panel/);
  });

  it("routes inbox through inboxV2 only with decisions and chronicle shell subnav", async () => {
    const [foundationText, commandPaletteText, navText, inboxHostText] = await Promise.all([
      readFoundationSurfaceSource(root),
      fs.readFile(
        `${root}/lib/foundation/tabs/use-foundation-cross-tab-command-palette.ts`,
        "utf8",
      ),
      fs.readFile(`${root}/lib/foundation/foundation-nav-config.ts`, "utf8"),
      fs.readFile(`${root}/app/foundation/inbox-v2/PostfachModern.tsx`, "utf8"),
    ]);

    expect(navText).toContain('"inboxV2"');
    expect(navText).toContain("Offene Aufgaben & Warnungen");
    expect(foundationText).toContain('activeView === "inboxV2"');
    expect(foundationText).toContain("<PostfachModern");
    // Die Suche kennt das Postfach über die Menüliste und seine beiden Ordner als Reiter (2.1.).
    expect(commandPaletteText).toContain("baueSucheZiele(");
    // Das Postfach filtert nach Absender in der Seite selbst, nicht in einem äußeren Reiter.
    expect(inboxHostText).toContain("postfach-absender-");
    expect(foundationText).not.toContain('setFoundationView("inbox"');
  });

  it("trennt Spielerprofil (Seite; „Vergleich“ seit 20.12., achter Reiter „Beziehungen“ nur bei geführten Beziehungen seit 16.12., Awards seit 23.12. auf der Karriereseite, „Bericht“ seit 24.12. nur bei fremden Spielern) und Kurzprofil (Drawer mit kompakten Reitern) in zwei Bauteile", async () => {
    const seite = await fs.readFile(`${root}/app/foundation/spielerprofil/SpielerprofilSeite.tsx`, "utf8");
    const kurz = await fs.readFile(`${root}/app/foundation/spielerprofil/SpielerKurzprofil.tsx`, "utf8");
    const dienst = await fs.readFile(`${root}/lib/foundation/player-profile-service.ts`, "utf8");

    // Die Reiter stehen in EINER Reiter-Zeile der Seite (Chris, 02.01.), nicht mehr im Unterreiter-Platz des Bands.
    expect(seite).toContain("sichtbareProfilReiter");
    expect(seite).toContain("<BcReiterZeile");
    expect(dienst.match(/\{ id: "/g)?.length).toBe(9);
    expect(dienst).toContain('id: "relations"');
    expect(dienst).not.toContain('id: "achievements"');
    expect(dienst).toContain('id: "report"');
    // Der Drawer hat eigene kompakte Reiter (nicht die der Seite) und den Knopf „Ganzes Profil öffnen“.
    expect(kurz).not.toContain("PLAYER_PROFILE_TABS");
    expect(kurz).toContain("Ganzes Profil öffnen");
  });

  it("exposes shell subnav for lineup, scouting, and training compact", async () => {
    const foundationText = await readFoundationSurfaceSource(root);

    expect(foundationText).toContain('activeView === "lineup"');
    expect(await fs.readFile(`${root}/app/foundation/shared/TaktikReiter.tsx`, "utf8")).toContain("TAKTIK_REITER.map(");
    // Taktik (02.01.): die Reiter stehen in der einen Reiter-Zeile der Seite selbst (TaktikReiter), nicht mehr als Shell-Pfad.
    const taktikSeite = await readFile(path.join(root, "app/foundation/legacy-lineup-lab/EinsatzlisteModern.tsx"), "utf8");
    expect(taktikSeite).toContain("<TaktikDisziplinReiter");
    expect(taktikSeite).toContain('props.onFormBilanz');
    expect(foundationText).not.toContain('label: "Formplan"');
    // Der eigene Lineup-Shell-Host, den dieser Test vorher separat gelesen hat, wurde entfernt
    // (kein Aufrufer mehr). Die geprüfte Eigenschaft — die Shell steuert den Taktik-Umschalter
    // selbst — sitzt seither in `FoundationShellRouterBody.tsx`, das bereits Teil von
    // `foundationText` (Surface-Quelle) ist.
    expect(foundationText).toContain("shellControlledDraftBoardView");
    expect(foundationText).toContain('activeView === "scoutingCenterV2"');
    expect(foundationText).toContain('activeView === "trainingCompact"');
    // Audit TR4 (Paket T5): Der „Forecast"-Unterreiter war kein eigener Inhalt, sondern
    // ein Scroll-Anker auf dieselbe Seite — Steuerung und Forecast stehen seit der
    // Steuer-Tabelle in EINER Tabelle. Der Vertrag hält jetzt fest, dass der
    // Schein-Umschalter NICHT zurückkommt.
    expect(foundationText).not.toContain('{ id: "forecast", label: "Forecast" }');
  });
});
