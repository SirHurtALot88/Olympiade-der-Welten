import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { marktPreisGleichFuer, marktPreisGleichSchalter, stempleMarktPreisGleich } from "@/lib/resolve/markt-preis-gleich";

const ENV = ["OLY_MARKT_PREIS_GLEICH", "NEXT_PUBLIC_OLY_MARKT_PREIS_GLEICH"] as const;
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

describe("markt-preis-gleich: Stempel und Rueckweg", () => {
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
    expect(marktPreisGleichSchalter()).toBe("neu");
    process.env.OLY_MARKT_PREIS_GLEICH = "alt";
    expect(marktPreisGleichSchalter()).toBe("alt");
    process.env.OLY_MARKT_PREIS_GLEICH = "irgendwas";
    expect(marktPreisGleichSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleMarktPreisGleich(spielstand());
    expect(gs.seasonState.marktPreisGleich).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleMarktPreisGleich(gs)).toBe(gs);
  });

  it("laufender Spielstand: gebuchte Spieltage bleiben alt, der naechste wechselt", () => {
    const gs = stempleMarktPreisGleich(spielstand(["md-1"]));
    expect(marktPreisGleichFuer(gs, "md-1")).toBe("alt");
    expect(marktPreisGleichFuer(gs, "md-2")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleMarktPreisGleich(spielstand());
    process.env.OLY_MARKT_PREIS_GLEICH = "alt";
    const mitRueckweg = stempleMarktPreisGleich({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(marktPreisGleichFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(marktPreisGleichFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("gilt in jedem Spielmodus: auch ein Manager-Spielstand wird gestempelt", () => {
    const gs = stempleMarktPreisGleich({ ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never);
    expect(marktPreisGleichFuer(gs, "md-1")).toBe("neu");
  });
});
