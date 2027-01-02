/**
 * TEAM-SEITE (28.11.): Struktur-Waechter. Die Seite heisst „Team“, die Kader- und Depth-Chart-Ansicht kommt aus der neuen
 * Komponente (nicht mehr aus dem alten Neuen Look), und die Rechenstellen sind die gemeinsamen (gezeigt = gebucht).
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

const lies = (pfad: string) => readFileSync(join(process.cwd(), pfad), "utf8");

const host = lies("app/foundation/teams-v2/FoundationTeamsViewHost.tsx");
const modern = lies("app/foundation/team-modern/TeamModern.tsx");
const depth = lies("app/foundation/team-modern/TeamDepthChart.tsx");
const css = lies("app/foundation/team-modern/team-modern.css");
const kader = lies("app/foundation/team-modern/KaderUebersicht.tsx");

describe("Team-Seite: Verdrahtung", () => {
  it("Schiene und Primaernavigation heissen „Kader“, nicht „Teams“", () => {
    expect(lies("lib/foundation/foundation-nav-config.ts")).toMatch(/\{ id: "teams", label: "Kader",/);
    expect(lies("lib/foundation/tabs/foundation-page-module-helpers.tsx")).toMatch(/\{ id: "teams", label: "Kader",/);
  });

  it("der Host rendert TeamModern, der alte Neue Look haengt nicht mehr im Pfad", () => {
    expect(host).toContain("<TeamModern");
    expect(host).not.toContain("<FoundationTeamsNewLook");
    // 29.11.: auch Verträge, Transfers, Profil und die Liga-Übersicht sind neu gebaut, die alte Detailtafel hängt nicht mehr im Pfad.
    expect(host).not.toContain("<FoundationTeamsDetailPanel");
  });

  it("Betrachter-Team kommt aus activeManagerTeamId, nie aus einem festen Namen", () => {
    expect(lies("lib/foundation/tabs/use-foundation-shell-router-body-scope.tsx")).toContain("viewerTeamId: activeManagerTeamId ?? null");
    expect(modern).not.toMatch(/user_local|ramona_local|teams\[0\]/);
  });

  it("die Reiter der Seite stehen im Kopf: Kader, Plätze, Einsätze, Verträge, Kabine, dazu Transfers, Profil, Alle Teams", () => {
    const kopf = lies("app/foundation/team-modern/TeamKopf.tsx");
    for (const id of ["roster", "depth", "contracts", "transfer", "profile", "liga"]) expect(kopf).toContain(`id: "${id}"`);
    expect(modern).toContain("<TeamKopf");
  });
});

describe("Team-Seite: Karten", () => {
  it("MW-Anzeige läuft über die eine Rechenstelle resolveMwVkAnzeige (VK Hauptzahl, Klammer VK − MW)", () => {
    expect(modern).toContain("resolveMwVkAnzeige");
    expect(modern).toMatch(/vkSichtbar: eigenesTeam/);
  });

  it("PP und Achsenwerte laufen über die gemeinsamen Formatierer", () => {
    expect(modern).not.toContain("MVS");
    expect(modern).toContain("formatPpKarte(s.pps)");
    expect(modern).toContain("formatAchsenWert(werte[a])");
  });

  it("Verkaufen und Verlängern öffnen das eine Verhandlungsfenster, kein eigener Dialog", () => {
    expect(modern).toContain("props.openMarketSellModal(");
    expect(modern).toContain("props.openContractRenewalNegotiation(");
    expect(modern).toContain("verlaengernStatus(");
    expect(modern).toContain("verkaufenStatus(");
  });

  it("Moral als Gesicht (BcMoralGesicht), Form als Pfeil, Verletzte gekennzeichnet", () => {
    expect(kader).toContain("BcMoralGesicht");
    expect(kader).toContain("BcFormPfeil");
    expect(modern).toContain("verletzt");
  });

  it("Gehalt: groß je Saison, klein je Spieltag; nur beim eigenen Team", () => {
    expect(modern).toContain("<JeSpieltag />");
    expect(modern).toMatch(/gehalt: eigenesTeam &&/);
  });

  it("Kapitänswahl bleibt erreichbar (Ankerpunkt der Checkliste)", () => {
    // Seit 02.01. sitzt die Wahl nur auf dem Reiter „Kapitän“, der Anker steht dort.
    expect(lies("app/foundation/team-modern/TeamKapitaen.tsx")).toContain('id="foundation-teams-captain-picker"');
    expect(modern).toContain("assignTeamCaptainForSelectedTeam");
  });

  it("Merkliste: Stern am Team und am Spieler", () => {
    expect(modern).toContain("onToggleSpielerMerken");
    expect(modern).toContain("onToggleTeamMerken");
  });
});

describe("Team-Seite: Kader nach Skizze (02.01.)", () => {
  const kaderCss = lies("app/foundation/team-modern/kader-uebersicht.css");

  it("Karten, Spalte zum gewählten Spieler und Rangleiste stehen in der neuen Komponente", () => {
    for (const teil of ["<KaderKarten", "spielerSpalte(", "<KaderRangLeiste"]) expect(modern).toContain(teil);
    for (const text of ["So gut ist er", "Seine Punkte", "Profil öffnen", "Verlängern", "Verkaufen"]) expect(kader).toContain(text);
  });

  it("PP je Bereich und je Disziplin kommen aus dem Punkte-Ledger, Karriereende nur, wenn man davon weiß", () => {
    expect(modern).toContain("baueTeamPpEinsaetze");
    expect(modern).toContain("istLetzteSaison(");
  });

  it("keine eigene Schrift, kein node-Import", () => {
    expect(kaderCss).not.toMatch(/font-family\s*:/);
    expect(kader).not.toMatch(/from\s+["']node:/);
  });
});

describe("Team-Seite: Depth Chart", () => {
  it("nutzt die gemeinsame Rechenstelle und die Spielplan-Plätze, keine feste 60", () => {
    expect(depth).toContain("baueDepthChart");
    expect(depth).toContain("buildSeasonDisciplinePlayerCountMap");
    expect(depth).not.toMatch(/>=\s*60\b/);
  });
});

describe("Team-Seite: Schrift, Einheit, keine Node-Importe im Client", () => {
  it("Schrift hängt an den Tokens des Broadcast-Fundaments, keine eigene Schrift", () => {
    expect(css).not.toMatch(/font-family\s*:/);
    expect(css).not.toMatch(/Georgia|system-ui/);
    expect(css).toContain("var(--bc-haus)");
    expect(css).toContain("var(--bc-zahl)");
  });

  it("alle Maße hängen an --tsu (Mockup-rem), keine festen Pixelbreiten für Hauptinhalte", () => {
    expect(css).toContain("--tsu: clamp(");
    expect(css).not.toMatch(/\bwidth:\s*\d+px/);
  });

  it("kein node:-Import in den Client-Dateien der Seite und ihrer Rechenstellen", () => {
    for (const pfad of [
      "app/foundation/team-modern/TeamModern.tsx",
      "app/foundation/team-modern/TeamDepthChart.tsx",
      "lib/foundation/team-seite-modell.ts",
      "lib/foundation/team-seite-karten.ts",
    ]) {
      expect(lies(pfad)).not.toMatch(/from\s+["']node:|require\(["']node:/);
    }
  });
});
