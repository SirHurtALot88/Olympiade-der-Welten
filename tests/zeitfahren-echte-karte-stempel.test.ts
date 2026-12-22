import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { zeitfahrenEchteKarteFuer, zeitfahrenEchteKarteSchalter, zeitfahrenEchteKarteUmschlag, stempleZeitfahrenEchteKarte } from "@/lib/resolve/zeitfahren-echte-karte";

const ENV = ["OLY_ZEITFAHREN_KARTE", "NEXT_PUBLIC_OLY_ZEITFAHREN_KARTE"] as const;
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

describe("zeitfahren-echte-karte: Stempel und Rueckweg", () => {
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
    expect(zeitfahrenEchteKarteSchalter()).toBe("neu");
    process.env.OLY_ZEITFAHREN_KARTE = "alt";
    expect(zeitfahrenEchteKarteSchalter()).toBe("alt");
    process.env.OLY_ZEITFAHREN_KARTE = "irgendwas";
    expect(zeitfahrenEchteKarteSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleZeitfahrenEchteKarte(spielstand());
    expect(gs.seasonState.zeitfahrenEchteKarte).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleZeitfahrenEchteKarte(gs)).toBe(gs);
  });

  it("laufender Spielstand: gebuchte Spieltage bleiben alt, der naechste wechselt", () => {
    const gs = stempleZeitfahrenEchteKarte(spielstand(["md-1"]));
    expect(zeitfahrenEchteKarteFuer(gs, "md-1")).toBe("alt");
    expect(zeitfahrenEchteKarteFuer(gs, "md-2")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleZeitfahrenEchteKarte(spielstand());
    process.env.OLY_ZEITFAHREN_KARTE = "alt";
    const mitRueckweg = stempleZeitfahrenEchteKarte({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(zeitfahrenEchteKarteFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(zeitfahrenEchteKarteFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Notbremse aus-sofort wirkt auch auf gestempelte Spiele", () => {
    const gs = stempleZeitfahrenEchteKarte(spielstand());
    process.env.OLY_ZEITFAHREN_KARTE = "aus-sofort";
    expect(zeitfahrenEchteKarteFuer(gs, "md-1")).toBe("alt");
  });

  it("Umschlag: nur in einer Rundfahrt ein Feld, sonst byte-gleich leer", () => {
    expect(zeitfahrenEchteKarteUmschlag(spielstand(), "md-1")).toEqual({});
    const gs = spielstand() as unknown as { seasonState: Record<string, unknown> };
    gs.seasonState.zeitfahrenRundfahrt = { seasonId: "season-1", wechsel: [{ ab: null, format: "rundfahrt" }] };
    expect(zeitfahrenEchteKarteUmschlag(gs as never, "md-1")).toEqual({ zeitfahrenKarte: "echt" });
  });

  it("Manager-Spielstand wird nicht gestempelt", () => {
    const gs = { ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never;
    expect(zeitfahrenEchteKarteFuer(stempleZeitfahrenEchteKarte(gs), "md-1")).toBe("alt");
  });
});
