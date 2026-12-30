import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { verletzungsSchadenFuer, verletzungsSchadenSchalter, stempleVerletzungsSchaden, stempleVerletzungsSchadenNeuesSpiel } from "@/lib/resolve/verletzungs-schaden";

const ENV = ["OLY_VERLETZUNG_SCHADEN", "NEXT_PUBLIC_OLY_VERLETZUNG_SCHADEN"] as const;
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

describe("verletzungsSchaden: Stempel, nur neue Spiele, Rueckweg", () => {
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
    expect(verletzungsSchadenSchalter()).toBe("neu");
    process.env.OLY_VERLETZUNG_SCHADEN = "alt";
    expect(verletzungsSchadenSchalter()).toBe("alt");
    process.env.OLY_VERLETZUNG_SCHADEN = "alt-sofort";
    expect(verletzungsSchadenSchalter()).toBe("alt");
    process.env.OLY_VERLETZUNG_SCHADEN = "irgendwas";
    expect(verletzungsSchadenSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel neu ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleVerletzungsSchadenNeuesSpiel(spielstand());
    expect(gs.seasonState.verletzungsSchaden).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleVerletzungsSchadenNeuesSpiel(gs)).toBe(gs);
    expect(stempleVerletzungsSchaden(gs)).toBe(gs);
    expect(verletzungsSchadenFuer(gs, "season-1-md-1")).toBe("neu");
  });

  it("neues Spiel bei gesetztem Rueckweg: bleibt alt, auch wenn der Schalter spaeter wieder neu heisst", () => {
    process.env.OLY_VERLETZUNG_SCHADEN = "alt";
    const gs = stempleVerletzungsSchadenNeuesSpiel(spielstand());
    expect(verletzungsSchadenFuer(gs)).toBe("alt");
    delete process.env.OLY_VERLETZUNG_SCHADEN;
    const spaeter = stempleVerletzungsSchaden(spielstand([], 2, { verletzungsSchaden: gs.seasonState.verletzungsSchaden }));
    expect(verletzungsSchadenFuer(spaeter)).toBe("alt");
    expect(spaeter.seasonState.verletzungsSchaden?.ursprung).toBeUndefined();
  });

  it("laufender Spielstand ohne Stempel bleibt alt, in jeder Saison und mitten in der Saison", () => {
    for (const gs of [spielstand(), spielstand(["season-1-md-1"]), spielstand([], 4), spielstand(["season-4-md-1"], 4)]) {
      expect(verletzungsSchadenFuer(gs)).toBe("alt");
      const gestempelt = stempleVerletzungsSchaden(gs);
      expect(verletzungsSchadenFuer(gestempelt, "season-1-md-2")).toBe("alt");
      expect(verletzungsSchadenFuer(gestempelt)).toBe("alt");
      expect(gestempelt.seasonState.verletzungsSchaden?.wechsel.every((w) => w.format === "alt")).toBe(true);
    }
  });

  it("Saisonwechsel: ein neues Spiel fuehrt neu fort (Marke wandert mit)", () => {
    const s1 = stempleVerletzungsSchadenNeuesSpiel(spielstand());
    const s2 = stempleVerletzungsSchaden(spielstand([], 2, { verletzungsSchaden: s1.seasonState.verletzungsSchaden }));
    expect(s2.seasonState.verletzungsSchaden).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(verletzungsSchadenFuer(s2, "season-2-md-1")).toBe("neu");
  });

  it("Rueckweg mitten in der Saison: Gebuchtes bleibt neu, ab dem naechsten Spieltag alt; danach wieder neu", () => {
    const gs = stempleVerletzungsSchadenNeuesSpiel(spielstand());
    process.env.OLY_VERLETZUNG_SCHADEN = "alt";
    const zurueck = stempleVerletzungsSchaden({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "season-1-md-1" }] } } as never);
    expect(verletzungsSchadenFuer(zurueck, "season-1-md-1")).toBe("neu");
    expect(verletzungsSchadenFuer(zurueck, "season-1-md-2")).toBe("alt");
    expect(zurueck.seasonState.verletzungsSchaden?.ursprung).toBe("neu");
    delete process.env.OLY_VERLETZUNG_SCHADEN;
    const wieder = stempleVerletzungsSchaden({ ...zurueck, seasonState: { ...zurueck.seasonState, matchdayResults: [...zurueck.seasonState.matchdayResults, { seasonId: "season-1", matchdayId: "season-1-md-2" }] } } as never);
    expect(verletzungsSchadenFuer(wieder, "season-1-md-2")).toBe("alt");
    expect(verletzungsSchadenFuer(wieder, "season-1-md-3")).toBe("neu");
  });

  it("Spielstand ohne Saisonzustand wird nicht gestempelt", () => {
    const leer = { season: { id: "season-1" }, seasonState: null } as never;
    expect(stempleVerletzungsSchaden(leer)).toBe(leer);
    expect(stempleVerletzungsSchadenNeuesSpiel(leer)).toBe(leer);
  });
});

describe("verletzungsSchaden: Notbremse und Battle-Pflicht", () => {
  it("Notbremse alt-sofort schaltet verletzungsSchadenAktivFuer sofort aus, auch bei gestempeltem neu", async () => {
    const { verletzungsSchadenAktivFuer, verletzungsSchadenNotbremse } = await import("@/lib/resolve/verletzungs-schaden");
    const folgen = { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" };
    const gs = stempleVerletzungsSchadenNeuesSpiel(spielstand([], 1, { verletzungsFolgen: folgen }));
    expect(verletzungsSchadenAktivFuer(gs)).toBe(true);
    // Ohne Verletzungsfolgen gibt es keine Einsatzverletzung, also auch keinen Folgeschaden.
    expect(verletzungsSchadenAktivFuer(stempleVerletzungsSchadenNeuesSpiel(spielstand()))).toBe(false);
    process.env.OLY_VERLETZUNG_SCHADEN = "alt-sofort";
    try {
      expect(verletzungsSchadenNotbremse()).toBe(true);
      expect(verletzungsSchadenAktivFuer(gs)).toBe(false);
    } finally {
      delete process.env.OLY_VERLETZUNG_SCHADEN;
    }
  });

  it("Manager-Spielstand bekommt kein neu", () => {
    const gs = stempleVerletzungsSchadenNeuesSpiel({ ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never);
    expect(verletzungsSchadenFuer(gs)).toBe("alt");
  });
});
