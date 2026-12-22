import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { kaderNachBedarfFuer, kaderNachBedarfSchalter, stempleKaderNachBedarf, stempleKaderNachBedarfNeuesSpiel } from "@/lib/resolve/kader-nach-bedarf";

const ENV = ["OLY_KADER_NACH_BEDARF", "NEXT_PUBLIC_OLY_KADER_NACH_BEDARF"] as const;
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

describe("kaderNachBedarf: Stempel, nur neue Spiele, Rueckweg", () => {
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
    expect(kaderNachBedarfSchalter()).toBe("neu");
    process.env.OLY_KADER_NACH_BEDARF = "alt";
    expect(kaderNachBedarfSchalter()).toBe("alt");
    process.env.OLY_KADER_NACH_BEDARF = "alt-sofort";
    expect(kaderNachBedarfSchalter()).toBe("alt");
    process.env.OLY_KADER_NACH_BEDARF = "irgendwas";
    expect(kaderNachBedarfSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel neu ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleKaderNachBedarfNeuesSpiel(spielstand());
    expect(gs.seasonState.kaderNachBedarf).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleKaderNachBedarfNeuesSpiel(gs)).toBe(gs);
    expect(stempleKaderNachBedarf(gs)).toBe(gs);
    expect(kaderNachBedarfFuer(gs, "season-1-md-1")).toBe("neu");
  });

  it("neues Spiel bei gesetztem Rueckweg: bleibt alt, auch wenn der Schalter spaeter wieder neu heisst", () => {
    process.env.OLY_KADER_NACH_BEDARF = "alt";
    const gs = stempleKaderNachBedarfNeuesSpiel(spielstand());
    expect(kaderNachBedarfFuer(gs)).toBe("alt");
    delete process.env.OLY_KADER_NACH_BEDARF;
    const spaeter = stempleKaderNachBedarf(spielstand([], 2, { kaderNachBedarf: gs.seasonState.kaderNachBedarf }));
    expect(kaderNachBedarfFuer(spaeter)).toBe("alt");
    expect(spaeter.seasonState.kaderNachBedarf?.ursprung).toBeUndefined();
  });

  it("laufender Spielstand ohne Stempel bleibt alt, in jeder Saison und mitten in der Saison", () => {
    for (const gs of [spielstand(), spielstand(["season-1-md-1"]), spielstand([], 4), spielstand(["season-4-md-1"], 4)]) {
      expect(kaderNachBedarfFuer(gs)).toBe("alt");
      const gestempelt = stempleKaderNachBedarf(gs);
      expect(kaderNachBedarfFuer(gestempelt, "season-1-md-2")).toBe("alt");
      expect(kaderNachBedarfFuer(gestempelt)).toBe("alt");
      expect(gestempelt.seasonState.kaderNachBedarf?.wechsel.every((w) => w.format === "alt")).toBe(true);
    }
  });

  it("Saisonwechsel: ein neues Spiel fuehrt neu fort (Marke wandert mit)", () => {
    const s1 = stempleKaderNachBedarfNeuesSpiel(spielstand());
    const s2 = stempleKaderNachBedarf(spielstand([], 2, { kaderNachBedarf: s1.seasonState.kaderNachBedarf }));
    expect(s2.seasonState.kaderNachBedarf).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(kaderNachBedarfFuer(s2, "season-2-md-1")).toBe("neu");
  });

  it("Rueckweg mitten in der Saison: Gebuchtes bleibt neu, ab dem naechsten Spieltag alt; danach wieder neu", () => {
    const gs = stempleKaderNachBedarfNeuesSpiel(spielstand());
    process.env.OLY_KADER_NACH_BEDARF = "alt";
    const zurueck = stempleKaderNachBedarf({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "season-1-md-1" }] } } as never);
    expect(kaderNachBedarfFuer(zurueck, "season-1-md-1")).toBe("neu");
    expect(kaderNachBedarfFuer(zurueck, "season-1-md-2")).toBe("alt");
    expect(zurueck.seasonState.kaderNachBedarf?.ursprung).toBe("neu");
    delete process.env.OLY_KADER_NACH_BEDARF;
    const wieder = stempleKaderNachBedarf({ ...zurueck, seasonState: { ...zurueck.seasonState, matchdayResults: [...zurueck.seasonState.matchdayResults, { seasonId: "season-1", matchdayId: "season-1-md-2" }] } } as never);
    expect(kaderNachBedarfFuer(wieder, "season-1-md-2")).toBe("alt");
    expect(kaderNachBedarfFuer(wieder, "season-1-md-3")).toBe("neu");
  });

  it("Spielstand ohne Saisonzustand wird nicht gestempelt", () => {
    const leer = { season: { id: "season-1" }, seasonState: null } as never;
    expect(stempleKaderNachBedarf(leer)).toBe(leer);
    expect(stempleKaderNachBedarfNeuesSpiel(leer)).toBe(leer);
  });
});
