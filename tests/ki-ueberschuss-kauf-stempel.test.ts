import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { kiUeberschussKaufFuer, kiUeberschussKaufSchalter, stempleKiUeberschussKauf } from "@/lib/resolve/ki-ueberschuss-kauf";

const ENV = ["OLY_KI_UEBERSCHUSS", "NEXT_PUBLIC_OLY_KI_UEBERSCHUSS"] as const;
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

describe("ki-ueberschuss-kauf: Stempel und Rueckweg", () => {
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
    expect(kiUeberschussKaufSchalter()).toBe("neu");
    process.env.OLY_KI_UEBERSCHUSS = "alt";
    expect(kiUeberschussKaufSchalter()).toBe("alt");
    process.env.OLY_KI_UEBERSCHUSS = "irgendwas";
    expect(kiUeberschussKaufSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleKiUeberschussKauf(spielstand());
    expect(gs.seasonState.kiUeberschussKauf).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleKiUeberschussKauf(gs)).toBe(gs);
  });

  it("laufender Spielstand: gebuchte Spieltage bleiben alt, der naechste wechselt", () => {
    const gs = stempleKiUeberschussKauf(spielstand(["md-1"]));
    expect(kiUeberschussKaufFuer(gs, "md-1")).toBe("alt");
    expect(kiUeberschussKaufFuer(gs, "md-2")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleKiUeberschussKauf(spielstand());
    process.env.OLY_KI_UEBERSCHUSS = "alt";
    const mitRueckweg = stempleKiUeberschussKauf({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(kiUeberschussKaufFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(kiUeberschussKaufFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Manager-Spielstand: die Regel gilt dort nicht", () => {
    const gs = stempleKiUeberschussKauf({ ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never);
    expect(kiUeberschussKaufFuer(gs, "md-1")).toBe("alt");
  });
});
