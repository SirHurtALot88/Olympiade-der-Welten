import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { kiOhneTauschFuer, kiOhneTauschSchalter, stempleKiOhneTausch, stempleKiOhneTauschNeuesSpiel } from "@/lib/resolve/ki-ohne-tausch";

const ENV = ["OLY_KI_TAUSCH", "NEXT_PUBLIC_OLY_KI_TAUSCH"] as const;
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

describe("ki-ohne-tausch: Stempel und Rueckweg", () => {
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
    expect(kiOhneTauschSchalter()).toBe("neu");
    process.env.OLY_KI_TAUSCH = "alt";
    expect(kiOhneTauschSchalter()).toBe("alt");
    process.env.OLY_KI_TAUSCH = "irgendwas";
    expect(kiOhneTauschSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleKiOhneTauschNeuesSpiel(spielstand());
    expect(gs.seasonState.kiOhneTausch).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleKiOhneTauschNeuesSpiel(gs)).toBe(gs);
  });

  it("laufender Spielstand bleibt alt: Laden und Spieltag schalten nie auf neu", () => {
    const gs = stempleKiOhneTausch(spielstand(["md-1"]));
    expect(kiOhneTauschFuer(gs, "md-1")).toBe("alt");
    expect(kiOhneTauschFuer(gs, "md-2")).toBe("alt");
    expect(kiOhneTauschFuer(stempleKiOhneTausch(gs), "md-2")).toBe("alt");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleKiOhneTauschNeuesSpiel(spielstand());
    process.env.OLY_KI_TAUSCH = "alt";
    const mitRueckweg = stempleKiOhneTausch({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(kiOhneTauschFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(kiOhneTauschFuer(mitRueckweg, "md-2")).toBe("alt");
  });
});
