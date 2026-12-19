import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { handgeldAktivFuer, handgeldRegelFuer, handgeldRegelSchalter, stempleHandgeldRegel } from "@/lib/resolve/handgeld-regel";
import { stempleVerhandlungRegel } from "@/lib/resolve/verhandlung-regel";

const ENV = ["OLY_HANDGELD", "NEXT_PUBLIC_OLY_HANDGELD", "OLY_VERHANDLUNG", "NEXT_PUBLIC_OLY_VERHANDLUNG"] as const;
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

describe("handgeld-regel: Stempel, Rueckweg, Oberschalter", () => {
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

  it("Schalter: leer = neu (Standard seit 19.12.), neu/an = neu, aus/alt = alt", () => {
    expect(handgeldRegelSchalter()).toBe("neu");
    process.env.OLY_HANDGELD = "neu";
    expect(handgeldRegelSchalter()).toBe("neu");
    process.env.OLY_HANDGELD = "an";
    expect(handgeldRegelSchalter()).toBe("neu");
    process.env.OLY_HANDGELD = "aus";
    expect(handgeldRegelSchalter()).toBe("alt");
  });

  it("neues Spiel: Stempel ab Saisonbeginn auf neu, idempotent, aktiv", () => {
    const gs = stempleVerhandlungRegel(stempleHandgeldRegel(spielstand()));
    expect(gs.seasonState.handgeldRegel).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleHandgeldRegel(gs)).toBe(gs);
    expect(handgeldAktivFuer(gs, "md-1")).toBe(true);
  });

  it("neues Spiel mit Rueckweg alt: Stempel alt, nichts aktiv", () => {
    process.env.OLY_HANDGELD = "alt";
    const gs = stempleVerhandlungRegel(stempleHandgeldRegel(spielstand()));
    expect(gs.seasonState.handgeldRegel).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "alt" }] });
    expect(handgeldAktivFuer(gs, "md-1")).toBe(false);
  });

  it("Unterstempel wirkt nur mit dem Oberschalter OLY_VERHANDLUNG=neu", () => {
    process.env.OLY_VERHANDLUNG = "alt";
    const ohneOber = stempleVerhandlungRegel(stempleHandgeldRegel(spielstand()));
    expect(handgeldRegelFuer(ohneOber, "md-1")).toBe("neu");
    expect(handgeldAktivFuer(ohneOber, "md-1")).toBe(false);
    delete process.env.OLY_VERHANDLUNG;
    const mitOber = stempleVerhandlungRegel(stempleHandgeldRegel(spielstand()));
    expect(handgeldAktivFuer(mitOber, "md-1")).toBe(true);
    process.env.OLY_VERHANDLUNG = "alt-sofort";
    expect(handgeldAktivFuer(mitOber, "md-1")).toBe(false);
  });

  it("laufender Spielstand: gebuchte Spieltage bleiben alt, der naechste wechselt", () => {
    const gs = stempleHandgeldRegel(spielstand(["md-1"]));
    expect(handgeldRegelFuer(gs, "md-1")).toBe("alt");
    expect(handgeldRegelFuer(gs, "md-2")).toBe("neu");
  });

  it("ohne Spielstand ist nichts aktiv", () => {
    expect(handgeldAktivFuer(null)).toBe(false);
    expect(handgeldAktivFuer(undefined)).toBe(false);
  });
});
