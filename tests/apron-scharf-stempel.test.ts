import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { apronScharfFuer, apronScharfSchalter, stempleApronScharf } from "@/lib/resolve/apron-scharf";

const ENV = ["OLY_APRON_SCHARF", "NEXT_PUBLIC_OLY_APRON_SCHARF"] as const;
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

describe("apron-scharf: Stempel und Rueckweg", () => {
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
    expect(apronScharfSchalter()).toBe("neu");
    process.env.OLY_APRON_SCHARF = "alt";
    expect(apronScharfSchalter()).toBe("alt");
    process.env.OLY_APRON_SCHARF = "irgendwas";
    expect(apronScharfSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleApronScharf(spielstand());
    expect(gs.seasonState.apronScharf).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleApronScharf(gs)).toBe(gs);
  });

  it("laufender Spielstand: die Saison rechnet alt zu Ende, neu gilt erst ab dem Saisonwechsel", () => {
    const gs = stempleApronScharf(spielstand(["md-1"]));
    expect(apronScharfFuer(gs, "md-1")).toBe("alt");
    expect(apronScharfFuer(gs, "md-2")).toBe("alt");
    const naechsteSaison = stempleApronScharf({ ...gs, season: { id: "season-2", matchdayIds: ["md-1"] }, seasonState: { seasonId: "season-2", matchdayResults: [] } } as never);
    expect(apronScharfFuer(naechsteSaison, "md-1")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleApronScharf(spielstand());
    process.env.OLY_APRON_SCHARF = "alt";
    const mitRueckweg = stempleApronScharf({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(apronScharfFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(apronScharfFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Manager-Spielstand: Regel gilt dort nie (alt)", () => {
    const gs = { ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never;
    expect(apronScharfFuer(stempleApronScharf(gs), "md-1")).toBe("alt");
  });
});

describe("apron-scharf: Linien", () => {
  it("Linien: alt 1,2/1,4, neu 1,05/1,20, scharf 1,00/1,15 (nur mit apronRegel neu)", async () => {
    const { apronLinienFaktoren } = await import("@/lib/season/apron-service");
    const mit = (regel: "alt" | "neu", scharf: "alt" | "neu") =>
      ({
        scenarioMeta: { gameMode: "battle" },
        season: { id: "season-1", matchdayIds: ["md-1"] },
        seasonState: {
          seasonId: "season-1",
          apronRegel: { seasonId: "season-1", wechsel: [{ ab: null, format: regel }] },
          apronScharf: { seasonId: "season-1", wechsel: [{ ab: null, format: scharf }] },
        },
      }) as never;
    expect(apronLinienFaktoren(mit("alt", "neu"))).toEqual({ line1: 1.2, line2: 1.4 });
    expect(apronLinienFaktoren(mit("neu", "alt"))).toEqual({ line1: 1.05, line2: 1.2 });
    expect(apronLinienFaktoren(mit("neu", "neu"))).toEqual({ line1: 1.0, line2: 1.15 });
  });
});
