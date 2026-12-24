/**
 * ES GIBT GENAU EINEN WEG ZU EINEM NEUEN SPIELSTAND.
 *
 * GEMELDET VON CHRIS: „säuber die ganzen reiter dass es WIRKLICH nur noch einen weg gibt!!! und
 * zwar am besten den ich dir gezeigt hab im screenshot: team auswählen die human gesteuert sind
 * durch anklicken und dann ‚Neues Spiel anlegen'" — davor: „aktuell startet jedes game mit 0
 * manuellen spielern und ich weiß gar nicht mehr was ich wo einstellen muss".
 *
 * BEFUND: es waren VIER Stellen, an denen entschieden wurde, wem ein Team gehört.
 *
 *   1. Spielstände & Start → Klub-Picker + „Neues Spiel erstellen"   (Assistent, richtig)
 *   2. Spielstände & Start → „Neues Spiel anlegen"                    (20 Zeilen tiefer, roh)
 *   3. Spielmodus & KI     → Dropdown „Dein Team"                     (Solo-Fall)
 *   4. Spielmodus & KI     → 32-Karten-Raster                         (dieselbe Sache)
 *
 * (2) baute den Stand direkt aus dem Saatzustand, und der kennt keinen Spieler — an Chris'
 * Spielständen nachgemessen trugen alle über den Assistenten angelegten manual=1/ai=31, beide
 * über diesen Weg angelegten manual=0/ai=32. (3) und (4) sind dieselbe Entscheidung zweimal,
 * innerhalb EINES Reiters.
 *
 * Übrig bleibt EINS: das Anlegen. Ein Weg, ein Knopf, eine Entscheidung — wem ein Team gehört,
 * wird genau einmal festgelegt und steht danach fest. (3) und (4) sind ersatzlos entfallen; der
 * KI-Reiter ZEIGT die Zuordnung nur noch an. Siehe den Nachtrag weiter unten, warum auch das
 * Korrigieren weg ist.
 *
 * Warum Quelltext-Prüfungen: das Projekt fährt vitest ohne jsdom, für diesen Bildschirm gibt es
 * keinen Render-Pfad ohne kompletten GameState (siehe `new-game-setup-ui-contract.test.ts`).
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

// Stand 30.11.: der Anlege-Weg ist die Ansicht „Neues Spiel“ der Startseite (`app/start-modern/`), nicht mehr ein Reiter der Einstellungen.
const NEU = readFileSync(join(process.cwd(), "app/start-modern/NeuesSpielSicht.tsx"), "utf8");
const HOOK = readFileSync(join(process.cwd(), "app/start-modern/use-neues-spiel.ts"), "utf8");
const HOME = readFileSync(join(process.cwd(), "app/HomePageClient.tsx"), "utf8");
const LISTE = readFileSync(join(process.cwd(), "app/start-modern/SpielstaendeSicht.tsx"), "utf8");
const ANSICHT = `${NEU}\n${HOOK}\n${HOME}`;
const EINSTELLUNGEN = readFileSync(join(process.cwd(), "app/foundation/einstellungen-modern/EinstellungenModern.tsx"), "utf8");

describe("Neues Spiel · genau ein Weg", () => {
  it("kennt nur noch EINEN Knopf, der ein Spiel anlegt", () => {
    // Der Knopf steht genau einmal — im Dock des Assistenten (Ansicht „Neues Spiel“), data-testid `neues-spiel-anlegen`; die Einstellungen haben keinen mehr.
    expect(ANSICHT.match(/data-testid="neues-spiel-anlegen"/g) ?? []).toHaveLength(1);
    expect(EINSTELLUNGEN).not.toContain("neues-spiel-anlegen");
    expect(NEU).toContain('{z.busy ? "Arbeitet …" : "Neues Spiel anlegen"}');
    // Ein Aufruf-Ort fuer /api/new-game: Vorschau und Anlegen laufen durch dieselbe Funktion und sehen damit dieselbe Eingabe.
    expect(HOOK.match(/fetch\("\/api\/new-game"/g) ?? []).toHaveLength(1);
  });

  it("hat den zweiten, rohen Anlege-Knopf nicht mehr", () => {
    // Er rief `runSaveAction({ action: "create" })` direkt auf — ohne Assistent, ohne Vorschau.
    expect(ANSICHT).not.toMatch(/runSaveAction\(\{\s*action:\s*"create"/);
  });

  it("verweigert das Anlegen, solange kein eigener Klub angetippt ist", () => {
    // Der Riegel: ein Spielstand ohne eigenes Team macht einen zum Zuschauer der eigenen Liga.
    expect(ANSICHT).toContain('teamIdsVon(besitz, "chris").length > 0');
    expect(ANSICHT).toContain("z.zahlen.chris === 0");
    expect(ANSICHT).toContain('data-testid="new-game-needs-own-team"');
  });

  it("sagt ohne eigenen Klub, dass zuerst ein Team zu waehlen ist (Chris, 24.12.)", () => {
    // Kein grauer Knopf mehr: ein Klick auf „Anlegen“ oder „Setup prüfen“ bringt die Meldung.
    expect(ANSICHT).toContain("Noch kein eigener Klub gewählt.");
    expect(NEU).toContain("Bitte wähle ein Team");
    expect(NEU).toContain('data-testid="neues-spiel-team-fehlt"');
    expect(HOOK.match(/busy \|\| ohneTeam\(\)/g) ?? []).toHaveLength(2);
  });

  it("waehlt kein Team vor (Chris, 24.12.: nicht immer M-M)", () => {
    expect(HOOK).toContain("useState<KlubBesitz>({});");
    expect(HOOK).not.toContain('"M-M": "chris"');
    expect(HOOK).not.toContain("SOLO_KLUBS");
  });
});

/**
 * NACHTRAG — Chris: „ich will keine spielstände mehr reparieren, hau es raus mach mir nur einen
 * sauber verknüpften weg für die zukunft damit ich sauber bin!"
 *
 * Ich hatte das Zuordnungs-Raster im KI-Reiter zunächst als Reparaturweg behalten. Das war der
 * falsche Kompromiss: ein zweites 32-Karten-Raster, das dem Klub-Picker zum Verwechseln ähnlich
 * sieht, IST die Falle — und einen Reparaturweg braucht nur, wo etwas kaputt entstehen kann. Seit
 * der rohe Anlege-Knopf weg ist und ohne eigenen Klub kein Spiel mehr entsteht, kann es das nicht.
 */
describe("KI-Reiter · zeigt an, entscheidet nicht", () => {
  it("hat das doppelte Solo-Dropdown nicht mehr", () => {
    expect(ANSICHT).not.toContain('data-testid="solo-player-team-select"');
  });

  it("hat auch das zweite Klub-Raster nicht mehr", () => {
    for (const quelle of [ANSICHT, EINSTELLUNGEN]) {
      expect(quelle).not.toContain('data-testid="game-mode-ownership-picker"');
      expect(quelle).not.toContain('data-testid="game-mode-ownership-panel"');
    }
  });

  it("zeigt die Zuordnung weiterhin — sehen ja, ändern nein", () => {
    // Der aktive Spielstand zeigt, wer welche Klubs steuert; der Anlege-Weg nennt es „Wer steuert was“.
    expect(LISTE).toContain('data-testid="game-mode-ownership-readonly"');
    expect(NEU).toContain("Wer steuert was");
  });

  it("verweist für eine andere Zuordnung auf den einen Weg", () => {
    expect(LISTE).toContain("Festgelegt beim Anlegen des Spielstands unter „Neues Spiel“");
  });

  it("heißt jetzt nach dem, was es noch tut", () => {
    expect(EINSTELLUNGEN).toContain('{ id: "mitspieler", label: "Mitspieler und Delegation" }');
    expect(EINSTELLUNGEN).not.toContain('title="Spielmodus & Team-Zuordnung"');
  });
});
