import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { spielerLeidenFuer, spielerLeidenSchalter, stempleSpielerLeiden, stempleSpielerLeidenNeuesSpiel } from "@/lib/resolve/spieler-leiden";

const ENV = ["OLY_SPIELER_LEIDEN", "NEXT_PUBLIC_OLY_SPIELER_LEIDEN"] as const;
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

describe("spielerLeiden: Stempel, nur neue Spiele, Rueckweg", () => {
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
    expect(spielerLeidenSchalter()).toBe("neu");
    process.env.OLY_SPIELER_LEIDEN = "alt";
    expect(spielerLeidenSchalter()).toBe("alt");
    process.env.OLY_SPIELER_LEIDEN = "alt-sofort";
    expect(spielerLeidenSchalter()).toBe("alt");
    process.env.OLY_SPIELER_LEIDEN = "irgendwas";
    expect(spielerLeidenSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel neu ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleSpielerLeidenNeuesSpiel(spielstand());
    expect(gs.seasonState.spielerLeiden).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleSpielerLeidenNeuesSpiel(gs)).toBe(gs);
    expect(stempleSpielerLeiden(gs)).toBe(gs);
    expect(spielerLeidenFuer(gs, "season-1-md-1")).toBe("neu");
  });

  it("neues Spiel bei gesetztem Rueckweg: bleibt alt, auch wenn der Schalter spaeter wieder neu heisst", () => {
    process.env.OLY_SPIELER_LEIDEN = "alt";
    const gs = stempleSpielerLeidenNeuesSpiel(spielstand());
    expect(spielerLeidenFuer(gs)).toBe("alt");
    delete process.env.OLY_SPIELER_LEIDEN;
    const spaeter = stempleSpielerLeiden(spielstand([], 2, { spielerLeiden: gs.seasonState.spielerLeiden }));
    expect(spielerLeidenFuer(spaeter)).toBe("alt");
    expect(spaeter.seasonState.spielerLeiden?.ursprung).toBeUndefined();
  });

  it("laufender Spielstand ohne Stempel bleibt alt, in jeder Saison und mitten in der Saison", () => {
    for (const gs of [spielstand(), spielstand(["season-1-md-1"]), spielstand([], 4), spielstand(["season-4-md-1"], 4)]) {
      expect(spielerLeidenFuer(gs)).toBe("alt");
      const gestempelt = stempleSpielerLeiden(gs);
      expect(spielerLeidenFuer(gestempelt, "season-1-md-2")).toBe("alt");
      expect(spielerLeidenFuer(gestempelt)).toBe("alt");
      expect(gestempelt.seasonState.spielerLeiden?.wechsel.every((w) => w.format === "alt")).toBe(true);
    }
  });

  it("Saisonwechsel: ein neues Spiel fuehrt neu fort (Marke wandert mit)", () => {
    const s1 = stempleSpielerLeidenNeuesSpiel(spielstand());
    const s2 = stempleSpielerLeiden(spielstand([], 2, { spielerLeiden: s1.seasonState.spielerLeiden }));
    expect(s2.seasonState.spielerLeiden).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(spielerLeidenFuer(s2, "season-2-md-1")).toBe("neu");
  });

  it("Rueckweg mitten in der Saison: Gebuchtes bleibt neu, ab dem naechsten Spieltag alt; danach wieder neu", () => {
    const gs = stempleSpielerLeidenNeuesSpiel(spielstand());
    process.env.OLY_SPIELER_LEIDEN = "alt";
    const zurueck = stempleSpielerLeiden({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "season-1-md-1" }] } } as never);
    expect(spielerLeidenFuer(zurueck, "season-1-md-1")).toBe("neu");
    expect(spielerLeidenFuer(zurueck, "season-1-md-2")).toBe("alt");
    expect(zurueck.seasonState.spielerLeiden?.ursprung).toBe("neu");
    delete process.env.OLY_SPIELER_LEIDEN;
    const wieder = stempleSpielerLeiden({ ...zurueck, seasonState: { ...zurueck.seasonState, matchdayResults: [...zurueck.seasonState.matchdayResults, { seasonId: "season-1", matchdayId: "season-1-md-2" }] } } as never);
    expect(spielerLeidenFuer(wieder, "season-1-md-2")).toBe("alt");
    expect(spielerLeidenFuer(wieder, "season-1-md-3")).toBe("neu");
  });

  it("Spielstand ohne Saisonzustand wird nicht gestempelt", () => {
    const leer = { season: { id: "season-1" }, seasonState: null } as never;
    expect(stempleSpielerLeiden(leer)).toBe(leer);
    expect(stempleSpielerLeidenNeuesSpiel(leer)).toBe(leer);
  });
});

describe("spielerLeiden: Notbremse und Battle-Pflicht", () => {
  it("Notbremse alt-sofort schaltet spielerLeidenAktivFuer sofort aus, auch bei gestempeltem neu", async () => {
    const { spielerLeidenAktivFuer, spielerLeidenNotbremse } = await import("@/lib/resolve/spieler-leiden");
    const gs = stempleSpielerLeidenNeuesSpiel(spielstand());
    expect(spielerLeidenAktivFuer(gs)).toBe(true);
    process.env.OLY_SPIELER_LEIDEN = "alt-sofort";
    try {
      expect(spielerLeidenNotbremse()).toBe(true);
      expect(spielerLeidenAktivFuer(gs)).toBe(false);
    } finally {
      delete process.env.OLY_SPIELER_LEIDEN;
    }
  });

  it("Manager-Spielstand bekommt kein neu", () => {
    const gs = stempleSpielerLeidenNeuesSpiel({ ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never);
    expect(spielerLeidenFuer(gs)).toBe("alt");
  });
});
