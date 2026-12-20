import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  stempleZeitfahrenKontaktNaehe,
  zeitfahrenKontaktNaeheFuer,
  zeitfahrenKontaktNaeheSchalter,
  zeitfahrenKontaktNaeheUmschlag,
} from "@/lib/resolve/zeitfahren-kontakt-naehe";
import { stempleZeitfahrenRundfahrt } from "@/lib/resolve/zeitfahren-rundfahrt";
import { stempleRundfahrtUndAbschnitte } from "@/lib/resolve/strecken-abschnitte";
import { arenaFormatByDisciplineId } from "@/lib/resolve/climbing-format";

const ENV = [
  "OLY_ZEITFAHREN_KONTAKT_NAEHE",
  "NEXT_PUBLIC_OLY_ZEITFAHREN_KONTAKT_NAEHE",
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

describe("zeitfahren-kontakt-naehe: Stempel und Rueckweg", () => {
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
    expect(zeitfahrenKontaktNaeheSchalter()).toBe("alt");
    for (const w of ["neu", "an", "profil"]) {
      process.env.OLY_ZEITFAHREN_KONTAKT_NAEHE = w;
      expect(zeitfahrenKontaktNaeheSchalter()).toBe("neu");
    }
    for (const w of ["alt", "aus", "0", "false", "aus-sofort"]) {
      process.env.OLY_ZEITFAHREN_KONTAKT_NAEHE = w;
      expect(zeitfahrenKontaktNaeheSchalter()).toBe("alt");
    }
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent; ohne Schalter bleibt alles alt", () => {
    const gs = stempleZeitfahrenKontaktNaehe(spielstand());
    expect(gs.seasonState.zeitfahrenKontaktNaehe).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "alt" }] });
    expect(stempleZeitfahrenKontaktNaehe(gs)).toBe(gs);
    expect(zeitfahrenKontaktNaeheFuer(gs, "md-1")).toBe("alt");
    expect(zeitfahrenKontaktNaeheUmschlag(gs, "md-1")).toEqual({});
  });

  it("Schalter neu: neues Spiel ab Saison 1; laufende Saison faehrt zu Ende, ab der naechsten Saison neu", () => {
    process.env.OLY_ZEITFAHREN_KONTAKT_NAEHE = "neu";
    const neu = stempleZeitfahrenKontaktNaehe(spielstand());
    expect(zeitfahrenKontaktNaeheFuer(neu, "md-1")).toBe("neu");
    const laufend = stempleZeitfahrenKontaktNaehe(spielstand(["md-1"], "season-2"));
    expect(zeitfahrenKontaktNaeheFuer(laufend, "md-1")).toBe("alt");
    expect(zeitfahrenKontaktNaeheFuer(laufend, "md-2")).toBe("alt");
    const naechste = stempleZeitfahrenKontaktNaehe(spielstand([], "season-3"));
    expect(zeitfahrenKontaktNaeheFuer(naechste, "md-1")).toBe("neu");
  });

  it("Rueckweg alt wirkt fuer neue Saisons, ein gestempelter Spielstand behaelt seine Regel; Notbremse aus-sofort sofort", () => {
    process.env.OLY_ZEITFAHREN_KONTAKT_NAEHE = "neu";
    const gs = stempleZeitfahrenKontaktNaehe(spielstand());
    process.env.OLY_ZEITFAHREN_KONTAKT_NAEHE = "alt";
    expect(zeitfahrenKontaktNaeheFuer(gs, "md-1")).toBe("neu");
    process.env.OLY_ZEITFAHREN_KONTAKT_NAEHE = "aus-sofort";
    expect(zeitfahrenKontaktNaeheFuer(gs, "md-1")).toBe("alt");
  });

  it("Manager-Spielstand wird nicht gestempelt", () => {
    process.env.OLY_ZEITFAHREN_KONTAKT_NAEHE = "neu";
    const gs = { ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never;
    expect(zeitfahrenKontaktNaeheFuer(stempleZeitfahrenKontaktNaehe(gs), "md-1")).toBe("alt");
  });

  it("die gemeinsame Stempel-Kette der Rundfahrt setzt das Feld mit", () => {
    process.env.OLY_ZEITFAHREN_KONTAKT_NAEHE = "neu";
    const gs = stempleRundfahrtUndAbschnitte(spielstand());
    expect(gs.seasonState.zeitfahrenKontaktNaehe).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
  });

  it("Kader-Umschlag: nur mit Rundfahrt UND Stempel an, sonst byte-gleich", () => {
    process.env.OLY_ZEITFAHREN_KONTAKT_NAEHE = "neu";
    // nur Stempel an, keine Rundfahrt: kein Feld
    const nurProfil = stempleZeitfahrenKontaktNaehe(spielstand());
    expect(arenaFormatByDisciplineId(nurProfil, "md-1", "time-trial")).not.toHaveProperty("zeitfahrenKontaktNaehe");
    // beide an: Feld nur im Zeitfahren
    process.env.OLY_ZEITFAHREN_RUNDFAHRT = "rundfahrt";
    const beide = stempleZeitfahrenKontaktNaehe(stempleZeitfahrenRundfahrt(spielstand()));
    expect(arenaFormatByDisciplineId(beide, "md-1", "time-trial")?.zeitfahrenKontaktNaehe).toBe("neu");
    expect(arenaFormatByDisciplineId(beide, "md-1", "spurt")).not.toHaveProperty("zeitfahrenKontaktNaehe");
    // Rundfahrt ohne Profil: kein Feld
    delete process.env.OLY_ZEITFAHREN_KONTAKT_NAEHE;
    const nurRundfahrt = stempleZeitfahrenKontaktNaehe(stempleZeitfahrenRundfahrt(spielstand()));
    expect(arenaFormatByDisciplineId(nurRundfahrt, "md-1", "time-trial")).not.toHaveProperty("zeitfahrenKontaktNaehe");
  });
});
