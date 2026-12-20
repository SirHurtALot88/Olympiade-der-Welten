import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { weltBoerseFuer, weltBoerseSchalter, weltBoerseUebergangAktiv, stempleWeltBoerse } from "@/lib/resolve/welt-boerse";

const ENV = ["OLY_WELT_BOERSE", "NEXT_PUBLIC_OLY_WELT_BOERSE"] as const;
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

describe("welt-boerse: Stempel und Rueckweg", () => {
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
    expect(weltBoerseSchalter()).toBe("neu");
    process.env.OLY_WELT_BOERSE = "alt";
    expect(weltBoerseSchalter()).toBe("alt");
    process.env.OLY_WELT_BOERSE = "irgendwas";
    expect(weltBoerseSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleWeltBoerse(spielstand());
    expect(gs.seasonState.weltBoerse).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleWeltBoerse(gs)).toBe(gs);
  });

  it("laufender Spielstand: die ganze laufende Saison bleibt alt, erst der Saisonwechsel schaltet neu (neuErstAbSaisonwechsel)", () => {
    const gs = stempleWeltBoerse(spielstand(["md-1"]));
    expect(weltBoerseFuer(gs, "md-1")).toBe("alt");
    expect(weltBoerseFuer(gs, "md-2")).toBe("alt");
  });

  it("Saisonwechsel: die neue Saison ohne gewertete Spieltage bekommt neu", () => {
    const gs = stempleWeltBoerse(spielstand([]));
    expect(weltBoerseFuer(gs, "md-1")).toBe("neu");
  });

  it("Uebergang (Marktwerte am Saisonende, Faktor-Fenster) folgt dem Schalter, der zum Stempel der Folgesaison wird", () => {
    expect(weltBoerseUebergangAktiv()).toBe(true);
    process.env.OLY_WELT_BOERSE = "alt";
    expect(weltBoerseUebergangAktiv()).toBe(false);
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleWeltBoerse(spielstand());
    process.env.OLY_WELT_BOERSE = "alt";
    const mitRueckweg = stempleWeltBoerse({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(weltBoerseFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(weltBoerseFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("gilt in jedem Spielmodus (Weltwirtschaft ist nicht Battle-only)", () => {
    const gs = stempleWeltBoerse({ ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never);
    expect(weltBoerseFuer(gs, "md-1")).toBe("neu");
  });
});
