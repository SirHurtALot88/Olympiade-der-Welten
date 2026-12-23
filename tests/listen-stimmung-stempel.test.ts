import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { listenStimmungFuer, listenStimmungSchalter, stempleListenStimmung } from "@/lib/resolve/listen-stimmung";

const ENV = ["OLY_LISTEN_STIMMUNG", "NEXT_PUBLIC_OLY_LISTEN_STIMMUNG"] as const;
const gemerkt: Record<string, string | undefined> = {};

function spielstand(gewertet: string[] = []) {
  return {
    season: { id: "season-1", matchdayIds: ["md-1", "md-2", "md-3"] },
    seasonState: {
      seasonId: "season-1",
      matchdayResults: gewertet.map((matchdayId) => ({ seasonId: "season-1", matchdayId })),
    },
  } as never;
}

describe("listen-stimmung: Stempel und Rueckweg", () => {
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
    expect(listenStimmungSchalter()).toBe("neu");
    process.env.OLY_LISTEN_STIMMUNG = "alt";
    expect(listenStimmungSchalter()).toBe("alt");
    process.env.OLY_LISTEN_STIMMUNG = "irgendwas";
    expect(listenStimmungSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleListenStimmung(spielstand());
    expect(gs.seasonState.listenStimmung).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleListenStimmung(gs)).toBe(gs);
  });

  it("laufender Spielstand: gebuchte Spieltage bleiben alt, der naechste wechselt", () => {
    const gs = stempleListenStimmung(spielstand(["md-1"]));
    expect(listenStimmungFuer(gs, "md-1")).toBe("alt");
    expect(listenStimmungFuer(gs, "md-2")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleListenStimmung(spielstand());
    process.env.OLY_LISTEN_STIMMUNG = "alt";
    const mitRueckweg = stempleListenStimmung({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(listenStimmungFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(listenStimmungFuer(mitRueckweg, "md-2")).toBe("alt");
  });

});
