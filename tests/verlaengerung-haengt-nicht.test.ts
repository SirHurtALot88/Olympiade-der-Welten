/**
 * GEMELDET VON CHRIS: „momentan lädt es endlos."
 *
 * Es war keine Endlosschleife — der Effekt loest sich sauber auf, seine Abhaengigkeiten sind
 * `[draftSalary, draftLength, draftShape]`, und keine Antwort erzeugt eine neue Anfrage.
 *
 * Es war eine EINBAHNSTRASSE: `previewBusy` wurde synchron auf true gesetzt und nur im
 * Erfolgspfad wieder geloest. Kein `catch`, kein `finally`, kein Timeout. Bleibt eine Antwort
 * aus, steht das Fenster dauerhaft auf „Die Verhandlungsvorschau wird aktualisiert" — und beide
 * Knoepfe haengen an `previewBusy`, sind also tot.
 *
 * Und Antworten blieben aus: `better-sqlite3` ist synchron, jeder Voll-Load des Spielstands
 * blockiert den ganzen Node-Prozess. Ein Bestaetigen stiess fuenf davon an, drei im Hintergrund.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

/** Seit 28.11. verhandelt die Verlängerung im Verhandlungstisch (derselbe Dialog wie der Kauf); die Zusagen gelten dort. */
const TISCH = readFileSync(join(process.cwd(), "app/foundation/transfermarkt-modern/VerhandlungsTisch.tsx"), "utf8");
const SCOPE = readFileSync(
  join(process.cwd(), "lib/foundation/tabs/use-foundation-shell-router-body-scope.tsx"),
  "utf8",
);

describe("Das Verhandlungsfenster bleibt nicht auf „lädt“ stehen", () => {
  it("löst den Ladezustand in einem finally, nicht im Erfolgspfad", () => {
    expect(TISCH).toContain("} finally {\n        if (version === versionRef.current) setLaedt(false);");
  });

  it("fängt auch einen abgestürzten Aufruf ab, damit finally garantiert greift", () => {
    expect(TISCH).toContain('setFehler("Vorschau konnte nicht geladen werden.");');
  });

  it("lässt nur die jüngste Anfrage entsperren", () => {
    // Sonst gäbe eine überholte Antwort frei, während die neuere noch läuft.
    expect(TISCH).toContain("if (version !== versionRef.current) return;");
  });
});

describe("Verlängern blockiert den Server nicht mehr mit Nebendaten", () => {
  function schreibweg() {
    const start = SCOPE.indexOf("async function runContractRenewalAction(");
    expect(start).toBeGreaterThanOrEqual(0);
    return SCOPE.slice(start, SCOPE.indexOf("function applyNewGamePreset(", start));
  }

  it("lädt nach dem Freigeben nur noch den Spielstand", () => {
    const weg = schreibweg();
    expect(weg).toContain("await loadSave(activeSaveId);");
    // Marktfeed, Historie und Saison-Übersicht materialisieren JEDE für sich den ganzen
    // Spielstand — synchron, also den ganzen Prozess blockierend, für Daten die im
    // Verhandlungsfenster niemand sieht.
    expect(weg).not.toContain("reloadHistoryFeed()");
    expect(weg).not.toContain("reloadSeasonManagementOverview()");
  });

  it("merkt sich trotzdem, dass die Feeds veraltet sind", () => {
    // Ohne den Marker sähe man beim nächsten Blick auf den Markt alte Zahlen.
    expect(schreibweg()).toContain("setMarketReloadToken((current) => current + 1);");
  });
});
