import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  stempleZeitfahrenEtappenProfil,
  zeitfahrenEtappenProfilFuer,
  zeitfahrenEtappenProfilSchalter,
  zeitfahrenEtappenProfilUmschlag,
} from "@/lib/resolve/zeitfahren-etappen-profil";
import { stempleZeitfahrenRundfahrt } from "@/lib/resolve/zeitfahren-rundfahrt";
import { stempleRundfahrtUndAbschnitte } from "@/lib/resolve/strecken-abschnitte";
import { arenaFormatByDisciplineId } from "@/lib/resolve/climbing-format";

const ENV = [
  "OLY_ZEITFAHREN_ETAPPEN_PROFIL",
  "NEXT_PUBLIC_OLY_ZEITFAHREN_ETAPPEN_PROFIL",
  "OLY_ZEITFAHREN_RUNDFAHRT",
  "NEXT_PUBLIC_OLY_ZEITFAHREN_RUNDFAHRT",
  "OLY_STRECKEN_ABSCHNITTE",
  "NEXT_PUBLIC_OLY_STRECKEN_ABSCHNITTE",
] as const;
const gemerkt: Record<string, string | undefined> = {};

function spielstand(gewertet: string[] = [], seasonId = "season-1") {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: seasonId, matchdayIds: ["md-1", "md-2", "md-3"] },
    seasonState: {
      seasonId,
      matchdayResults: gewertet.map((matchdayId) => ({ seasonId, matchdayId })),
    },
  } as never;
}

describe("zeitfahren-etappen-profil: Stempel und Rueckweg", () => {
  beforeEach(() => {
    for (const n of ENV) {
      gemerkt[n] = process.env[n];
      delete process.env[n];
    }
  });
  afterEach(() => {
    for (const n of ENV) {
      if (gemerkt[n] === undefined) delete process.env[n];
      else process.env[n] = gemerkt[n];
    }
  });

  it("Standard ist alt; neu/an/profil schaltet ein, alt/aus/aus-sofort aus", () => {
    expect(zeitfahrenEtappenProfilSchalter()).toBe("alt");
    for (const w of ["neu", "an", "profil"]) {
      process.env.OLY_ZEITFAHREN_ETAPPEN_PROFIL = w;
      expect(zeitfahrenEtappenProfilSchalter()).toBe("neu");
    }
    for (const w of ["alt", "aus", "0", "false", "aus-sofort"]) {
      process.env.OLY_ZEITFAHREN_ETAPPEN_PROFIL = w;
      expect(zeitfahrenEtappenProfilSchalter()).toBe("alt");
    }
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent; ohne Schalter bleibt alles alt", () => {
    const gs = stempleZeitfahrenEtappenProfil(spielstand());
    expect(gs.seasonState.zeitfahrenEtappenProfil).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "alt" }] });
    expect(stempleZeitfahrenEtappenProfil(gs)).toBe(gs);
    expect(zeitfahrenEtappenProfilFuer(gs, "md-1")).toBe("alt");
    expect(zeitfahrenEtappenProfilUmschlag(gs, "md-1")).toEqual({});
  });

  it("Schalter neu: neues Spiel ab Saison 1; laufende Saison faehrt zu Ende, ab der naechsten Saison neu", () => {
    process.env.OLY_ZEITFAHREN_ETAPPEN_PROFIL = "neu";
    const neu = stempleZeitfahrenEtappenProfil(spielstand());
    expect(zeitfahrenEtappenProfilFuer(neu, "md-1")).toBe("neu");
    const laufend = stempleZeitfahrenEtappenProfil(spielstand(["md-1"], "season-2"));
    expect(zeitfahrenEtappenProfilFuer(laufend, "md-1")).toBe("alt");
    expect(zeitfahrenEtappenProfilFuer(laufend, "md-2")).toBe("alt");
    const naechste = stempleZeitfahrenEtappenProfil(spielstand([], "season-3"));
    expect(zeitfahrenEtappenProfilFuer(naechste, "md-1")).toBe("neu");
  });

  it("Rueckweg alt wirkt fuer neue Saisons, ein gestempelter Spielstand behaelt seine Regel; Notbremse aus-sofort sofort", () => {
    process.env.OLY_ZEITFAHREN_ETAPPEN_PROFIL = "neu";
    const gs = stempleZeitfahrenEtappenProfil(spielstand());
    process.env.OLY_ZEITFAHREN_ETAPPEN_PROFIL = "alt";
    expect(zeitfahrenEtappenProfilFuer(gs, "md-1")).toBe("neu");
    process.env.OLY_ZEITFAHREN_ETAPPEN_PROFIL = "aus-sofort";
    expect(zeitfahrenEtappenProfilFuer(gs, "md-1")).toBe("alt");
  });

  it("Manager-Spielstand wird nicht gestempelt", () => {
    process.env.OLY_ZEITFAHREN_ETAPPEN_PROFIL = "neu";
    const gs = { ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never;
    expect(zeitfahrenEtappenProfilFuer(stempleZeitfahrenEtappenProfil(gs), "md-1")).toBe("alt");
  });

  it("die gemeinsame Stempel-Kette der Rundfahrt setzt das Feld mit", () => {
    process.env.OLY_ZEITFAHREN_ETAPPEN_PROFIL = "neu";
    const gs = stempleRundfahrtUndAbschnitte(spielstand());
    expect(gs.seasonState.zeitfahrenEtappenProfil).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
  });

  it("Kader-Umschlag: nur mit Rundfahrt UND Stempel an, sonst byte-gleich", () => {
    process.env.OLY_ZEITFAHREN_ETAPPEN_PROFIL = "neu";
    // nur Stempel an, keine Rundfahrt: kein Feld
    const nurProfil = stempleZeitfahrenEtappenProfil(spielstand());
    expect(arenaFormatByDisciplineId(nurProfil, "md-1", "time-trial")).not.toHaveProperty("zeitfahrenEtappenProfil");
    // beide an: Feld nur im Zeitfahren
    process.env.OLY_ZEITFAHREN_RUNDFAHRT = "rundfahrt";
    const beide = stempleZeitfahrenEtappenProfil(stempleZeitfahrenRundfahrt(spielstand()));
    expect(arenaFormatByDisciplineId(beide, "md-1", "time-trial")?.zeitfahrenEtappenProfil).toBe("neu");
    expect(arenaFormatByDisciplineId(beide, "md-1", "spurt")).not.toHaveProperty("zeitfahrenEtappenProfil");
    // Rundfahrt ohne Profil: kein Feld
    delete process.env.OLY_ZEITFAHREN_ETAPPEN_PROFIL;
    const nurRundfahrt = stempleZeitfahrenEtappenProfil(stempleZeitfahrenRundfahrt(spielstand()));
    expect(arenaFormatByDisciplineId(nurRundfahrt, "md-1", "time-trial")).not.toHaveProperty("zeitfahrenEtappenProfil");
  });
});
