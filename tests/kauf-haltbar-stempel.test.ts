import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { kaufHaltbarAktivFuer, kaufHaltbarFuer, kaufHaltbarSchalter, stempleKaufHaltbar, stempleKaufHaltbarNeuesSpiel } from "@/lib/resolve/kauf-haltbar";

const ENV = ["OLY_KAUF_HALTBAR", "NEXT_PUBLIC_OLY_KAUF_HALTBAR"] as const;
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

describe("kaufHaltbar: Stempel, nur neue Spiele, Rueckweg", () => {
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
    expect(kaufHaltbarSchalter()).toBe("neu");
    process.env.OLY_KAUF_HALTBAR = "alt";
    expect(kaufHaltbarSchalter()).toBe("alt");
    process.env.OLY_KAUF_HALTBAR = "alt-sofort";
    expect(kaufHaltbarSchalter()).toBe("alt");
    process.env.OLY_KAUF_HALTBAR = "irgendwas";
    expect(kaufHaltbarSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel neu ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleKaufHaltbarNeuesSpiel(spielstand());
    expect(gs.seasonState.kaufHaltbar).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleKaufHaltbarNeuesSpiel(gs)).toBe(gs);
    expect(stempleKaufHaltbar(gs)).toBe(gs);
    expect(kaufHaltbarFuer(gs, "season-1-md-1")).toBe("neu");
  });

  it("neues Spiel bei gesetztem Rueckweg: bleibt alt, auch wenn der Schalter spaeter wieder neu heisst", () => {
    process.env.OLY_KAUF_HALTBAR = "alt";
    const gs = stempleKaufHaltbarNeuesSpiel(spielstand());
    expect(kaufHaltbarFuer(gs)).toBe("alt");
    delete process.env.OLY_KAUF_HALTBAR;
    const spaeter = stempleKaufHaltbar(spielstand([], 2, { kaufHaltbar: gs.seasonState.kaufHaltbar }));
    expect(kaufHaltbarFuer(spaeter)).toBe("alt");
    expect(spaeter.seasonState.kaufHaltbar?.ursprung).toBeUndefined();
  });

  it("laufender Spielstand ohne Stempel bleibt alt, in jeder Saison und mitten in der Saison", () => {
    for (const gs of [spielstand(), spielstand(["season-1-md-1"]), spielstand([], 4), spielstand(["season-4-md-1"], 4)]) {
      expect(kaufHaltbarFuer(gs)).toBe("alt");
      const gestempelt = stempleKaufHaltbar(gs);
      expect(kaufHaltbarFuer(gestempelt, "season-1-md-2")).toBe("alt");
      expect(kaufHaltbarFuer(gestempelt)).toBe("alt");
      expect(gestempelt.seasonState.kaufHaltbar?.wechsel.every((w) => w.format === "alt")).toBe(true);
    }
  });

  it("Saisonwechsel: ein neues Spiel fuehrt neu fort (Marke wandert mit)", () => {
    const s1 = stempleKaufHaltbarNeuesSpiel(spielstand());
    const s2 = stempleKaufHaltbar(spielstand([], 2, { kaufHaltbar: s1.seasonState.kaufHaltbar }));
    expect(s2.seasonState.kaufHaltbar).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(kaufHaltbarFuer(s2, "season-2-md-1")).toBe("neu");
  });

  it("Rueckweg mitten in der Saison: Gebuchtes bleibt neu, ab dem naechsten Spieltag alt; danach wieder neu", () => {
    const gs = stempleKaufHaltbarNeuesSpiel(spielstand());
    process.env.OLY_KAUF_HALTBAR = "alt";
    const zurueck = stempleKaufHaltbar({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "season-1-md-1" }] } } as never);
    expect(kaufHaltbarFuer(zurueck, "season-1-md-1")).toBe("neu");
    expect(kaufHaltbarFuer(zurueck, "season-1-md-2")).toBe("alt");
    expect(zurueck.seasonState.kaufHaltbar?.ursprung).toBe("neu");
    delete process.env.OLY_KAUF_HALTBAR;
    const wieder = stempleKaufHaltbar({ ...zurueck, seasonState: { ...zurueck.seasonState, matchdayResults: [...zurueck.seasonState.matchdayResults, { seasonId: "season-1", matchdayId: "season-1-md-2" }] } } as never);
    expect(kaufHaltbarFuer(wieder, "season-1-md-2")).toBe("alt");
    expect(kaufHaltbarFuer(wieder, "season-1-md-3")).toBe("neu");
  });

  it("Spielstand ohne Saisonzustand wird nicht gestempelt", () => {
    const leer = { season: { id: "season-1" }, seasonState: null } as never;
    expect(stempleKaufHaltbar(leer)).toBe(leer);
    expect(stempleKaufHaltbarNeuesSpiel(leer)).toBe(leer);
  });
});

describe("kaufHaltbar: Abfrage", () => {
  it("kaufHaltbarAktivFuer: nur neue Spiele, Notbremse schaltet sofort ab", () => {
    const gs = stempleKaufHaltbarNeuesSpiel(spielstand());
    expect(kaufHaltbarAktivFuer(gs)).toBe(true);
    expect(kaufHaltbarAktivFuer(null)).toBe(false);
    expect(kaufHaltbarAktivFuer(stempleKaufHaltbar(spielstand()))).toBe(false);
    process.env.OLY_KAUF_HALTBAR = "alt-sofort";
    expect(kaufHaltbarAktivFuer(gs)).toBe(false);
  });
});
