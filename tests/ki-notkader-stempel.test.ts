import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { notkaderKasseReicht } from "@/lib/ai/ai-notkader-service";
import { kiNotkaderAktivFuer, kiNotkaderFuer, kiNotkaderSchalter, stempleKiNotkader, stempleKiNotkaderNeuesSpiel } from "@/lib/resolve/ki-notkader";

const ENV = ["OLY_KI_NOTKADER", "NEXT_PUBLIC_OLY_KI_NOTKADER"] as const;
const gemerkt: Record<string, string | undefined> = {};

function spielstand(gewertet: string[] = []) {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds: ["md-1", "md-2", "md-3"] },
    seasonState: { seasonId: "season-1", matchdayResults: gewertet.map((matchdayId) => ({ seasonId: "season-1", matchdayId })) },
  } as never;
}

describe("ki-notkader: Stempel, nur neue Spiele, Rueckweg", () => {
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
    expect(kiNotkaderSchalter()).toBe("neu");
    process.env.OLY_KI_NOTKADER = "alt";
    expect(kiNotkaderSchalter()).toBe("alt");
  });

  it("neues Spiel traegt die Herkunft neu, ist aktiv und idempotent", () => {
    const gs = stempleKiNotkaderNeuesSpiel(spielstand());
    expect(gs.seasonState.kiNotkader).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(kiNotkaderAktivFuer(gs)).toBe(true);
    expect(stempleKiNotkaderNeuesSpiel(gs)).toBe(gs);
  });

  it("laufender Spielstand ohne Herkunft bleibt alt (nur neue Spiele)", () => {
    const gs = stempleKiNotkader(spielstand(["md-1"]));
    expect(kiNotkaderFuer(gs, "md-2")).toBe("alt");
    expect(kiNotkaderAktivFuer(gs)).toBe(false);
  });

  it("Rueckweg: alt-sofort schaltet sofort ab, alt wirkt ab dem naechsten gewerteten Spieltag", () => {
    const gs = stempleKiNotkaderNeuesSpiel(spielstand());
    process.env.OLY_KI_NOTKADER = "alt-sofort";
    expect(kiNotkaderAktivFuer(gs)).toBe(false);
    process.env.OLY_KI_NOTKADER = "alt";
    const spaeter = stempleKiNotkader({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(kiNotkaderFuer(spaeter, "md-1")).toBe("neu");
    expect(kiNotkaderFuer(spaeter, "md-2")).toBe("alt");
  });
});

describe("ki-notkader: die Grenze", () => {
  it("Notstand: die Kasse muss die ersten 5 Spieltagsraten tragen, nicht das ganze Jahresgehalt", () => {
    expect(notkaderKasseReicht(1.0, 4)).toBe(true);
    expect(notkaderKasseReicht(0.9, 4)).toBe(false);
    expect(notkaderKasseReicht(0.3, 2)).toBe(false);
    expect(notkaderKasseReicht(0.5, 2)).toBe(true);
    expect(notkaderKasseReicht(0, 0)).toBe(true);
  });
});
