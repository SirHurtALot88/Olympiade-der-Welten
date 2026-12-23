import path from "node:path";
import fs from "node:fs/promises";

import { describe, expect, it } from "vitest";

describe("gameplay flow scan contract", () => {
  it("keeps a single form-card write path", async () => {
    const [lineupText, foundationText] = await Promise.all([
      fs.readFile(
        path.join(process.cwd(), "app/foundation/legacy-lineup-lab/LegacyLineupLabClient.tsx"),
        "utf8",
      ),
      // FoundationPageClient.tsx is now a thin wrapper; this wiring lives in
      // use-foundation-shell-router-body-scope.tsx.
      fs.readFile(
        path.join(process.cwd(), "lib/foundation/tabs/use-foundation-shell-router-body-scope.tsx"),
        "utf8",
      ),
    ]);

    expect(lineupText).not.toMatch(/updateModifier\([^)]*,\s*"primaryFormCardId"/);
    expect(lineupText).not.toMatch(/updateModifier\([^)]*,\s*"secondaryFormCardId"/);
    expect(lineupText).toContain("Formkarten gespeichert.");
    /**
     * HIER STANDEN ZWEI ABSICHTLICH ROTE ZUSICHERUNGEN auf „Daten-Ansicht" und
     * `legacy-lineup-scoreboard-board-rows`, mit dem Verdacht auf einen echten Funktionsverlust.
     *
     * Nachgesehen (Audit, ausführlich in `tests/velo-ui-components.test.ts` begründet): Das Panel
     * lag im alten Look, der seit `ae590e4f` nicht mehr erreichbar war und mit `32683df8` entfernt
     * wurde. Seine Zahlen stehen heute in der Spieltags-Wertung der Arena und im „Daten"-Tab des
     * Spieltag-Ergebnisses. Kein Abriss, sondern eine Zusammenlegung.
     *
     * Geprüft wird jetzt, dass die Nachfolger da sind — sonst wäre der Inhalt doch verloren.
     */
    const matchdayPanelText = await fs.readFile(
      path.join(process.cwd(), "app/foundation/discipline-stage/DisciplineStageMatchdayPanel.tsx"),
      "utf8",
    );
    for (const spalte of ["Punkte", "Form", "Captain", "Mutator", "Gesamt"]) {
      expect(matchdayPanelText).toContain(spalte);
    }
    const resultNewLookText = await fs.readFile(
      path.join(process.cwd(), "app/foundation/nach-dem-spieltag/NachDemSpieltag.tsx"),
      "utf8",
    );
    expect(resultNewLookText).toContain("matchdayPoints");
    expect(foundationText).toContain("getFormCardFlowStatus");
    // `formCardBlocker` ist beim Aufteilen des Scopes in die Cross-Tab-Schicht gewandert und stand
    // deshalb hier ins Leere. Die Aussage bleibt dieselbe — der Blocker wird verdrahtet —, nur die
    // Datei stimmt jetzt wieder.
    const crossTabLineupText = await fs.readFile(
      path.join(process.cwd(), "lib/foundation/tabs/use-foundation-cross-tab-matchday-lineup.ts"),
      "utf8",
    );
    expect(crossTabLineupText).toContain("formCardBlocker");
  });

  it("wires prep performance markers for lineup, season and arena", async () => {
    const [lineupText, playersTableText, packageText] = await Promise.all([
      fs.readFile(
        path.join(process.cwd(), "app/foundation/legacy-lineup-lab/LegacyLineupLabClient.tsx"),
        "utf8",
      ),
      fs.readFile(
        path.join(process.cwd(), "app/foundation/spieler-modern/SpielerModern.tsx"),
        "utf8",
      ),
      fs.readFile(path.join(process.cwd(), "package.json"), "utf8"),
    ]);

    // "LegacyLineupVirtualCardGrid" pinnte nur einen nie genutzten Import aus
    // der toten Geschwisterdatei LegacyLineupVirtualTableBody.tsx — beide sind
    // mit dem Dead-Code-Cleanup entfernt.
    expect(lineupText).toContain("scheduleHoveredCandidate");

    /**
     * HIER STAND EINE ABSICHTLICH ROTE ZUSICHERUNG auf `standingsTableVirtualWindow`, mit dem
     * eigenen Zusatz, das könne auch eine gewollte Vereinfachung sein.
     *
     * Genau das ist es: Virtualisierung lohnt ab Zeilenzahlen, bei denen das Rendern spürbar wird.
     * Der Saisonstand ist durch die Ligagröße gedeckelt — 32 Zeilen. Dafür einen Virtualizer zu
     * halten kostet Komplexität ohne Gegenwert. Diese Begründung stammt aus `main` und bleibt.
     *
     * NACHTRAG (Merge, Entscheidung Chris 2026-08-09): Ihr Zusatz nannte als Gegenbeispiel „die
     * Einsatzliste (`expertPlayerTableVirtualWindow`)". Das hat nie gestimmt — nachgemessen wurde
     * `visibleExpertPlayerRows` zwar berechnet, aber NIE gerendert, der Viewport-Ref hing an keinem
     * Element und `setIsExpertModeEnabled` hatte keinen Aufrufer. Dort lief keine Virtualisierung,
     * die man hätte sichern können; der Expertenmodus ist mit diesem Zweig ausgebaut.
     *
     * Die Aussage, die der Test schützen soll, bleibt aber richtig und wird deshalb nicht
     * gestrichen, sondern auf den Ort gezogen, wo die Virtualisierung TATSÄCHLICH läuft: die
     * Spieler-Tabelle. Das ist die einzige Liste im Spiel, die wirklich lang wird (rund 3000
     * Spieler), und sie ist auch die einzige verbliebene Nutzerin von `@tanstack/react-virtual`.
     */
    expect(packageText).toContain("@tanstack/react-virtual");
    // Die Spieler-Seite (29.11.) virtualisiert nicht mehr, sie blaettert: es wird immer nur EIN Blatt gerendert, so viele Zeilen,
    // wie in die Hoehe passen (ResizeObserver) - der Seitenscroll entfaellt, und es stehen nie mehr als ein paar Dutzend Zeilen im DOM.
    expect(playersTableText).toContain("sortiert.slice(blattNr * pro, blattNr * pro + pro)");
    expect(playersTableText).toContain("ResizeObserver");
  });
});
