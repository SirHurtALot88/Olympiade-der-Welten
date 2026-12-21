import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { verletzungsFolgenFuer, verletzungsFolgenSchalter, stempleVerletzungsFolgen, stempleVerletzungsFolgenNeuesSpiel } from "@/lib/resolve/verletzungs-folgen";

const ENV = ["OLY_VERLETZUNG_FOLGEN", "NEXT_PUBLIC_OLY_VERLETZUNG_FOLGEN"] as const;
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

describe("verletzungsFolgen: Stempel, nur neue Spiele, Rueckweg", () => {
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
    expect(verletzungsFolgenSchalter()).toBe("neu");
    process.env.OLY_VERLETZUNG_FOLGEN = "alt";
    expect(verletzungsFolgenSchalter()).toBe("alt");
    process.env.OLY_VERLETZUNG_FOLGEN = "alt-sofort";
    expect(verletzungsFolgenSchalter()).toBe("alt");
    process.env.OLY_VERLETZUNG_FOLGEN = "irgendwas";
    expect(verletzungsFolgenSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel neu ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleVerletzungsFolgenNeuesSpiel(spielstand());
    expect(gs.seasonState.verletzungsFolgen).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleVerletzungsFolgenNeuesSpiel(gs)).toBe(gs);
    expect(stempleVerletzungsFolgen(gs)).toBe(gs);
    expect(verletzungsFolgenFuer(gs, "season-1-md-1")).toBe("neu");
  });

  it("neues Spiel bei gesetztem Rueckweg: bleibt alt, auch wenn der Schalter spaeter wieder neu heisst", () => {
    process.env.OLY_VERLETZUNG_FOLGEN = "alt";
    const gs = stempleVerletzungsFolgenNeuesSpiel(spielstand());
    expect(verletzungsFolgenFuer(gs)).toBe("alt");
    delete process.env.OLY_VERLETZUNG_FOLGEN;
    const spaeter = stempleVerletzungsFolgen(spielstand([], 2, { verletzungsFolgen: gs.seasonState.verletzungsFolgen }));
    expect(verletzungsFolgenFuer(spaeter)).toBe("alt");
    expect(spaeter.seasonState.verletzungsFolgen?.ursprung).toBeUndefined();
  });

  it("laufender Spielstand ohne Stempel bleibt alt, in jeder Saison und mitten in der Saison", () => {
    for (const gs of [spielstand(), spielstand(["season-1-md-1"]), spielstand([], 4), spielstand(["season-4-md-1"], 4)]) {
      expect(verletzungsFolgenFuer(gs)).toBe("alt");
      const gestempelt = stempleVerletzungsFolgen(gs);
      expect(verletzungsFolgenFuer(gestempelt, "season-1-md-2")).toBe("alt");
      expect(verletzungsFolgenFuer(gestempelt)).toBe("alt");
      expect(gestempelt.seasonState.verletzungsFolgen?.wechsel.every((w) => w.format === "alt")).toBe(true);
    }
  });

  it("Saisonwechsel: ein neues Spiel fuehrt neu fort (Marke wandert mit)", () => {
    const s1 = stempleVerletzungsFolgenNeuesSpiel(spielstand());
    const s2 = stempleVerletzungsFolgen(spielstand([], 2, { verletzungsFolgen: s1.seasonState.verletzungsFolgen }));
    expect(s2.seasonState.verletzungsFolgen).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(verletzungsFolgenFuer(s2, "season-2-md-1")).toBe("neu");
  });

  it("Rueckweg mitten in der Saison: Gebuchtes bleibt neu, ab dem naechsten Spieltag alt; danach wieder neu", () => {
    const gs = stempleVerletzungsFolgenNeuesSpiel(spielstand());
    process.env.OLY_VERLETZUNG_FOLGEN = "alt";
    const zurueck = stempleVerletzungsFolgen({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "season-1-md-1" }] } } as never);
    expect(verletzungsFolgenFuer(zurueck, "season-1-md-1")).toBe("neu");
    expect(verletzungsFolgenFuer(zurueck, "season-1-md-2")).toBe("alt");
    expect(zurueck.seasonState.verletzungsFolgen?.ursprung).toBe("neu");
    delete process.env.OLY_VERLETZUNG_FOLGEN;
    const wieder = stempleVerletzungsFolgen({ ...zurueck, seasonState: { ...zurueck.seasonState, matchdayResults: [...zurueck.seasonState.matchdayResults, { seasonId: "season-1", matchdayId: "season-1-md-2" }] } } as never);
    expect(verletzungsFolgenFuer(wieder, "season-1-md-2")).toBe("alt");
    expect(verletzungsFolgenFuer(wieder, "season-1-md-3")).toBe("neu");
  });

  it("Spielstand ohne Saisonzustand wird nicht gestempelt", () => {
    const leer = { season: { id: "season-1" }, seasonState: null } as never;
    expect(stempleVerletzungsFolgen(leer)).toBe(leer);
    expect(stempleVerletzungsFolgenNeuesSpiel(leer)).toBe(leer);
  });
});

describe("verletzungsFolgen: Notbremse und Battle-Pflicht", () => {
  it("Notbremse alt-sofort schaltet verletzungsFolgenAktivFuer sofort aus, auch bei gestempeltem neu", async () => {
    const { verletzungsFolgenAktivFuer, verletzungsFolgenNotbremse } = await import("@/lib/resolve/verletzungs-folgen");
    const gs = stempleVerletzungsFolgenNeuesSpiel(spielstand());
    expect(verletzungsFolgenAktivFuer(gs)).toBe(true);
    process.env.OLY_VERLETZUNG_FOLGEN = "alt-sofort";
    try {
      expect(verletzungsFolgenNotbremse()).toBe(true);
      expect(verletzungsFolgenAktivFuer(gs)).toBe(false);
    } finally {
      delete process.env.OLY_VERLETZUNG_FOLGEN;
    }
  });

  it("Manager-Spielstand bekommt kein neu", () => {
    const gs = stempleVerletzungsFolgenNeuesSpiel({ ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never);
    expect(verletzungsFolgenFuer(gs)).toBe("alt");
  });
});
