import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { forderungAufschlagAktivFuer, forderungAufschlagFuer, forderungAufschlagSchalter, stempleForderungAufschlag } from "@/lib/resolve/forderung-aufschlag";
import { verlaengerungLeistungAktivFuer, verlaengerungLeistungFuer, verlaengerungLeistungSchalter, stempleVerlaengerungLeistung } from "@/lib/resolve/verlaengerung-leistung";
import { stempleVerhandlungRegel } from "@/lib/resolve/verhandlung-regel";

const ENV = [
  "OLY_FORDERUNG_AUFSCHLAG",
  "NEXT_PUBLIC_OLY_FORDERUNG_AUFSCHLAG",
  "OLY_VERLAENGERUNG_LEISTUNG",
  "NEXT_PUBLIC_OLY_VERLAENGERUNG_LEISTUNG",
  "OLY_VERHANDLUNG",
  "NEXT_PUBLIC_OLY_VERHANDLUNG",
] as const;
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

function alleStempeln(gs: never) {
  return stempleVerhandlungRegel(stempleForderungAufschlag(stempleVerlaengerungLeistung(gs)));
}

describe("forderung-aufschlag und verlaengerung-leistung: Stempel, Rueckweg, Oberschalter", () => {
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

  it("Schalter: leer = neu (Standard seit 19.12.), neu/an = neu, aus/alt = alt", () => {
    expect(forderungAufschlagSchalter()).toBe("neu");
    expect(verlaengerungLeistungSchalter()).toBe("neu");
    process.env.OLY_FORDERUNG_AUFSCHLAG = "neu";
    process.env.OLY_VERLAENGERUNG_LEISTUNG = "an";
    expect(forderungAufschlagSchalter()).toBe("neu");
    expect(verlaengerungLeistungSchalter()).toBe("neu");
    process.env.OLY_FORDERUNG_AUFSCHLAG = "aus";
    process.env.OLY_VERLAENGERUNG_LEISTUNG = "alt";
    expect(forderungAufschlagSchalter()).toBe("alt");
    expect(verlaengerungLeistungSchalter()).toBe("alt");
  });

  it("neues Spiel: Stempel ab Saisonbeginn auf neu, idempotent, mit Oberschalter aktiv", () => {
    const gs = alleStempeln(spielstand());
    expect(gs.seasonState.forderungAufschlag).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(gs.seasonState.verlaengerungLeistung).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleForderungAufschlag(gs)).toBe(gs);
    expect(stempleVerlaengerungLeistung(gs)).toBe(gs);
    expect(forderungAufschlagAktivFuer(gs, "md-1")).toBe(true);
    expect(verlaengerungLeistungAktivFuer(gs, "md-1")).toBe(true);
  });

  it("neues Spiel mit Rueckweg alt: Stempel alt, nichts aktiv", () => {
    process.env.OLY_FORDERUNG_AUFSCHLAG = "alt";
    process.env.OLY_VERLAENGERUNG_LEISTUNG = "alt";
    const gs = alleStempeln(spielstand());
    expect(gs.seasonState.forderungAufschlag).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "alt" }] });
    expect(forderungAufschlagAktivFuer(gs, "md-1")).toBe(false);
    expect(verlaengerungLeistungAktivFuer(gs, "md-1")).toBe(false);
  });

  it("Unterstempel wirken nur mit dem Oberschalter OLY_VERHANDLUNG=neu", () => {
    process.env.OLY_VERHANDLUNG = "alt";
    const ohneOber = alleStempeln(spielstand());
    expect(forderungAufschlagFuer(ohneOber, "md-1")).toBe("neu");
    expect(forderungAufschlagAktivFuer(ohneOber, "md-1")).toBe(false);
    expect(verlaengerungLeistungAktivFuer(ohneOber, "md-1")).toBe(false);
    delete process.env.OLY_VERHANDLUNG;
    const mitOber = alleStempeln(spielstand());
    expect(forderungAufschlagAktivFuer(mitOber, "md-1")).toBe(true);
    expect(verlaengerungLeistungAktivFuer(mitOber, "md-1")).toBe(true);
    // Notbremse des Oberschalters schaltet beide ab.
    process.env.OLY_VERHANDLUNG = "alt-sofort";
    expect(forderungAufschlagAktivFuer(mitOber, "md-1")).toBe(false);
    expect(verlaengerungLeistungAktivFuer(mitOber, "md-1")).toBe(false);
  });

  it("einzeln abschaltbar: V4 an, L2 aus", () => {
    process.env.OLY_VERLAENGERUNG_LEISTUNG = "alt";
    const gs = alleStempeln(spielstand());
    expect(forderungAufschlagAktivFuer(gs, "md-1")).toBe(true);
    expect(verlaengerungLeistungAktivFuer(gs, "md-1")).toBe(false);
  });

  it("laufender Spielstand: gebuchte Spieltage bleiben alt, der naechste wechselt", () => {
    const gs = stempleForderungAufschlag(spielstand(["md-1"]));
    expect(forderungAufschlagFuer(gs, "md-1")).toBe("alt");
    expect(forderungAufschlagFuer(gs, "md-2")).toBe("neu");
    expect(verlaengerungLeistungFuer(stempleVerlaengerungLeistung(spielstand(["md-1"])), "md-2")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    process.env.OLY_FORDERUNG_AUFSCHLAG = "neu";
    const gs = stempleForderungAufschlag(spielstand());
    process.env.OLY_FORDERUNG_AUFSCHLAG = "alt";
    const mitRueckweg = stempleForderungAufschlag({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(forderungAufschlagFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(forderungAufschlagFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("ohne Spielstand ist nichts aktiv", () => {
    expect(forderungAufschlagAktivFuer(null)).toBe(false);
    expect(verlaengerungLeistungAktivFuer(undefined)).toBe(false);
  });
});
