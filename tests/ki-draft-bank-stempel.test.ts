import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { kiDraftBankFuer, kiDraftBankSchalter, stempleKiDraftBank } from "@/lib/resolve/ki-draft-bank";

const ENV = ["OLY_KI_DRAFT_BANK", "NEXT_PUBLIC_OLY_KI_DRAFT_BANK"] as const;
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

describe("ki-draft-bank: Stempel und Rueckweg", () => {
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
    expect(kiDraftBankSchalter()).toBe("neu");
    process.env.OLY_KI_DRAFT_BANK = "alt";
    expect(kiDraftBankSchalter()).toBe("alt");
    process.env.OLY_KI_DRAFT_BANK = "irgendwas";
    expect(kiDraftBankSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleKiDraftBank(spielstand());
    expect(gs.seasonState.kiDraftBank).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleKiDraftBank(gs)).toBe(gs);
  });

  it("laufender Spielstand: gebuchte Spieltage bleiben alt, der naechste wechselt", () => {
    const gs = stempleKiDraftBank(spielstand(["md-1"]));
    expect(kiDraftBankFuer(gs, "md-1")).toBe("alt");
    expect(kiDraftBankFuer(gs, "md-2")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleKiDraftBank(spielstand());
    process.env.OLY_KI_DRAFT_BANK = "alt";
    const mitRueckweg = stempleKiDraftBank({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(kiDraftBankFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(kiDraftBankFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Manager-Spielstand: dieselbe Regel, sie haengt nicht am Spielmodus", () => {
    const gs = stempleKiDraftBank({ ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never);
    expect(kiDraftBankFuer(gs, "md-1")).toBe("neu");
  });

});
