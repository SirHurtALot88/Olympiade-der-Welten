import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { kadergeldOhneBauFuer, kadergeldOhneBauSchalter, stempleKadergeldOhneBau, stempleKadergeldOhneBauNeuesSpiel } from "@/lib/resolve/kadergeld-ohne-bau";

const ENV = ["OLY_KADERGELD_OHNE_BAU", "NEXT_PUBLIC_OLY_KADERGELD_OHNE_BAU"] as const;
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

describe("kadergeldOhneBau: Stempel, nur neue Spiele, Rueckweg", () => {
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
    expect(kadergeldOhneBauSchalter()).toBe("neu");
    process.env.OLY_KADERGELD_OHNE_BAU = "alt";
    expect(kadergeldOhneBauSchalter()).toBe("alt");
    process.env.OLY_KADERGELD_OHNE_BAU = "alt-sofort";
    expect(kadergeldOhneBauSchalter()).toBe("alt");
    process.env.OLY_KADERGELD_OHNE_BAU = "irgendwas";
    expect(kadergeldOhneBauSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel neu ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleKadergeldOhneBauNeuesSpiel(spielstand());
    expect(gs.seasonState.kadergeldOhneBau).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleKadergeldOhneBauNeuesSpiel(gs)).toBe(gs);
    expect(stempleKadergeldOhneBau(gs)).toBe(gs);
    expect(kadergeldOhneBauFuer(gs, "season-1-md-1")).toBe("neu");
  });

  it("neues Spiel bei gesetztem Rueckweg: bleibt alt, auch wenn der Schalter spaeter wieder neu heisst", () => {
    process.env.OLY_KADERGELD_OHNE_BAU = "alt";
    const gs = stempleKadergeldOhneBauNeuesSpiel(spielstand());
    expect(kadergeldOhneBauFuer(gs)).toBe("alt");
    delete process.env.OLY_KADERGELD_OHNE_BAU;
    const spaeter = stempleKadergeldOhneBau(spielstand([], 2, { kadergeldOhneBau: gs.seasonState.kadergeldOhneBau }));
    expect(kadergeldOhneBauFuer(spaeter)).toBe("alt");
    expect(spaeter.seasonState.kadergeldOhneBau?.ursprung).toBeUndefined();
  });

  it("laufender Spielstand ohne Stempel bleibt alt, in jeder Saison und mitten in der Saison", () => {
    for (const gs of [spielstand(), spielstand(["season-1-md-1"]), spielstand([], 4), spielstand(["season-4-md-1"], 4)]) {
      expect(kadergeldOhneBauFuer(gs)).toBe("alt");
      const gestempelt = stempleKadergeldOhneBau(gs);
      expect(kadergeldOhneBauFuer(gestempelt, "season-1-md-2")).toBe("alt");
      expect(kadergeldOhneBauFuer(gestempelt)).toBe("alt");
      expect(gestempelt.seasonState.kadergeldOhneBau?.wechsel.every((w) => w.format === "alt")).toBe(true);
    }
  });

  it("Saisonwechsel: ein neues Spiel fuehrt neu fort (Marke wandert mit)", () => {
    const s1 = stempleKadergeldOhneBauNeuesSpiel(spielstand());
    const s2 = stempleKadergeldOhneBau(spielstand([], 2, { kadergeldOhneBau: s1.seasonState.kadergeldOhneBau }));
    expect(s2.seasonState.kadergeldOhneBau).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(kadergeldOhneBauFuer(s2, "season-2-md-1")).toBe("neu");
  });

  it("Rueckweg mitten in der Saison: Gebuchtes bleibt neu, ab dem naechsten Spieltag alt; danach wieder neu", () => {
    const gs = stempleKadergeldOhneBauNeuesSpiel(spielstand());
    process.env.OLY_KADERGELD_OHNE_BAU = "alt";
    const zurueck = stempleKadergeldOhneBau({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "season-1-md-1" }] } } as never);
    expect(kadergeldOhneBauFuer(zurueck, "season-1-md-1")).toBe("neu");
    expect(kadergeldOhneBauFuer(zurueck, "season-1-md-2")).toBe("alt");
    expect(zurueck.seasonState.kadergeldOhneBau?.ursprung).toBe("neu");
    delete process.env.OLY_KADERGELD_OHNE_BAU;
    const wieder = stempleKadergeldOhneBau({ ...zurueck, seasonState: { ...zurueck.seasonState, matchdayResults: [...zurueck.seasonState.matchdayResults, { seasonId: "season-1", matchdayId: "season-1-md-2" }] } } as never);
    expect(kadergeldOhneBauFuer(wieder, "season-1-md-2")).toBe("alt");
    expect(kadergeldOhneBauFuer(wieder, "season-1-md-3")).toBe("neu");
  });

  it("Spielstand ohne Saisonzustand wird nicht gestempelt", () => {
    const leer = { season: { id: "season-1" }, seasonState: null } as never;
    expect(stempleKadergeldOhneBau(leer)).toBe(leer);
    expect(stempleKadergeldOhneBauNeuesSpiel(leer)).toBe(leer);
  });
});
