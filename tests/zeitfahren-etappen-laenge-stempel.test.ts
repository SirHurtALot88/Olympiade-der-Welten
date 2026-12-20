import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  stempleZeitfahrenEtappenLaenge,
  zeitfahrenEtappenLaengeFuer,
  zeitfahrenEtappenLaengeSchalter,
  zeitfahrenEtappenLaengeUmschlag,
} from "@/lib/resolve/zeitfahren-etappen-laenge";
import { stempleZeitfahrenRundfahrt } from "@/lib/resolve/zeitfahren-rundfahrt";
import { stempleRundfahrtUndAbschnitte } from "@/lib/resolve/strecken-abschnitte";
import { arenaFormatByDisciplineId } from "@/lib/resolve/climbing-format";

const ENV = [
  "OLY_ZEITFAHREN_ETAPPEN_LAENGE",
  "NEXT_PUBLIC_OLY_ZEITFAHREN_ETAPPEN_LAENGE",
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

describe("zeitfahren-etappen-laenge: Stempel und Rueckweg", () => {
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

  it("Standard ist alt; neu/an/lang schaltet ein, alt/aus/aus-sofort aus", () => {
    expect(zeitfahrenEtappenLaengeSchalter()).toBe("alt");
    for (const w of ["neu", "an", "lang"]) {
      process.env.OLY_ZEITFAHREN_ETAPPEN_LAENGE = w;
      expect(zeitfahrenEtappenLaengeSchalter()).toBe("neu");
    }
    for (const w of ["alt", "aus", "0", "false", "aus-sofort"]) {
      process.env.OLY_ZEITFAHREN_ETAPPEN_LAENGE = w;
      expect(zeitfahrenEtappenLaengeSchalter()).toBe("alt");
    }
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent; ohne Schalter bleibt alles alt", () => {
    const gs = stempleZeitfahrenEtappenLaenge(spielstand());
    expect(gs.seasonState.zeitfahrenEtappenLaenge).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "alt" }] });
    expect(stempleZeitfahrenEtappenLaenge(gs)).toBe(gs);
    expect(zeitfahrenEtappenLaengeFuer(gs, "md-1")).toBe("alt");
    expect(zeitfahrenEtappenLaengeUmschlag(gs, "md-1")).toEqual({});
  });

  it("Schalter neu: neues Spiel ab Saison 1; laufende Saison faehrt zu Ende, ab der naechsten Saison neu", () => {
    process.env.OLY_ZEITFAHREN_ETAPPEN_LAENGE = "neu";
    const neu = stempleZeitfahrenEtappenLaenge(spielstand());
    expect(zeitfahrenEtappenLaengeFuer(neu, "md-1")).toBe("neu");
    const laufend = stempleZeitfahrenEtappenLaenge(spielstand(["md-1"], "season-2"));
    expect(zeitfahrenEtappenLaengeFuer(laufend, "md-1")).toBe("alt");
    expect(zeitfahrenEtappenLaengeFuer(laufend, "md-2")).toBe("alt");
    const naechste = stempleZeitfahrenEtappenLaenge(spielstand([], "season-3"));
    expect(zeitfahrenEtappenLaengeFuer(naechste, "md-1")).toBe("neu");
  });

  it("Rueckweg alt wirkt fuer neue Saisons, ein gestempelter Spielstand behaelt seine Regel; Notbremse aus-sofort sofort", () => {
    process.env.OLY_ZEITFAHREN_ETAPPEN_LAENGE = "neu";
    const gs = stempleZeitfahrenEtappenLaenge(spielstand());
    process.env.OLY_ZEITFAHREN_ETAPPEN_LAENGE = "alt";
    expect(zeitfahrenEtappenLaengeFuer(gs, "md-1")).toBe("neu");
    process.env.OLY_ZEITFAHREN_ETAPPEN_LAENGE = "aus-sofort";
    expect(zeitfahrenEtappenLaengeFuer(gs, "md-1")).toBe("alt");
  });

  it("Manager-Spielstand wird nicht gestempelt", () => {
    process.env.OLY_ZEITFAHREN_ETAPPEN_LAENGE = "neu";
    const gs = { ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never;
    expect(zeitfahrenEtappenLaengeFuer(stempleZeitfahrenEtappenLaenge(gs), "md-1")).toBe("alt");
  });

  it("die gemeinsame Stempel-Kette der Rundfahrt setzt das Feld mit", () => {
    process.env.OLY_ZEITFAHREN_ETAPPEN_LAENGE = "neu";
    const gs = stempleRundfahrtUndAbschnitte(spielstand());
    expect(gs.seasonState.zeitfahrenEtappenLaenge).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
  });

  it("Kader-Umschlag: nur mit Rundfahrt UND Stempel an, sonst byte-gleich", () => {
    process.env.OLY_ZEITFAHREN_ETAPPEN_LAENGE = "neu";
    // nur Stempel an, keine Rundfahrt: kein Feld
    const nurLaenge = stempleZeitfahrenEtappenLaenge(spielstand());
    expect(arenaFormatByDisciplineId(nurLaenge, "md-1", "time-trial")).not.toHaveProperty("zeitfahrenEtappenLaenge");
    // beide an: Feld nur im Zeitfahren
    process.env.OLY_ZEITFAHREN_RUNDFAHRT = "rundfahrt";
    const beide = stempleZeitfahrenEtappenLaenge(stempleZeitfahrenRundfahrt(spielstand()));
    expect(arenaFormatByDisciplineId(beide, "md-1", "time-trial")?.zeitfahrenEtappenLaenge).toBe("lang");
    expect(arenaFormatByDisciplineId(beide, "md-1", "spurt")).not.toHaveProperty("zeitfahrenEtappenLaenge");
    // Rundfahrt ohne Laenge: kein Feld
    delete process.env.OLY_ZEITFAHREN_ETAPPEN_LAENGE;
    const nurRundfahrt = stempleZeitfahrenEtappenLaenge(stempleZeitfahrenRundfahrt(spielstand()));
    expect(arenaFormatByDisciplineId(nurRundfahrt, "md-1", "time-trial")).not.toHaveProperty("zeitfahrenEtappenLaenge");
  });
});
