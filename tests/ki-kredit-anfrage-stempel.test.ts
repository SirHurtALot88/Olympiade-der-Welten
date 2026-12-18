import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { kiKreditAnfrageFuer, kiKreditAnfrageSchalter, stempleKiKreditAnfrage } from "@/lib/resolve/ki-kredit-anfrage";

const ENV = ["OLY_KI_KREDIT_ANFRAGE", "NEXT_PUBLIC_OLY_KI_KREDIT_ANFRAGE"] as const;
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

describe("ki-kredit-anfrage: Stempel und Rueckweg", () => {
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
    expect(kiKreditAnfrageSchalter()).toBe("neu");
    process.env.OLY_KI_KREDIT_ANFRAGE = "alt";
    expect(kiKreditAnfrageSchalter()).toBe("alt");
    process.env.OLY_KI_KREDIT_ANFRAGE = "irgendwas";
    expect(kiKreditAnfrageSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleKiKreditAnfrage(spielstand());
    expect(gs.seasonState.kiKreditAnfrage).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleKiKreditAnfrage(gs)).toBe(gs);
  });

  it("laufender Spielstand: die Saison bleibt alt, erst der Saisonwechsel schaltet auf neu (wie im Modul dokumentiert)", () => {
    const gs = stempleKiKreditAnfrage(spielstand(["md-1"]));
    expect(kiKreditAnfrageFuer(gs, "md-1")).toBe("alt");
    expect(kiKreditAnfrageFuer(gs, "md-2")).toBe("alt");
    const naechsteSaison = stempleKiKreditAnfrage({
      ...spielstand(),
      season: { id: "season-2", matchdayIds: ["md-1", "md-2", "md-3"] },
      seasonState: { seasonId: "season-2", matchdayResults: [], kiKreditAnfrage: gs.seasonState.kiKreditAnfrage },
    } as never);
    expect(kiKreditAnfrageFuer(naechsteSaison, "md-1")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleKiKreditAnfrage(spielstand());
    process.env.OLY_KI_KREDIT_ANFRAGE = "alt";
    const mitRueckweg = stempleKiKreditAnfrage({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(kiKreditAnfrageFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(kiKreditAnfrageFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("auch ein Manager-Spielstand wird gestempelt (die Regel gilt fuer jeden Spielstand mit menschlichem Team)", () => {
    const gs = { ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never;
    expect(stempleKiKreditAnfrage(gs).seasonState.kiKreditAnfrage).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
  });
});
