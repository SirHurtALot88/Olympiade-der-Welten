/**
 * O8 (13.12.): jede Regel hat in jedem Spielstand einen eindeutigen Stempel bzw. eine eindeutige Antwort.
 * Standard: auch Nicht-Battle-Spielstaende werden gestempelt; `nurBattle: true` stempelt dort "gilt nicht" (altWert).
 */
import { afterEach, describe, expect, it } from "vitest";
import { definiereRegelStempel } from "@/lib/resolve/regel-stempel-kern";

type V = "alt" | "neu";
const ENV = "OLY_TEST_O8_REGEL";
afterEach(() => {
  delete process.env[ENV];
});

function spielstand(modus: string | undefined, gebucht: string[] = []) {
  return {
    ...(modus ? { scenarioMeta: { gameMode: modus } } : {}),
    season: { id: "s1", matchdayIds: ["md-1", "md-2", "md-3"] },
    seasonState: { seasonId: "s1", matchdayResults: gebucht.map((matchdayId) => ({ seasonId: "s1", matchdayId })) },
  } as never;
}

const cfg = { feld: "testO8", envName: ENV, altWert: "alt" as V, neuWert: "neu" as V, vorgabe: "neu" as V };

describe("Regel-Stempel-Kern: nurBattle (O8)", () => {
  it("Standard: Manager-Spielstand und Spielstand ohne gameMode werden gestempelt", () => {
    const kern = definiereRegelStempel<V>(cfg);
    for (const modus of ["manager", undefined]) {
      const g = kern.stemple(spielstand(modus)) as unknown as { seasonState: { testO8?: unknown } };
      expect(g.seasonState.testO8).toEqual({ seasonId: "s1", wechsel: [{ ab: null, format: "neu" }] });
    }
  });

  it("Standard: ein gebuchter Spieltag behaelt seinen Wert, auch nachdem der naechste gebucht wurde (stabil)", () => {
    const kern = definiereRegelStempel<V>(cfg);
    const mitten = kern.stemple(spielstand("manager", ["md-1"])) as unknown as { seasonState: Record<string, unknown> };
    expect(kern.fuer(mitten as never, "md-1")).toBe("alt");
    expect(kern.fuer(mitten as never, "md-2")).toBe("neu");
    const danach = kern.stemple({ ...mitten, seasonState: { ...mitten.seasonState, matchdayResults: [{ seasonId: "s1", matchdayId: "md-1" }, { seasonId: "s1", matchdayId: "md-2" }] } } as never);
    expect(kern.fuer(danach, "md-2")).toBe("neu");
  });

  it("nurBattle: Nicht-Battle-Spielstand bekommt den Stempel 'gilt nicht' (altWert), unabhaengig vom Schalter", () => {
    const kern = definiereRegelStempel<V>({ ...cfg, nurBattle: true });
    process.env[ENV] = "neu";
    const g = kern.stemple(spielstand("manager", ["md-1"])) as unknown as { seasonState: { testO8?: unknown } };
    expect(g.seasonState.testO8).toEqual({ seasonId: "s1", wechsel: [{ ab: null, format: "alt" }] });
    expect(kern.fuer(g as never, "md-2")).toBe("alt");
  });

  it("nurBattle: ohne Stempel antwortet fuer() im Nicht-Battle-Spielstand altWert, im Battle-Spielstand den Schalter", () => {
    const kern = definiereRegelStempel<V>({ ...cfg, nurBattle: true });
    expect(kern.fuer(spielstand("manager"), "md-1")).toBe("alt");
    expect(kern.fuer(spielstand(undefined), "md-1")).toBe("alt");
    expect(kern.fuer(spielstand("battle"), "md-1")).toBe("neu");
  });

  it("nurBattle: Battle-Spielstand wird wie bisher gestempelt", () => {
    const kern = definiereRegelStempel<V>({ ...cfg, nurBattle: true });
    const g = kern.stemple(spielstand("battle")) as unknown as { seasonState: { testO8?: unknown } };
    expect(g.seasonState.testO8).toEqual({ seasonId: "s1", wechsel: [{ ab: null, format: "neu" }] });
  });
});
