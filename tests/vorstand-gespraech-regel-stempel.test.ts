import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { vorstandGespraechRegelFuer, vorstandGespraechRegelSchalter, stempleVorstandGespraechRegel } from "@/lib/resolve/vorstand-gespraech-regel";

const ENV = ["OLY_VORSTAND_GESPRAECH", "NEXT_PUBLIC_OLY_VORSTAND_GESPRAECH"] as const;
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

describe("vorstand-gespraech-regel: Stempel und Rueckweg", () => {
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
    expect(vorstandGespraechRegelSchalter()).toBe("neu");
    process.env.OLY_VORSTAND_GESPRAECH = "alt";
    expect(vorstandGespraechRegelSchalter()).toBe("alt");
    process.env.OLY_VORSTAND_GESPRAECH = "irgendwas";
    expect(vorstandGespraechRegelSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleVorstandGespraechRegel(spielstand());
    expect(gs.seasonState.vorstandGespraechRegel).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleVorstandGespraechRegel(gs)).toBe(gs);
  });

  it("laufender Spielstand: die laufende Saison bleibt alt, erst der Saisonwechsel bringt neu (neuErstAbSaisonwechsel)", () => {
    const gs = stempleVorstandGespraechRegel(spielstand(["md-1"]));
    expect(vorstandGespraechRegelFuer(gs, "md-1")).toBe("alt");
    expect(vorstandGespraechRegelFuer(gs, "md-2")).toBe("alt");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleVorstandGespraechRegel(spielstand());
    process.env.OLY_VORSTAND_GESPRAECH = "alt";
    const mitRueckweg = stempleVorstandGespraechRegel({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(vorstandGespraechRegelFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(vorstandGespraechRegelFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("jeder Spielmodus bekommt den Stempel (das Gespraech gilt auch im Manager-Modus)", () => {
    const gs = { ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never;
    expect((stempleVorstandGespraechRegel(gs) as { seasonState: { vorstandGespraechRegel?: unknown } }).seasonState.vorstandGespraechRegel).toBeTruthy();
  });
});
