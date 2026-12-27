import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { klubAbmachungenFuer, klubAbmachungenSchalter, stempleKlubAbmachungen, stempleKlubAbmachungenNeuesSpiel } from "@/lib/resolve/klub-abmachungen";

const ENV = ["OLY_KLUB_ABMACHUNGEN", "NEXT_PUBLIC_OLY_KLUB_ABMACHUNGEN"] as const;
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
  } as never;
}

describe("klubAbmachungen: Stempel, nur neue Spiele, Rueckweg", () => {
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
    expect(klubAbmachungenSchalter()).toBe("neu");
    process.env.OLY_KLUB_ABMACHUNGEN = "alt";
    expect(klubAbmachungenSchalter()).toBe("alt");
    process.env.OLY_KLUB_ABMACHUNGEN = "alt-sofort";
    expect(klubAbmachungenSchalter()).toBe("alt");
    process.env.OLY_KLUB_ABMACHUNGEN = "irgendwas";
    expect(klubAbmachungenSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel neu ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleKlubAbmachungenNeuesSpiel(spielstand());
    expect(gs.seasonState.klubAbmachungen).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleKlubAbmachungenNeuesSpiel(gs)).toBe(gs);
    expect(stempleKlubAbmachungen(gs)).toBe(gs);
    expect(klubAbmachungenFuer(gs, "season-1-md-1")).toBe("neu");
  });

  it("neues Spiel bei gesetztem Rueckweg: bleibt alt, auch wenn der Schalter spaeter wieder neu heisst", () => {
    process.env.OLY_KLUB_ABMACHUNGEN = "alt";
    const gs = stempleKlubAbmachungenNeuesSpiel(spielstand());
    expect(klubAbmachungenFuer(gs)).toBe("alt");
    delete process.env.OLY_KLUB_ABMACHUNGEN;
    const spaeter = stempleKlubAbmachungen(spielstand([], 2, { klubAbmachungen: gs.seasonState.klubAbmachungen }));
    expect(klubAbmachungenFuer(spaeter)).toBe("alt");
    expect(spaeter.seasonState.klubAbmachungen?.ursprung).toBeUndefined();
  });

  it("laufender Spielstand ohne Stempel bleibt alt, in jeder Saison und mitten in der Saison", () => {
    for (const gs of [spielstand(), spielstand(["season-1-md-1"]), spielstand([], 4), spielstand(["season-4-md-1"], 4)]) {
      expect(klubAbmachungenFuer(gs)).toBe("alt");
      const gestempelt = stempleKlubAbmachungen(gs);
      expect(klubAbmachungenFuer(gestempelt, "season-1-md-2")).toBe("alt");
      expect(klubAbmachungenFuer(gestempelt)).toBe("alt");
      expect(gestempelt.seasonState.klubAbmachungen?.wechsel.every((w) => w.format === "alt")).toBe(true);
    }
  });

  it("Saisonwechsel: ein neues Spiel fuehrt neu fort (Marke wandert mit)", () => {
    const s1 = stempleKlubAbmachungenNeuesSpiel(spielstand());
    const s2 = stempleKlubAbmachungen(spielstand([], 2, { klubAbmachungen: s1.seasonState.klubAbmachungen }));
    expect(s2.seasonState.klubAbmachungen).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(klubAbmachungenFuer(s2, "season-2-md-1")).toBe("neu");
  });

  it("Rueckweg mitten in der Saison: Gebuchtes bleibt neu, ab dem naechsten Spieltag alt; danach wieder neu", () => {
    const gs = stempleKlubAbmachungenNeuesSpiel(spielstand());
    process.env.OLY_KLUB_ABMACHUNGEN = "alt";
    const zurueck = stempleKlubAbmachungen({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "season-1-md-1" }] } } as never);
    expect(klubAbmachungenFuer(zurueck, "season-1-md-1")).toBe("neu");
    expect(klubAbmachungenFuer(zurueck, "season-1-md-2")).toBe("alt");
    expect(zurueck.seasonState.klubAbmachungen?.ursprung).toBe("neu");
    delete process.env.OLY_KLUB_ABMACHUNGEN;
    const wieder = stempleKlubAbmachungen({ ...zurueck, seasonState: { ...zurueck.seasonState, matchdayResults: [...zurueck.seasonState.matchdayResults, { seasonId: "season-1", matchdayId: "season-1-md-2" }] } } as never);
    expect(klubAbmachungenFuer(wieder, "season-1-md-2")).toBe("alt");
    expect(klubAbmachungenFuer(wieder, "season-1-md-3")).toBe("neu");
  });

  it("Spielstand ohne Saisonzustand wird nicht gestempelt", () => {
    const leer = { season: { id: "season-1" }, seasonState: null } as never;
    expect(stempleKlubAbmachungen(leer)).toBe(leer);
    expect(stempleKlubAbmachungenNeuesSpiel(leer)).toBe(leer);
  });
});
