/**
 * TEAM-SEITE 29.11.: Struktur-Wächter für Kopf, Verträge, Transfers, Profil und Liga-Übersicht.
 * Hält die Entscheidungen vom 24.11. (Abschnitt 6a) und CLAUDE.md fest: kein zweiter Seitenkopf, keine Rollen-Etiketten, kein
 * Finanzwert, Nebel für fremde Teams, Verhandlungsfenster statt eigener Dialoge, Schrift nur über Tokens.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

const lies = (pfad: string) => readFileSync(join(process.cwd(), pfad), "utf8");

const dateien = {
  kopf: lies("app/foundation/team-modern/TeamKopf.tsx"),
  modern: lies("app/foundation/team-modern/TeamModern.tsx"),
  vertraege: lies("app/foundation/team-modern/TeamVertraege.tsx"),
  transfers: lies("app/foundation/team-modern/TeamTransfers.tsx"),
  profil: lies("app/foundation/team-modern/TeamProfil.tsx"),
  liga: lies("app/foundation/team-modern/TeamLiga.tsx"),
  solo: lies("app/foundation/team-profile/TeamProfileClient.tsx"),
  modell: lies("lib/foundation/team-seiten-ansichten.ts"),
};
const css = lies("app/foundation/team-modern/team-ansichten.css");
const host = lies("app/foundation/teams-v2/FoundationTeamsViewHost.tsx");
const neu = [dateien.kopf, dateien.vertraege, dateien.transfers, dateien.profil, dateien.liga, dateien.solo, dateien.modell];

describe("Kopf: eine schmale Zeile, kein zweiter Titel", () => {
  it("TeamModern und das eigenständige Profil benutzen TeamKopf, kein BcHero mit eigenem Titel und Wappen mehr", () => {
    expect(dateien.modern).toContain("<TeamKopf");
    expect(dateien.solo).toContain("<TeamKopf");
    expect(dateien.modern).not.toContain("<BcHero");
    expect(dateien.solo).not.toContain("BcHero");
    // Seit 02.01. steht das Wappen in der gemeinsamen Reiter-Zeile, eine Überschrift gibt es weiterhin nicht.
    const markup = dateien.kopf.replace(/\/\*\*[\s\S]*?\*\//, "");
    expect(markup).not.toMatch(/<h1|bc-hero/i);
  });

  it("eine einzige Zeile aus Reitern mit ihrer Zahl, keine Dachzeile und keine eigene Kennzahlen-Zeile (Chris 02.01.)", () => {
    expect(dateien.kopf).not.toContain("tsm-kopf");
    expect(dateien.kopf).not.toContain("fb-sk-dach");
    expect(dateien.kopf).toContain("<BcReiterZeile");
    expect(dateien.kopf).toContain("<BcReiter");
    expect(dateien.modern).toContain("<ReiterZahlen");
    expect(dateien.solo).toContain("<ReiterZahlen");
    expect(dateien.modern).not.toContain("<FoundationSeitenKennzahlen");
    expect(dateien.solo).not.toContain("<FoundationSeitenKennzahlen");
    expect(css).not.toContain(".tsm-kopf");
  });
});

describe("Alte Ansichten hängen nicht mehr im Pfad", () => {
  it("der Host rendert weder die alte Detailtafel noch das alte Profil", () => {
    expect(host).not.toContain("<FoundationTeamsDetailPanel");
    expect(dateien.solo).not.toContain("TeamProfileNewLook");
  });

  it("Verträge, Transfers, Profil und Liga sind Teile von TeamModern", () => {
    for (const k of ["<TeamVertraege", "<TeamTransfers", "<TeamProfil", "<TeamLiga"]) expect(dateien.modern).toContain(k);
  });
});

describe("Verträge", () => {
  it("Gehalt groß je Saison, klein je Spieltag; Verlängern und Verkaufen öffnen die vorhandenen Fenster", () => {
    expect(dateien.vertraege).toContain("<JeSpieltag />");
    expect(dateien.vertraege).toContain("gehaltJeSpieltag");
    expect(dateien.modern).toContain("props.openContractRenewalNegotiation(");
    expect(dateien.modern).toContain("props.openMarketSellModal(");
  });

  it("keine Rollen-Etiketten (Entscheidung 7)", () => {
    expect(dateien.vertraege).not.toMatch(/Stammspieler|Prospect|Rotation|Ergänzung|promisedRole/);
  });

  it("Beträge und Budgets nur beim eigenen Team, Gehälter fremder Teams nur in 10er-Schritten", () => {
    expect(dateien.vertraege).toContain("Geld-Lage");
    expect(dateien.vertraege).toContain("kasseSpanne");
    expect(dateien.vertraege).toContain("gehaltsStufe4");
    // Die Gehaltssumme fremder Teams steht seit 22.12. in der zweiten Kopfzeile (TeamModern), weiter nur als 10er-Spanne.
    expect(dateien.modern).toContain("formatSpanne(gehaltsSpanne10(");
    expect(dateien.vertraege).toContain("berechneVorstandBudgetStand");
  });
});

describe("Transfers", () => {
  it("je Saison eine Kachel (Transferchronik 19.12., löst Entscheidung 4 „nur laufende Saison“ ab), Quelle ist die Transferhistorie", () => {
    expect(dateien.modell).toContain("t.seasonId !== saisonId");
    expect(dateien.transfers).toContain("baueTransferChronik");
    expect(lies("lib/foundation/transfer-chronik.ts")).toContain("transferZeilen(gameState, teamId, seasonId)");
  });

  it("Kasse und Betriebsergebnis nur beim eigenen Team, die Kasse ist team.cash", () => {
    const chronik = lies("lib/foundation/transfer-chronik.ts");
    expect(chronik).toContain("team.cash");
    expect(chronik).toContain("kasseEnde: eigen ?");
    expect(dateien.transfers).toContain("eigenesTeam");
  });
});

describe("Profil", () => {
  it("der Finanzwert wird nirgends gezeigt (Entscheidung 5)", () => {
    for (const quelle of neu) expect(quelle).not.toMatch(/\.finances\b|Finanzwert\s*[<{:]|key:\s*"finances"/);
    expect(dateien.profil).not.toContain('"finances"');
  });

  it("Vorstand und Beträge fremder Teams: nur grob bzw. gar nicht", () => {
    expect(dateien.profil).toContain("vertrauenGrob");
    expect(dateien.profil).toContain("nicht öffentlich");
    expect(dateien.profil).toContain("eigenesTeam && office");
  });

  it("der Platz für Medaillen, Medaillenspiegel und Historie ist reserviert und gehört einem anderen Bau", () => {
    expect(existsSync(join(process.cwd(), "app/foundation/team-modern/TeamProfilAwardsPlatz.tsx"))).toBe(true);
    expect(dateien.profil).toContain("<TeamProfilAwardsPlatz");
    // Dieser Bau baut keine Medaillen selbst.
    expect(dateien.profil).not.toMatch(/Medaillenspiegel\s*[<{]|Gold\b.*Silber\b.*Bronze/);
  });

  it("Mehrspieler: Besitz und Rechte kommen vom Betrachter (darfVerwalten), nie aus festen Namen", () => {
    for (const quelle of [dateien.profil, dateien.liga, dateien.vertraege, dateien.transfers, dateien.solo]) {
      expect(quelle).not.toMatch(/user_local|ramona_local|teams\[0\]|=== "Chris"/);
    }
    expect(dateien.solo).toContain("darfVerwalten");
  });
});

describe("Liga-Übersicht", () => {
  it("sortierbar, Rang 1 ist der beste, Rang gegen die eigene Liga und klein gegen alle", () => {
    expect(dateien.liga).toContain("sortiereLiga");
    expect(dateien.liga).toContain("kaderRangLiga");
    expect(dateien.liga).toContain("kaderRangAlle");
  });

  it("Kasse fremder Teams als Spanne, Gehälter in 10er-Schritten (Entscheidung 5)", () => {
    // Seit Nebel-Kasse Schritt 1 rechnet die Liga nicht mehr selbst: sie liest den Slice, der die beiden Nebel-Funktionen nutzt.
    expect(dateien.liga).toContain("baueFinanzVergleich");
    expect(dateien.liga).not.toContain("kasseSpanne(");
    const slice = readFileSync(join(process.cwd(), "lib/finance/finanz-vergleich.ts"), "utf8");
    expect(slice).toContain("kasseSpanne(");
    expect(slice).toContain("gehaltsSpanne10(");
  });
});

describe("Schrift, Einheit, keine Node-Importe", () => {
  it("Schrift nur über die Tokens, alle Maße an --tsu", () => {
    expect(css).not.toMatch(/font-family\s*:/);
    expect(css).not.toMatch(/Georgia|system-ui/);
    expect(css).toContain("var(--bc-haus)");
    expect(css).toContain("var(--bc-zahl)");
    expect(css).not.toMatch(/\bwidth:\s*\d+px/);
  });

  it("kein node:-Import in den Client-Dateien", () => {
    for (const quelle of neu) expect(quelle).not.toMatch(/from\s+["']node:|require\(["']node:/);
  });
});
