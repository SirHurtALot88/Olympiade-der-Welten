import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { kaufMitVertragAktivFuer, kaufMitVertragFuer, kaufMitVertragSchalter, stempleKaufMitVertrag, stempleKaufMitVertragNeuesSpiel } from "@/lib/resolve/kauf-mit-vertrag";

const ENV = ["OLY_KAUF_MIT_VERTRAG", "NEXT_PUBLIC_OLY_KAUF_MIT_VERTRAG"] as const;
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

describe("kauf-mit-vertrag: Stempel und Rueckweg", () => {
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
    expect(kaufMitVertragSchalter()).toBe("neu");
    process.env.OLY_KAUF_MIT_VERTRAG = "alt";
    expect(kaufMitVertragSchalter()).toBe("alt");
    process.env.OLY_KAUF_MIT_VERTRAG = "irgendwas";
    expect(kaufMitVertragSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn mit Ursprungsmarke, idempotent", () => {
    const gs = stempleKaufMitVertragNeuesSpiel(spielstand());
    expect(gs.seasonState.kaufMitVertrag).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(stempleKaufMitVertragNeuesSpiel(gs)).toBe(gs);
    expect(kaufMitVertragAktivFuer(gs)).toBe(true);
  });

  it("laufender Spielstand bleibt alt, auch wenn der Server neu sagt", () => {
    const gs = stempleKaufMitVertrag(spielstand(["md-1"]));
    expect(kaufMitVertragFuer(gs, "md-2")).toBe("alt");
    expect(kaufMitVertragAktivFuer(gs)).toBe(false);
  });

  it("Rueckweg: alt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt; alt-sofort sofort", () => {
    const gs = stempleKaufMitVertragNeuesSpiel(spielstand());
    process.env.OLY_KAUF_MIT_VERTRAG = "alt";
    const mitRueckweg = stempleKaufMitVertrag({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(kaufMitVertragFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(kaufMitVertragFuer(mitRueckweg, "md-2")).toBe("alt");
    process.env.OLY_KAUF_MIT_VERTRAG = "alt-sofort";
    expect(kaufMitVertragAktivFuer(gs, "md-1")).toBe(false);
  });

  it("alter Manager-Spielstand bekommt beim Laden nur den alten Wert", () => {
    const gs = { ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never;
    expect(kaufMitVertragAktivFuer(stempleKaufMitVertrag(gs))).toBe(false);
  });
});
