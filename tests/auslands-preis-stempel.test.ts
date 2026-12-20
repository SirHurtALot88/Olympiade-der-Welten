import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { auslandsPreisFuer, auslandsPreisSchalter, stempleAuslandsPreis } from "@/lib/resolve/auslands-preis";

const ENV = ["OLY_AUSLANDS_PREIS", "NEXT_PUBLIC_OLY_AUSLANDS_PREIS"] as const;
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

describe("auslands-preis: Stempel und Rueckweg", () => {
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
    expect(auslandsPreisSchalter()).toBe("neu");
    process.env.OLY_AUSLANDS_PREIS = "alt";
    expect(auslandsPreisSchalter()).toBe("alt");
    process.env.OLY_AUSLANDS_PREIS = "irgendwas";
    expect(auslandsPreisSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleAuslandsPreis(spielstand());
    expect(gs.seasonState.auslandsPreis).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleAuslandsPreis(gs)).toBe(gs);
  });

  it("laufender Spielstand: die Saison rechnet alt zu Ende, neu gilt erst ab dem Saisonwechsel", () => {
    const gs = stempleAuslandsPreis(spielstand(["md-1"]));
    expect(auslandsPreisFuer(gs, "md-1")).toBe("alt");
    expect(auslandsPreisFuer(gs, "md-2")).toBe("alt");
    const naechsteSaison = stempleAuslandsPreis({ ...gs, season: { id: "season-2", matchdayIds: ["md-1"] }, seasonState: { seasonId: "season-2", matchdayResults: [] } } as never);
    expect(auslandsPreisFuer(naechsteSaison, "md-1")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleAuslandsPreis(spielstand());
    process.env.OLY_AUSLANDS_PREIS = "alt";
    const mitRueckweg = stempleAuslandsPreis({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(auslandsPreisFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(auslandsPreisFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Manager-Spielstand: Regel gilt dort nie (alt)", () => {
    const gs = { ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never;
    expect(auslandsPreisFuer(stempleAuslandsPreis(gs), "md-1")).toBe("alt");
  });
});
