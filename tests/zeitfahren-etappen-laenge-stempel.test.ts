import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { zeitfahrenEtappenLaengeFuer, zeitfahrenEtappenLaengeSchalter, stempleZeitfahrenEtappenLaenge } from "@/lib/resolve/zeitfahren-etappen-laenge";
import { stempleRundfahrtUndAbschnitte, streckenAbschnitteUmschlag } from "@/lib/resolve/strecken-abschnitte";
import { arenaFormatByDisciplineId } from "@/lib/resolve/climbing-format";

const ENV = [
  "OLY_ZEITFAHREN_ETAPPEN_LAENGE", "NEXT_PUBLIC_OLY_ZEITFAHREN_ETAPPEN_LAENGE",
  "OLY_STRECKEN_ABSCHNITTE", "NEXT_PUBLIC_OLY_STRECKEN_ABSCHNITTE",
  "OLY_ZEITFAHREN_RUNDFAHRT", "NEXT_PUBLIC_OLY_ZEITFAHREN_RUNDFAHRT",
] as const;
const gemerkt: Record<string, string | undefined> = {};

function spielstand(gewertet: string[] = [], seasonId = "season-1") {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: seasonId, matchdayIds: ["md-1", "md-2", "md-3"] },
    seasonState: { seasonId, matchdayResults: gewertet.map((matchdayId) => ({ seasonId, matchdayId })) },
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

  it("Standard im Code ist alt; neu/an schaltet ein, alt/aus/aus-sofort aus", () => {
    expect(zeitfahrenEtappenLaengeSchalter()).toBe("alt");
    for (const w of ["neu", "an"]) {
      process.env.OLY_ZEITFAHREN_ETAPPEN_LAENGE = w;
      expect(zeitfahrenEtappenLaengeSchalter()).toBe("neu");
    }
    for (const w of ["alt", "aus", "0", "false", "aus-sofort"]) {
      process.env.OLY_ZEITFAHREN_ETAPPEN_LAENGE = w;
      expect(zeitfahrenEtappenLaengeSchalter()).toBe("alt");
    }
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    process.env.OLY_ZEITFAHREN_ETAPPEN_LAENGE = "neu";
    const gs = stempleZeitfahrenEtappenLaenge(spielstand());
    expect(gs.seasonState.zeitfahrenEtappenLaenge).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleZeitfahrenEtappenLaenge(gs)).toBe(gs);
  });

  it("laufende Saison faehrt zu Ende, ab der naechsten Saison neu", () => {
    process.env.OLY_ZEITFAHREN_ETAPPEN_LAENGE = "neu";
    const laufend = stempleZeitfahrenEtappenLaenge(spielstand(["md-1"], "season-2"));
    expect(zeitfahrenEtappenLaengeFuer(laufend, "md-2")).toBe("alt");
    const naechste = stempleZeitfahrenEtappenLaenge(spielstand([], "season-3"));
    expect(zeitfahrenEtappenLaengeFuer(naechste, "md-1")).toBe("neu");
  });

  it("Rueckweg wirkt nur fuer neue Saisons; Notbremse aus-sofort sofort", () => {
    process.env.OLY_ZEITFAHREN_ETAPPEN_LAENGE = "neu";
    const gs = stempleZeitfahrenEtappenLaenge(spielstand());
    process.env.OLY_ZEITFAHREN_ETAPPEN_LAENGE = "alt";
    expect(zeitfahrenEtappenLaengeFuer(gs, "md-1")).toBe("neu");
    process.env.OLY_ZEITFAHREN_ETAPPEN_LAENGE = "aus-sofort";
    expect(zeitfahrenEtappenLaengeFuer(gs, "md-1")).toBe("alt");
  });

  it("Kader-Umschlag: Feld nur mit Rundfahrt, Abschnitten UND Etappen-Laenge, sonst byte-gleich", () => {
    process.env.OLY_ZEITFAHREN_RUNDFAHRT = "rundfahrt";
    process.env.OLY_STRECKEN_ABSCHNITTE = "abschnitte";
    const ohne = stempleRundfahrtUndAbschnitte(spielstand());
    expect(streckenAbschnitteUmschlag(ohne, "md-1")).toEqual({ streckenAbschnitte: "abschnitte" });
    process.env.OLY_ZEITFAHREN_ETAPPEN_LAENGE = "neu";
    const mit = stempleRundfahrtUndAbschnitte(spielstand([], "season-2"));
    expect(streckenAbschnitteUmschlag(mit, "md-1")).toEqual({ streckenAbschnitte: "abschnitte", zeitfahrenEtappenLaenge: "neu" });
    expect(arenaFormatByDisciplineId(mit, "md-1", "time-trial")).toMatchObject({ zeitfahrenEtappenLaenge: "neu" });
    expect(arenaFormatByDisciplineId(mit, "md-1", "spurt")).not.toHaveProperty("zeitfahrenEtappenLaenge");
  });
});
