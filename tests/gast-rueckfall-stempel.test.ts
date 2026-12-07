import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { gastRueckfallFuer, gastRueckfallSchalter, gastRueckfallUmschlag, stempleGastRueckfall } from "@/lib/resolve/gast-rueckfall";
import { arenaFormatByDisciplineId } from "@/lib/resolve/climbing-format";

const ENV = ["OLY_GAST_RUECKFALL", "NEXT_PUBLIC_OLY_GAST_RUECKFALL"] as const;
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

describe("gast-rueckfall: Stempel und Rueckweg", () => {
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
    expect(gastRueckfallSchalter()).toBe("neu");
    process.env.OLY_GAST_RUECKFALL = "alt";
    expect(gastRueckfallSchalter()).toBe("alt");
    process.env.OLY_GAST_RUECKFALL = "aus-sofort";
    expect(gastRueckfallSchalter()).toBe("alt");
    process.env.OLY_GAST_RUECKFALL = "irgendwas";
    expect(gastRueckfallSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleGastRueckfall(spielstand());
    expect(gs.seasonState.gastRueckfall).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleGastRueckfall(gs)).toBe(gs);
  });

  it("laufender Spielstand: die ganze laufende Saison bleibt alt (erst ab Saisonwechsel neu)", () => {
    const gs = stempleGastRueckfall(spielstand(["md-1"]));
    expect(gastRueckfallFuer(gs, "md-1")).toBe("alt");
    expect(gastRueckfallFuer(gs, "md-2")).toBe("alt");
    expect(gastRueckfallFuer(gs, "md-3")).toBe("alt");
    // Erneutes Laden mitten in der Saison wechselt nicht auf "neu".
    const spaeter = stempleGastRueckfall({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }, { seasonId: "season-1", matchdayId: "md-2" }] } } as never);
    expect(gastRueckfallFuer(spaeter, "md-3")).toBe("alt");
  });

  it("Saisonwechsel: die neue Saison startet mit neu", () => {
    const alt = stempleGastRueckfall(spielstand(["md-1"]));
    const neueSaison = stempleGastRueckfall({
      ...alt,
      season: { id: "season-2", matchdayIds: ["s2-md-1", "s2-md-2"] },
      seasonState: { ...alt.seasonState, seasonId: "season-2", matchdayResults: [] },
    } as never);
    expect(gastRueckfallFuer(neueSaison, "s2-md-1")).toBe("neu");
  });

  it("Umschlag: nur der Rueckweg alt reist mit", () => {
    expect(gastRueckfallUmschlag(stempleGastRueckfall(spielstand()), "md-1")).toEqual({});
    expect(gastRueckfallUmschlag(stempleGastRueckfall(spielstand(["md-1"])), "md-2")).toEqual({ gastRueckfall: "alt" });
    expect(arenaFormatByDisciplineId(stempleGastRueckfall(spielstand()) as never, "md-1", "tennis")?.gastRueckfall).toBeUndefined();
    expect(arenaFormatByDisciplineId(stempleGastRueckfall(spielstand(["md-1"])) as never, "md-2", "tennis")).toMatchObject({ gastRueckfall: "alt" });
    expect(arenaFormatByDisciplineId(stempleGastRueckfall(spielstand(["md-1"])) as never, "md-2", "tdm")).toMatchObject({ gastRueckfall: "alt" });
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleGastRueckfall(spielstand());
    process.env.OLY_GAST_RUECKFALL = "alt";
    const mitRueckweg = stempleGastRueckfall({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(gastRueckfallFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(gastRueckfallFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Manager-Spielstand wird auch gestempelt (Hash und Umschlag lesen die Regel in jedem Modus)", () => {
    const gs = { ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never;
    const gestempelt = stempleGastRueckfall(gs) as { seasonState: { gastRueckfall?: unknown } };
    expect(gestempelt.seasonState.gastRueckfall).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(gastRueckfallFuer(gestempelt as never, "md-1")).toBe("neu");
  });

  it("Gestempelt bleibt der Wert des laufenden Spieltags stehen, wenn dessen D1 gebucht wird (gezeigt = gebucht)", () => {
    const gs = { ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never;
    const vorher = gastRueckfallFuer(gs, "md-1");
    // Die Buchung stempelt vor dem Werten; danach steht md-1 in den Ergebnissen.
    const gestempelt = stempleGastRueckfall(gs) as { seasonState: Record<string, unknown> };
    const nachD1 = { ...gestempelt, seasonState: { ...gestempelt.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never;
    expect(gastRueckfallFuer(nachD1, "md-1")).toBe(vorher);
    expect(gastRueckfallFuer(stempleGastRueckfall(nachD1), "md-2")).toBe(vorher);
  });
});
