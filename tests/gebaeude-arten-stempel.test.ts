import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  gebaeudeArtenAktivFuer,
  gebaeudeArtenFuer,
  gebaeudeArtenSchalter,
  stempleGebaeudeArten,
  stempleGebaeudeArtenNeuesSpiel,
} from "@/lib/resolve/gebaeude-arten";
const ENV = ["OLY_GEBAEUDE_ARTEN", "NEXT_PUBLIC_OLY_GEBAEUDE_ARTEN"] as const;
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

describe("gebaeudeArten: Stempel, nur neue Spiele, Rueckweg", () => {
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
    expect(gebaeudeArtenSchalter()).toBe("neu");
    process.env.OLY_GEBAEUDE_ARTEN = "alt";
    expect(gebaeudeArtenSchalter()).toBe("alt");
    process.env.OLY_GEBAEUDE_ARTEN = "alt-sofort";
    expect(gebaeudeArtenSchalter()).toBe("alt");
    process.env.OLY_GEBAEUDE_ARTEN = "irgendwas";
    expect(gebaeudeArtenSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel neu ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleGebaeudeArtenNeuesSpiel(spielstand());
    expect(gs.seasonState.gebaeudeArten).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleGebaeudeArtenNeuesSpiel(gs)).toBe(gs);
    expect(stempleGebaeudeArten(gs)).toBe(gs);
    expect(gebaeudeArtenFuer(gs, "season-1-md-1")).toBe("neu");
  });

  it("neues Spiel bei gesetztem Rueckweg: bleibt alt, auch wenn der Schalter spaeter wieder neu heisst", () => {
    process.env.OLY_GEBAEUDE_ARTEN = "alt";
    const gs = stempleGebaeudeArtenNeuesSpiel(spielstand());
    expect(gebaeudeArtenFuer(gs)).toBe("alt");
    delete process.env.OLY_GEBAEUDE_ARTEN;
    const spaeter = stempleGebaeudeArten(spielstand([], 2, { gebaeudeArten: gs.seasonState.gebaeudeArten }));
    expect(gebaeudeArtenFuer(spaeter)).toBe("alt");
    expect(spaeter.seasonState.gebaeudeArten?.ursprung).toBeUndefined();
  });

  it("laufender Spielstand ohne Stempel bleibt alt, in jeder Saison und mitten in der Saison", () => {
    for (const gs of [spielstand(), spielstand(["season-1-md-1"]), spielstand([], 4), spielstand(["season-4-md-1"], 4)]) {
      expect(gebaeudeArtenFuer(gs)).toBe("alt");
      const gestempelt = stempleGebaeudeArten(gs);
      expect(gebaeudeArtenFuer(gestempelt, "season-1-md-2")).toBe("alt");
      expect(gebaeudeArtenFuer(gestempelt)).toBe("alt");
      expect(gestempelt.seasonState.gebaeudeArten?.wechsel.every((w) => w.format === "alt")).toBe(true);
    }
  });

  it("Saisonwechsel: ein neues Spiel fuehrt neu fort (Marke wandert mit)", () => {
    const s1 = stempleGebaeudeArtenNeuesSpiel(spielstand());
    const s2 = stempleGebaeudeArten(spielstand([], 2, { gebaeudeArten: s1.seasonState.gebaeudeArten }));
    expect(s2.seasonState.gebaeudeArten).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(gebaeudeArtenFuer(s2, "season-2-md-1")).toBe("neu");
  });

  it("Rueckweg mitten in der Saison: Gebuchtes bleibt neu, ab dem naechsten Spieltag alt; danach wieder neu", () => {
    const gs = stempleGebaeudeArtenNeuesSpiel(spielstand());
    process.env.OLY_GEBAEUDE_ARTEN = "alt";
    const zurueck = stempleGebaeudeArten({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "season-1-md-1" }] } } as never);
    expect(gebaeudeArtenFuer(zurueck, "season-1-md-1")).toBe("neu");
    expect(gebaeudeArtenFuer(zurueck, "season-1-md-2")).toBe("alt");
    expect(zurueck.seasonState.gebaeudeArten?.ursprung).toBe("neu");
    delete process.env.OLY_GEBAEUDE_ARTEN;
    const wieder = stempleGebaeudeArten({ ...zurueck, seasonState: { ...zurueck.seasonState, matchdayResults: [...zurueck.seasonState.matchdayResults, { seasonId: "season-1", matchdayId: "season-1-md-2" }] } } as never);
    expect(gebaeudeArtenFuer(wieder, "season-1-md-2")).toBe("alt");
    expect(gebaeudeArtenFuer(wieder, "season-1-md-3")).toBe("neu");
  });

  it("Spielstand ohne Saisonzustand wird nicht gestempelt", () => {
    const leer = { season: { id: "season-1" }, seasonState: null } as never;
    expect(stempleGebaeudeArten(leer)).toBe(leer);
    expect(stempleGebaeudeArtenNeuesSpiel(leer)).toBe(leer);
  });
});

describe("gebaeudeArten: Notbremse", () => {
  it("alt-sofort schaltet jeden Spielstand ab, auch ein neues Spiel", () => {
    const gs = stempleGebaeudeArtenNeuesSpiel(spielstand());
    expect(gebaeudeArtenAktivFuer(gs)).toBe(true);
    process.env.OLY_GEBAEUDE_ARTEN = "alt-sofort";
    try {
      expect(gebaeudeArtenAktivFuer(gs)).toBe(false);
    } finally {
      delete process.env.OLY_GEBAEUDE_ARTEN;
    }
    expect(gebaeudeArtenAktivFuer(null)).toBe(false);
  });
});
