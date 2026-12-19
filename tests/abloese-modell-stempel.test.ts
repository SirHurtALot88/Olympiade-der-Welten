import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { abloeseModellFuer, abloeseModellSchalter, stempleAbloeseModell } from "@/lib/resolve/abloese-modell";

const ENV = ["OLY_ABLOESE_MODELL", "NEXT_PUBLIC_OLY_ABLOESE_MODELL"] as const;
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

describe("abloese-modell: Stempel und Rueckweg", () => {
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
    expect(abloeseModellSchalter()).toBe("neu");
    process.env.OLY_ABLOESE_MODELL = "alt";
    expect(abloeseModellSchalter()).toBe("alt");
    process.env.OLY_ABLOESE_MODELL = "irgendwas";
    expect(abloeseModellSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleAbloeseModell(spielstand());
    expect(gs.seasonState.abloeseModell).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleAbloeseModell(gs)).toBe(gs);
  });

  it("laufender Spielstand: gebuchte Spieltage bleiben alt, der naechste wechselt", () => {
    const gs = stempleAbloeseModell(spielstand(["md-1"]));
    expect(abloeseModellFuer(gs, "md-1")).toBe("alt");
    expect(abloeseModellFuer(gs, "md-2")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleAbloeseModell(spielstand());
    process.env.OLY_ABLOESE_MODELL = "alt";
    const mitRueckweg = stempleAbloeseModell({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(abloeseModellFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(abloeseModellFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Manager-Spielstand wird wie jeder andere gestempelt (Regel nicht nur Battle)", () => {
    const gs = { ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never;
    expect((stempleAbloeseModell(gs) as { seasonState: { abloeseModell?: unknown } }).seasonState.abloeseModell).toBeTruthy();
  });
});
