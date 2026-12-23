import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { kiKaeuferFuer, kiKaeuferSchalter, stempleKiKaeufer, stempleKiKaeuferNeuesSpiel } from "@/lib/resolve/ki-kaeufer";

const ENV = ["OLY_KI_KAEUFER", "NEXT_PUBLIC_OLY_KI_KAEUFER"] as const;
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

describe("kiKaeufer: Stempel, nur neue Spiele, Rueckweg", () => {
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
    expect(kiKaeuferSchalter()).toBe("neu");
    process.env.OLY_KI_KAEUFER = "alt";
    expect(kiKaeuferSchalter()).toBe("alt");
    process.env.OLY_KI_KAEUFER = "alt-sofort";
    expect(kiKaeuferSchalter()).toBe("alt");
    process.env.OLY_KI_KAEUFER = "irgendwas";
    expect(kiKaeuferSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel neu ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleKiKaeuferNeuesSpiel(spielstand());
    expect(gs.seasonState.kiKaeufer).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleKiKaeuferNeuesSpiel(gs)).toBe(gs);
    expect(stempleKiKaeufer(gs)).toBe(gs);
    expect(kiKaeuferFuer(gs, "season-1-md-1")).toBe("neu");
  });

  it("neues Spiel bei gesetztem Rueckweg: bleibt alt, auch wenn der Schalter spaeter wieder neu heisst", () => {
    process.env.OLY_KI_KAEUFER = "alt";
    const gs = stempleKiKaeuferNeuesSpiel(spielstand());
    expect(kiKaeuferFuer(gs)).toBe("alt");
    delete process.env.OLY_KI_KAEUFER;
    const spaeter = stempleKiKaeufer(spielstand([], 2, { kiKaeufer: gs.seasonState.kiKaeufer }));
    expect(kiKaeuferFuer(spaeter)).toBe("alt");
    expect(spaeter.seasonState.kiKaeufer?.ursprung).toBeUndefined();
  });

  it("laufender Spielstand ohne Stempel bleibt alt, in jeder Saison und mitten in der Saison", () => {
    for (const gs of [spielstand(), spielstand(["season-1-md-1"]), spielstand([], 4), spielstand(["season-4-md-1"], 4)]) {
      expect(kiKaeuferFuer(gs)).toBe("alt");
      const gestempelt = stempleKiKaeufer(gs);
      expect(kiKaeuferFuer(gestempelt, "season-1-md-2")).toBe("alt");
      expect(kiKaeuferFuer(gestempelt)).toBe("alt");
      expect(gestempelt.seasonState.kiKaeufer?.wechsel.every((w) => w.format === "alt")).toBe(true);
    }
  });

  it("Saisonwechsel: ein neues Spiel fuehrt neu fort (Marke wandert mit)", () => {
    const s1 = stempleKiKaeuferNeuesSpiel(spielstand());
    const s2 = stempleKiKaeufer(spielstand([], 2, { kiKaeufer: s1.seasonState.kiKaeufer }));
    expect(s2.seasonState.kiKaeufer).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(kiKaeuferFuer(s2, "season-2-md-1")).toBe("neu");
  });

  it("Rueckweg mitten in der Saison: Gebuchtes bleibt neu, ab dem naechsten Spieltag alt; danach wieder neu", () => {
    const gs = stempleKiKaeuferNeuesSpiel(spielstand());
    process.env.OLY_KI_KAEUFER = "alt";
    const zurueck = stempleKiKaeufer({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "season-1-md-1" }] } } as never);
    expect(kiKaeuferFuer(zurueck, "season-1-md-1")).toBe("neu");
    expect(kiKaeuferFuer(zurueck, "season-1-md-2")).toBe("alt");
    expect(zurueck.seasonState.kiKaeufer?.ursprung).toBe("neu");
    delete process.env.OLY_KI_KAEUFER;
    const wieder = stempleKiKaeufer({ ...zurueck, seasonState: { ...zurueck.seasonState, matchdayResults: [...zurueck.seasonState.matchdayResults, { seasonId: "season-1", matchdayId: "season-1-md-2" }] } } as never);
    expect(kiKaeuferFuer(wieder, "season-1-md-2")).toBe("alt");
    expect(kiKaeuferFuer(wieder, "season-1-md-3")).toBe("neu");
  });

  it("Spielstand ohne Saisonzustand wird nicht gestempelt", () => {
    const leer = { season: { id: "season-1" }, seasonState: null } as never;
    expect(stempleKiKaeufer(leer)).toBe(leer);
    expect(stempleKiKaeuferNeuesSpiel(leer)).toBe(leer);
  });
});
