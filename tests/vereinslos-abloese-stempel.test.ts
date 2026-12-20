import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { vereinslosAbloeseFuer, vereinslosAbloeseSchalter, stempleVereinslosAbloese } from "@/lib/resolve/vereinslos-abloese";

const ENV = ["OLY_VEREINSLOS_ABLOESE", "NEXT_PUBLIC_OLY_VEREINSLOS_ABLOESE"] as const;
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

describe("vereinslos-abloese: Stempel und Rueckweg", () => {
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
    expect(vereinslosAbloeseSchalter()).toBe("neu");
    process.env.OLY_VEREINSLOS_ABLOESE = "alt";
    expect(vereinslosAbloeseSchalter()).toBe("alt");
    process.env.OLY_VEREINSLOS_ABLOESE = "irgendwas";
    expect(vereinslosAbloeseSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleVereinslosAbloese(spielstand());
    expect(gs.seasonState.vereinslosAbloese).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleVereinslosAbloese(gs)).toBe(gs);
  });

  it("laufender Spielstand: die Saison rechnet alt zu Ende, neu gilt erst ab dem Saisonwechsel", () => {
    const gs = stempleVereinslosAbloese(spielstand(["md-1"]));
    expect(vereinslosAbloeseFuer(gs, "md-1")).toBe("alt");
    expect(vereinslosAbloeseFuer(gs, "md-2")).toBe("alt");
    const naechsteSaison = stempleVereinslosAbloese({ ...gs, season: { id: "season-2", matchdayIds: ["md-1"] }, seasonState: { seasonId: "season-2", matchdayResults: [] } } as never);
    expect(vereinslosAbloeseFuer(naechsteSaison, "md-1")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleVereinslosAbloese(spielstand());
    process.env.OLY_VEREINSLOS_ABLOESE = "alt";
    const mitRueckweg = stempleVereinslosAbloese({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(vereinslosAbloeseFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(vereinslosAbloeseFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("gilt in jedem Modus (vertragsende und Verkauf gibt es auch im Manager-Modus)", () => {
    const gs = stempleVereinslosAbloese({ ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never) as never as { seasonState: { vereinslosAbloese?: unknown } };
    expect(gs.seasonState.vereinslosAbloese).toBeTruthy();
  });
});
