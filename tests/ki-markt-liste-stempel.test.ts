import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { GameState } from "@/lib/data/olyDataTypes";
import { kiMarktListeFuer, kiMarktListeSchalter, stempleKiMarktListe, stempleKiMarktListeNeuesSpiel } from "@/lib/resolve/ki-markt-liste";

const ENV = ["OLY_KI_MARKT_LISTE", "NEXT_PUBLIC_OLY_KI_MARKT_LISTE"] as const;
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
  } as unknown as GameState;
}

describe("kiMarktListe: Stempel, nur neue Spiele, Rueckweg", () => {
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
    expect(kiMarktListeSchalter()).toBe("neu");
    process.env.OLY_KI_MARKT_LISTE = "alt";
    expect(kiMarktListeSchalter()).toBe("alt");
    process.env.OLY_KI_MARKT_LISTE = "alt-sofort";
    expect(kiMarktListeSchalter()).toBe("alt");
    process.env.OLY_KI_MARKT_LISTE = "irgendwas";
    expect(kiMarktListeSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel neu ab Saisonbeginn mit Marke, idempotent", () => {
    const gs = stempleKiMarktListeNeuesSpiel(spielstand());
    expect(gs.seasonState.kiMarktListe).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleKiMarktListeNeuesSpiel(gs)).toBe(gs);
    expect(stempleKiMarktListe(gs)).toBe(gs);
    expect(kiMarktListeFuer(gs, "season-1-md-1")).toBe("neu");
  });

  it("neues Spiel bei gesetztem Rueckweg: bleibt alt, auch wenn der Schalter spaeter wieder neu heisst", () => {
    process.env.OLY_KI_MARKT_LISTE = "alt";
    const gs = stempleKiMarktListeNeuesSpiel(spielstand());
    expect(kiMarktListeFuer(gs)).toBe("alt");
    delete process.env.OLY_KI_MARKT_LISTE;
    const spaeter = stempleKiMarktListe(spielstand([], 2, { kiMarktListe: gs.seasonState.kiMarktListe }));
    expect(kiMarktListeFuer(spaeter)).toBe("alt");
    expect(spaeter.seasonState.kiMarktListe?.ursprung).toBeUndefined();
  });

  it("laufender Spielstand ohne Stempel bleibt alt, in jeder Saison und mitten in der Saison", () => {
    for (const gs of [spielstand(), spielstand(["season-1-md-1"]), spielstand([], 4), spielstand(["season-4-md-1"], 4)]) {
      expect(kiMarktListeFuer(gs)).toBe("alt");
      const gestempelt = stempleKiMarktListe(gs);
      expect(kiMarktListeFuer(gestempelt, "season-1-md-2")).toBe("alt");
      expect(kiMarktListeFuer(gestempelt)).toBe("alt");
      expect(gestempelt.seasonState.kiMarktListe?.wechsel.every((w) => w.format === "alt")).toBe(true);
    }
  });

  it("Saisonwechsel: ein neues Spiel fuehrt neu fort (Marke wandert mit)", () => {
    const s1 = stempleKiMarktListeNeuesSpiel(spielstand());
    const s2 = stempleKiMarktListe(spielstand([], 2, { kiMarktListe: s1.seasonState.kiMarktListe }));
    expect(s2.seasonState.kiMarktListe).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(kiMarktListeFuer(s2, "season-2-md-1")).toBe("neu");
  });

  it("Rueckweg mitten in der Saison: Gebuchtes bleibt neu, ab dem naechsten Spieltag alt; danach wieder neu", () => {
    const gs = stempleKiMarktListeNeuesSpiel(spielstand());
    process.env.OLY_KI_MARKT_LISTE = "alt";
    const zurueck = stempleKiMarktListe({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "season-1-md-1" }] } } as unknown as GameState);
    expect(kiMarktListeFuer(zurueck, "season-1-md-1")).toBe("neu");
    expect(kiMarktListeFuer(zurueck, "season-1-md-2")).toBe("alt");
    expect(zurueck.seasonState.kiMarktListe?.ursprung).toBe("neu");
    delete process.env.OLY_KI_MARKT_LISTE;
    const wieder = stempleKiMarktListe({ ...zurueck, seasonState: { ...zurueck.seasonState, matchdayResults: [...(zurueck.seasonState.matchdayResults ?? []), { seasonId: "season-1", matchdayId: "season-1-md-2" }] } } as unknown as GameState);
    expect(kiMarktListeFuer(wieder, "season-1-md-2")).toBe("alt");
    expect(kiMarktListeFuer(wieder, "season-1-md-3")).toBe("neu");
  });

  it("Spielstand ohne Saisonzustand wird nicht gestempelt", () => {
    const leer = { season: { id: "season-1" }, seasonState: null } as never;
    expect(stempleKiMarktListe(leer)).toBe(leer);
    expect(stempleKiMarktListeNeuesSpiel(leer)).toBe(leer);
  });
});
