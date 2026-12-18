import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { spitzenbudgetFuer, spitzenbudgetSchalter, stempleSpitzenbudget, istSpitzenbudgetTeam } from "@/lib/resolve/spitzenbudget";

const ENV = ["OLY_SPITZENBUDGET", "NEXT_PUBLIC_OLY_SPITZENBUDGET"] as const;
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

describe("spitzenbudget: Stempel und Rueckweg", () => {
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
    expect(spitzenbudgetSchalter()).toBe("neu");
    process.env.OLY_SPITZENBUDGET = "alt";
    expect(spitzenbudgetSchalter()).toBe("alt");
    process.env.OLY_SPITZENBUDGET = "irgendwas";
    expect(spitzenbudgetSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleSpitzenbudget(spielstand());
    expect(gs.seasonState.spitzenbudget).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleSpitzenbudget(gs)).toBe(gs);
  });

  it("laufender Spielstand: die Saison rechnet alt zu Ende, die Regel gilt erst ab dem Saisonwechsel", () => {
    const gs = stempleSpitzenbudget(spielstand(["md-1"]));
    expect(spitzenbudgetFuer(gs, "md-1")).toBe("alt");
    expect(spitzenbudgetFuer(gs, "md-2")).toBe("alt");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleSpitzenbudget(spielstand());
    process.env.OLY_SPITZENBUDGET = "alt";
    const mitRueckweg = stempleSpitzenbudget({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(spitzenbudgetFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(spitzenbudgetFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("gilt auch im Manager-Spielstand", () => {
    const gs = stempleSpitzenbudget({ ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never);
    expect(spitzenbudgetFuer(gs, "md-1")).toBe("neu");
  });
});

describe("spitzenbudget: wer ist das Spitzenbudget-Team", () => {
  const teams = [
    { teamId: "A", budget: 325 },
    { teamId: "B", budget: 315 },
    { teamId: "C", budget: 400 },
    { teamId: "D", budget: 400 },
  ];
  const liga = (id: string) => (id === "C" || id === "D" ? "liga2" : "liga1");
  it("das groesste Budget der eigenen Liga, nicht der ganzen", () => {
    expect(istSpitzenbudgetTeam(teams, "A", liga)).toBe(true);
    expect(istSpitzenbudgetTeam(teams, "B", liga)).toBe(false);
  });
  it("Gleichstand zaehlt nicht", () => {
    expect(istSpitzenbudgetTeam(teams, "C", liga)).toBe(false);
    expect(istSpitzenbudgetTeam(teams, "C", () => null)).toBe(false);
  });
});
