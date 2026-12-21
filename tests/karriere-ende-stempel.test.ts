import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { karriereEndeFuer, karriereEndeSchalter, stempleKarriereEnde, stempleKarriereEndeNeuesSpiel } from "@/lib/resolve/karriere-ende";

const ENV = ["OLY_KARRIERE_ENDE", "NEXT_PUBLIC_OLY_KARRIERE_ENDE"] as const;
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

describe("karriereEnde: Stempel, nur neue Spiele, Rueckweg", () => {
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
    expect(karriereEndeSchalter()).toBe("neu");
    process.env.OLY_KARRIERE_ENDE = "alt";
    expect(karriereEndeSchalter()).toBe("alt");
    process.env.OLY_KARRIERE_ENDE = "alt-sofort";
    expect(karriereEndeSchalter()).toBe("alt");
    process.env.OLY_KARRIERE_ENDE = "irgendwas";
    expect(karriereEndeSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel neu ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleKarriereEndeNeuesSpiel(spielstand());
    expect(gs.seasonState.karriereEnde).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleKarriereEndeNeuesSpiel(gs)).toBe(gs);
    expect(stempleKarriereEnde(gs)).toBe(gs);
    expect(karriereEndeFuer(gs, "season-1-md-1")).toBe("neu");
  });

  it("neues Spiel bei gesetztem Rueckweg: bleibt alt, auch wenn der Schalter spaeter wieder neu heisst", () => {
    process.env.OLY_KARRIERE_ENDE = "alt";
    const gs = stempleKarriereEndeNeuesSpiel(spielstand());
    expect(karriereEndeFuer(gs)).toBe("alt");
    delete process.env.OLY_KARRIERE_ENDE;
    const spaeter = stempleKarriereEnde(spielstand([], 2, { karriereEnde: gs.seasonState.karriereEnde }));
    expect(karriereEndeFuer(spaeter)).toBe("alt");
    expect(spaeter.seasonState.karriereEnde?.ursprung).toBeUndefined();
  });

  it("laufender Spielstand ohne Stempel bleibt alt, in jeder Saison und mitten in der Saison", () => {
    for (const gs of [spielstand(), spielstand(["season-1-md-1"]), spielstand([], 4), spielstand(["season-4-md-1"], 4)]) {
      expect(karriereEndeFuer(gs)).toBe("alt");
      const gestempelt = stempleKarriereEnde(gs);
      expect(karriereEndeFuer(gestempelt, "season-1-md-2")).toBe("alt");
      expect(karriereEndeFuer(gestempelt)).toBe("alt");
      expect(gestempelt.seasonState.karriereEnde?.wechsel.every((w) => w.format === "alt")).toBe(true);
    }
  });

  it("Saisonwechsel: ein neues Spiel fuehrt neu fort (Marke wandert mit)", () => {
    const s1 = stempleKarriereEndeNeuesSpiel(spielstand());
    const s2 = stempleKarriereEnde(spielstand([], 2, { karriereEnde: s1.seasonState.karriereEnde }));
    expect(s2.seasonState.karriereEnde).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(karriereEndeFuer(s2, "season-2-md-1")).toBe("neu");
  });

  it("Rueckweg mitten in der Saison: Gebuchtes bleibt neu, ab dem naechsten Spieltag alt; danach wieder neu", () => {
    const gs = stempleKarriereEndeNeuesSpiel(spielstand());
    process.env.OLY_KARRIERE_ENDE = "alt";
    const zurueck = stempleKarriereEnde({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "season-1-md-1" }] } } as never);
    expect(karriereEndeFuer(zurueck, "season-1-md-1")).toBe("neu");
    expect(karriereEndeFuer(zurueck, "season-1-md-2")).toBe("alt");
    expect(zurueck.seasonState.karriereEnde?.ursprung).toBe("neu");
    delete process.env.OLY_KARRIERE_ENDE;
    const wieder = stempleKarriereEnde({ ...zurueck, seasonState: { ...zurueck.seasonState, matchdayResults: [...zurueck.seasonState.matchdayResults, { seasonId: "season-1", matchdayId: "season-1-md-2" }] } } as never);
    expect(karriereEndeFuer(wieder, "season-1-md-2")).toBe("alt");
    expect(karriereEndeFuer(wieder, "season-1-md-3")).toBe("neu");
  });

  it("Spielstand ohne Saisonzustand wird nicht gestempelt", () => {
    const leer = { season: { id: "season-1" }, seasonState: null } as never;
    expect(stempleKarriereEnde(leer)).toBe(leer);
    expect(stempleKarriereEndeNeuesSpiel(leer)).toBe(leer);
  });
});

describe("karriereEnde: Notbremse und Battle-Pflicht", () => {
  it("Notbremse alt-sofort schaltet karriereEndeAktivFuer sofort aus, auch bei gestempeltem neu", async () => {
    const { karriereEndeAktivFuer, karriereEndeNotbremse } = await import("@/lib/resolve/karriere-ende");
    const gs = stempleKarriereEndeNeuesSpiel(spielstand());
    expect(karriereEndeAktivFuer(gs)).toBe(true);
    process.env.OLY_KARRIERE_ENDE = "alt-sofort";
    try {
      expect(karriereEndeNotbremse()).toBe(true);
      expect(karriereEndeAktivFuer(gs)).toBe(false);
    } finally {
      delete process.env.OLY_KARRIERE_ENDE;
    }
  });

  it("Manager-Spielstand bekommt kein neu", () => {
    const gs = stempleKarriereEndeNeuesSpiel({ ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never);
    expect(karriereEndeFuer(gs)).toBe("alt");
  });
});
