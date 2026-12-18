import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { kiMindestkaderFuer, kiMindestkaderSchalter, stempleKiMindestkader } from "@/lib/resolve/ki-mindestkader";

const ENV = ["OLY_KI_MINDESTKADER", "NEXT_PUBLIC_OLY_KI_MINDESTKADER"] as const;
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

describe("ki-mindestkader: Stempel und Rueckweg", () => {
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
    expect(kiMindestkaderSchalter()).toBe("neu");
    process.env.OLY_KI_MINDESTKADER = "alt";
    expect(kiMindestkaderSchalter()).toBe("alt");
    process.env.OLY_KI_MINDESTKADER = "irgendwas";
    expect(kiMindestkaderSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleKiMindestkader(spielstand());
    expect(gs.seasonState.kiMindestkader).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleKiMindestkader(gs)).toBe(gs);
  });

  it("laufender Spielstand: bleibt bis zum Saisonwechsel alt (kein Wechsel mitten in der Saison)", () => {
    const gs = stempleKiMindestkader(spielstand(["md-1"]));
    expect(kiMindestkaderFuer(gs, "md-1")).toBe("alt");
    expect(kiMindestkaderFuer(gs, "md-2")).toBe("alt");
  });

  it("Rueckweg: Schalter alt gibt auf einem neuen Stempel alt zurueck, Gebuchtes bleibt", () => {
    const gs = stempleKiMindestkader(spielstand());
    process.env.OLY_KI_MINDESTKADER = "alt";
    const mitRueckweg = stempleKiMindestkader({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(kiMindestkaderFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(kiMindestkaderFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Manager-Spielstand wird ebenfalls gestempelt (gilt fuer jeden Spielmodus)", () => {
    const gs = stempleKiMindestkader({ ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never);
    expect(kiMindestkaderFuer(gs, "md-1")).toBe("neu");
  });
});
