import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { handgeldNurFreiFuer, handgeldNurFreiSchalter, stempleHandgeldNurFrei, stempleHandgeldNurFreiNeuesSpiel } from "@/lib/resolve/handgeld-nur-frei";

const ENV = ["OLY_HANDGELD_NUR_FREI", "NEXT_PUBLIC_OLY_HANDGELD_NUR_FREI"] as const;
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

describe("handgeldNurFrei: Stempel, nur neue Spiele, Rueckweg", () => {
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
    expect(handgeldNurFreiSchalter()).toBe("neu");
    process.env.OLY_HANDGELD_NUR_FREI = "alt";
    expect(handgeldNurFreiSchalter()).toBe("alt");
    process.env.OLY_HANDGELD_NUR_FREI = "alt-sofort";
    expect(handgeldNurFreiSchalter()).toBe("alt");
    process.env.OLY_HANDGELD_NUR_FREI = "irgendwas";
    expect(handgeldNurFreiSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel neu ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleHandgeldNurFreiNeuesSpiel(spielstand());
    expect(gs.seasonState.handgeldNurFrei).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleHandgeldNurFreiNeuesSpiel(gs)).toBe(gs);
    expect(stempleHandgeldNurFrei(gs)).toBe(gs);
    expect(handgeldNurFreiFuer(gs, "season-1-md-1")).toBe("neu");
  });

  it("neues Spiel bei gesetztem Rueckweg: bleibt alt, auch wenn der Schalter spaeter wieder neu heisst", () => {
    process.env.OLY_HANDGELD_NUR_FREI = "alt";
    const gs = stempleHandgeldNurFreiNeuesSpiel(spielstand());
    expect(handgeldNurFreiFuer(gs)).toBe("alt");
    delete process.env.OLY_HANDGELD_NUR_FREI;
    const spaeter = stempleHandgeldNurFrei(spielstand([], 2, { handgeldNurFrei: gs.seasonState.handgeldNurFrei }));
    expect(handgeldNurFreiFuer(spaeter)).toBe("alt");
    expect(spaeter.seasonState.handgeldNurFrei?.ursprung).toBeUndefined();
  });

  it("laufender Spielstand ohne Stempel bleibt alt, in jeder Saison und mitten in der Saison", () => {
    for (const gs of [spielstand(), spielstand(["season-1-md-1"]), spielstand([], 4), spielstand(["season-4-md-1"], 4)]) {
      expect(handgeldNurFreiFuer(gs)).toBe("alt");
      const gestempelt = stempleHandgeldNurFrei(gs);
      expect(handgeldNurFreiFuer(gestempelt, "season-1-md-2")).toBe("alt");
      expect(handgeldNurFreiFuer(gestempelt)).toBe("alt");
      expect(gestempelt.seasonState.handgeldNurFrei?.wechsel.every((w) => w.format === "alt")).toBe(true);
    }
  });

  it("Saisonwechsel: ein neues Spiel fuehrt neu fort (Marke wandert mit)", () => {
    const s1 = stempleHandgeldNurFreiNeuesSpiel(spielstand());
    const s2 = stempleHandgeldNurFrei(spielstand([], 2, { handgeldNurFrei: s1.seasonState.handgeldNurFrei }));
    expect(s2.seasonState.handgeldNurFrei).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(handgeldNurFreiFuer(s2, "season-2-md-1")).toBe("neu");
  });

  it("Rueckweg mitten in der Saison: Gebuchtes bleibt neu, ab dem naechsten Spieltag alt; danach wieder neu", () => {
    const gs = stempleHandgeldNurFreiNeuesSpiel(spielstand());
    process.env.OLY_HANDGELD_NUR_FREI = "alt";
    const zurueck = stempleHandgeldNurFrei({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "season-1-md-1" }] } } as never);
    expect(handgeldNurFreiFuer(zurueck, "season-1-md-1")).toBe("neu");
    expect(handgeldNurFreiFuer(zurueck, "season-1-md-2")).toBe("alt");
    expect(zurueck.seasonState.handgeldNurFrei?.ursprung).toBe("neu");
    delete process.env.OLY_HANDGELD_NUR_FREI;
    const wieder = stempleHandgeldNurFrei({ ...zurueck, seasonState: { ...zurueck.seasonState, matchdayResults: [...zurueck.seasonState.matchdayResults, { seasonId: "season-1", matchdayId: "season-1-md-2" }] } } as never);
    expect(handgeldNurFreiFuer(wieder, "season-1-md-2")).toBe("alt");
    expect(handgeldNurFreiFuer(wieder, "season-1-md-3")).toBe("neu");
  });

  it("Spielstand ohne Saisonzustand wird nicht gestempelt", () => {
    const leer = { season: { id: "season-1" }, seasonState: null } as never;
    expect(stempleHandgeldNurFrei(leer)).toBe(leer);
    expect(stempleHandgeldNurFreiNeuesSpiel(leer)).toBe(leer);
  });
});
