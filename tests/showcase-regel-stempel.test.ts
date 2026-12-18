import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { showcaseDoppelbuehneAktivFuer, showcaseRegelFuer, showcaseRegelSchalter, showcaseRegelUmschlag, stempleShowcaseRegel } from "@/lib/resolve/showcase-regel";
import { arenaFormatByDisciplineId } from "@/lib/resolve/climbing-format";

const ENV = ["OLY_SHOWCASE", "NEXT_PUBLIC_OLY_SHOWCASE"] as const;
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

describe("showcase-regel: Stempel und Rueckweg", () => {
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
    expect(showcaseRegelSchalter()).toBe("neu");
    process.env.OLY_SHOWCASE = "alt";
    expect(showcaseRegelSchalter()).toBe("alt");
    process.env.OLY_SHOWCASE = "aus-sofort";
    expect(showcaseRegelSchalter()).toBe("alt");
    process.env.OLY_SHOWCASE = "irgendwas";
    expect(showcaseRegelSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleShowcaseRegel(spielstand());
    expect(gs.seasonState.showcaseRegel).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleShowcaseRegel(gs)).toBe(gs);
  });

  it("laufender Spielstand: die ganze laufende Saison bleibt bei der alte Talentshow (erst ab Saisonwechsel Doppelbuehne)", () => {
    const gs = stempleShowcaseRegel(spielstand(["md-1"]));
    expect(showcaseRegelFuer(gs, "md-1")).toBe("alt");
    expect(showcaseRegelFuer(gs, "md-2")).toBe("alt");
    expect(showcaseDoppelbuehneAktivFuer(gs, "md-3")).toBe(false);
  });

  it("Saisonwechsel: die neue Saison startet mit der Doppelbuehne", () => {
    const alt = stempleShowcaseRegel(spielstand(["md-1"]));
    const neueSaison = stempleShowcaseRegel({
      ...alt,
      season: { id: "season-2", matchdayIds: ["s2-md-1"] },
      seasonState: { ...alt.seasonState, seasonId: "season-2", matchdayResults: [] },
    } as never);
    expect(showcaseDoppelbuehneAktivFuer(neueSaison, "s2-md-1")).toBe(true);
  });

  it("Umschlag: nur der Rueckweg reist mit (Doppelbuehne ist der Standard des Motors), nur fuer Showcase und alle", () => {
    // neues Spiel unter "neu": nichts im Umschlag
    expect(showcaseRegelUmschlag(stempleShowcaseRegel(spielstand()), "md-1")).toEqual({});
    // laufende Saison ohne Stempel: die alte Talentshow spielt zu Ende, der Rueckweg reist mit
    expect(showcaseRegelUmschlag(stempleShowcaseRegel(spielstand(["md-1"])), "md-2")).toEqual({ showcaseRegel: "alt" });
    expect(arenaFormatByDisciplineId(stempleShowcaseRegel(spielstand(["md-1"])) as never, "md-2", "showcase")).toMatchObject({ showcaseRegel: "alt" });
    expect(arenaFormatByDisciplineId(stempleShowcaseRegel(spielstand(["md-1"])) as never, "md-2", "alle")).toMatchObject({ showcaseRegel: "alt" });
    expect(arenaFormatByDisciplineId(stempleShowcaseRegel(spielstand(["md-1"])) as never, "md-2", "tennis")?.showcaseRegel).toBeUndefined();
    expect(arenaFormatByDisciplineId(stempleShowcaseRegel(spielstand()) as never, "md-1", "showcase")?.showcaseRegel).toBeUndefined();
  });

  it("Rueckweg: Schalter alt gilt fuer neue Spiele und neue Saisons, ein gestempelter Spieltag behaelt seine Regel", () => {
    const gs = stempleShowcaseRegel(spielstand());
    process.env.OLY_SHOWCASE = "alt";
    expect(showcaseRegelFuer(stempleShowcaseRegel(spielstand()), "md-1")).toBe("alt");
    expect(showcaseRegelFuer(gs, "md-1")).toBe("neu");
  });

  it("Notbremse aus-sofort: jeder Rechenweg rechnet sofort wieder wie heute, auch ein gestempeltes Spiel", () => {
    const gs = stempleShowcaseRegel(spielstand());
    process.env.OLY_SHOWCASE = "aus-sofort";
    expect(showcaseDoppelbuehneAktivFuer(gs, "md-1")).toBe(false);
  });

  it("Manager-Spielstand wird ebenfalls gestempelt (Umschlag und Hash lesen die Regel in jedem Modus)", () => {
    const gs = { ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never;
    expect((stempleShowcaseRegel(gs) as { seasonState: { showcaseRegel?: unknown } }).seasonState.showcaseRegel).toBeTruthy();
  });
});
