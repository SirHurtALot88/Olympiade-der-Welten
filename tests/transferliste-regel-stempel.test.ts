import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { transferlisteRegelFuer, transferlisteRegelSchalter, stempleTransferlisteRegel } from "@/lib/resolve/transferliste-regel";

const ENV = ["OLY_TRANSFERLISTE", "NEXT_PUBLIC_OLY_TRANSFERLISTE"] as const;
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

describe("transferliste-regel: Stempel und Rueckweg", () => {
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
    expect(transferlisteRegelSchalter()).toBe("neu");
    process.env.OLY_TRANSFERLISTE = "alt";
    expect(transferlisteRegelSchalter()).toBe("alt");
    process.env.OLY_TRANSFERLISTE = "irgendwas";
    expect(transferlisteRegelSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleTransferlisteRegel(spielstand());
    expect(gs.seasonState.transferlisteRegel).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleTransferlisteRegel(gs)).toBe(gs);
  });

  it("laufender Spielstand: gebuchte Spieltage bleiben alt, der naechste wechselt", () => {
    const gs = stempleTransferlisteRegel(spielstand(["md-1"]));
    expect(transferlisteRegelFuer(gs, "md-1")).toBe("alt");
    expect(transferlisteRegelFuer(gs, "md-2")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleTransferlisteRegel(spielstand());
    process.env.OLY_TRANSFERLISTE = "alt";
    const mitRueckweg = stempleTransferlisteRegel({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(transferlisteRegelFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(transferlisteRegelFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Manager-Spielstand wird wie jeder andere gestempelt (Regel nicht nur Battle)", () => {
    const gs = { ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never;
    expect((stempleTransferlisteRegel(gs) as { seasonState: { transferlisteRegel?: unknown } }).seasonState.transferlisteRegel).toBeTruthy();
  });
});
