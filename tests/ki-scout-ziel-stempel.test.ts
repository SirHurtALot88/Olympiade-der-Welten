import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { kiScoutZielFuer, kiScoutZielSchalter, stempleKiScoutZiel, stempleKiScoutZielNeuesSpiel } from "@/lib/resolve/ki-scout-ziel";

const ENV = ["OLY_KI_SCOUT_ZIEL", "NEXT_PUBLIC_OLY_KI_SCOUT_ZIEL"] as const;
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

describe("kiScoutZiel: Stempel, nur neue Spiele, Rueckweg", () => {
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
    expect(kiScoutZielSchalter()).toBe("neu");
    process.env.OLY_KI_SCOUT_ZIEL = "alt";
    expect(kiScoutZielSchalter()).toBe("alt");
    process.env.OLY_KI_SCOUT_ZIEL = "alt-sofort";
    expect(kiScoutZielSchalter()).toBe("alt");
    process.env.OLY_KI_SCOUT_ZIEL = "irgendwas";
    expect(kiScoutZielSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel neu ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleKiScoutZielNeuesSpiel(spielstand());
    expect(gs.seasonState.kiScoutZiel).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleKiScoutZielNeuesSpiel(gs)).toBe(gs);
    expect(stempleKiScoutZiel(gs)).toBe(gs);
    expect(kiScoutZielFuer(gs, "season-1-md-1")).toBe("neu");
  });

  it("neues Spiel bei gesetztem Rueckweg: bleibt alt, auch wenn der Schalter spaeter wieder neu heisst", () => {
    process.env.OLY_KI_SCOUT_ZIEL = "alt";
    const gs = stempleKiScoutZielNeuesSpiel(spielstand());
    expect(kiScoutZielFuer(gs)).toBe("alt");
    delete process.env.OLY_KI_SCOUT_ZIEL;
    const spaeter = stempleKiScoutZiel(spielstand([], 2, { kiScoutZiel: gs.seasonState.kiScoutZiel }));
    expect(kiScoutZielFuer(spaeter)).toBe("alt");
    expect(spaeter.seasonState.kiScoutZiel?.ursprung).toBeUndefined();
  });

  it("laufender Spielstand ohne Stempel bleibt alt, in jeder Saison und mitten in der Saison", () => {
    for (const gs of [spielstand(), spielstand(["season-1-md-1"]), spielstand([], 4), spielstand(["season-4-md-1"], 4)]) {
      expect(kiScoutZielFuer(gs)).toBe("alt");
      const gestempelt = stempleKiScoutZiel(gs);
      expect(kiScoutZielFuer(gestempelt, "season-1-md-2")).toBe("alt");
      expect(kiScoutZielFuer(gestempelt)).toBe("alt");
      expect(gestempelt.seasonState.kiScoutZiel?.wechsel.every((w) => w.format === "alt")).toBe(true);
    }
  });

  it("Saisonwechsel: ein neues Spiel fuehrt neu fort (Marke wandert mit)", () => {
    const s1 = stempleKiScoutZielNeuesSpiel(spielstand());
    const s2 = stempleKiScoutZiel(spielstand([], 2, { kiScoutZiel: s1.seasonState.kiScoutZiel }));
    expect(s2.seasonState.kiScoutZiel).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(kiScoutZielFuer(s2, "season-2-md-1")).toBe("neu");
  });

  it("Rueckweg mitten in der Saison: Gebuchtes bleibt neu, ab dem naechsten Spieltag alt; danach wieder neu", () => {
    const gs = stempleKiScoutZielNeuesSpiel(spielstand());
    process.env.OLY_KI_SCOUT_ZIEL = "alt";
    const zurueck = stempleKiScoutZiel({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "season-1-md-1" }] } } as never);
    expect(kiScoutZielFuer(zurueck, "season-1-md-1")).toBe("neu");
    expect(kiScoutZielFuer(zurueck, "season-1-md-2")).toBe("alt");
    expect(zurueck.seasonState.kiScoutZiel?.ursprung).toBe("neu");
    delete process.env.OLY_KI_SCOUT_ZIEL;
    const wieder = stempleKiScoutZiel({ ...zurueck, seasonState: { ...zurueck.seasonState, matchdayResults: [...zurueck.seasonState.matchdayResults, { seasonId: "season-1", matchdayId: "season-1-md-2" }] } } as never);
    expect(kiScoutZielFuer(wieder, "season-1-md-2")).toBe("alt");
    expect(kiScoutZielFuer(wieder, "season-1-md-3")).toBe("neu");
  });

  it("Spielstand ohne Saisonzustand wird nicht gestempelt", () => {
    const leer = { season: { id: "season-1" }, seasonState: null } as never;
    expect(stempleKiScoutZiel(leer)).toBe(leer);
    expect(stempleKiScoutZielNeuesSpiel(leer)).toBe(leer);
  });
});
