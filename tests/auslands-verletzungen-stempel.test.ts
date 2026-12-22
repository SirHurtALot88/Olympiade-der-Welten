import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { GameState } from "@/lib/data/olyDataTypes";
import { auslandsVerletzungenFuer, auslandsVerletzungenSchalter, stempleAuslandsVerletzungen, stempleAuslandsVerletzungenNeuesSpiel, auslandsVerletzungenWirksam } from "@/lib/resolve/auslands-verletzungen";

const ENV = ["OLY_AUSLANDS_VERLETZUNGEN", "NEXT_PUBLIC_OLY_AUSLANDS_VERLETZUNGEN"] as const;
const gemerkt: Record<string, string | undefined> = {};

function spielstand(gewertet: string[] = [], saison = 1, rest: Record<string, unknown> = {}) {
  const id = `season-${saison}`;
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id, matchdayIds: [`${id}-md-1`, `${id}-md-2`, `${id}-md-3`] },
    seasonState: {
      seasonId: id,
      matchdayResults: gewertet.map((matchdayId) => ({ seasonId: id, matchdayId })),
      ...rest,
    },
  } as unknown as GameState;
}

describe("auslandsVerletzungen: Stempel, nur neue Spiele, Rueckweg", () => {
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

  it("Schalter: leer = neu, alt/aus/alt-sofort = alt", () => {
    expect(auslandsVerletzungenSchalter()).toBe("neu");
    process.env.OLY_AUSLANDS_VERLETZUNGEN = "alt";
    expect(auslandsVerletzungenSchalter()).toBe("alt");
    process.env.OLY_AUSLANDS_VERLETZUNGEN = "alt-sofort";
    expect(auslandsVerletzungenSchalter()).toBe("alt");
    process.env.OLY_AUSLANDS_VERLETZUNGEN = "irgendwas";
    expect(auslandsVerletzungenSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel neu ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleAuslandsVerletzungenNeuesSpiel(spielstand());
    expect(gs.seasonState.auslandsVerletzungen).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleAuslandsVerletzungenNeuesSpiel(gs)).toBe(gs);
    expect(stempleAuslandsVerletzungen(gs)).toBe(gs);
    expect(auslandsVerletzungenFuer(gs, "season-1-md-1")).toBe("neu");
  });

  it("neues Spiel bei gesetztem Rueckweg: bleibt alt, auch wenn der Schalter spaeter wieder neu heisst", () => {
    process.env.OLY_AUSLANDS_VERLETZUNGEN = "alt";
    const gs = stempleAuslandsVerletzungenNeuesSpiel(spielstand());
    expect(auslandsVerletzungenFuer(gs)).toBe("alt");
    delete process.env.OLY_AUSLANDS_VERLETZUNGEN;
    const spaeter = stempleAuslandsVerletzungen(spielstand([], 2, { auslandsVerletzungen: gs.seasonState.auslandsVerletzungen }));
    expect(auslandsVerletzungenFuer(spaeter)).toBe("alt");
    expect(spaeter.seasonState.auslandsVerletzungen?.ursprung).toBeUndefined();
  });

  it("laufender Spielstand ohne Stempel bleibt alt, in jeder Saison und mitten in der Saison", () => {
    for (const gs of [spielstand(), spielstand(["season-1-md-1"]), spielstand([], 4), spielstand(["season-4-md-1"], 4)]) {
      expect(auslandsVerletzungenFuer(gs)).toBe("alt");
      const gestempelt = stempleAuslandsVerletzungen(gs);
      expect(auslandsVerletzungenFuer(gestempelt, "season-1-md-2")).toBe("alt");
      expect(auslandsVerletzungenFuer(gestempelt)).toBe("alt");
      expect(gestempelt.seasonState.auslandsVerletzungen?.wechsel.every((w) => w.format === "alt")).toBe(true);
    }
  });

  it("Saisonwechsel: ein neues Spiel fuehrt neu fort (Marke wandert mit)", () => {
    const s1 = stempleAuslandsVerletzungenNeuesSpiel(spielstand());
    const s2 = stempleAuslandsVerletzungen(spielstand([], 2, { auslandsVerletzungen: s1.seasonState.auslandsVerletzungen }));
    expect(s2.seasonState.auslandsVerletzungen).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(auslandsVerletzungenFuer(s2, "season-2-md-1")).toBe("neu");
  });

  it("Rueckweg mitten in der Saison: Gebuchtes bleibt neu, ab dem naechsten Spieltag alt; danach wieder neu", () => {
    const gs = stempleAuslandsVerletzungenNeuesSpiel(spielstand());
    process.env.OLY_AUSLANDS_VERLETZUNGEN = "alt";
    const zurueck = stempleAuslandsVerletzungen({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "season-1-md-1" }] } } as unknown as GameState);
    expect(auslandsVerletzungenFuer(zurueck, "season-1-md-1")).toBe("neu");
    expect(auslandsVerletzungenFuer(zurueck, "season-1-md-2")).toBe("alt");
    expect(zurueck.seasonState.auslandsVerletzungen?.ursprung).toBe("neu");
    delete process.env.OLY_AUSLANDS_VERLETZUNGEN;
    const wieder = stempleAuslandsVerletzungen({ ...zurueck, seasonState: { ...zurueck.seasonState, matchdayResults: [...(zurueck.seasonState.matchdayResults ?? []), { seasonId: "season-1", matchdayId: "season-1-md-2" }] } } as unknown as GameState);
    expect(auslandsVerletzungenFuer(wieder, "season-1-md-2")).toBe("alt");
    expect(auslandsVerletzungenFuer(wieder, "season-1-md-3")).toBe("neu");
  });

  it("Spielstand ohne Saisonzustand wird nicht gestempelt", () => {
    const leer = { season: { id: "season-1" }, seasonState: null } as never;
    expect(stempleAuslandsVerletzungen(leer)).toBe(leer);
    expect(stempleAuslandsVerletzungenNeuesSpiel(leer)).toBe(leer);
  });

  it("Wirksam: ohne Spielstand und bei Notbremse immer alt, sonst der Stempel", () => {
    const gs = stempleAuslandsVerletzungenNeuesSpiel(spielstand());
    expect(auslandsVerletzungenWirksam(gs, "season-1-md-1")).toBe("neu");
    expect(auslandsVerletzungenWirksam(null)).toBe("alt");
    process.env.OLY_AUSLANDS_VERLETZUNGEN = "alt-sofort";
    expect(auslandsVerletzungenWirksam(gs, "season-1-md-1")).toBe("alt");
  });
});
