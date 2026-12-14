import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  streckenAbschnitteFuer,
  streckenAbschnitteSchalter,
  streckenAbschnitteUmschlag,
  stempleStreckenAbschnitte,
} from "@/lib/resolve/strecken-abschnitte";
import { stempleZeitfahrenRundfahrt } from "@/lib/resolve/zeitfahren-rundfahrt";
import { arenaFormatByDisciplineId } from "@/lib/resolve/climbing-format";

const ENV = ["OLY_STRECKEN_ABSCHNITTE", "NEXT_PUBLIC_OLY_STRECKEN_ABSCHNITTE", "OLY_ZEITFAHREN_RUNDFAHRT", "NEXT_PUBLIC_OLY_ZEITFAHREN_RUNDFAHRT"] as const;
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

describe("strecken-abschnitte: Stempel und Rueckweg", () => {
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

  it("Standard ist aus; abschnitte/an/neu schaltet ein, alt/aus/aus-sofort aus", () => {
    expect(streckenAbschnitteSchalter()).toBe("aus");
    for (const w of ["abschnitte", "an", "neu"]) {
      process.env.OLY_STRECKEN_ABSCHNITTE = w;
      expect(streckenAbschnitteSchalter()).toBe("abschnitte");
    }
    for (const w of ["alt", "aus", "0", "false", "aus-sofort"]) {
      process.env.OLY_STRECKEN_ABSCHNITTE = w;
      expect(streckenAbschnitteSchalter()).toBe("aus");
    }
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent; ohne Schalter bleibt alles aus", () => {
    const gs = stempleStreckenAbschnitte(spielstand());
    expect(gs.seasonState.streckenAbschnitte).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "aus" }] });
    expect(stempleStreckenAbschnitte(gs)).toBe(gs);
    expect(streckenAbschnitteFuer(gs, "md-1")).toBe("aus");
    expect(streckenAbschnitteUmschlag(gs, "md-1")).toEqual({});
  });

  it("Schalter abschnitte: neues Spiel ab Saison 1; laufende Saison faehrt zu Ende, ab der naechsten Saison neu", () => {
    process.env.OLY_STRECKEN_ABSCHNITTE = "abschnitte";
    const neu = stempleStreckenAbschnitte(spielstand());
    expect(streckenAbschnitteFuer(neu, "md-1")).toBe("abschnitte");
    const laufend = stempleStreckenAbschnitte(spielstand(["md-1"], "season-2"));
    expect(streckenAbschnitteFuer(laufend, "md-1")).toBe("aus");
    expect(streckenAbschnitteFuer(laufend, "md-2")).toBe("aus");
    const naechste = stempleStreckenAbschnitte(spielstand([], "season-3"));
    expect(streckenAbschnitteFuer(naechste, "md-1")).toBe("abschnitte");
  });

  it("Rueckweg aus wirkt fuer neue Saisons, ein gestempelter Spielstand behaelt seine Regel; Notbremse aus-sofort sofort", () => {
    process.env.OLY_STRECKEN_ABSCHNITTE = "abschnitte";
    const gs = stempleStreckenAbschnitte(spielstand());
    process.env.OLY_STRECKEN_ABSCHNITTE = "aus";
    expect(streckenAbschnitteFuer(gs, "md-1")).toBe("abschnitte");
    process.env.OLY_STRECKEN_ABSCHNITTE = "aus-sofort";
    expect(streckenAbschnitteFuer(gs, "md-1")).toBe("aus");
  });

  it("Manager-Spielstand wird nicht gestempelt", () => {
    process.env.OLY_STRECKEN_ABSCHNITTE = "abschnitte";
    const gs = { ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never;
    expect(streckenAbschnitteFuer(stempleStreckenAbschnitte(gs), "md-1")).toBe("aus");
  });

  it("Kader-Umschlag: nur mit Rundfahrt UND Stempel an, sonst byte-gleich", () => {
    // nur Stempel an, keine Rundfahrt: kein Feld
    process.env.OLY_STRECKEN_ABSCHNITTE = "abschnitte";
    const nurAbschnitte = stempleStreckenAbschnitte(spielstand());
    expect(arenaFormatByDisciplineId(nurAbschnitte, "md-1", "time-trial")).not.toHaveProperty("streckenAbschnitte");
    // beide an: Feld nur im Zeitfahren
    process.env.OLY_ZEITFAHREN_RUNDFAHRT = "rundfahrt";
    const beide = stempleStreckenAbschnitte(stempleZeitfahrenRundfahrt(spielstand()));
    expect(arenaFormatByDisciplineId(beide, "md-1", "time-trial")?.streckenAbschnitte).toBe("abschnitte");
    expect(arenaFormatByDisciplineId(beide, "md-1", "spurt")).not.toHaveProperty("streckenAbschnitte");
    // Rundfahrt ohne Abschnitte: kein Feld
    delete process.env.OLY_STRECKEN_ABSCHNITTE;
    const nurRundfahrt = stempleStreckenAbschnitte(stempleZeitfahrenRundfahrt(spielstand()));
    expect(arenaFormatByDisciplineId(nurRundfahrt, "md-1", "time-trial")).not.toHaveProperty("streckenAbschnitte");
  });
});
