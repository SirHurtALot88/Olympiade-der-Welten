import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  DIRTY_SPORT_DISZIPLINEN,
  dirtySportAktivFuer,
  dirtySportFuer,
  dirtySportSchalter,
  dirtySportUmschlag,
  stempleDirtySport,
  stempleDirtySportNeuesSpiel,
} from "@/lib/resolve/dirty-sport";

const ENV = ["OLY_DIRTY_SPORT", "NEXT_PUBLIC_OLY_DIRTY_SPORT"] as const;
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

describe("dirty-sport: Stempel und Rueckweg", () => {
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

  it("Schalter: leer = neu, alt = Rueckweg", () => {
    expect(dirtySportSchalter()).toBe("neu");
    process.env.OLY_DIRTY_SPORT = "neu";
    expect(dirtySportSchalter()).toBe("neu");
    process.env.OLY_DIRTY_SPORT = "alt";
    expect(dirtySportSchalter()).toBe("alt");
  });

  it("Rueckweg alt: auch ein neues Spiel bleibt unveraendert", () => {
    process.env.OLY_DIRTY_SPORT = "alt";
    const gs = spielstand();
    expect(stempleDirtySportNeuesSpiel(gs)).toBe(gs);
    expect(stempleDirtySport(gs)).toBe(gs);
  });

  it("alter Spielstand bleibt unveraendert, auch mit Schalter neu", () => {
    process.env.OLY_DIRTY_SPORT = "neu";
    const gs = spielstand(["md-1"]);
    expect(stempleDirtySport(gs)).toBe(gs);
    expect(dirtySportFuer(gs, "md-2")).toBe("alt");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    process.env.OLY_DIRTY_SPORT = "neu";
    const gs = stempleDirtySportNeuesSpiel(spielstand());
    expect(gs.seasonState.dirtySport).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleDirtySport(gs)).toBe(gs);
    expect(dirtySportAktivFuer(gs, "md-1")).toBe(true);
  });

  it("Rueckweg wirkt ab dem naechsten Spieltag, Notbremse sofort", () => {
    process.env.OLY_DIRTY_SPORT = "neu";
    const gs = stempleDirtySportNeuesSpiel(spielstand());
    process.env.OLY_DIRTY_SPORT = "alt";
    const zurueck = stempleDirtySport({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(dirtySportFuer(zurueck, "md-1")).toBe("neu");
    expect(dirtySportFuer(zurueck, "md-2")).toBe("alt");
    process.env.OLY_DIRTY_SPORT = "alt-sofort";
    expect(dirtySportAktivFuer(gs, "md-1")).toBe(false);
  });

  it("Umschlag nur fuer angeschlossene Disziplinen (bisher I-Spy)", () => {
    process.env.OLY_DIRTY_SPORT = "neu";
    const gs = stempleDirtySportNeuesSpiel(spielstand());
    expect([...DIRTY_SPORT_DISZIPLINEN]).toEqual(["i-spy", "showcase", "hockey", "wettessen", "football", "eiskunstlauf", "basketball", "takeshis-castle", "speed-schach", "climbing"]);
    expect(dirtySportUmschlag(gs, "i-spy", "md-1")).toEqual({ dirtySport: "neu" });
    expect(dirtySportUmschlag(gs, "alle", "md-1")).toEqual({ dirtySport: "neu" });
    expect(dirtySportUmschlag(gs, "tennis", "md-1")).toEqual({});
    expect(dirtySportUmschlag(gs, "hockey", "md-1")).toEqual({ dirtySport: "neu" });
  });
});
