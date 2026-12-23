import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { GameState } from "@/lib/data/olyDataTypes";
import { verletzungsQuoteFuer, verletzungsQuoteSchalter, stempleVerletzungsQuote, stempleVerletzungsQuoteNeuesSpiel, verletzungsQuoteWirksam } from "@/lib/resolve/verletzungs-quote";

const ENV = ["OLY_VERLETZUNGS_QUOTE", "NEXT_PUBLIC_OLY_VERLETZUNGS_QUOTE"] as const;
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

describe("verletzungsQuote: Stempel, nur neue Spiele, Rueckweg", () => {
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
    expect(verletzungsQuoteSchalter()).toBe("neu");
    process.env.OLY_VERLETZUNGS_QUOTE = "alt";
    expect(verletzungsQuoteSchalter()).toBe("alt");
    process.env.OLY_VERLETZUNGS_QUOTE = "alt-sofort";
    expect(verletzungsQuoteSchalter()).toBe("alt");
    process.env.OLY_VERLETZUNGS_QUOTE = "irgendwas";
    expect(verletzungsQuoteSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel neu ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleVerletzungsQuoteNeuesSpiel(spielstand());
    expect(gs.seasonState.verletzungsQuote).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleVerletzungsQuoteNeuesSpiel(gs)).toBe(gs);
    expect(stempleVerletzungsQuote(gs)).toBe(gs);
    expect(verletzungsQuoteFuer(gs, "season-1-md-1")).toBe("neu");
  });

  it("neues Spiel bei gesetztem Rueckweg: bleibt alt, auch wenn der Schalter spaeter wieder neu heisst", () => {
    process.env.OLY_VERLETZUNGS_QUOTE = "alt";
    const gs = stempleVerletzungsQuoteNeuesSpiel(spielstand());
    expect(verletzungsQuoteFuer(gs)).toBe("alt");
    delete process.env.OLY_VERLETZUNGS_QUOTE;
    const spaeter = stempleVerletzungsQuote(spielstand([], 2, { verletzungsQuote: gs.seasonState.verletzungsQuote }));
    expect(verletzungsQuoteFuer(spaeter)).toBe("alt");
    expect(spaeter.seasonState.verletzungsQuote?.ursprung).toBeUndefined();
  });

  it("laufender Spielstand ohne Stempel bleibt alt, in jeder Saison und mitten in der Saison", () => {
    for (const gs of [spielstand(), spielstand(["season-1-md-1"]), spielstand([], 4), spielstand(["season-4-md-1"], 4)]) {
      expect(verletzungsQuoteFuer(gs)).toBe("alt");
      const gestempelt = stempleVerletzungsQuote(gs);
      expect(verletzungsQuoteFuer(gestempelt, "season-1-md-2")).toBe("alt");
      expect(verletzungsQuoteFuer(gestempelt)).toBe("alt");
      expect(gestempelt.seasonState.verletzungsQuote?.wechsel.every((w) => w.format === "alt")).toBe(true);
    }
  });

  it("Saisonwechsel: ein neues Spiel fuehrt neu fort (Marke wandert mit)", () => {
    const s1 = stempleVerletzungsQuoteNeuesSpiel(spielstand());
    const s2 = stempleVerletzungsQuote(spielstand([], 2, { verletzungsQuote: s1.seasonState.verletzungsQuote }));
    expect(s2.seasonState.verletzungsQuote).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(verletzungsQuoteFuer(s2, "season-2-md-1")).toBe("neu");
  });

  it("Rueckweg mitten in der Saison: Gebuchtes bleibt neu, ab dem naechsten Spieltag alt; danach wieder neu", () => {
    const gs = stempleVerletzungsQuoteNeuesSpiel(spielstand());
    process.env.OLY_VERLETZUNGS_QUOTE = "alt";
    const zurueck = stempleVerletzungsQuote({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "season-1-md-1" }] } } as unknown as GameState);
    expect(verletzungsQuoteFuer(zurueck, "season-1-md-1")).toBe("neu");
    expect(verletzungsQuoteFuer(zurueck, "season-1-md-2")).toBe("alt");
    expect(zurueck.seasonState.verletzungsQuote?.ursprung).toBe("neu");
    delete process.env.OLY_VERLETZUNGS_QUOTE;
    const wieder = stempleVerletzungsQuote({ ...zurueck, seasonState: { ...zurueck.seasonState, matchdayResults: [...(zurueck.seasonState.matchdayResults ?? []), { seasonId: "season-1", matchdayId: "season-1-md-2" }] } } as unknown as GameState);
    expect(verletzungsQuoteFuer(wieder, "season-1-md-2")).toBe("alt");
    expect(verletzungsQuoteFuer(wieder, "season-1-md-3")).toBe("neu");
  });

  it("Spielstand ohne Saisonzustand wird nicht gestempelt", () => {
    const leer = { season: { id: "season-1" }, seasonState: null } as never;
    expect(stempleVerletzungsQuote(leer)).toBe(leer);
    expect(stempleVerletzungsQuoteNeuesSpiel(leer)).toBe(leer);
  });

  it("Wirksam: ohne Spielstand und bei Notbremse immer alt, sonst der Stempel", () => {
    const gs = stempleVerletzungsQuoteNeuesSpiel(spielstand());
    expect(verletzungsQuoteWirksam(gs, "season-1-md-1")).toBe("neu");
    expect(verletzungsQuoteWirksam(null)).toBe("alt");
    process.env.OLY_VERLETZUNGS_QUOTE = "alt-sofort";
    expect(verletzungsQuoteWirksam(gs, "season-1-md-1")).toBe("alt");
  });
});
