import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import {
  istNeuesSpiel,
  leererTutorialStand,
  normalisiereTutorialStand,
  setzeTutorialStand,
  tutorialBesitzerFuerTeam,
  tutorialServerAktiv,
  tutorialStandFuer,
} from "@/lib/tutorial/tutorial-stand";

/**
 * Tutorial-Stand (07.12.): je Besitzer im Spielstand, nie je Team, nie hart ein Name. Notbremse `OLY_TUTORIAL=aus`.
 */
function spielstand(extra: Partial<GameState["seasonState"]> = {}, seasonId = "season-1"): GameState {
  return {
    season: { id: seasonId },
    seasonState: {
      seasonId,
      teamControlSettings: {
        "t-chris": { teamId: "t-chris", controlMode: "manual", ownerId: "user_local" },
        "t-franky": { teamId: "t-franky", controlMode: "manual", ownerId: "franky_local" },
        "t-ramona": { teamId: "t-ramona", controlMode: "manual", ownerId: "ramona_local" },
        "t-ki": { teamId: "t-ki", controlMode: "ai", ownerId: null },
      },
      ...extra,
    },
    teams: [{ teamId: "t-ki" }, { teamId: "t-chris" }, { teamId: "t-franky" }, { teamId: "t-ramona" }],
  } as unknown as GameState;
}

describe("Tutorial-Stand je Manager", () => {
  it("der Besitzer kommt aus dem Spielstand des Teams, KI-Teams haben keinen (nie teams[0])", () => {
    const gs = spielstand();
    expect(tutorialBesitzerFuerTeam(gs, "t-franky")).toBe("franky_local");
    expect(tutorialBesitzerFuerTeam(gs, "t-ramona")).toBe("ramona_local");
    expect(tutorialBesitzerFuerTeam(gs, "t-ki")).toBeNull();
    expect(tutorialBesitzerFuerTeam(gs, null)).toBeNull();
  });

  it("jeder Manager hat seinen eigenen Eintrag; ein Schreiben ruehrt die anderen nicht an", () => {
    let gs = spielstand();
    gs = setzeTutorialStand(gs, "user_local", { ...leererTutorialStand(), ersteSaison: "laeuft", erledigt: ["taktgeber"] });
    gs = setzeTutorialStand(gs, "franky_local", { ...leererTutorialStand(), ersteSaison: "nie", seitenTouren: false });
    expect(tutorialStandFuer(gs, "user_local").ersteSaison).toBe("laeuft");
    expect(tutorialStandFuer(gs, "user_local").erledigt).toEqual(["taktgeber"]);
    expect(tutorialStandFuer(gs, "franky_local").ersteSaison).toBe("nie");
    expect(tutorialStandFuer(gs, "ramona_local")).toEqual(leererTutorialStand());
  });

  it("zweimal denselben Stand schreiben aendert den Spielstand nicht (idempotent)", () => {
    const stand = { ...leererTutorialStand(), ersteSaison: "laeuft" as const, erledigt: ["a"] };
    const eins = setzeTutorialStand(spielstand(), "user_local", stand);
    expect(setzeTutorialStand(eins, "user_local", { ...stand })).toBe(eins);
  });

  it("normalisiert Muell: unbekannte Werte fallen auf die Voreinstellung, Listen werden bereinigt und gekappt", () => {
    const roh = { ersteSaison: "bogus", ersteSaisonSchritt: 5, erledigt: ["a", "a", 3, "", "x".repeat(200), "b"], gesehen: "nein", seitenTouren: "ja" };
    expect(normalisiereTutorialStand(roh)).toEqual({ ersteSaison: "offen", ersteSaisonSchritt: null, erledigt: ["a", "b"], gesehen: [], seitenTouren: true });
    expect(normalisiereTutorialStand(null)).toEqual(leererTutorialStand());
    const viele = normalisiereTutorialStand({ erledigt: Array.from({ length: 500 }, (_, i) => `s${i}`) });
    expect(viele.erledigt).toHaveLength(120);
  });

  it("Notbremse OLY_TUTORIAL=aus (auch aus-sofort, 0, off) schaltet ab, leer und alles andere bleibt an", () => {
    expect(tutorialServerAktiv({})).toBe(true);
    expect(tutorialServerAktiv({ OLY_TUTORIAL: "" })).toBe(true);
    for (const wert of ["aus", "AUS", " aus-sofort ", "0", "off", "false"]) expect(tutorialServerAktiv({ OLY_TUTORIAL: wert })).toBe(false);
  });

  it("neues Spiel = Saison 1 ohne gewerteten Spieltag; laufende Spielstaende bekommen kein Start-Fenster", () => {
    expect(istNeuesSpiel(spielstand())).toBe(true);
    expect(istNeuesSpiel(spielstand({ matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] as never }))).toBe(false);
    expect(istNeuesSpiel(spielstand({}, "season-3"))).toBe(false);
    // Draft schon begonnen (Spiel mitten im Aufbau): laufender Spielstand, kein Start-Fenster.
    expect(istNeuesSpiel(spielstand({ ligaDraft: { verlauf: [{ nr: 1 }] } as never }))).toBe(false);
    expect(istNeuesSpiel(spielstand({ ligaDraft: { verlauf: [] } as never }))).toBe(true);
  });
});
