import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  MENSCHEN_TEILE,
  MENSCHEN_NACHRUESTBAR,
  menschenRegelFuer,
  menschenTeilAktiv,
  ruesteMenschenTeileNach,
  stempleMenschenRegel,
  stempleMenschenRegelNeuesSpiel,
} from "@/lib/resolve/menschen-regel";

const ENV = ["OLY_MENSCHEN", "NEXT_PUBLIC_OLY_MENSCHEN", "OLY_MENSCHEN_AUS", "NEXT_PUBLIC_OLY_MENSCHEN_AUS", "OLY_MENSCHEN_NACHRUESTEN"] as const;
const gemerkt: Record<string, string | undefined> = {};

function spielstand(gewertet: string[] = []) {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds: ["md-1", "md-2", "md-3"] },
    seasonState: {
      seasonId: "season-1",
      matchdayResults: gewertet.map((matchdayId) => ({ seasonId: "season-1", matchdayId })),
    },
  } as never;
}

function mitGewertet(gs: unknown, gewertet: string[]) {
  const stand = gs as { seasonState: object };
  return {
    ...stand,
    seasonState: { ...stand.seasonState, matchdayResults: gewertet.map((matchdayId) => ({ seasonId: "season-1", matchdayId })) },
  } as never;
}

describe("menschen-regel: Stempel, Teile und Rueckweg", () => {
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

  it("ein neues Spiel bekommt genau die gebauten Teile", () => {
    expect([...MENSCHEN_TEILE].sort()).toEqual(["abschiedssaison", "ansage", "ansprache-abnutzung", "ansprache-takt", "aufloesung-ruhe", "backstage", "bekannte", "beziehungen", "chronik", "derby", "derby-lebendig", "endspurt", "familie", "form", "freundschaft-moral", "frust", "gehalt-wert", "gehaltsmass", "gespraech", "gespraech-zwei", "herz", "kabine", "kabine-paare", "karriere", "karriere-verletzung", "liga-ansehen", "liste-aufstand", "moral-verhalten", "nachfolger", "philosophie", "presse", "presse-geruechte", "reisen", "schicksal", "spieler-tisch", "sponsortermin", "staerke", "tipp", "versprechen", "verzicht", "wechsel-am-tisch", "wechsel-pflege", "wiedersehen", "zwei-ja"]);
    const gs = stempleMenschenRegelNeuesSpiel(spielstand());
    expect(gs.seasonState.menschenRegel).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu", teile: [...MENSCHEN_TEILE], nachruesten: true });
    expect(menschenTeilAktiv(gs, "gibt-es-nicht")).toBe(false);
  });

  it("ein Spiel ohne Stempel bleibt unveraendert und hat keinen Teil", () => {
    const gs = spielstand(["md-1"]);
    expect(stempleMenschenRegel(gs)).toBe(gs);
    expect(menschenRegelFuer(gs, "md-2")).toBe("alt");
    expect(menschenTeilAktiv(gs, "derby")).toBe(false);
  });

  it("neues Spiel mit Schalter alt bekommt keinen Stempel", () => {
    process.env.OLY_MENSCHEN = "alt";
    const gs = spielstand();
    expect(stempleMenschenRegelNeuesSpiel(gs, ["derby"])).toBe(gs);
  });

  it("die Teile stehen beim Anlegen fest: ein spaeter gebauter Teil kommt nicht dazu", () => {
    const gs = stempleMenschenRegelNeuesSpiel(spielstand(), ["derby"]);
    const spaeter = stempleMenschenRegelNeuesSpiel(gs, ["derby", "kabine"]);
    expect(spaeter).toBe(gs);
    expect(menschenTeilAktiv(spaeter, "derby", "md-1")).toBe(true);
    expect(menschenTeilAktiv(spaeter, "kabine", "md-1")).toBe(false);
  });

  it("OLY_MENSCHEN_AUS schaltet einzelne Teile ab und wieder ein, im Stempel sichtbar", () => {
    const gs = stempleMenschenRegelNeuesSpiel(spielstand(), ["derby", "chronik"]);
    process.env.OLY_MENSCHEN_AUS = "Derby";
    const aus = stempleMenschenRegel(gs);
    delete process.env.OLY_MENSCHEN_AUS; // Browser: ohne Variable zaehlt der Stempel
    expect(menschenTeilAktiv(aus, "derby")).toBe(false);
    expect(menschenTeilAktiv(aus, "chronik")).toBe(true);
    expect(menschenTeilAktiv(stempleMenschenRegel(aus), "derby")).toBe(true);
  });

  it("Rueckweg alt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt, Teile bleiben erhalten", () => {
    const gs = stempleMenschenRegelNeuesSpiel(spielstand(), ["derby"]);
    process.env.OLY_MENSCHEN = "alt";
    const zurueck = stempleMenschenRegel(mitGewertet(gs, ["md-1"]));
    expect(menschenRegelFuer(zurueck, "md-1")).toBe("neu");
    expect(menschenRegelFuer(zurueck, "md-2")).toBe("alt");
    expect(menschenTeilAktiv(zurueck, "derby", "md-2")).toBe(false);
    delete process.env.OLY_MENSCHEN;
    const wieder = stempleMenschenRegel(zurueck);
    expect(menschenTeilAktiv(wieder, "derby", "md-2")).toBe(true);
  });

  it("Notbremse wirkt sofort", () => {
    const gs = stempleMenschenRegelNeuesSpiel(spielstand(), ["derby"]);
    process.env.OLY_MENSCHEN = "aus-sofort";
    expect(menschenTeilAktiv(gs, "derby", "md-1")).toBe(false);
  });

  it("Saisonwechsel: Stempel und Teile wandern mit", () => {
    const gs = stempleMenschenRegelNeuesSpiel(spielstand(), ["derby"]) as unknown as { seasonState: object };
    const naechste = {
      scenarioMeta: { gameMode: "battle" },
      season: { id: "season-2", matchdayIds: ["md-1"] },
      seasonState: { ...gs.seasonState, seasonId: "season-2", matchdayResults: [] },
    } as never;
    expect(menschenTeilAktiv(naechste, "derby", "md-1")).toBe(true);
    const gestempelt = stempleMenschenRegel(naechste) as unknown as { seasonState: { menschenRegel: unknown } };
    expect(gestempelt.seasonState.menschenRegel).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu", teile: ["derby"], nachruesten: true });
  });

  describe("Nachrüsten beim Saisonwechsel", () => {
    const GEBAUT = ["derby", "herz", "mentor", "nur-neue-spiele"];
    type Stand = { seasonState: { menschenRegel?: { teile?: string[]; nachruesten?: boolean; nachgeruestet?: unknown[] } } };
    const teileVon = (gs: unknown) => (gs as Stand).seasonState.menschenRegel?.teile;

    function neueSaison(gs: unknown, seasonId = "season-2") {
      const stand = gs as { seasonState: object };
      return {
        scenarioMeta: { gameMode: "battle" },
        season: { id: seasonId, matchdayIds: ["md-1", "md-2"] },
        seasonState: { ...stand.seasonState, seasonId, matchdayResults: [] },
      } as never;
    }

    it("neues Spiel: fehlende fertige Teile kommen beim Wechsel dazu und sind vermerkt", () => {
      const gs = stempleMenschenRegelNeuesSpiel(spielstand(), ["derby"]);
      const { gameState, neu } = ruesteMenschenTeileNach(neueSaison(gs), GEBAUT);
      expect(neu).toEqual(["herz", "mentor"]); // "nur-neue-spiele" steht nicht in der Liste
      expect(teileVon(gameState)).toEqual(["derby", "herz", "mentor"]);
      expect((gameState as unknown as Stand).seasonState.menschenRegel?.nachgeruestet).toEqual([{ seasonId: "season-2", teile: ["herz", "mentor"] }]);
      expect(menschenTeilAktiv(gameState, "herz", "md-1")).toBe(true);
      // Laden und Spieltag behalten Markierung und Vermerk.
      expect(stempleMenschenRegel(gameState)).toBe(gameState);
    });

    it("altes Spiel ohne Markierung bleibt unveraendert, ebenso ein Spiel ohne Stempel", () => {
      const gs = stempleMenschenRegelNeuesSpiel(spielstand(), ["derby"]) as unknown as Stand;
      delete gs.seasonState.menschenRegel!.nachruesten;
      const alt = neueSaison(gs);
      expect(ruesteMenschenTeileNach(alt, GEBAUT).gameState).toBe(alt);
      const ohne = neueSaison(spielstand());
      expect(ruesteMenschenTeileNach(ohne, GEBAUT).gameState).toBe(ohne);
    });

    it("zweimal ausgefuehrt und mitten in der Saison aendert sich nichts", () => {
      const gs = stempleMenschenRegelNeuesSpiel(spielstand(), ["derby"]);
      const imSelbenJahr = ruesteMenschenTeileNach(gs, GEBAUT);
      expect(imSelbenJahr.gameState).toBe(gs);
      const erst = ruesteMenschenTeileNach(neueSaison(gs), ["derby", "herz"]).gameState;
      const zweit = ruesteMenschenTeileNach(erst, GEBAUT);
      expect(zweit.gameState).toBe(erst);
      expect(zweit.neu).toEqual([]);
    });

    it("auch ohne neuen Teil gilt der Wechsel als erledigt", () => {
      const gs = stempleMenschenRegelNeuesSpiel(spielstand(), ["derby"]);
      const erst = ruesteMenschenTeileNach(neueSaison(gs), ["derby"]).gameState;
      expect(ruesteMenschenTeileNach(erst, GEBAUT).gameState).toBe(erst);
    });

    it("ein abgeschalteter Teil kommt nicht dazu", () => {
      const gs = stempleMenschenRegelNeuesSpiel(spielstand(), ["derby"]);
      process.env.OLY_MENSCHEN_AUS = "herz";
      const { gameState } = ruesteMenschenTeileNach(neueSaison(gs), GEBAUT);
      delete process.env.OLY_MENSCHEN_AUS;
      expect(teileVon(gameState)).toEqual(["derby", "mentor"]);
      expect(menschenTeilAktiv(stempleMenschenRegel(gameState), "herz", "md-1")).toBe(false);
    });

    it.each([
      ["OLY_MENSCHEN", "alt"],
      ["OLY_MENSCHEN", "aus-sofort"],
      ["OLY_MENSCHEN_NACHRUESTEN", "aus"],
    ])("%s=%s: nichts wird nachgeruestet", (name, wert) => {
      const gs = neueSaison(stempleMenschenRegelNeuesSpiel(spielstand(), ["derby"]));
      process.env[name] = wert;
      expect(ruesteMenschenTeileNach(gs, GEBAUT).gameState).toBe(gs);
    });

    it("die Liste nennt keinen Teil doppelt", () => {
      expect(new Set(MENSCHEN_NACHRUESTBAR).size).toBe(MENSCHEN_NACHRUESTBAR.length);
    });
  });
});
