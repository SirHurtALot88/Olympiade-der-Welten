import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { auslandVolleKaderFuer, auslandVolleKaderSchalter, stempleAuslandVolleKader, stempleAuslandVolleKaderNeuesSpiel } from "@/lib/resolve/ausland-volle-kader";

const ENV = ["OLY_AUSLAND_VOLLE_KADER", "NEXT_PUBLIC_OLY_AUSLAND_VOLLE_KADER"] as const;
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

describe("auslandVolleKader: Stempel, nur neue Spiele, Rueckweg", () => {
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
    expect(auslandVolleKaderSchalter()).toBe("neu");
    process.env.OLY_AUSLAND_VOLLE_KADER = "alt";
    expect(auslandVolleKaderSchalter()).toBe("alt");
    process.env.OLY_AUSLAND_VOLLE_KADER = "alt-sofort";
    expect(auslandVolleKaderSchalter()).toBe("alt");
    process.env.OLY_AUSLAND_VOLLE_KADER = "irgendwas";
    expect(auslandVolleKaderSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel neu ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleAuslandVolleKaderNeuesSpiel(spielstand());
    expect(gs.seasonState.auslandVolleKader).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleAuslandVolleKaderNeuesSpiel(gs)).toBe(gs);
    expect(stempleAuslandVolleKader(gs)).toBe(gs);
    expect(auslandVolleKaderFuer(gs, "season-1-md-1")).toBe("neu");
  });

  it("neues Spiel bei gesetztem Rueckweg: bleibt alt, auch wenn der Schalter spaeter wieder neu heisst", () => {
    process.env.OLY_AUSLAND_VOLLE_KADER = "alt";
    const gs = stempleAuslandVolleKaderNeuesSpiel(spielstand());
    expect(auslandVolleKaderFuer(gs)).toBe("alt");
    delete process.env.OLY_AUSLAND_VOLLE_KADER;
    const spaeter = stempleAuslandVolleKader(spielstand([], 2, { auslandVolleKader: gs.seasonState.auslandVolleKader }));
    expect(auslandVolleKaderFuer(spaeter)).toBe("alt");
    expect(spaeter.seasonState.auslandVolleKader?.ursprung).toBeUndefined();
  });

  it("laufender Spielstand ohne Stempel bleibt alt, in jeder Saison und mitten in der Saison", () => {
    for (const gs of [spielstand(), spielstand(["season-1-md-1"]), spielstand([], 4), spielstand(["season-4-md-1"], 4)]) {
      expect(auslandVolleKaderFuer(gs)).toBe("alt");
      const gestempelt = stempleAuslandVolleKader(gs);
      expect(auslandVolleKaderFuer(gestempelt, "season-1-md-2")).toBe("alt");
      expect(auslandVolleKaderFuer(gestempelt)).toBe("alt");
      expect(gestempelt.seasonState.auslandVolleKader?.wechsel.every((w) => w.format === "alt")).toBe(true);
    }
  });

  it("Saisonwechsel: ein neues Spiel fuehrt neu fort (Marke wandert mit)", () => {
    const s1 = stempleAuslandVolleKaderNeuesSpiel(spielstand());
    const s2 = stempleAuslandVolleKader(spielstand([], 2, { auslandVolleKader: s1.seasonState.auslandVolleKader }));
    expect(s2.seasonState.auslandVolleKader).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(auslandVolleKaderFuer(s2, "season-2-md-1")).toBe("neu");
  });

  it("Rueckweg mitten in der Saison: Gebuchtes bleibt neu, ab dem naechsten Spieltag alt; danach wieder neu", () => {
    const gs = stempleAuslandVolleKaderNeuesSpiel(spielstand());
    process.env.OLY_AUSLAND_VOLLE_KADER = "alt";
    const zurueck = stempleAuslandVolleKader({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "season-1-md-1" }] } } as never);
    expect(auslandVolleKaderFuer(zurueck, "season-1-md-1")).toBe("neu");
    expect(auslandVolleKaderFuer(zurueck, "season-1-md-2")).toBe("alt");
    expect(zurueck.seasonState.auslandVolleKader?.ursprung).toBe("neu");
    delete process.env.OLY_AUSLAND_VOLLE_KADER;
    const wieder = stempleAuslandVolleKader({ ...zurueck, seasonState: { ...zurueck.seasonState, matchdayResults: [...zurueck.seasonState.matchdayResults, { seasonId: "season-1", matchdayId: "season-1-md-2" }] } } as never);
    expect(auslandVolleKaderFuer(wieder, "season-1-md-2")).toBe("alt");
    expect(auslandVolleKaderFuer(wieder, "season-1-md-3")).toBe("neu");
  });

  it("Spielstand ohne Saisonzustand wird nicht gestempelt", () => {
    const leer = { season: { id: "season-1" }, seasonState: null } as never;
    expect(stempleAuslandVolleKader(leer)).toBe(leer);
    expect(stempleAuslandVolleKaderNeuesSpiel(leer)).toBe(leer);
  });
});
