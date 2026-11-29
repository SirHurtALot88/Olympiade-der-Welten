/**
 * W5 · Settings aufräumen (Audit „welt", Befunde 1–4) — nachgezogen auf die Einstellungen im neuen Stil (29.11.,
 * `app/foundation/einstellungen-modern/EinstellungenModern.tsx`; die alte Seite `FoundationTeamSettingsNewLook` und ihre `nl-teamsettings-*`/`nl-newgame-*`
 * Klassen sind weg). Die Absichten bleiben als Zusicherung:
 *
 * Befund 1 (hoch) — der 32-Klub-Picker fürs neue Spiel (vorausgewähltes Team) darf nicht ungefragt in den Einstellungen des laufenden Spielstands liegen.
 *   Jetzt ein eigener Reiter „Neues Spiel"; geöffnet wird die Seite immer auf „Spielstände".
 * Befund 2 (mittel) — destruktive Aktionen stehen abgesetzt in einer Gefahrenzone (Season-Start-Reset erst prüfen, dann ausführen; Löschen nicht für den aktiven Spielstand).
 * Befund 3 (mittel) — keine Doku-Diktion im Untertitel; die Seite sagt, wofür sie gut ist.
 * Befund 4 (mittel) — „Warnungen 200" mit Weg zu den echten Meldungen (aufklappbar, gedeckelt).
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

const quelle = (pfad: string) => readFileSync(join(process.cwd(), pfad), "utf8");

const HOST = quelle("app/foundation/einstellungen-modern/EinstellungenModern.tsx");
const CSS = quelle("app/foundation/einstellungen-modern/einstellungen-modern.css");

describe("Befund 1 — Neues-Spiel-Assistent nicht ungefragt im laufenden Spielstand", () => {
  it("der Assistent ist ein eigener Reiter, die Seite öffnet auf Spielstände", () => {
    expect(HOST).toContain('{ id: "neu", label: "Neues Spiel" }');
    expect(HOST).toContain('return "spielstaende";');
    expect(HOST).toContain('data-testid="einstellungen-neues-spiel-reiter"');
  });

  it("der 32-Klub-Picker rendert nur im Reiter „Neues Spiel“", () => {
    expect(HOST).toContain('{reiter === "neu" ? neuesSpiel : null}');
    expect(HOST).toContain('data-testid="new-game-ownership-picker"');
  });

  it("der Reiter erklärt sich: der einzige Weg, mit Modus-Hinweis", () => {
    expect(HOST).toContain("der einzige Weg zu einem neuen Spielstand");
    expect(HOST).toContain("Der Modus lässt sich nach dem Anlegen nicht mehr ändern.");
  });
});

describe("Befund 2 — Gefahrenzone für destruktive Aktionen", () => {
  it("Season-Start-Reset: ‚Prüfen‘ und ‚Zurücksetzen‘ stehen in der Gefahrenzone, Zurücksetzen erst nach der Prüfung", () => {
    const dz = HOST.indexOf('data-testid="einstellungen-gefahrenzone"');
    expect(dz).toBeGreaterThan(-1);
    expect(HOST.indexOf("runSeasonStartReset(false)")).toBeGreaterThan(dz);
    expect(HOST.indexOf("runSeasonStartReset(true)")).toBeGreaterThan(dz);
    expect(HOST).toMatch(/!seasonStartResetFeed \|\| !seasonStartResetFeed\.dryRun/);
  });

  it("die Gefahrenzone erklärt die Zwei-Stufen-Semantik (erst prüfen, dann ausführen)", () => {
    expect(HOST).toContain("Erst prüfen, dann ausführen.");
  });

  it("der aktive Spielstand lässt sich nicht löschen", () => {
    expect(HOST).toContain("Der aktive Spielstand lässt sich nicht löschen");
    expect(HOST).toMatch(/disabled=\{isSaveBusy \|\| gesperrt \|\| akt\}/);
  });
});

describe("Befund 3 — Klartext statt Doku-Diktion", () => {
  it("die alte Modell-Beschreibung ist weg", () => {
    expect(HOST).not.toContain("Der Spielmodus ist die einzige Wahrheit für Ownership");
  });

  it("die Seite sagt, wofür sie gut ist (Spielstände, Mitspieler, Regeln)", () => {
    expect(HOST).toContain("liegen auf dem Server, für alle am Tisch dieselben");
    expect(HOST).toContain("gelten für diesen Spielstand und für alle am Tisch");
  });
});

describe("Befund 4 — Warnungen aufklappbar mit echten Meldungen", () => {
  it("die Warnungen-Kachel erklärt ihre Herkunft", () => {
    expect(HOST).toContain("Daten-Mapping beim Import");
  });

  it("ein Klick zeigt die echten Meldungstexte (message), nicht nur die Zahl", () => {
    expect(HOST).toContain('data-testid="einstellungen-import-warnungen-toggle"');
    expect(HOST).toContain("{w.message}");
  });

  it("die Liste ist gedeckelt, damit sie bei vielen Warnungen nicht selbst zur Scroll-Wand wird", () => {
    expect(HOST).toContain("const IMPORT_WARNINGS_DISPLAY_CAP = 25;");
    expect(HOST).toMatch(/warnings\.length > IMPORT_WARNINGS_DISPLAY_CAP/);
  });
});

describe("Jede benutzte Klasse existiert im Stylesheet der Seite", () => {
  const tokens = ["ein-gz", "ein-warn", "ein-kr", "ein-kl", "ein-sv", "ein-be", "ein-sw", "ein-rg", "ein-modi", "ein-readonly"];

  it.each(tokens)("%s ist definiert und im Markup benutzt", (klasse) => {
    expect(CSS).toMatch(new RegExp(`\\.${klasse}[\\s.,:{[>)]`));
    expect(HOST).toContain(klasse);
  });
});
