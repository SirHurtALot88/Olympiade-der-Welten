import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { verletzungsKatalogFuer, verletzungsKatalogSchalter, stempleVerletzungsKatalog } from "@/lib/resolve/verletzungs-katalog";

const ENV = ["OLY_VERLETZUNG_KATALOG", "NEXT_PUBLIC_OLY_VERLETZUNG_KATALOG"] as const;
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

describe("verletzungs-katalog: Stempel und Rueckweg", () => {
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
    expect(verletzungsKatalogSchalter()).toBe("neu");
    process.env.OLY_VERLETZUNG_KATALOG = "alt";
    expect(verletzungsKatalogSchalter()).toBe("alt");
    process.env.OLY_VERLETZUNG_KATALOG = "irgendwas";
    expect(verletzungsKatalogSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleVerletzungsKatalog(spielstand());
    expect(gs.seasonState.verletzungsKatalog).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleVerletzungsKatalog(gs)).toBe(gs);
  });

  it("laufender Spielstand: gebuchte Spieltage bleiben alt, der naechste wechselt", () => {
    const gs = stempleVerletzungsKatalog(spielstand(["md-1"]));
    expect(verletzungsKatalogFuer(gs, "md-1")).toBe("alt");
    expect(verletzungsKatalogFuer(gs, "md-2")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleVerletzungsKatalog(spielstand());
    process.env.OLY_VERLETZUNG_KATALOG = "alt";
    const mitRueckweg = stempleVerletzungsKatalog({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(verletzungsKatalogFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(verletzungsKatalogFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Manager-Spielstand: die Regel gilt dort nicht", () => {
    const gs = stempleVerletzungsKatalog({ ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never);
    expect(verletzungsKatalogFuer(gs, "md-1")).toBe("alt");
  });
});
