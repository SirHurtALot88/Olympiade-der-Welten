import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { scoutAuftragRegelFuer, scoutAuftragRegelSchalter, stempleScoutAuftragRegel } from "@/lib/resolve/scout-auftrag-regel";

const ENV = ["OLY_SCOUT_AUFTRAEGE", "NEXT_PUBLIC_OLY_SCOUT_AUFTRAEGE"] as const;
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

describe("scout-auftrag-regel: Stempel und Rueckweg", () => {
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
    expect(scoutAuftragRegelSchalter()).toBe("neu");
    process.env.OLY_SCOUT_AUFTRAEGE = "alt";
    expect(scoutAuftragRegelSchalter()).toBe("alt");
    process.env.OLY_SCOUT_AUFTRAEGE = "irgendwas";
    expect(scoutAuftragRegelSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleScoutAuftragRegel(spielstand());
    expect(gs.seasonState.scoutAuftragRegel).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleScoutAuftragRegel(gs)).toBe(gs);
  });

  it("laufender Spielstand: gebuchte Spieltage bleiben alt, der naechste wechselt", () => {
    const gs = stempleScoutAuftragRegel(spielstand(["md-1"]));
    expect(scoutAuftragRegelFuer(gs, "md-1")).toBe("alt");
    expect(scoutAuftragRegelFuer(gs, "md-2")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleScoutAuftragRegel(spielstand());
    process.env.OLY_SCOUT_AUFTRAEGE = "alt";
    const mitRueckweg = stempleScoutAuftragRegel({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(scoutAuftragRegelFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(scoutAuftragRegelFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Manager-Spielstand bekommt den Stempel auch (Scouting gibt es in beiden Modi)", () => {
    const gs = { ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never;
    expect(scoutAuftragRegelFuer(stempleScoutAuftragRegel(gs), "md-1")).toBe("neu");
  });
});
