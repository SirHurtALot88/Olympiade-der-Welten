import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { arenaFormatByDisciplineId } from "@/lib/resolve/climbing-format";
import { formatVarianteFuer } from "@/lib/resolve/format-varianten";
import { formatAnzeigeFuer } from "@/lib/resolve/format-varianten-anzeige";
import { tdmFormatAktivFuer, tdmFormatFuer, tdmFormatIdFuer, tdmFormatSchalter, tdmFormatUmschlag, stempleTdmFormat } from "@/lib/resolve/tdm-format";

/**
 * TDM-BENCHMARK P7: Stempel `seasonState.tdmFormat` (Regel-Stempel-Muster). Neues Spiel ab Saison 1, laufender Spielstand erst ab dem Saisonwechsel,
 * gebuchte Spieltage behalten ihr Format; Rueckweg OLY_TDM_FORMAT=alt (= Best of 3, "serie").
 */
const ENV = ["OLY_TDM_FORMAT", "NEXT_PUBLIC_OLY_TDM_FORMAT"] as const;
const gemerkt: Record<string, string | undefined> = {};

function spielstand(gewertet: string[] = [], kampf: "neu" | "alt" = "neu") {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds: ["md-1", "md-2", "md-3"] },
    seasonState: {
      seasonId: "season-1",
      matchdayResults: gewertet.map((matchdayId) => ({ seasonId: "season-1", matchdayId })),
      kampfRegel: { seasonId: "season-1", regel: kampf },
    },
  } as never;
}

describe("tdm-format: Stempel und Rueckweg", () => {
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
    expect(tdmFormatSchalter()).toBe("neu");
    process.env.OLY_TDM_FORMAT = "alt";
    expect(tdmFormatSchalter()).toBe("alt");
    process.env.OLY_TDM_FORMAT = "alt-sofort";
    expect(tdmFormatSchalter()).toBe("alt");
    process.env.OLY_TDM_FORMAT = "aus-sofort";
    expect(tdmFormatSchalter()).toBe("alt");
    process.env.OLY_TDM_FORMAT = "irgendwas";
    expect(tdmFormatSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent, Respawn gilt", () => {
    const gs = stempleTdmFormat(spielstand());
    expect(gs.seasonState.tdmFormat).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleTdmFormat(gs)).toBe(gs);
    expect(tdmFormatAktivFuer(gs, "md-1")).toBe(true);
    expect(tdmFormatIdFuer(gs, "md-1")).toBe("respawn");
  });

  it("laufender Spielstand: die ganze laufende Saison bleibt beim Best of 3 (erst ab Saisonwechsel Respawn)", () => {
    const gs = stempleTdmFormat(spielstand(["md-1"]));
    expect(tdmFormatFuer(gs, "md-1")).toBe("alt");
    expect(tdmFormatFuer(gs, "md-2")).toBe("alt");
    expect(tdmFormatIdFuer(gs, "md-3")).toBe("serie");
  });

  it("Saisonwechsel: die neue Saison startet mit Respawn", () => {
    const alt = stempleTdmFormat(spielstand(["md-1"]));
    const neueSaison = stempleTdmFormat({
      ...alt,
      season: { id: "season-2", matchdayIds: ["s2-md-1", "s2-md-2"] },
      seasonState: { ...alt.seasonState, seasonId: "season-2", matchdayResults: [], kampfRegel: { seasonId: "season-2", regel: "neu" } },
    } as never);
    expect(tdmFormatAktivFuer(neueSaison, "s2-md-1")).toBe(true);
    expect(tdmFormatIdFuer(neueSaison, "s2-md-1")).toBe("respawn");
  });

  it("ohne die neue Kampf-Regel (Orte) gibt es kein Respawn-Gefecht: Format serie", () => {
    const gs = stempleTdmFormat(spielstand([], "alt"));
    expect(tdmFormatAktivFuer(gs, "md-1")).toBe(true);
    expect(tdmFormatIdFuer(gs, "md-1")).toBe("serie");
  });

  it("Umschlag: nur der Rueckweg serie reist mit, nur fuer TDM und alle", () => {
    expect(tdmFormatUmschlag(stempleTdmFormat(spielstand()), "md-1")).toEqual({});
    expect(tdmFormatUmschlag(stempleTdmFormat(spielstand(["md-1"])), "md-2")).toEqual({ tdmFormat: "serie" });
    expect(arenaFormatByDisciplineId(stempleTdmFormat(spielstand()) as never, "md-1", "tdm")?.tdmFormat).toBeUndefined();
    expect(arenaFormatByDisciplineId(stempleTdmFormat(spielstand(["md-1"])) as never, "md-2", "tdm")).toMatchObject({ tdmFormat: "serie" });
    expect(arenaFormatByDisciplineId(stempleTdmFormat(spielstand(["md-1"])) as never, "md-2", "alle")).toMatchObject({ tdmFormat: "serie" });
    expect(arenaFormatByDisciplineId(stempleTdmFormat(spielstand(["md-1"])) as never, "md-2", "tennis")?.tdmFormat).toBeUndefined();
  });

  it("Registry: formatVarianteFuer(tdm) liest den Stempel (respawn bzw. serie), keine Ziehung", () => {
    expect(formatVarianteFuer(stempleTdmFormat(spielstand()) as never, "tdm", "md-1")).toBe("respawn");
    expect(formatVarianteFuer(stempleTdmFormat(spielstand(["md-1"])) as never, "tdm", "md-2")).toBe("serie");
  });

  it("P7c: formatVarianteFuer(tdm) antwortet auch ausserhalb des Battle-Modus mit der Antwort des Stempels (gleich tdmFormatIdFuer)", () => {
    const gs = { ...(spielstand(["md-1"])), scenarioMeta: { gameMode: "manager" } } as never;
    const gestempelt = stempleTdmFormat(gs) as never;
    expect(formatVarianteFuer(gestempelt, "tdm", "md-2")).toBe(tdmFormatIdFuer(gestempelt, "md-2"));
  });

  it("Scorebug-Marke im echten TDM-Spieltag: „TDM · Respawn“ (Disziplinname aus dem Spieltag), unter dem Rueckweg „TDM · Serie“", () => {
    const gs = stempleTdmFormat(spielstand()) as never;
    expect(formatAnzeigeFuer(gs, "tdm", "md-1", "TDM")?.marke).toBe("TDM · Respawn");
    expect(formatAnzeigeFuer(stempleTdmFormat(spielstand(["md-1"])) as never, "tdm", "md-2", "TDM")?.marke).toMatch(/^TDM · /);
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleTdmFormat(spielstand());
    process.env.OLY_TDM_FORMAT = "alt";
    const mitRueckweg = stempleTdmFormat({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(tdmFormatFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(tdmFormatFuer(mitRueckweg, "md-2")).toBe("alt");
    expect(tdmFormatIdFuer(mitRueckweg, "md-2")).toBe("serie");
  });

  it("Manager-Spielstand wird auch gestempelt (Umschlag liest die Regel in jedem Modus)", () => {
    const gs = { ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never;
    const gestempelt = stempleTdmFormat(gs) as { seasonState: { tdmFormat?: unknown } };
    expect(gestempelt.seasonState.tdmFormat).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
  });
});
