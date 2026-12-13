import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { saisonZuwachsDeckelFuer, saisonZuwachsDeckelSchalter, stempleSaisonZuwachsDeckel } from "@/lib/resolve/saison-zuwachs-deckel";

const ENV = ["OLY_SAISON_ZUWACHS_DECKEL", "NEXT_PUBLIC_OLY_SAISON_ZUWACHS_DECKEL"] as const;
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

describe("saison-zuwachs-deckel: Stempel und Rueckweg", () => {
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
    expect(saisonZuwachsDeckelSchalter()).toBe("neu");
    process.env.OLY_SAISON_ZUWACHS_DECKEL = "alt";
    expect(saisonZuwachsDeckelSchalter()).toBe("alt");
    process.env.OLY_SAISON_ZUWACHS_DECKEL = "irgendwas";
    expect(saisonZuwachsDeckelSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleSaisonZuwachsDeckel(spielstand());
    expect(gs.seasonState.saisonZuwachsDeckel).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleSaisonZuwachsDeckel(gs)).toBe(gs);
  });

  it("laufender Spielstand: gebuchte Spieltage bleiben alt, der naechste wechselt", () => {
    const gs = stempleSaisonZuwachsDeckel(spielstand(["md-1"]));
    expect(saisonZuwachsDeckelFuer(gs, "md-1")).toBe("alt");
    expect(saisonZuwachsDeckelFuer(gs, "md-2")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleSaisonZuwachsDeckel(spielstand());
    process.env.OLY_SAISON_ZUWACHS_DECKEL = "alt";
    const mitRueckweg = stempleSaisonZuwachsDeckel({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(saisonZuwachsDeckelFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(saisonZuwachsDeckelFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Manager-Spielstand bekommt den Stempel auch (die Entwicklung selbst gibt es nur im Battle-Modus, dort greift der Deckel)", () => {
    const gs = { ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never;
    expect(saisonZuwachsDeckelFuer(stempleSaisonZuwachsDeckel(gs), "md-1")).toBe("neu");
  });
});
