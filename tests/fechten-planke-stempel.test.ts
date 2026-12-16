import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { fechtenPlankeAktivFuer, fechtenPlankeFuer, fechtenPlankeSchalter, fechtenPlankeUmschlag, stempleFechtenPlanke } from "@/lib/resolve/fechten-planke";
import { arenaFormatByDisciplineId } from "@/lib/resolve/climbing-format";

const ENV = ["OLY_FECHTEN_PLANKE", "NEXT_PUBLIC_OLY_FECHTEN_PLANKE"] as const;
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

describe("fechten-planke: Stempel und Rueckweg", () => {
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

  it("Schalter: leer = neu, alt/aus und die Notbremse = alt", () => {
    expect(fechtenPlankeSchalter()).toBe("neu");
    process.env.OLY_FECHTEN_PLANKE = "alt";
    expect(fechtenPlankeSchalter()).toBe("alt");
    process.env.OLY_FECHTEN_PLANKE = "aus-sofort";
    expect(fechtenPlankeSchalter()).toBe("alt");
    process.env.OLY_FECHTEN_PLANKE = "irgendwas";
    expect(fechtenPlankeSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleFechtenPlanke(spielstand());
    expect(gs.seasonState.fechtenPlanke).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleFechtenPlanke(gs)).toBe(gs);
  });

  it("laufender Spielstand: die ganze laufende Saison bleibt bei der Treffer-Treppe (erst ab Saisonwechsel Planke)", () => {
    const gs = stempleFechtenPlanke(spielstand(["md-1"]));
    expect(fechtenPlankeFuer(gs, "md-1")).toBe("alt");
    expect(fechtenPlankeFuer(gs, "md-2")).toBe("alt");
    expect(fechtenPlankeAktivFuer(gs, "md-3")).toBe(false);
  });

  it("Saisonwechsel: die neue Saison startet mit der Planke", () => {
    const alt = stempleFechtenPlanke(spielstand(["md-1"]));
    const neueSaison = stempleFechtenPlanke({
      ...alt,
      season: { id: "season-2", matchdayIds: ["s2-md-1"] },
      seasonState: { ...alt.seasonState, seasonId: "season-2", matchdayResults: [] },
    } as never);
    expect(fechtenPlankeAktivFuer(neueSaison, "s2-md-1")).toBe(true);
  });

  it("Umschlag: nur die neue Regel reist mit, nur fuer Fechten und alle", () => {
    expect(fechtenPlankeUmschlag(stempleFechtenPlanke(spielstand()), "md-1")).toEqual({ fechtenPlanke: "planke" });
    expect(fechtenPlankeUmschlag(stempleFechtenPlanke(spielstand(["md-1"])), "md-2")).toEqual({});
    expect(arenaFormatByDisciplineId(stempleFechtenPlanke(spielstand()) as never, "md-1", "fechten")).toMatchObject({ fechtenPlanke: "planke" });
    expect(arenaFormatByDisciplineId(stempleFechtenPlanke(spielstand()) as never, "md-1", "alle")).toMatchObject({ fechtenPlanke: "planke" });
    expect(arenaFormatByDisciplineId(stempleFechtenPlanke(spielstand()) as never, "md-1", "tennis")?.fechtenPlanke).toBeUndefined();
    expect(arenaFormatByDisciplineId(stempleFechtenPlanke(spielstand(["md-1"])) as never, "md-2", "fechten")?.fechtenPlanke).toBeUndefined();
  });

  it("Rueckweg: Schalter alt gilt fuer neue Spiele und neue Saisons, ein gestempelter Spieltag behaelt seine Regel", () => {
    const gs = stempleFechtenPlanke(spielstand());
    process.env.OLY_FECHTEN_PLANKE = "alt";
    expect(fechtenPlankeFuer(stempleFechtenPlanke(spielstand()), "md-1")).toBe("alt");
    expect(fechtenPlankeFuer(gs, "md-1")).toBe("neu");
  });

  it("Notbremse aus-sofort: jeder Rechenweg rechnet sofort wieder wie heute, auch ein gestempeltes Spiel", () => {
    const gs = stempleFechtenPlanke(spielstand());
    process.env.OLY_FECHTEN_PLANKE = "aus-sofort";
    expect(fechtenPlankeAktivFuer(gs, "md-1")).toBe(false);
  });

  it("Manager-Spielstand wird ebenfalls gestempelt (Umschlag und Hash lesen die Regel in jedem Modus)", () => {
    const gs = { ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never;
    expect((stempleFechtenPlanke(gs) as { seasonState: { fechtenPlanke?: unknown } }).seasonState.fechtenPlanke).toBeTruthy();
  });
});
