import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { auslandBuchungFuer, auslandBuchungSchalter, stempleAuslandBuchung } from "@/lib/resolve/ausland-buchung";

const ENV = ["OLY_AUSLAND_BUCHUNG", "NEXT_PUBLIC_OLY_AUSLAND_BUCHUNG"] as const;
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

describe("ausland-buchung: Stempel und Rueckweg", () => {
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
    expect(auslandBuchungSchalter()).toBe("neu");
    process.env.OLY_AUSLAND_BUCHUNG = "alt";
    expect(auslandBuchungSchalter()).toBe("alt");
    process.env.OLY_AUSLAND_BUCHUNG = "irgendwas";
    expect(auslandBuchungSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleAuslandBuchung(spielstand());
    expect(gs.seasonState.auslandBuchung).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleAuslandBuchung(gs)).toBe(gs);
  });

  it("laufender Spielstand: die Saison rechnet alt zu Ende, neu gilt erst ab dem Saisonwechsel", () => {
    const gs = stempleAuslandBuchung(spielstand(["md-1"]));
    expect(auslandBuchungFuer(gs, "md-1")).toBe("alt");
    expect(auslandBuchungFuer(gs, "md-2")).toBe("alt");
    const naechsteSaison = stempleAuslandBuchung({ ...gs, season: { id: "season-2", matchdayIds: ["md-1"] }, seasonState: { seasonId: "season-2", matchdayResults: [] } } as never);
    expect(auslandBuchungFuer(naechsteSaison, "md-1")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleAuslandBuchung(spielstand());
    process.env.OLY_AUSLAND_BUCHUNG = "alt";
    const mitRueckweg = stempleAuslandBuchung({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(auslandBuchungFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(auslandBuchungFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Manager-Spielstand: Regel gilt dort nie (alt)", () => {
    const gs = { ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never;
    expect(auslandBuchungFuer(stempleAuslandBuchung(gs), "md-1")).toBe("alt");
  });
});
