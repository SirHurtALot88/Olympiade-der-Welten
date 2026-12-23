import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { gehaltAusKasseFuer, gehaltAusKasseSchalter, stempleGehaltAusKasse, stempleGehaltAusKasseNeuesSpiel } from "@/lib/resolve/gehalt-aus-kasse";

const ENV = ["OLY_GEHALT_AUS_KASSE", "NEXT_PUBLIC_OLY_GEHALT_AUS_KASSE"] as const;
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

describe("gehalt-aus-kasse: Stempel und Rueckweg", () => {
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

  it("Schalter: leer = neu, alt/aus = alt", () => {
    expect(gehaltAusKasseSchalter()).toBe("neu");
    process.env.OLY_GEHALT_AUS_KASSE = "alt";
    expect(gehaltAusKasseSchalter()).toBe("alt");
    process.env.OLY_GEHALT_AUS_KASSE = "irgendwas";
    expect(gehaltAusKasseSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn mit Herkunft, idempotent", () => {
    const gs = stempleGehaltAusKasseNeuesSpiel(spielstand());
    expect(gs.seasonState.gehaltAusKasse).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleGehaltAusKasse(gs)).toBe(gs);
  });

  it("alter Spielstand bleibt alt, auch nach dem Laden", () => {
    const gs = stempleGehaltAusKasse(spielstand());
    expect(gehaltAusKasseFuer(gs)).toBe("alt");
  });

  it("spaeter einschalten: \"alle\" schaltet den laufenden Stand ab dem naechsten Spieltag ein, \"alt\" wieder aus", () => {
    const alt = stempleGehaltAusKasse(spielstand(["md-1"]));
    process.env.OLY_GEHALT_AUS_KASSE = "alle";
    const an = stempleGehaltAusKasse(alt);
    expect(gehaltAusKasseFuer(an, "md-1")).toBe("alt");
    expect(gehaltAusKasseFuer(an, "md-2")).toBe("neu");
    // Die Rahmen-Rechnung fragt ohne Spieltag: nach dem Einschalten mitten in der Saison gilt die Regel sofort.
    expect(gehaltAusKasseFuer(an)).toBe("neu");
    // Der Zeitpunkt des Einschaltens bleibt stehen: aeltere Vertraege senken nie das Abloesegeld.
    const seit = an.seasonState.gehaltAusKasse?.seit;
    expect(seit).toBeTruthy();
    expect(stempleGehaltAusKasse(an).seasonState.gehaltAusKasse?.seit).toBe(seit);
    process.env.OLY_GEHALT_AUS_KASSE = "alt";
    const aus = stempleGehaltAusKasse({ ...an, seasonState: { ...an.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }, { seasonId: "season-1", matchdayId: "md-2" }] } } as never);
    expect(gehaltAusKasseFuer(aus, "md-2")).toBe("neu");
    expect(gehaltAusKasseFuer(aus, "md-3")).toBe("alt");
  });

  it("vor dem Start angelegtes Spiel: \"alle\" schaltet es ein, und es bleibt an, wenn \"alle\" wieder aus der .env faellt", () => {
    for (const gewertet of [[] as string[], ["md-1"]]) {
      delete process.env.OLY_GEHALT_AUS_KASSE;
      // So liegt ein Spiel auf dem Server, das ohne die Regel angelegt und schon einmal geladen wurde.
      const ohne = stempleGehaltAusKasse(spielstand(gewertet));
      expect(gehaltAusKasseFuer(ohne)).toBe("alt");
      process.env.OLY_GEHALT_AUS_KASSE = "alle";
      const an = stempleGehaltAusKasse(ohne);
      expect(gehaltAusKasseFuer(an)).toBe("neu");
      delete process.env.OLY_GEHALT_AUS_KASSE;
      const spaeter = stempleGehaltAusKasse(an);
      expect(gehaltAusKasseFuer(spaeter)).toBe("neu");
      expect(spaeter.seasonState.gehaltAusKasse?.ursprung).toBeUndefined();
      // Auch in der naechsten Saison.
      const naechste = stempleGehaltAusKasse({ ...spaeter, season: { id: "season-2", matchdayIds: ["md-1"] }, seasonState: { ...spaeter.seasonState, seasonId: "season-2", matchdayResults: [] } } as never);
      expect(gehaltAusKasseFuer(naechste)).toBe("neu");
    }
  });

  it("Manager-Spielstand wird nicht eingeschaltet", () => {
    const gs = { ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never;
    expect(gehaltAusKasseFuer(stempleGehaltAusKasse(gs))).toBe("alt");
  });
});
