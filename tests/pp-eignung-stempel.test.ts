import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ordnePpNachEignung, ppEignungFuer, ppEignungSchalter, stemplePpEignung } from "@/lib/resolve/pp-eignung";

const ENV = ["OLY_PP_EIGNUNG", "NEXT_PUBLIC_OLY_PP_EIGNUNG"] as const;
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

describe("pp-eignung: Stempel und Rueckweg", () => {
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
    expect(ppEignungSchalter()).toBe("neu");
    process.env.OLY_PP_EIGNUNG = "alt";
    expect(ppEignungSchalter()).toBe("alt");
    process.env.OLY_PP_EIGNUNG = "irgendwas";
    expect(ppEignungSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stemplePpEignung(spielstand());
    expect(gs.seasonState.ppEignung).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stemplePpEignung(gs)).toBe(gs);
  });

  it("laufender Spielstand: gebuchte Spieltage bleiben alt, der naechste wechselt", () => {
    const gs = stemplePpEignung(spielstand(["md-1"]));
    expect(ppEignungFuer(gs, "md-1")).toBe("alt");
    expect(ppEignungFuer(gs, "md-2")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stemplePpEignung(spielstand());
    process.env.OLY_PP_EIGNUNG = "alt";
    const mitRueckweg = stemplePpEignung({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(ppEignungFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(ppEignungFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Manager-Spielstand rechnet immer alt", () => {
    const gs = { ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never;
    expect(ppEignungFuer(stemplePpEignung(gs), "md-1")).toBe("alt");
  });
});

describe("pp-eignung: Zuordnung", () => {
  const pp = new Map([["a", 4], ["b", 2], ["c", 1], ["d", 0.5]]);
  const wertung = new Map([["a", 10], ["b", 20], ["c", 30], ["d", 40]]);
  const werte = (m: ReadonlyMap<string, number>) => [...m.values()].sort((x, y) => x - y);

  it("vergibt genau dieselben PP-Werte, nur an andere Spieler", () => {
    const neu = ordnePpNachEignung(pp, new Map([["a", 10], ["b", 40], ["c", 30], ["d", 20]]), "climbing");
    expect(werte(neu)).toEqual(werte(pp));
    expect(neu.get("b")).toBeGreaterThan(neu.get("a")!);
    // Die Arena zaehlt weiter: beim genauen Gegensatz (Anteil 0,5) gewinnt der bessere Arena-Platz.
    const gegen = ordnePpNachEignung(pp, wertung, "climbing");
    expect(gegen.get("a")).toBeGreaterThan(gegen.get("d")!);
  });

  it("Disziplin ohne Anteil bleibt unveraendert", () => {
    expect(ordnePpNachEignung(pp, wertung, "gewichtheben")).toBe(pp);
  });

  it("wer keine Wertung hat, behaelt seine PP", () => {
    const neu = ordnePpNachEignung(pp, new Map([["b", 1], ["c", 2]]), "climbing");
    expect(neu.get("a")).toBe(4);
    expect(neu.get("d")).toBe(0.5);
    expect(werte(neu)).toEqual(werte(pp));
  });

  it("gleiche Arena-PP: die bessere Wertung entscheidet", () => {
    const neu = ordnePpNachEignung(new Map([["a", 1], ["b", 3], ["c", 2]]), new Map([["a", 30], ["b", 20], ["c", 10]]), "tdm");
    expect(werte(neu)).toEqual([1, 2, 3]);
  });
});
