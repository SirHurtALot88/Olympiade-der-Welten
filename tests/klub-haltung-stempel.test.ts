import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { klubHaltungFuer, klubHaltungSchalter, stempleKlubHaltung } from "@/lib/resolve/klub-haltung";

const ENV = ["OLY_KI_HALTUNG", "NEXT_PUBLIC_OLY_KI_HALTUNG"] as const;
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

describe("klub-haltung: Stempel und Rueckweg", () => {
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
    expect(klubHaltungSchalter()).toBe("neu");
    process.env.OLY_KI_HALTUNG = "alt";
    expect(klubHaltungSchalter()).toBe("alt");
    process.env.OLY_KI_HALTUNG = "irgendwas";
    expect(klubHaltungSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleKlubHaltung(spielstand());
    expect(gs.seasonState.klubHaltung).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleKlubHaltung(gs)).toBe(gs);
  });

  it("laufender Spielstand: gebuchte Spieltage bleiben alt, der naechste wechselt", () => {
    const gs = stempleKlubHaltung(spielstand(["md-1"]));
    expect(klubHaltungFuer(gs, "md-1")).toBe("alt");
    expect(klubHaltungFuer(gs, "md-2")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleKlubHaltung(spielstand());
    process.env.OLY_KI_HALTUNG = "alt";
    const mitRueckweg = stempleKlubHaltung({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(klubHaltungFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(klubHaltungFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Manager-Spielstand: die Regel gilt dort nicht", () => {
    const gs = stempleKlubHaltung({ ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never);
    expect(klubHaltungFuer(gs, "md-1")).toBe("alt");
  });
});
