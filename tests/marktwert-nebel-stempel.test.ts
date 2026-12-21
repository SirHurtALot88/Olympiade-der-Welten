import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { marktwertNebelFuer, marktwertNebelSchalter, stempleMarktwertNebel, stempleMarktwertNebelNeuesSpiel } from "@/lib/resolve/marktwert-nebel";

const ENV = ["OLY_MARKTWERT_NEBEL", "NEXT_PUBLIC_OLY_MARKTWERT_NEBEL"] as const;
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

describe("marktwertNebel: Stempel, nur neue Spiele, Rueckweg", () => {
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
    expect(marktwertNebelSchalter()).toBe("neu");
    process.env.OLY_MARKTWERT_NEBEL = "alt";
    expect(marktwertNebelSchalter()).toBe("alt");
    process.env.OLY_MARKTWERT_NEBEL = "alt-sofort";
    expect(marktwertNebelSchalter()).toBe("alt");
    process.env.OLY_MARKTWERT_NEBEL = "irgendwas";
    expect(marktwertNebelSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel neu ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleMarktwertNebelNeuesSpiel(spielstand());
    expect(gs.seasonState.marktwertNebel).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleMarktwertNebelNeuesSpiel(gs)).toBe(gs);
    expect(stempleMarktwertNebel(gs)).toBe(gs);
    expect(marktwertNebelFuer(gs, "season-1-md-1")).toBe("neu");
  });

  it("neues Spiel bei gesetztem Rueckweg: bleibt alt, auch wenn der Schalter spaeter wieder neu heisst", () => {
    process.env.OLY_MARKTWERT_NEBEL = "alt";
    const gs = stempleMarktwertNebelNeuesSpiel(spielstand());
    expect(marktwertNebelFuer(gs)).toBe("alt");
    delete process.env.OLY_MARKTWERT_NEBEL;
    const spaeter = stempleMarktwertNebel(spielstand([], 2, { marktwertNebel: gs.seasonState.marktwertNebel }));
    expect(marktwertNebelFuer(spaeter)).toBe("alt");
    expect(spaeter.seasonState.marktwertNebel?.ursprung).toBeUndefined();
  });

  it("laufender Spielstand ohne Stempel bleibt alt, in jeder Saison und mitten in der Saison", () => {
    for (const gs of [spielstand(), spielstand(["season-1-md-1"]), spielstand([], 4), spielstand(["season-4-md-1"], 4)]) {
      expect(marktwertNebelFuer(gs)).toBe("alt");
      const gestempelt = stempleMarktwertNebel(gs);
      expect(marktwertNebelFuer(gestempelt, "season-1-md-2")).toBe("alt");
      expect(marktwertNebelFuer(gestempelt)).toBe("alt");
      expect(gestempelt.seasonState.marktwertNebel?.wechsel.every((w) => w.format === "alt")).toBe(true);
    }
  });

  it("Saisonwechsel: ein neues Spiel fuehrt neu fort (Marke wandert mit)", () => {
    const s1 = stempleMarktwertNebelNeuesSpiel(spielstand());
    const s2 = stempleMarktwertNebel(spielstand([], 2, { marktwertNebel: s1.seasonState.marktwertNebel }));
    expect(s2.seasonState.marktwertNebel).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(marktwertNebelFuer(s2, "season-2-md-1")).toBe("neu");
  });

  it("Rueckweg mitten in der Saison: Gebuchtes bleibt neu, ab dem naechsten Spieltag alt; danach wieder neu", () => {
    const gs = stempleMarktwertNebelNeuesSpiel(spielstand());
    process.env.OLY_MARKTWERT_NEBEL = "alt";
    const zurueck = stempleMarktwertNebel({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "season-1-md-1" }] } } as never);
    expect(marktwertNebelFuer(zurueck, "season-1-md-1")).toBe("neu");
    expect(marktwertNebelFuer(zurueck, "season-1-md-2")).toBe("alt");
    expect(zurueck.seasonState.marktwertNebel?.ursprung).toBe("neu");
    delete process.env.OLY_MARKTWERT_NEBEL;
    const wieder = stempleMarktwertNebel({ ...zurueck, seasonState: { ...zurueck.seasonState, matchdayResults: [...zurueck.seasonState.matchdayResults, { seasonId: "season-1", matchdayId: "season-1-md-2" }] } } as never);
    expect(marktwertNebelFuer(wieder, "season-1-md-2")).toBe("alt");
    expect(marktwertNebelFuer(wieder, "season-1-md-3")).toBe("neu");
  });

  it("Spielstand ohne Saisonzustand wird nicht gestempelt", () => {
    const leer = { season: { id: "season-1" }, seasonState: null } as never;
    expect(stempleMarktwertNebel(leer)).toBe(leer);
    expect(stempleMarktwertNebelNeuesSpiel(leer)).toBe(leer);
  });
});
