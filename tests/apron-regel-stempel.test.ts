import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { apronRegelFuer, apronRegelSchalter, stempleApronRegel } from "@/lib/resolve/apron-regel";

const ENV = ["OLY_APRON_REGEL", "NEXT_PUBLIC_OLY_APRON_REGEL"] as const;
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

describe("apron-regel: Stempel und Rueckweg", () => {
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
    expect(apronRegelSchalter()).toBe("neu");
    process.env.OLY_APRON_REGEL = "alt";
    expect(apronRegelSchalter()).toBe("alt");
    process.env.OLY_APRON_REGEL = "irgendwas";
    expect(apronRegelSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleApronRegel(spielstand());
    expect(gs.seasonState.apronRegel).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleApronRegel(gs)).toBe(gs);
  });

  it("laufender Spielstand: die Saison rechnet alt zu Ende, neu gilt erst ab dem Saisonwechsel", () => {
    const gs = stempleApronRegel(spielstand(["md-1"]));
    expect(apronRegelFuer(gs, "md-1")).toBe("alt");
    expect(apronRegelFuer(gs, "md-2")).toBe("alt");
    const naechsteSaison = stempleApronRegel({ ...gs, season: { id: "season-2", matchdayIds: ["md-1"] }, seasonState: { seasonId: "season-2", matchdayResults: [] } } as never);
    expect(apronRegelFuer(naechsteSaison, "md-1")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleApronRegel(spielstand());
    process.env.OLY_APRON_REGEL = "alt";
    const mitRueckweg = stempleApronRegel({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(apronRegelFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(apronRegelFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Manager-Spielstand: Regel gilt dort nie (alt)", () => {
    const gs = { ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never;
    expect(apronRegelFuer(stempleApronRegel(gs), "md-1")).toBe("alt");
  });
});
