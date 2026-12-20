import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { transferWechselFuer, transferWechselSchalter, stempleTransferWechsel } from "@/lib/resolve/transfer-wechsel";

const ENV = ["OLY_TRANSFER_WECHSEL", "NEXT_PUBLIC_OLY_TRANSFER_WECHSEL"] as const;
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

describe("transfer-wechsel: Stempel und Rueckweg", () => {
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
    expect(transferWechselSchalter()).toBe("neu");
    process.env.OLY_TRANSFER_WECHSEL = "alt";
    expect(transferWechselSchalter()).toBe("alt");
    process.env.OLY_TRANSFER_WECHSEL = "irgendwas";
    expect(transferWechselSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleTransferWechsel(spielstand());
    expect(gs.seasonState.transferWechsel).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleTransferWechsel(gs)).toBe(gs);
  });

  it("laufender Spielstand: gebuchte Spieltage bleiben alt, der naechste wechselt", () => {
    const gs = stempleTransferWechsel(spielstand(["md-1"]));
    expect(transferWechselFuer(gs, "md-1")).toBe("alt");
    expect(transferWechselFuer(gs, "md-2")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleTransferWechsel(spielstand());
    process.env.OLY_TRANSFER_WECHSEL = "alt";
    const mitRueckweg = stempleTransferWechsel({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(transferWechselFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(transferWechselFuer(mitRueckweg, "md-2")).toBe("alt");
  });
});
