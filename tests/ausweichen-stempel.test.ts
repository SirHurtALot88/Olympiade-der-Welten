import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { AUSWEICHEN_DISZIPLINEN, ausweichenFuer, stempleAusweichen } from "@/lib/resolve/ausweichen";
import { dirtySportUmschlag, stempleDirtySportNeuesSpiel } from "@/lib/resolve/dirty-sport";

const ENV = ["OLY_AUSWEICHEN", "NEXT_PUBLIC_OLY_AUSWEICHEN", "OLY_DIRTY_SPORT", "NEXT_PUBLIC_OLY_DIRTY_SPORT"] as const;
const gemerkt: Record<string, string | undefined> = {};

function spielstand(gewertet: string[] = [], saison = "season-1") {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: saison, matchdayIds: ["md-1", "md-2", "md-3"] },
    seasonState: { seasonId: saison, matchdayResults: gewertet.map((matchdayId) => ({ seasonId: saison, matchdayId })) },
  } as never;
}
const neuesSpiel = () => stempleAusweichen(stempleDirtySportNeuesSpiel(spielstand())) as any;

describe("ausweichen: Stempel und Rueckweg", () => {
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

  it("neues Spiel: ab Saisonbeginn, idempotent, reist nur fuer angeschlossene Disziplinen mit", () => {
    const gs = neuesSpiel();
    expect([...AUSWEICHEN_DISZIPLINEN]).toEqual(["hockey"]);
    expect(stempleAusweichen(gs)).toBe(gs);
    expect(ausweichenFuer(gs, "md-1")).toBe("neu");
    expect(dirtySportUmschlag(gs, "hockey", "md-1")).toEqual({ dirtySport: "neu", ausweichen: "neu" });
    expect(dirtySportUmschlag(gs, "showcase", "md-1")).toEqual({ dirtySport: "neu" });
  });

  it("Spiel ohne Streit-Stempel bleibt unveraendert", () => {
    const gs = spielstand(["md-1"]);
    expect(stempleAusweichen(gs)).toBe(gs);
  });

  it("laufendes Spiel: erst ab der naechsten Saison", () => {
    const laufend = stempleAusweichen(stempleDirtySportNeuesSpiel(spielstand(["md-1"]))) as any;
    expect(ausweichenFuer(laufend, "md-2")).toBe("alt");
    const naechste = stempleAusweichen({ ...laufend, season: { id: "season-2", matchdayIds: ["md-1"] }, seasonState: { ...laufend.seasonState, seasonId: "season-2", matchdayResults: [] } }) as any;
    expect(ausweichenFuer(naechste, "md-1")).toBe("neu");
  });

  it("eine spaeter angeschlossene Disziplin kommt erst mit der naechsten Saison", () => {
    const gs = neuesSpiel();
    gs.seasonState.ausweichen.disziplinen = [];
    expect((stempleAusweichen(gs) as any).seasonState.ausweichen.disziplinen).toEqual([]);
    expect(dirtySportUmschlag(gs, "hockey", "md-1")).toEqual({ dirtySport: "neu" });
  });

  it("Rueckweg wirkt ab dem naechsten Spieltag, Notbremse sofort", () => {
    const gs = neuesSpiel();
    process.env.OLY_AUSWEICHEN = "alt";
    const zurueck = stempleAusweichen({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } }) as any;
    expect(ausweichenFuer(zurueck, "md-1")).toBe("neu");
    expect(ausweichenFuer(zurueck, "md-2")).toBe("alt");
    process.env.OLY_AUSWEICHEN = "alt-sofort";
    expect(ausweichenFuer(gs, "md-1")).toBe("alt");
  });
});
