import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { kiKaufpreisAktivFuer, kiKaufpreisFuer, kiKaufpreisSchalter, stempleKiKaufpreis, stempleKiKaufpreisNeuesSpiel } from "@/lib/resolve/ki-kaufpreis";

const ENV = ["OLY_KI_KAUFPREIS", "NEXT_PUBLIC_OLY_KI_KAUFPREIS"] as const;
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

describe("ki-kaufpreis: Stempel und Rueckweg", () => {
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
    expect(kiKaufpreisSchalter()).toBe("neu");
    process.env.OLY_KI_KAUFPREIS = "alt";
    expect(kiKaufpreisSchalter()).toBe("alt");
    process.env.OLY_KI_KAUFPREIS = "irgendwas";
    expect(kiKaufpreisSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn mit Ursprungsmarke, idempotent", () => {
    const gs = stempleKiKaufpreisNeuesSpiel(spielstand());
    expect(gs.seasonState.kiKaufpreis).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleKiKaufpreisNeuesSpiel(gs)).toBe(gs);
    expect(kiKaufpreisAktivFuer(gs)).toBe(true);
  });

  it("laufender Spielstand bleibt alt, auch wenn der Server neu sagt", () => {
    const gs = stempleKiKaufpreis(spielstand(["md-1"]));
    expect(kiKaufpreisFuer(gs, "md-2")).toBe("alt");
    expect(kiKaufpreisAktivFuer(gs)).toBe(false);
  });

  it("Rueckweg: alt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt; alt-sofort sofort", () => {
    const gs = stempleKiKaufpreisNeuesSpiel(spielstand());
    process.env.OLY_KI_KAUFPREIS = "alt";
    const mitRueckweg = stempleKiKaufpreis({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(kiKaufpreisFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(kiKaufpreisFuer(mitRueckweg, "md-2")).toBe("alt");
    process.env.OLY_KI_KAUFPREIS = "alt-sofort";
    expect(kiKaufpreisAktivFuer(gs, "md-1")).toBe(false);
  });

  it("alter Manager-Spielstand bekommt beim Laden nur den alten Wert", () => {
    const gs = { ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never;
    expect(kiKaufpreisAktivFuer(stempleKiKaufpreis(gs))).toBe(false);
  });
});
