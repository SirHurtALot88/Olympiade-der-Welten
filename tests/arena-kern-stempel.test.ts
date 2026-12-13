import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { arenaKernAktivFuer, arenaKernFuer, arenaKernSchalter, arenaKernUmschlag, stempleArenaKern } from "@/lib/resolve/arena-kern";
import { arenaFormatByDisciplineId } from "@/lib/resolve/climbing-format";

const ENV = ["OLY_ARENA_KERN", "NEXT_PUBLIC_OLY_ARENA_KERN"] as const;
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

describe("arena-kern: Stempel und Rueckweg", () => {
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
    expect(arenaKernSchalter()).toBe("neu");
    process.env.OLY_ARENA_KERN = "alt";
    expect(arenaKernSchalter()).toBe("alt");
    process.env.OLY_ARENA_KERN = "aus-sofort";
    expect(arenaKernSchalter()).toBe("alt");
    process.env.OLY_ARENA_KERN = "alt-sofort";
    expect(arenaKernSchalter()).toBe("alt");
    process.env.OLY_ARENA_KERN = "irgendwas";
    expect(arenaKernSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleArenaKern(spielstand());
    expect(gs.seasonState.arenaKern).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleArenaKern(gs)).toBe(gs);
    expect(arenaKernAktivFuer(gs, "md-1")).toBe(true);
  });

  it("laufender Spielstand: die ganze laufende Saison bleibt alt (erst ab Saisonwechsel neu)", () => {
    const gs = stempleArenaKern(spielstand(["md-1"]));
    expect(arenaKernFuer(gs, "md-1")).toBe("alt");
    expect(arenaKernFuer(gs, "md-2")).toBe("alt");
    expect(arenaKernAktivFuer(gs, "md-3")).toBe(false);
  });

  it("Saisonwechsel: die neue Saison startet mit neu", () => {
    const alt = stempleArenaKern(spielstand(["md-1"]));
    const neueSaison = stempleArenaKern({
      ...alt,
      season: { id: "season-2", matchdayIds: ["s2-md-1", "s2-md-2"] },
      seasonState: { ...alt.seasonState, seasonId: "season-2", matchdayResults: [] },
    } as never);
    expect(arenaKernAktivFuer(neueSaison, "s2-md-1")).toBe(true);
  });

  it("Umschlag: nur der Rueckweg alt reist mit, und nur fuer die Kampf-Disziplinen", () => {
    expect(arenaKernUmschlag(stempleArenaKern(spielstand()), "md-1")).toEqual({});
    expect(arenaKernUmschlag(stempleArenaKern(spielstand(["md-1"])), "md-2")).toEqual({ arenaKern: "alt" });
    expect(arenaFormatByDisciplineId(stempleArenaKern(spielstand()) as never, "md-1", "tdm")?.arenaKern).toBeUndefined();
    expect(arenaFormatByDisciplineId(stempleArenaKern(spielstand(["md-1"])) as never, "md-2", "tdm")).toMatchObject({ arenaKern: "alt", kampf: expect.any(String) });
    expect(arenaFormatByDisciplineId(stempleArenaKern(spielstand(["md-1"])) as never, "md-2", "alle")).toMatchObject({ arenaKern: "alt" });
    expect(arenaFormatByDisciplineId(stempleArenaKern(spielstand(["md-1"])) as never, "md-2", "tennis")?.arenaKern).toBeUndefined();
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleArenaKern(spielstand());
    process.env.OLY_ARENA_KERN = "alt";
    const mitRueckweg = stempleArenaKern({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(arenaKernFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(arenaKernFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Manager-Spielstand wird auch gestempelt (Umschlag liest die Regel in jedem Modus)", () => {
    const gs = { ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never;
    const gestempelt = stempleArenaKern(gs) as { seasonState: { arenaKern?: unknown } };
    expect(gestempelt.seasonState.arenaKern).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(arenaKernAktivFuer(gestempelt as never, "md-1")).toBe(true);
  });
});
