import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { kiAngeboteAktivFuer, kiAngeboteFuer, kiAngeboteSchalter, stempleKiAngebote, stempleKiAngeboteNeuesSpiel } from "@/lib/resolve/ki-angebote";

const ENV = ["OLY_KI_ANGEBOTE", "NEXT_PUBLIC_OLY_KI_ANGEBOTE"] as const;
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

describe("kiAngebote: Stempel, nur neue Spiele, Rueckweg", () => {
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
    expect(kiAngeboteSchalter()).toBe("neu");
    process.env.OLY_KI_ANGEBOTE = "alt";
    expect(kiAngeboteSchalter()).toBe("alt");
    process.env.OLY_KI_ANGEBOTE = "alt-sofort";
    expect(kiAngeboteSchalter()).toBe("alt");
    process.env.OLY_KI_ANGEBOTE = "irgendwas";
    expect(kiAngeboteSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel neu ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleKiAngeboteNeuesSpiel(spielstand());
    expect(gs.seasonState.kiAngebote).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleKiAngeboteNeuesSpiel(gs)).toBe(gs);
    expect(stempleKiAngebote(gs)).toBe(gs);
    expect(kiAngeboteFuer(gs, "season-1-md-1")).toBe("neu");
  });

  it("neues Spiel bei gesetztem Rueckweg: bleibt alt, auch wenn der Schalter spaeter wieder neu heisst", () => {
    process.env.OLY_KI_ANGEBOTE = "alt";
    const gs = stempleKiAngeboteNeuesSpiel(spielstand());
    expect(kiAngeboteFuer(gs)).toBe("alt");
    delete process.env.OLY_KI_ANGEBOTE;
    const spaeter = stempleKiAngebote(spielstand([], 2, { kiAngebote: gs.seasonState.kiAngebote }));
    expect(kiAngeboteFuer(spaeter)).toBe("alt");
    expect(spaeter.seasonState.kiAngebote?.ursprung).toBeUndefined();
  });

  it("laufender Spielstand ohne Stempel bleibt alt, in jeder Saison und mitten in der Saison", () => {
    for (const gs of [spielstand(), spielstand(["season-1-md-1"]), spielstand([], 4), spielstand(["season-4-md-1"], 4)]) {
      expect(kiAngeboteFuer(gs)).toBe("alt");
      const gestempelt = stempleKiAngebote(gs);
      expect(kiAngeboteFuer(gestempelt, "season-1-md-2")).toBe("alt");
      expect(kiAngeboteFuer(gestempelt)).toBe("alt");
      expect(gestempelt.seasonState.kiAngebote?.wechsel.every((w) => w.format === "alt")).toBe(true);
    }
  });

  it("Saisonwechsel: ein neues Spiel fuehrt neu fort (Marke wandert mit)", () => {
    const s1 = stempleKiAngeboteNeuesSpiel(spielstand());
    const s2 = stempleKiAngebote(spielstand([], 2, { kiAngebote: s1.seasonState.kiAngebote }));
    expect(s2.seasonState.kiAngebote).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(kiAngeboteFuer(s2, "season-2-md-1")).toBe("neu");
  });

  it("Rueckweg mitten in der Saison: Gebuchtes bleibt neu, ab dem naechsten Spieltag alt; danach wieder neu", () => {
    const gs = stempleKiAngeboteNeuesSpiel(spielstand());
    process.env.OLY_KI_ANGEBOTE = "alt";
    const zurueck = stempleKiAngebote({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "season-1-md-1" }] } } as never);
    expect(kiAngeboteFuer(zurueck, "season-1-md-1")).toBe("neu");
    expect(kiAngeboteFuer(zurueck, "season-1-md-2")).toBe("alt");
    expect(zurueck.seasonState.kiAngebote?.ursprung).toBe("neu");
    delete process.env.OLY_KI_ANGEBOTE;
    const wieder = stempleKiAngebote({ ...zurueck, seasonState: { ...zurueck.seasonState, matchdayResults: [...zurueck.seasonState.matchdayResults, { seasonId: "season-1", matchdayId: "season-1-md-2" }] } } as never);
    expect(kiAngeboteFuer(wieder, "season-1-md-2")).toBe("alt");
    expect(kiAngeboteFuer(wieder, "season-1-md-3")).toBe("neu");
  });

  it("Spielstand ohne Saisonzustand wird nicht gestempelt", () => {
    const leer = { season: { id: "season-1" }, seasonState: null } as never;
    expect(stempleKiAngebote(leer)).toBe(leer);
    expect(stempleKiAngeboteNeuesSpiel(leer)).toBe(leer);
  });
});

describe("kiAngebote: Aktiv-Abfrage und Notbremse", () => {
  beforeEach(() => {
    for (const n of ENV) delete process.env[n];
  });
  afterEach(() => {
    for (const n of ENV) delete process.env[n];
  });

  it("neues Spiel aktiv, Rueckweg alt-sofort schaltet sofort ab, ohne Spielstand nie aktiv", () => {
    const gs = stempleKiAngeboteNeuesSpiel(spielstand());
    expect(kiAngeboteAktivFuer(gs)).toBe(true);
    process.env.OLY_KI_ANGEBOTE = "alt-sofort";
    expect(kiAngeboteAktivFuer(gs)).toBe(false);
    expect(kiAngeboteAktivFuer(null)).toBe(false);
  });

  it("laufender Spielstand ohne Marke bleibt aus", () => {
    expect(kiAngeboteAktivFuer(stempleKiAngebote(spielstand()))).toBe(false);
  });
});
