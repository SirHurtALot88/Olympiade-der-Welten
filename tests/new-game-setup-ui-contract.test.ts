import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import { buildNewGameStateFromBaseline, previewNewGameSetup } from "@/lib/game/new-game-setup-service";

// Startseite im neuen Stil (30.11., Mockup public/mockups/neues-spiel-modern-30-11.html): der Anlege-Assistent ist die Ansicht „Neues Spiel“ der Startseite
// (app/start-modern/NeuesSpielSicht.tsx, Zustand in use-neues-spiel.ts, Klub-Raster in KlubRaster.tsx). Die Einstellungen (EinstellungenModern.tsx) kennen ihn nicht
// mehr. Die Shell (use-foundation-shell-router-body-scope.tsx / FoundationShellRouterBody.tsx) behaelt nur noch die Saison-Info nach dem Anlegen.
const lesen = (relativ: string) => fs.readFileSync(path.join(process.cwd(), relativ), "utf8");
const neuSichtPath = "app/start-modern/NeuesSpielSicht.tsx";
const hookPath = "app/start-modern/use-neues-spiel.ts";
const rasterPath = "app/start-modern/KlubRaster.tsx";
const homePath = "app/HomePageClient.tsx";
const modelPath = "app/start-modern/start-modern-model.ts";
const shellRouterBodyScopePath = path.join(
  process.cwd(),
  "lib/foundation/tabs/use-foundation-shell-router-body-scope.tsx",
);
const shellRouterBodyPath = path.join(process.cwd(), "app/foundation/FoundationShellRouterBody.tsx");

describe("new game setup UI contract", () => {
  it("exposes the New Game wizard with preview/confirm controls", () => {
    const source = `${lesen(neuSichtPath)}\n${lesen(hookPath)}\n${lesen(homePath)}`;

    expect(source).toContain('data-testid="new-game-setup-wizard"');
    expect(source).toContain("Setup prüfen");
    expect(source).toContain("Neues Spiel anlegen");
    expect(source).toContain("Online 4v4");
    expect(source).toContain("/api/new-game");
    // Die Schnellwahl legt die Klubs der Vorlagen aus den Konstanten des Hooks, nicht aus einem zweiten Raster.
    expect(source).toContain("ONLINE_CHRIS_KLUBS");
    /*
     * Genau ein Klub-Raster entscheidet, wem ein Team gehoert (`new-game-ownership-picker`); ein zweites Einzel-Dropdown gibt es nicht. Ein Klick geht durch
     * `klubKlick(besitz, teamId, pinsel)`: dort steht die Obergrenze von vier Klubs je Mensch, zweiter Klick gibt den Klub an die KI zurueck.
     */
    expect(lesen(rasterPath)).toContain('data-testid="new-game-ownership-picker"');
    expect(lesen(hookPath)).toContain("klubKlick(besitz, teamId, pinsel)");
    expect(lesen(modelPath)).toContain("export const MAX_KLUBS_JE_MENSCH = 4;");
  });

  it("ein Solo-Spielstand mit GENAU EINEM eigenen Team ist weiterhin möglich", () => {
    // Der Wert-Nachweis: der Aufbau akzeptiert eine Ein-Team-Auswahl,
    // stellt genau ein Team unter eigene Steuerung und überlässt den Rest der KI.
    const vorschau = previewNewGameSetup({ presetId: "custom", chrisTeamIds: ["M-M"], frankyTeamIds: [] });

    expect(vorschau.chrisTeamIds).toEqual(["M-M"]);
    expect(vorschau.counts.chris).toBe(1);
    expect(vorschau.counts.franky).toBe(0);
    expect(vorschau.blockers).toEqual([]);
    // "manual" = vom Menschen gesteuert (die KI-Teams tragen "ai") — gemessen, nicht angenommen.
    expect(vorschau.teams.find((team) => team.teamId === "M-M")?.controlMode).toBe("manual");
    expect(vorschau.teams.find((team) => team.teamId === "M-M")?.ownerLabel).toBe("Chris");
    expect(vorschau.aiTeamIds).toHaveLength(vorschau.counts.total - 1);
    expect(vorschau.aiTeamIds).not.toContain("M-M");

    // Und die Mehrfachauswahl desselben Rasters funktioniert genauso (1–4 Teams).
    const vier = previewNewGameSetup({ presetId: "custom", chrisTeamIds: ["M-M", "D-P", "P-S", "V-W"], frankyTeamIds: [] });
    expect(vier.counts.chris).toBe(4);
    expect(vier.blockers).toEqual([]);
  });

  /**
   * Wem ein Team gehoert, wird GENAU EINMAL entschieden: beim Anlegen des Spielstands. Chris: „ich will keine spielstände mehr reparieren, hau es raus mach mir nur
   * einen sauber verknüpften weg für die zukunft damit ich sauber bin!“ Siehe `tests/ein-weg-zum-neuen-spielstand.test.ts` fuer den vollstaendigen Vertrag.
   */
  it("entscheidet die Zuordnung nur noch beim Anlegen — alles andere zeigt sie an", () => {
    const einstellungen = lesen("app/foundation/einstellungen-modern/EinstellungenModern.tsx");

    expect(einstellungen).not.toContain('data-testid="current-save-ownership-cards"');
    expect(einstellungen).not.toContain('data-testid="solo-player-team-select"');
    expect(einstellungen).not.toContain('data-testid="game-mode-ownership-picker"');
    expect(einstellungen).not.toContain('data-testid="game-mode-ownership-panel"');
    expect(lesen("app/start-modern/SpielstaendeSicht.tsx")).toContain('data-testid="game-mode-ownership-readonly"');
  });

  /**
   * Moduswahl im Anlege-Assistenten (docs/design/battle-mode-spielmodus-plan.md, Abschnitt 3.1 / Abschnitt 4 PR 4). Drei Aussagen, in genau der Reihenfolge, in der ein
   * Nutzer sie erlebt: der Umschalter ist da, er steht VOR dem Klub-Raster, und die Wahl landet wirklich im Payload.
   */
  it("bietet die Moduswahl an, vor dem Klub-Raster, und schickt den Wert mit", () => {
    const neu = lesen(neuSichtPath);
    const hook = lesen(hookPath);

    // (a) Sichtbar: der Umschalter samt beider Kacheln, VOR dem Klub-Raster.
    expect(neu).toContain('data-testid="new-game-mode-picker"');
    expect(neu).toContain('"new-game-mode-manager"');
    expect(neu).toContain('"new-game-mode-battle"');
    expect(neu).toContain("Manager Mode");
    expect(neu).toContain("Battle Mode");
    expect(neu.indexOf('data-testid="new-game-mode-picker"')).toBeLessThan(neu.indexOf("<KlubRaster"));

    // (b) Die Auswahl aendert den Payload-Wert: EIN Aufruf an /api/new-game (Vorschau wie Anlegen laufen durch `rufeApi`), und dessen Body traegt `gameMode`.
    //     Ein zweiter Aufruf-Ort waere die Stelle, an der Vorschau und Anlegen auseinanderlaufen koennten (Plan-Abschnitt 2.3).
    expect(hook.match(/fetch\("\/api\/new-game"/g) ?? []).toHaveLength(1);
    expect(hook).toContain("gameMode: modus,");

    // (c) Der Wechsel verwirft die geprüfte Vorschau — sonst legte der alte confirmToken ein Spiel im alten Modus an.
    expect(hook).toMatch(/const setModus = \(m: GameMode\) => \{[\s\S]*?verwirfPruefung\(\);/);
  });

  it("die beiden Kachel-Werte legen wirklich unterschiedliche Spielstaende an", () => {
    /*
     * Der Wert-Nachweis zu (b) oben: die beiden Zeichenketten, die die Kacheln senden ("manager"/"battle"), sind genau die, die der Aufbau versteht — ein
     * Vertipper an der Kachel liefe sonst still als Manager Mode durch, weil `normalizeBody()` in app/api/new-game/route.ts alles ausser "battle" auf "manager" faellt.
     * Der vollstaendige Nachweis am Spielstand steht in tests/new-game-setup-service.test.ts.
     */
    const manager = buildNewGameStateFromBaseline({ presetId: "custom", chrisTeamIds: ["M-M"], gameMode: "manager" });
    const battle = buildNewGameStateFromBaseline({ presetId: "custom", chrisTeamIds: ["M-M"], gameMode: "battle" });

    expect(manager.gameState.scenarioMeta?.gameMode).toBe("manager");
    expect(Object.keys(manager.gameState.seasonState.leagueByTeamId ?? {})).toHaveLength(0);

    expect(battle.gameState.scenarioMeta?.gameMode).toBe("battle");
    expect(Object.keys(battle.gameState.seasonState.leagueByTeamId ?? {})).toHaveLength(
      battle.gameState.teams.length,
    );
  }, 120_000);

  it("keeps Online 4v4 ownership preset visible in the client", () => {
    const hook = lesen(hookPath);

    // Der Modus lebt im Anlege-Assistenten (dort werden die Klubs verteilt) — die Vorlage Online 4v4 bleibt in der Schnellwahl.
    expect(`${lesen(neuSichtPath)}\n${hook}`).toContain("online_4v4");
    expect(hook).toContain('export const ONLINE_CHRIS_KLUBS = ["P-S", "D-P", "M-M", "V-W"];');
    expect(hook).toContain('export const ONLINE_FRANKY_KLUBS = ["M-S", "P-C", "C-S", "G-G"];');
  });

  /**
   * 19.11. (Chris: „bitte im battle mode auch liga 2 auswählbar machen für spieler!“): das Klub-Raster zeigt im Battle-Mode-Schritt auch Liga-2-Klubs, und weder der
   * Modus-Wechsel noch der Klick werfen Liga-2-Teams aus der Auswahl. Die Wert-Seite steht in tests/new-game-setup-service.test.ts.
   */
  it("zeigt Liga-2-Klubs im Battle-Mode-Schritt als waehlbar", () => {
    const raster = lesen(rasterPath);
    const hook = lesen(hookPath);

    // Beide Ligen stehen im Raster; kein Filter auf Liga 1, kein Klick-Verbot auf Liga 2.
    expect(raster).toContain('(["liga1", "liga2"] as const).map');
    expect(hook).not.toContain("isLiga2TeamId");
    expect(hook).not.toContain("battle_mode_liga2_team_not_selectable");
    // Warnungen der Vorschau bleiben lesbar (formatCockpitReason), nicht als Rohcode.
    expect(lesen(neuSichtPath)).toMatch(/vorschau\.warnings\.map\(\(w\) => formatCockpitReason\(w\)\)\.join\(" · "\)/);
  });

  it("lets the season briefing complete and continue the setup flow", () => {
    const shellRouterBodyText = fs.readFileSync(shellRouterBodyPath, "utf8");
    const scopeSource = fs.readFileSync(shellRouterBodyScopePath, "utf8");
    const persistSource = fs.readFileSync(
      path.join(process.cwd(), "lib/foundation/tabs/use-foundation-persist.ts"),
      "utf8",
    );
    // Saison-Info im neuen Stil (21.11.): Backdrop, Ladehinweis und Erledigt-Knopf sitzen in SaisonInfoModern.
    const saisonInfoSource = fs.readFileSync(path.join(process.cwd(), "app/foundation/season-briefing/SaisonInfoModern.tsx"), "utf8");
    const source = `${shellRouterBodyText}\n${scopeSource}\n${persistSource}\n${saisonInfoSource}`;

    expect(source).toContain("completeSeasonBriefingAndContinue");
    // Vor dem Startdraft führt „Erledigt“ erst zum Vorstand bzw. Sponsor (23.12.), sonst in den normalen Ablauf.
    expect(source).toContain("onErledigt={saisonEinstiegErledigt}");
    expect(source).toContain("if (!startStand) return completeSeasonBriefingAndContinue();");
    expect(saisonInfoSource).toMatch(/onClick=\{p\.onErledigt\}[\s\S]*?>\s*Erledigt\s*<\/button>/);
    expect(source).toContain('closeSeasonBriefing(false)');
    expect(source).toContain("seasonBriefingDismissedRef");
    expect(source).toContain("writeSeasonBriefingDismissedToStorage");
    expect(source).toContain("readSeasonBriefingDismissedFromStorage");
    expect(source).toContain("shouldSuppressSeasonBriefingReopen");
    expect(source).toContain("shouldAutoOpenSeasonBriefing");
    expect(source).not.toContain("closeFoundationDrilldownPanel();\n    }\n  };\n  const completeSeasonBriefingAndContinue");
    expect(source).toContain('data-testid="season-briefing-backdrop"');
    expect(source).toContain("seasonBriefingScheduleReady");
    expect(source).toContain('data-testid="season-briefing-loading"');
    expect(source).toContain("foundation-modal-backdrop");
    // Moved into its own hook (use-foundation-persist.ts) during the perf
    // split; `gameState` param renamed to `input.gameState` with a `?? 0`
    // fallback added, same underlying value.
    expect(source).toContain("expectedSaveVersion: input.gameState.saveVersion ?? 0");
  });
});
