import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { takeshiPoolFuer, takeshiPoolSchalter, takeshiPoolUmschlag, stempleTakeshiPool } from "@/lib/resolve/takeshi-pool";
import { arenaFormatByDisciplineId } from "@/lib/resolve/climbing-format";
import { bahnPodFormatUmschlag } from "@/lib/battle/arena-headless-runner";

const ENV = ["OLY_TAKESHI_POOL", "NEXT_PUBLIC_OLY_TAKESHI_POOL"] as const;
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

describe("takeshi-pool: Stempel und Rueckweg (Standard aus)", () => {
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

  it("Schalter: leer = alt (Standard aus), nur pool-Woerter schalten ein, Tippfehler und Rueckwegwoerter = alt", () => {
    expect(takeshiPoolSchalter()).toBe("alt");
    for (const w of ["pool", "POOL", " neu ", "an", "ein", "1", "true", "ja", "on"]) {
      process.env.OLY_TAKESHI_POOL = w;
      expect(takeshiPoolSchalter(), w).toBe("pool");
    }
    for (const w of ["alt", "aus", "0", "false", "nein", "off", "standard", "alt-sofort", "aus-sofort", "pol", "irgendwas", "poool", "jein"]) {
      process.env.OLY_TAKESHI_POOL = w;
      expect(takeshiPoolSchalter(), w).toBe("alt");
    }
  });

  it("neues Spiel ohne Schalter: Stempel alt ab Saisonbeginn, idempotent", () => {
    const gs = stempleTakeshiPool(spielstand());
    expect(gs.seasonState.takeshiPool).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "alt" }] });
    expect(stempleTakeshiPool(gs)).toBe(gs);
    expect(takeshiPoolFuer(gs, "md-1")).toBe("alt");
    expect(takeshiPoolUmschlag(gs, "md-1")).toEqual({});
  });

  it("neues Spiel mit Schalter pool: ab Saison 1 pool, Umschlag traegt takeshiPool", () => {
    process.env.OLY_TAKESHI_POOL = "pool";
    const gs = stempleTakeshiPool(spielstand());
    expect(gs.seasonState.takeshiPool).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "pool" }] });
    expect(takeshiPoolFuer(gs, "md-2")).toBe("pool");
    expect(takeshiPoolUmschlag(gs, "md-2")).toEqual({ takeshiPool: "pool" });
  });

  it("laufender Spielstand: Schalter pool wirkt erst ab dem naechsten Saisonwechsel, nie mitten in der Saison", () => {
    const gs = stempleTakeshiPool(spielstand(["md-1"]));
    process.env.OLY_TAKESHI_POOL = "pool";
    const spaeter = stempleTakeshiPool(gs);
    expect(takeshiPoolFuer(spaeter, "md-1")).toBe("alt");
    expect(takeshiPoolFuer(spaeter, "md-2")).toBe("alt");
    expect(takeshiPoolFuer(spaeter, "md-3")).toBe("alt");
  });

  it("gestempeltes pool: Rueckweg alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    process.env.OLY_TAKESHI_POOL = "pool";
    const gs = stempleTakeshiPool(spielstand());
    process.env.OLY_TAKESHI_POOL = "alt";
    const mitRueckweg = stempleTakeshiPool({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(takeshiPoolFuer(mitRueckweg, "md-1")).toBe("pool");
    expect(takeshiPoolFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Notbremse alt-sofort: auch ein gestempeltes pool rechnet sofort alt", () => {
    process.env.OLY_TAKESHI_POOL = "pool";
    const gs = stempleTakeshiPool(spielstand());
    expect(takeshiPoolFuer(gs, "md-1")).toBe("pool");
    process.env.OLY_TAKESHI_POOL = "alt-sofort";
    expect(takeshiPoolFuer(gs, "md-1")).toBe("alt");
    expect(takeshiPoolUmschlag(gs, "md-1")).toEqual({});
  });

  it("Umschlag: nur Takeshi (und alle) tragen takeshiPool, und nur unter pool; unter alt bleibt er Zeichen fuer Zeichen wie vorher", () => {
    const alt = stempleTakeshiPool(spielstand());
    expect(arenaFormatByDisciplineId(alt, "md-1", "takeshis-castle")).toEqual({ takeshiKurs: expect.any(String) });
    expect(Object.keys(arenaFormatByDisciplineId(alt, "md-1", "alle") ?? {})).not.toContain("takeshiPool");
    expect(bahnPodFormatUmschlag(alt, "takeshis-castle", "md-1")).toEqual({ takeshiKurs: expect.any(String) });
    process.env.OLY_TAKESHI_POOL = "pool";
    const pool = stempleTakeshiPool(spielstand());
    expect(arenaFormatByDisciplineId(pool, "md-1", "takeshis-castle")).toMatchObject({ takeshiPool: "pool" });
    expect(arenaFormatByDisciplineId(pool, "md-1", "alle")).toMatchObject({ takeshiPool: "pool" });
    expect(bahnPodFormatUmschlag(pool, "takeshis-castle", "md-1")).toMatchObject({ takeshiPool: "pool" });
    expect(bahnPodFormatUmschlag(pool, "staffel", "md-1")).toBeUndefined();
    expect(arenaFormatByDisciplineId(pool, "md-1", "fechten")).not.toHaveProperty("takeshiPool");
    expect(arenaFormatByDisciplineId(pool, "md-1", "hockey")).not.toHaveProperty("takeshiPool");
  });

  it("Manager-Spielstand wird mit Stempel versehen wie jeder Spielstand (nicht nurBattle), gilt aber nur im Umschlag der Disziplin", () => {
    const gs = { ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never;
    expect(takeshiPoolFuer(stempleTakeshiPool(gs), "md-1")).toBe("alt");
  });
});
