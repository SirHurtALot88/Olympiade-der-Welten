import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { potenzialSchadenFuer, potenzialSchadenSchalter, stemplePotenzialSchaden, stemplePotenzialSchadenNeuesSpiel } from "@/lib/resolve/potenzial-schaden";

const ENV = ["OLY_POTENZIAL_SCHADEN", "NEXT_PUBLIC_OLY_POTENZIAL_SCHADEN"] as const;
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

describe("potenzialSchaden: Stempel, nur neue Spiele, Rueckweg", () => {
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
    expect(potenzialSchadenSchalter()).toBe("neu");
    process.env.OLY_POTENZIAL_SCHADEN = "alt";
    expect(potenzialSchadenSchalter()).toBe("alt");
    process.env.OLY_POTENZIAL_SCHADEN = "alt-sofort";
    expect(potenzialSchadenSchalter()).toBe("alt");
    process.env.OLY_POTENZIAL_SCHADEN = "irgendwas";
    expect(potenzialSchadenSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel neu ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stemplePotenzialSchadenNeuesSpiel(spielstand());
    expect(gs.seasonState.potenzialSchaden).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stemplePotenzialSchadenNeuesSpiel(gs)).toBe(gs);
    expect(stemplePotenzialSchaden(gs)).toBe(gs);
    expect(potenzialSchadenFuer(gs, "season-1-md-1")).toBe("neu");
  });

  it("neues Spiel bei gesetztem Rueckweg: bleibt alt, auch wenn der Schalter spaeter wieder neu heisst", () => {
    process.env.OLY_POTENZIAL_SCHADEN = "alt";
    const gs = stemplePotenzialSchadenNeuesSpiel(spielstand());
    expect(potenzialSchadenFuer(gs)).toBe("alt");
    delete process.env.OLY_POTENZIAL_SCHADEN;
    const spaeter = stemplePotenzialSchaden(spielstand([], 2, { potenzialSchaden: gs.seasonState.potenzialSchaden }));
    expect(potenzialSchadenFuer(spaeter)).toBe("alt");
    expect(spaeter.seasonState.potenzialSchaden?.ursprung).toBeUndefined();
  });

  it("laufender Spielstand ohne Stempel bleibt alt, in jeder Saison und mitten in der Saison", () => {
    for (const gs of [spielstand(), spielstand(["season-1-md-1"]), spielstand([], 4), spielstand(["season-4-md-1"], 4)]) {
      expect(potenzialSchadenFuer(gs)).toBe("alt");
      const gestempelt = stemplePotenzialSchaden(gs);
      expect(potenzialSchadenFuer(gestempelt, "season-1-md-2")).toBe("alt");
      expect(potenzialSchadenFuer(gestempelt)).toBe("alt");
      expect(gestempelt.seasonState.potenzialSchaden?.wechsel.every((w) => w.format === "alt")).toBe(true);
    }
  });

  it("Saisonwechsel: ein neues Spiel fuehrt neu fort (Marke wandert mit)", () => {
    const s1 = stemplePotenzialSchadenNeuesSpiel(spielstand());
    const s2 = stemplePotenzialSchaden(spielstand([], 2, { potenzialSchaden: s1.seasonState.potenzialSchaden }));
    expect(s2.seasonState.potenzialSchaden).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(potenzialSchadenFuer(s2, "season-2-md-1")).toBe("neu");
  });

  it("Rueckweg mitten in der Saison: Gebuchtes bleibt neu, ab dem naechsten Spieltag alt; danach wieder neu", () => {
    const gs = stemplePotenzialSchadenNeuesSpiel(spielstand());
    process.env.OLY_POTENZIAL_SCHADEN = "alt";
    const zurueck = stemplePotenzialSchaden({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "season-1-md-1" }] } } as never);
    expect(potenzialSchadenFuer(zurueck, "season-1-md-1")).toBe("neu");
    expect(potenzialSchadenFuer(zurueck, "season-1-md-2")).toBe("alt");
    expect(zurueck.seasonState.potenzialSchaden?.ursprung).toBe("neu");
    delete process.env.OLY_POTENZIAL_SCHADEN;
    const wieder = stemplePotenzialSchaden({ ...zurueck, seasonState: { ...zurueck.seasonState, matchdayResults: [...zurueck.seasonState.matchdayResults, { seasonId: "season-1", matchdayId: "season-1-md-2" }] } } as never);
    expect(potenzialSchadenFuer(wieder, "season-1-md-2")).toBe("alt");
    expect(potenzialSchadenFuer(wieder, "season-1-md-3")).toBe("neu");
  });

  it("Spielstand ohne Saisonzustand wird nicht gestempelt", () => {
    const leer = { season: { id: "season-1" }, seasonState: null } as never;
    expect(stemplePotenzialSchaden(leer)).toBe(leer);
    expect(stemplePotenzialSchadenNeuesSpiel(leer)).toBe(leer);
  });
});

describe("potenzialSchaden: Notbremse und Battle-Pflicht", () => {
  it("Notbremse alt-sofort schaltet potenzialSchadenAktivFuer sofort aus, auch bei gestempeltem neu", async () => {
    const { potenzialSchadenAktivFuer, potenzialSchadenNotbremse } = await import("@/lib/resolve/potenzial-schaden");
    const folgen = { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" };
    const gs = stemplePotenzialSchadenNeuesSpiel(spielstand([], 1, { verletzungsFolgen: folgen }));
    expect(potenzialSchadenAktivFuer(gs)).toBe(true);
    process.env.OLY_POTENZIAL_SCHADEN = "alt-sofort";
    try {
      expect(potenzialSchadenNotbremse()).toBe(true);
      expect(potenzialSchadenAktivFuer(gs)).toBe(false);
    } finally {
      delete process.env.OLY_POTENZIAL_SCHADEN;
    }
  });

  it("Manager-Spielstand bekommt kein neu", () => {
    const gs = stemplePotenzialSchadenNeuesSpiel({ ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never);
    expect(potenzialSchadenFuer(gs)).toBe("alt");
  });
});
