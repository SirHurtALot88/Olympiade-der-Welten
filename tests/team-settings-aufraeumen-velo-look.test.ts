/**
 * W5 · Settings aufräumen (Audit „welt", Befunde 1–4) — nachgezogen auf den Stand vom 30.11.: Spielstände und „Neues Spiel“ sind nicht mehr Reiter der Einstellungen
 * (`app/foundation/einstellungen-modern/EinstellungenModern.tsx`), sondern die Startseite (`app/HomePageClient.tsx`, `app/start-modern/`, Mockup
 * `public/mockups/neues-spiel-modern-30-11.html`). Die Absichten bleiben als Zusicherung:
 *
 * Befund 1 (hoch) — der 32-Klub-Picker fürs neue Spiel darf nicht ungefragt in den Einstellungen des laufenden Spielstands liegen.
 *   Jetzt ist er die Ansicht „Neues Spiel“ der Startseite; die Einstellungen kennen ihn nicht mehr und leiten alte Adressen dorthin.
 * Befund 2 (mittel) — destruktive Aktionen stehen abgesetzt in einer Gefahrenzone (Season-Start-Reset erst prüfen, dann ausführen; Löschen nicht für den aktiven Spielstand).
 * Befund 3 (mittel) — keine Doku-Diktion im Untertitel; die Seite sagt, wofür sie gut ist.
 * Befund 4 (mittel) — „Warnungen 200“ mit Weg zu den echten Meldungen (aufklappbar, gedeckelt).
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

const quelle = (pfad: string) => readFileSync(join(process.cwd(), pfad), "utf8");

const EINSTELLUNGEN = quelle("app/foundation/einstellungen-modern/EinstellungenModern.tsx");
const LISTE = quelle("app/start-modern/SpielstaendeSicht.tsx");
const NEU = quelle("app/start-modern/NeuesSpielSicht.tsx");
const HOME = quelle("app/HomePageClient.tsx");
const STARTCSS = `${quelle("app/start-modern/start-modern.css")}\n${quelle("app/start-modern/start-modern-app.css")}`;

describe("Befund 1 — Neues-Spiel-Assistent nicht ungefragt im laufenden Spielstand", () => {
  it("der Assistent ist die Ansicht „Neues Spiel“ der Startseite, die Seite öffnet auf Spielstände", () => {
    expect(HOME).toContain('return v === "neu" || v === "raum" ? v : "start";');
    expect(HOME).toContain('{ansicht === "neu" ? <NeuesSpielSicht');
    expect(NEU).toContain('data-testid="new-game-setup-wizard"');
  });

  it("der 32-Klub-Picker steckt nur noch in der Startseite, nicht mehr in den Einstellungen", () => {
    expect(EINSTELLUNGEN).not.toContain("new-game-ownership-picker");
    expect(EINSTELLUNGEN).not.toContain("neues-spiel-anlegen");
    expect(EINSTELLUNGEN).toContain('return "/?v=neu";');
  });

  it("die Ansicht erklärt sich: der einzige Weg, mit Modus-Hinweis", () => {
    expect(quelle("app/start-modern/StartRahmen.tsx")).toContain("Der einzige Weg zu einem neuen Spielstand");
    expect(NEU).toContain("gilt dauerhaft für diesen Spielstand");
  });
});

describe("Befund 2 — Gefahrenzone für destruktive Aktionen", () => {
  it("Season-Start-Reset: ‚Prüfen‘ und ‚Ausführen‘ stehen in der Gefahrenzone, Ausführen erst nach der Prüfung", () => {
    const dz = LISTE.indexOf('data-testid="einstellungen-gefahrenzone"');
    expect(dz).toBeGreaterThan(-1);
    expect(LISTE.indexOf("Saisonstart-Reset ausführen")).toBeGreaterThan(dz);
    expect(LISTE).toMatch(/disabled=\{p\.resetBusy \|\| p\.gesperrt \|\| !reset\}/);
    expect(HOME).toContain("resetLauf(false)");
    expect(HOME).toContain("resetLauf(true)");
    expect(HOME).toContain("SEASON_START_RESET_CONFIRM_TOKEN");
  });

  it("die Gefahrenzone erklärt die Zwei-Stufen-Semantik (erst prüfen, dann ausführen)", () => {
    expect(LISTE).toContain("Erst prüfen, dann wird „ausführen“ frei.");
  });

  it("der aktive Spielstand lässt sich nicht löschen", () => {
    expect(LISTE).toContain("Der aktive Spielstand lässt sich nicht löschen");
    expect(LISTE).toMatch(/disabled=\{gesperrt \|\| akt\}/);
  });
});

describe("Befund 3 — Klartext statt Doku-Diktion", () => {
  it("die alte Modell-Beschreibung ist weg", () => {
    expect(EINSTELLUNGEN).not.toContain("Der Spielmodus ist die einzige Wahrheit für Ownership");
  });

  it("die Einstellungen sagen, wofür sie gut sind (Mitspieler, Regeln)", () => {
    expect(EINSTELLUNGEN).toContain("gelten für diesen Spielstand und für alle am Tisch");
  });
});

describe("Befund 4 — Warnungen aufklappbar mit echten Meldungen", () => {
  it("ein Klick zeigt die echten Meldungstexte (message), nicht nur die Zahl", () => {
    expect(LISTE).toContain('data-testid="einstellungen-import-warnungen-toggle"');
    expect(LISTE).toContain("{w.message}");
  });

  it("die Liste ist gedeckelt, damit sie bei vielen Warnungen nicht selbst zur Scroll-Wand wird", () => {
    expect(LISTE).toContain("imp.warnungen.slice(0, 25)");
    expect(LISTE).toMatch(/imp\.warnungen\.length > 25/);
  });
});

describe("Jede benutzte Klasse existiert im Stylesheet der Startseite", () => {
  const tokens = ["sm-gefahr", "sm-warnliste", "sm-klub", "sm-ligen", "sm-pinsel", "sm-kipp", "sm-seg", "sm-regeln", "sm-pruef", "sm-dock", "sm-blatt", "sm-schleier"];
  const markup = `${LISTE}\n${NEU}\n${HOME}\n${quelle("app/start-modern/KlubRaster.tsx")}\n${quelle("app/start-modern/RegelstandListe.tsx")}`;

  it.each(tokens)("%s ist definiert und im Markup benutzt", (klasse) => {
    expect(STARTCSS).toMatch(new RegExp(`\\.${klasse}[\\s.,:{[>)]`));
    expect(markup).toContain(klasse);
  });
});
