import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { kampfartNachtragFuer, kampfartNachtragSchalter, kampfartUmschlag, stempleKampfartNachtrag } from "@/lib/resolve/kampfart-nachtrag";

const ENV = ["OLY_KAMPFART_NACHTRAG", "NEXT_PUBLIC_OLY_KAMPFART_NACHTRAG"] as const;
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

describe("kampfart-nachtrag: Stempel und Rueckweg", () => {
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
    expect(kampfartNachtragSchalter()).toBe("neu");
    process.env.OLY_KAMPFART_NACHTRAG = "alt";
    expect(kampfartNachtragSchalter()).toBe("alt");
    process.env.OLY_KAMPFART_NACHTRAG = "irgendwas";
    expect(kampfartNachtragSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleKampfartNachtrag(spielstand());
    expect(gs.seasonState.kampfartNachtrag).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleKampfartNachtrag(gs)).toBe(gs);
  });

  it("laufender Spielstand: erst ab dem naechsten Saisonwechsel", () => {
    const gs = stempleKampfartNachtrag(spielstand(["md-1"]));
    expect(kampfartNachtragFuer(gs, "md-1")).toBe("alt");
    expect(kampfartNachtragFuer(gs, "md-2")).toBe("alt");
    const naechste = stempleKampfartNachtrag({ ...gs, season: { id: "season-2", matchdayIds: ["md-1"] }, seasonState: { ...gs.seasonState, seasonId: "season-2", matchdayResults: [] } } as never);
    expect(kampfartNachtragFuer(naechste, "md-1")).toBe("neu");
  });

  it("Umschlag: unter alt leer, neu reist mit; eigene Kampfart reist immer mit; andere Disziplinen nie", () => {
    const alt = stempleKampfartNachtrag(spielstand(["md-1"]));
    expect(kampfartUmschlag(alt, "tdm", "md-2")).toEqual({});
    const neu = stempleKampfartNachtrag(spielstand());
    expect(kampfartUmschlag(neu, "tdm", "md-1")).toEqual({ kampfartNachtrag: "an" });
    expect(kampfartUmschlag(neu, "hockey", "md-1")).toEqual({});
    const eigen = { ...(alt as object), players: [{ name: "Neu Figur", kampfart: { rolle: "magie", waffe: "stab", ruestung: "leicht", element: "eis" } }] } as never;
    expect(kampfartUmschlag(eigen, "mini-dm", "md-2")).toEqual({ kampfartEigen: { "Neu Figur": ["magie", "stab", 1, "eis"] } });
  });

});
