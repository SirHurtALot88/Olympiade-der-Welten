import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { transferImmerFuer, transferImmerSchalter, stempleTransferImmer } from "@/lib/resolve/transfer-immer";

const ENV = ["OLY_TRANSFER_IMMER", "NEXT_PUBLIC_OLY_TRANSFER_IMMER"] as const;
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

describe("transfer-immer: Stempel und Rueckweg", () => {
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
    expect(transferImmerSchalter()).toBe("neu");
    process.env.OLY_TRANSFER_IMMER = "alt";
    expect(transferImmerSchalter()).toBe("alt");
    process.env.OLY_TRANSFER_IMMER = "irgendwas";
    expect(transferImmerSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleTransferImmer(spielstand());
    expect(gs.seasonState.transferImmer).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleTransferImmer(gs)).toBe(gs);
  });

  it("laufender Spielstand: gebuchte Spieltage bleiben alt, der naechste wechselt", () => {
    const gs = stempleTransferImmer(spielstand(["md-1"]));
    expect(transferImmerFuer(gs, "md-1")).toBe("alt");
    expect(transferImmerFuer(gs, "md-2")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleTransferImmer(spielstand());
    process.env.OLY_TRANSFER_IMMER = "alt";
    const mitRueckweg = stempleTransferImmer({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(transferImmerFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(transferImmerFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("gilt in jedem Spielmodus (auch Manager)", () => {
    const gs = { ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never;
    expect(stempleTransferImmer(gs).seasonState.transferImmer).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
  });
});
