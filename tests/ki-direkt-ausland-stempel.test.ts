import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { kiDirektAuslandFuer, kiDirektAuslandSchalter, stempleKiDirektAusland, stempleKiDirektAuslandNeuesSpiel } from "@/lib/resolve/ki-direkt-ausland";

const ENV = ["OLY_KI_DIREKT_AUSLAND", "NEXT_PUBLIC_OLY_KI_DIREKT_AUSLAND"] as const;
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

describe("kiDirektAusland: Stempel, nur neue Spiele, Rueckweg", () => {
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
    expect(kiDirektAuslandSchalter()).toBe("neu");
    process.env.OLY_KI_DIREKT_AUSLAND = "alt";
    expect(kiDirektAuslandSchalter()).toBe("alt");
    process.env.OLY_KI_DIREKT_AUSLAND = "alt-sofort";
    expect(kiDirektAuslandSchalter()).toBe("alt");
    process.env.OLY_KI_DIREKT_AUSLAND = "irgendwas";
    expect(kiDirektAuslandSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel neu ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleKiDirektAuslandNeuesSpiel(spielstand());
    expect(gs.seasonState.kiDirektAusland).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleKiDirektAuslandNeuesSpiel(gs)).toBe(gs);
    expect(stempleKiDirektAusland(gs)).toBe(gs);
    expect(kiDirektAuslandFuer(gs, "season-1-md-1")).toBe("neu");
  });

  it("neues Spiel bei gesetztem Rueckweg: bleibt alt, auch wenn der Schalter spaeter wieder neu heisst", () => {
    process.env.OLY_KI_DIREKT_AUSLAND = "alt";
    const gs = stempleKiDirektAuslandNeuesSpiel(spielstand());
    expect(kiDirektAuslandFuer(gs)).toBe("alt");
    delete process.env.OLY_KI_DIREKT_AUSLAND;
    const spaeter = stempleKiDirektAusland(spielstand([], 2, { kiDirektAusland: gs.seasonState.kiDirektAusland }));
    expect(kiDirektAuslandFuer(spaeter)).toBe("alt");
    expect(spaeter.seasonState.kiDirektAusland?.ursprung).toBeUndefined();
  });

  it("laufender Spielstand ohne Stempel bleibt alt, in jeder Saison und mitten in der Saison", () => {
    for (const gs of [spielstand(), spielstand(["season-1-md-1"]), spielstand([], 4), spielstand(["season-4-md-1"], 4)]) {
      expect(kiDirektAuslandFuer(gs)).toBe("alt");
      const gestempelt = stempleKiDirektAusland(gs);
      expect(kiDirektAuslandFuer(gestempelt, "season-1-md-2")).toBe("alt");
      expect(kiDirektAuslandFuer(gestempelt)).toBe("alt");
      expect(gestempelt.seasonState.kiDirektAusland?.wechsel.every((w) => w.format === "alt")).toBe(true);
    }
  });

  it("Saisonwechsel: ein neues Spiel fuehrt neu fort (Marke wandert mit)", () => {
    const s1 = stempleKiDirektAuslandNeuesSpiel(spielstand());
    const s2 = stempleKiDirektAusland(spielstand([], 2, { kiDirektAusland: s1.seasonState.kiDirektAusland }));
    expect(s2.seasonState.kiDirektAusland).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(kiDirektAuslandFuer(s2, "season-2-md-1")).toBe("neu");
  });

  it("Rueckweg mitten in der Saison: Gebuchtes bleibt neu, ab dem naechsten Spieltag alt; danach wieder neu", () => {
    const gs = stempleKiDirektAuslandNeuesSpiel(spielstand());
    process.env.OLY_KI_DIREKT_AUSLAND = "alt";
    const zurueck = stempleKiDirektAusland({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "season-1-md-1" }] } } as never);
    expect(kiDirektAuslandFuer(zurueck, "season-1-md-1")).toBe("neu");
    expect(kiDirektAuslandFuer(zurueck, "season-1-md-2")).toBe("alt");
    expect(zurueck.seasonState.kiDirektAusland?.ursprung).toBe("neu");
    delete process.env.OLY_KI_DIREKT_AUSLAND;
    const wieder = stempleKiDirektAusland({ ...zurueck, seasonState: { ...zurueck.seasonState, matchdayResults: [...zurueck.seasonState.matchdayResults, { seasonId: "season-1", matchdayId: "season-1-md-2" }] } } as never);
    expect(kiDirektAuslandFuer(wieder, "season-1-md-2")).toBe("alt");
    expect(kiDirektAuslandFuer(wieder, "season-1-md-3")).toBe("neu");
  });

  it("Spielstand ohne Saisonzustand wird nicht gestempelt", () => {
    const leer = { season: { id: "season-1" }, seasonState: null } as never;
    expect(stempleKiDirektAusland(leer)).toBe(leer);
    expect(stempleKiDirektAuslandNeuesSpiel(leer)).toBe(leer);
  });
});
