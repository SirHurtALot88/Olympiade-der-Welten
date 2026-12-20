import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { entfaltungEinsatzFuer, entfaltungEinsatzSchalter, stempleEntfaltungEinsatz } from "@/lib/resolve/entfaltung-einsatz";

const ENV = ["OLY_ENTFALTUNG_EINSATZ", "NEXT_PUBLIC_OLY_ENTFALTUNG_EINSATZ"] as const;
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

describe("entfaltung-einsatz: Stempel und Rueckweg", () => {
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
    expect(entfaltungEinsatzSchalter()).toBe("neu");
    process.env.OLY_ENTFALTUNG_EINSATZ = "alt";
    expect(entfaltungEinsatzSchalter()).toBe("alt");
    process.env.OLY_ENTFALTUNG_EINSATZ = "irgendwas";
    expect(entfaltungEinsatzSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleEntfaltungEinsatz(spielstand());
    expect(gs.seasonState.entfaltungEinsatz).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleEntfaltungEinsatz(gs)).toBe(gs);
  });

  it("laufender Spielstand: bleibt bis zum Saisonwechsel alt (neuErstAbSaisonwechsel)", () => {
    const gs = stempleEntfaltungEinsatz(spielstand(["md-1"]));
    expect(entfaltungEinsatzFuer(gs, "md-1")).toBe("alt");
    expect(entfaltungEinsatzFuer(gs, "md-2")).toBe("alt");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleEntfaltungEinsatz(spielstand());
    process.env.OLY_ENTFALTUNG_EINSATZ = "alt";
    const mitRueckweg = stempleEntfaltungEinsatz({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(entfaltungEinsatzFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(entfaltungEinsatzFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Manager-Spielstand: Stempel \"gilt nicht\", nie die Einsatz-Regel", () => {
    const gs = stempleEntfaltungEinsatz({ ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never);
    expect(gs.seasonState.entfaltungEinsatz).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "alt" }] });
    expect(entfaltungEinsatzFuer(gs, "md-1")).toBe("alt");
  });
});
