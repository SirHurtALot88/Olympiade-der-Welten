import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { kiDraftTabelleFuer, kiDraftTabelleSchalter, stempleKiDraftTabelle } from "@/lib/resolve/ki-draft-tabelle";

const ENV = ["OLY_KI_DRAFT_TABELLE", "NEXT_PUBLIC_OLY_KI_DRAFT_TABELLE"] as const;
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

describe("ki-draft-tabelle: Stempel und Rueckweg", () => {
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
    expect(kiDraftTabelleSchalter()).toBe("neu");
    process.env.OLY_KI_DRAFT_TABELLE = "alt";
    expect(kiDraftTabelleSchalter()).toBe("alt");
    process.env.OLY_KI_DRAFT_TABELLE = "irgendwas";
    expect(kiDraftTabelleSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleKiDraftTabelle(spielstand());
    expect(gs.seasonState.kiDraftTabelle).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleKiDraftTabelle(gs)).toBe(gs);
  });

  it("laufender Spielstand: gebuchte Spieltage bleiben alt, der naechste wechselt", () => {
    const gs = stempleKiDraftTabelle(spielstand(["md-1"]));
    expect(kiDraftTabelleFuer(gs, "md-1")).toBe("alt");
    expect(kiDraftTabelleFuer(gs, "md-2")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleKiDraftTabelle(spielstand());
    process.env.OLY_KI_DRAFT_TABELLE = "alt";
    const mitRueckweg = stempleKiDraftTabelle({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(kiDraftTabelleFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(kiDraftTabelleFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Manager-Spielstand wird ebenfalls gestempelt (gilt fuer jeden Spielmodus)", () => {
    const gs = stempleKiDraftTabelle({ ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never);
    expect(kiDraftTabelleFuer(gs, "md-1")).toBe("neu");
  });
});
