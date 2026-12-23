import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { teamKernFuer, teamKernSchalter, stempleTeamKern, stempleTeamKernNeuesSpiel } from "@/lib/resolve/team-kern";

const ENV = ["OLY_TEAM_KERN", "NEXT_PUBLIC_OLY_TEAM_KERN"] as const;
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

describe("teamKern: Stempel, nur neue Spiele, Rueckweg", () => {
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
    expect(teamKernSchalter()).toBe("neu");
    process.env.OLY_TEAM_KERN = "alt";
    expect(teamKernSchalter()).toBe("alt");
    process.env.OLY_TEAM_KERN = "alt-sofort";
    expect(teamKernSchalter()).toBe("alt");
    process.env.OLY_TEAM_KERN = "irgendwas";
    expect(teamKernSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel neu ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleTeamKernNeuesSpiel(spielstand());
    expect(gs.seasonState.teamKern).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleTeamKernNeuesSpiel(gs)).toBe(gs);
    expect(stempleTeamKern(gs)).toBe(gs);
    expect(teamKernFuer(gs, "season-1-md-1")).toBe("neu");
  });

  it("neues Spiel bei gesetztem Rueckweg: bleibt alt, auch wenn der Schalter spaeter wieder neu heisst", () => {
    process.env.OLY_TEAM_KERN = "alt";
    const gs = stempleTeamKernNeuesSpiel(spielstand());
    expect(teamKernFuer(gs)).toBe("alt");
    delete process.env.OLY_TEAM_KERN;
    const spaeter = stempleTeamKern(spielstand([], 2, { teamKern: gs.seasonState.teamKern }));
    expect(teamKernFuer(spaeter)).toBe("alt");
    expect(spaeter.seasonState.teamKern?.ursprung).toBeUndefined();
  });

  it("laufender Spielstand ohne Stempel bleibt alt, in jeder Saison und mitten in der Saison", () => {
    for (const gs of [spielstand(), spielstand(["season-1-md-1"]), spielstand([], 4), spielstand(["season-4-md-1"], 4)]) {
      expect(teamKernFuer(gs)).toBe("alt");
      const gestempelt = stempleTeamKern(gs);
      expect(teamKernFuer(gestempelt, "season-1-md-2")).toBe("alt");
      expect(teamKernFuer(gestempelt)).toBe("alt");
      expect(gestempelt.seasonState.teamKern?.wechsel.every((w) => w.format === "alt")).toBe(true);
    }
  });

  it("Saisonwechsel: ein neues Spiel fuehrt neu fort (Marke wandert mit)", () => {
    const s1 = stempleTeamKernNeuesSpiel(spielstand());
    const s2 = stempleTeamKern(spielstand([], 2, { teamKern: s1.seasonState.teamKern }));
    expect(s2.seasonState.teamKern).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(teamKernFuer(s2, "season-2-md-1")).toBe("neu");
  });

  it("Rueckweg mitten in der Saison: Gebuchtes bleibt neu, ab dem naechsten Spieltag alt; danach wieder neu", () => {
    const gs = stempleTeamKernNeuesSpiel(spielstand());
    process.env.OLY_TEAM_KERN = "alt";
    const zurueck = stempleTeamKern({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "season-1-md-1" }] } } as never);
    expect(teamKernFuer(zurueck, "season-1-md-1")).toBe("neu");
    expect(teamKernFuer(zurueck, "season-1-md-2")).toBe("alt");
    expect(zurueck.seasonState.teamKern?.ursprung).toBe("neu");
    delete process.env.OLY_TEAM_KERN;
    const wieder = stempleTeamKern({ ...zurueck, seasonState: { ...zurueck.seasonState, matchdayResults: [...zurueck.seasonState.matchdayResults, { seasonId: "season-1", matchdayId: "season-1-md-2" }] } } as never);
    expect(teamKernFuer(wieder, "season-1-md-2")).toBe("alt");
    expect(teamKernFuer(wieder, "season-1-md-3")).toBe("neu");
  });

  it("Spielstand ohne Saisonzustand wird nicht gestempelt", () => {
    const leer = { season: { id: "season-1" }, seasonState: null } as never;
    expect(stempleTeamKern(leer)).toBe(leer);
    expect(stempleTeamKernNeuesSpiel(leer)).toBe(leer);
  });
});
