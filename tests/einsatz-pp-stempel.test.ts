import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { hartKartenAusProtokoll } from "@/lib/resolve/schiri-karten";
import { einsatzAusKontakten, einsatzAusProtokoll, einsatzPpAus, einsatzPpFuer, einsatzPpSchalter, stempleEinsatzPp, stempleEinsatzPpNeuesSpiel } from "@/lib/resolve/einsatz-pp";

const ENV = ["OLY_EINSATZ_PP", "NEXT_PUBLIC_OLY_EINSATZ_PP"] as const;
const gemerkt: Record<string, string | undefined> = {};

function spielstand(gewertet: string[] = []) {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds: ["md-1", "md-2", "md-3"] },
    seasonState: {
      seasonId: "season-1",
      matchdayResults: gewertet.map((matchdayId) => ({ seasonId: "season-1", matchdayId })),
    },
  } as never;
}

describe("einsatz-pp: Stempel und Rueckweg", () => {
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

  it("Schalter: leer = neu, alt/aus = alt", () => {
    expect(einsatzPpSchalter()).toBe("neu");
    process.env.OLY_EINSATZ_PP = "alt";
    expect(einsatzPpSchalter()).toBe("alt");
    process.env.OLY_EINSATZ_PP = "irgendwas";
    expect(einsatzPpSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleEinsatzPpNeuesSpiel(spielstand());
    expect(gs.seasonState.einsatzPp).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleEinsatzPpNeuesSpiel(gs)).toBe(gs);
    expect(einsatzPpFuer(gs, "md-1")).toBe("neu");
  });

  it("laufender Spielstand ohne Stempel bleibt unveraendert", () => {
    const gs = spielstand(["md-1"]);
    expect(stempleEinsatzPp(gs)).toBe(gs);
    expect(einsatzPpFuer(gs, "md-2")).toBe("alt");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleEinsatzPpNeuesSpiel(spielstand());
    process.env.OLY_EINSATZ_PP = "alt";
    const zurueck = stempleEinsatzPp({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(einsatzPpFuer(zurueck, "md-1")).toBe("neu");
    expect(einsatzPpFuer(zurueck, "md-2")).toBe("alt");
  });
});

describe("einsatz-pp: Zahlen", () => {
  it("0,3 dann 0,2 dann 0,1, hoechstens 0,8", () => {
    expect([0, 1, 2, 3, 4, 5, 6, 40].map(einsatzPpAus)).toEqual([0, 0.3, 0.5, 0.6, 0.7, 0.8, 0.8, 0.8]);
  });

  it("Motor-Liste: nur eindeutige Namen", () => {
    expect(einsatzAusProtokoll([{ name: "A", n: 2 }, { name: "X", n: 1 }, { name: "A", n: 0 }, null], (n) => (n === "A" ? "p-a" : null))).toEqual([{ playerId: "p-a", n: 2 }]);
  });

  it("Zeitfahren: Sturz nur gegen Gegner, Hochziehen nur fuer die eigenen", () => {
    const b = (art: string, aTeamId: string, bTeamId: string) => ({ art, akteurId: `${art}-${bTeamId}`, akteurTeamId: aTeamId, zielId: "o", zielTeamId: bTeamId }) as never;
    expect(einsatzAusKontakten([b("sturz", "H", "G"), b("sturz", "H", "H"), b("hilfe", "H", "H"), b("hilfe", "H", "G")]).map((e) => e.playerId)).toEqual(["sturz-G", "hilfe-H"]);
  });
});

describe("Karten aus dem harten Spiel", () => {
  it("macht aus den Zaehlern je Figur einzelne Karten, unbekannte Namen fallen weg", () => {
    const karten = hartKartenAusProtokoll(
      [{ name: "Ada", gelb: 2, zeit: 1, rot: 0 }, { name: "Niemand", gelb: 1, zeit: 0, rot: 0 }],
      (name) => (name === "Ada" ? { playerId: "p1", teamId: "H" } : null),
    );
    expect(karten.map((k) => [k.art, k.spielerId, k.teamId, k.hart])).toEqual([["gelb", "p1", "H", true], ["gelb", "p1", "H", true], ["zeit", "p1", "H", true]]);
  });
});
