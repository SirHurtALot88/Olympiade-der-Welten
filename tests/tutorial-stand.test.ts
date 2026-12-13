import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { uebernehmeFremdeTeamsVomServer } from "@/lib/foundation/fremde-teams-schutz";
import { tutorialAktivAusEnv } from "@/lib/tutorial/tutorial-schalter";
import {
  istFrischerAnfang,
  normalisiereTutorialStand,
  pruefeTutorialAktion,
  setzeTutorialStand,
  tutorialBesitzerFuerTeam,
  tutorialStandFuer,
  TUTORIAL_STAND_LEER,
  wendeTutorialAktionAn,
} from "@/lib/tutorial/tutorial-stand";

function spiel(extra: Record<string, unknown> = {}, matchdayResults: unknown[] = []): GameState {
  return {
    saveVersion: 1,
    season: { id: "season-1", currentMatchday: 1, year: 1 },
    teams: [{ teamId: "t-chris" }, { teamId: "t-franky" }, { teamId: "t-ramona" }, { teamId: "t-ki" }],
    seasonState: {
      matchdayResults,
      teamControlSettings: {
        "t-chris": { teamId: "t-chris", controlMode: "manual", ownerId: "user_local" },
        "t-franky": { teamId: "t-franky", controlMode: "manual", ownerId: "franky_local" },
        "t-ramona": { teamId: "t-ramona", controlMode: "manual", ownerId: "ramona_local" },
        "t-ki": { teamId: "t-ki", controlMode: "ai", ownerId: "ai" },
      },
      ...extra,
    },
  } as unknown as GameState;
}

describe("Tutorial-Stand je Manager", () => {
  it("ohne Eintrag gilt der leere Stand; kaputte Eintraege werden bereinigt", () => {
    expect(tutorialStandFuer(spiel(), "user_local")).toEqual(TUTORIAL_STAND_LEER);
    expect(tutorialStandFuer(spiel(), null)).toEqual(TUTORIAL_STAND_LEER);
    const roh = normalisiereTutorialStand({ ersteSaison: "quatsch", kapitelFertig: ["ok", "NICHT ERLAUBT", 5, "ok"], gesehen: "x", seitenTouren: false });
    expect(roh).toEqual({ ersteSaison: "offen", kapitelFertig: ["ok"], gesehen: [], seitenTouren: false });
  });

  it("Fortschritt ist je Besitzer getrennt: Franky tourt, Chris bleibt unberuehrt", () => {
    let gs = spiel();
    gs = setzeTutorialStand(gs, "franky_local", { aktion: "start" });
    gs = setzeTutorialStand(gs, "franky_local", { aktion: "kapitel_fertig", kapitelId: "budget" });
    gs = setzeTutorialStand(gs, "ramona_local", { aktion: "nie" });
    expect(tutorialStandFuer(gs, "franky_local")).toMatchObject({ ersteSaison: "laeuft", kapitelFertig: ["budget"], seitenTouren: true });
    expect(tutorialStandFuer(gs, "ramona_local")).toMatchObject({ ersteSaison: "nie", seitenTouren: false });
    expect(gs.seasonState.tutorialStand?.["user_local"]).toBeUndefined();
    expect(tutorialStandFuer(gs, "user_local")).toEqual(TUTORIAL_STAND_LEER);
  });

  it("zweimal dieselbe Aktion aendert nichts mehr (derselbe Spielstand zurueck)", () => {
    const a = setzeTutorialStand(spiel(), "user_local", { aktion: "tour_gesehen", tourId: "markt" });
    const b = setzeTutorialStand(a, "user_local", { aktion: "tour_gesehen", tourId: "markt" });
    expect(b).toBe(a);
    expect(setzeTutorialStand(spiel(), "user_local", { aktion: "seitentouren", an: true })).toEqual(spiel());
  });

  it("start, spaeter, nie, fertig und zuruecksetzen setzen die richtigen Felder", () => {
    const s = { ...TUTORIAL_STAND_LEER };
    expect(wendeTutorialAktionAn(s, { aktion: "start" }).ersteSaison).toBe("laeuft");
    expect(wendeTutorialAktionAn(s, { aktion: "spaeter" })).toMatchObject({ ersteSaison: "spaeter", seitenTouren: true });
    expect(wendeTutorialAktionAn(s, { aktion: "nie" })).toMatchObject({ ersteSaison: "nie", seitenTouren: false });
    expect(wendeTutorialAktionAn({ ...s, ersteSaison: "laeuft" }, { aktion: "fertig" }).ersteSaison).toBe("fertig");
    expect(wendeTutorialAktionAn({ ...s, kapitelFertig: ["a"], gesehen: ["b"] }, { aktion: "zuruecksetzen" })).toEqual({ ...TUTORIAL_STAND_LEER, ersteSaison: "laeuft" });
  });

  it("Aktionen aus dem Netz werden geprueft", () => {
    expect(pruefeTutorialAktion({ aktion: "start" })).toEqual({ aktion: "start" });
    expect(pruefeTutorialAktion({ aktion: "kapitel_fertig", kapitelId: "budget" })).toEqual({ aktion: "kapitel_fertig", kapitelId: "budget" });
    expect(pruefeTutorialAktion({ aktion: "kapitel_fertig", kapitelId: "../x" })).toBeNull();
    expect(pruefeTutorialAktion({ aktion: "seitentouren", an: "ja" })).toBeNull();
    expect(pruefeTutorialAktion({ aktion: "loeschen" })).toBeNull();
    expect(pruefeTutorialAktion(null)).toBeNull();
  });

  it("Besitzer kommt aus dem Spielstand: menschliche Teams ja, KI-Team und unbekanntes Team nie", () => {
    const gs = spiel();
    expect(tutorialBesitzerFuerTeam(gs, "t-franky")).toBe("franky_local");
    expect(tutorialBesitzerFuerTeam(gs, "t-ramona")).toBe("ramona_local");
    expect(tutorialBesitzerFuerTeam(gs, "t-ki")).toBeNull();
    expect(tutorialBesitzerFuerTeam(gs, "gibt-es-nicht")).toBeNull();
    expect(tutorialBesitzerFuerTeam(gs, null)).toBeNull();
  });

  it("Start-Fenster nur am frischen Anfang der ersten Saison", () => {
    expect(istFrischerAnfang(spiel())).toBe(true);
    expect(istFrischerAnfang(spiel({}, [{ id: "r1" }]))).toBe(false);
    const spaeter = spiel();
    (spaeter.season as { currentMatchday: number }).currentMatchday = 7;
    expect(istFrischerAnfang(spaeter)).toBe(false);
    const saison2 = spiel();
    (saison2.season as { id: string; year: number }).id = "season-2";
    (saison2.season as { id: string; year: number }).year = 2;
    expect(istFrischerAnfang(saison2)).toBe(false);
  });

  it("Notbremse: OLY_TUTORIAL=aus schaltet ab, leer und alles andere laesst es an", () => {
    expect(tutorialAktivAusEnv("aus")).toBe(false);
    expect(tutorialAktivAusEnv("0")).toBe(false);
    expect(tutorialAktivAusEnv("")).toBe(true);
    expect(tutorialAktivAusEnv(undefined)).toBe(true);
    expect(tutorialAktivAusEnv("an")).toBe(true);
  });

  it("Kaderschutz: ein veralteter Browser ueberschreibt nur den eigenen Tutorial-Stand, nie den eines Mitspielers", () => {
    const grund = { players: [], rosters: [], contracts: [], transferListings: [], teamIdentities: [], merkliste: [] };
    const server = { ...spiel(), ...grund } as unknown as GameState;
    server.seasonState = spiel({ tutorialStand: { user_local: { ...TUTORIAL_STAND_LEER, ersteSaison: "laeuft" }, franky_local: { ...TUTORIAL_STAND_LEER, ersteSaison: "fertig" } } }).seasonState;
    const client = { ...spiel(), ...grund } as unknown as GameState;
    client.seasonState = spiel({ tutorialStand: { user_local: { ...TUTORIAL_STAND_LEER, ersteSaison: "nie" }, franky_local: { ...TUTORIAL_STAND_LEER, ersteSaison: "offen" } } }).seasonState;
    const aus = uebernehmeFremdeTeamsVomServer(client, server, "user_local", true);
    expect(aus.seasonState.tutorialStand?.["user_local"]?.ersteSaison).toBe("nie");
    expect(aus.seasonState.tutorialStand?.["franky_local"]?.ersteSaison).toBe("fertig");
  });
});

import { seitenTourenAutomatisch, TUTORIAL_STAND_LEER as LEER_STAND } from "@/lib/tutorial/tutorial-stand";

describe("Seiten-Touren automatisch", () => {
  it("laufender Stand (offen): kein Auto-Popup", () => {
    expect(seitenTourenAutomatisch({ ...LEER_STAND })).toBe(false);
  });
  it("neues Spiel nach Start-Fenster: Auto-Popup, ausser abgeschaltet oder nie", () => {
    expect(seitenTourenAutomatisch({ ...LEER_STAND, ersteSaison: "laeuft" })).toBe(true);
    expect(seitenTourenAutomatisch({ ...LEER_STAND, ersteSaison: "spaeter" })).toBe(true);
    expect(seitenTourenAutomatisch({ ...LEER_STAND, ersteSaison: "spaeter", seitenTouren: false })).toBe(false);
    expect(seitenTourenAutomatisch({ ...LEER_STAND, ersteSaison: "nie", seitenTouren: false })).toBe(false);
  });
});
