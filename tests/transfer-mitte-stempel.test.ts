import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { transferMitteFuer, transferMitteSchalter, stempleTransferMitte } from "@/lib/resolve/transfer-mitte";

const ENV = ["OLY_TRANSFER_MITTE", "NEXT_PUBLIC_OLY_TRANSFER_MITTE"] as const;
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

describe("transfer-mitte: Stempel und Rueckweg", () => {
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
    expect(transferMitteSchalter()).toBe("neu");
    process.env.OLY_TRANSFER_MITTE = "alt";
    expect(transferMitteSchalter()).toBe("alt");
    process.env.OLY_TRANSFER_MITTE = "irgendwas";
    expect(transferMitteSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleTransferMitte(spielstand());
    expect(gs.seasonState.transferMitte).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleTransferMitte(gs)).toBe(gs);
  });

  it("laufender Spielstand: gebuchte Spieltage bleiben alt, der naechste wechselt", () => {
    const gs = stempleTransferMitte(spielstand(["md-1"]));
    expect(transferMitteFuer(gs, "md-1")).toBe("alt");
    expect(transferMitteFuer(gs, "md-2")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleTransferMitte(spielstand());
    process.env.OLY_TRANSFER_MITTE = "alt";
    const mitRueckweg = stempleTransferMitte({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(transferMitteFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(transferMitteFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("gilt in jedem Spielmodus, nicht nur im Battle-Modus", () => {
    const gs = { ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never;
    expect(stempleTransferMitte(gs)).not.toBe(gs);
    expect(transferMitteFuer(stempleTransferMitte(gs))).toBe("neu");
  });
});
