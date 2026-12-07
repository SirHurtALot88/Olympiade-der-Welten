import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  stempleTransferBilanzRegel,
  transferBilanzLaeuft,
  transferBilanzNotbremse,
  transferBilanzRegelFuer,
  transferBilanzRegelSchalter,
  transferBilanzWirktFuer,
} from "@/lib/resolve/transfer-bilanz-regel";

const ENV = ["OLY_TRANSFER_BILANZ", "NEXT_PUBLIC_OLY_TRANSFER_BILANZ"] as const;
const gemerkt: Record<string, string | undefined> = {};

function spielstand(gewertet: string[] = [], saison = "season-2", modus = "battle") {
  return {
    scenarioMeta: { gameMode: modus },
    season: { id: saison, matchdayIds: ["md-1", "md-2", "md-3"] },
    seasonState: {
      seasonId: saison,
      matchdayResults: gewertet.map((matchdayId) => ({ seasonId: saison, matchdayId })),
    },
  } as never;
}

describe("transfer-bilanz-regel: Stempel, Rueckweg, Notbremse", () => {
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
    expect(transferBilanzRegelSchalter()).toBe("neu");
    process.env.OLY_TRANSFER_BILANZ = "alt";
    expect(transferBilanzRegelSchalter()).toBe("alt");
    process.env.OLY_TRANSFER_BILANZ = "irgendwas";
    expect(transferBilanzRegelSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent, auch im Manager-Modus", () => {
    const gs = stempleTransferBilanzRegel(spielstand());
    expect(gs.seasonState.transferBilanzRegel).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleTransferBilanzRegel(gs)).toBe(gs);
    expect(stempleTransferBilanzRegel(spielstand([], "season-2", "manager")).seasonState.transferBilanzRegel).toBeTruthy();
  });

  it("laufender Spielstand: die ganze laufende Saison alt, nie mitten in der Saison neu", () => {
    const gs = stempleTransferBilanzRegel(spielstand(["md-1"]));
    expect(gs.seasonState.transferBilanzRegel).toEqual({ seasonId: "season-2", wechsel: [{ ab: null, format: "alt" }] });
    expect(transferBilanzRegelFuer(gs, "md-1")).toBe("alt");
    expect(transferBilanzRegelFuer(gs, "md-2")).toBe("alt");
    expect(transferBilanzRegelFuer(gs, "md-3")).toBe("alt");
    // erneutes Stempeln (Laden, Apply) kippt die Saison nicht auf neu
    const nochmal = stempleTransferBilanzRegel({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-2", matchdayId: "md-1" }, { seasonId: "season-2", matchdayId: "md-2" }] } } as never);
    expect(transferBilanzRegelFuer(nochmal, "md-3")).toBe("alt");
    expect(transferBilanzWirktFuer(nochmal, "md-3")).toBe(false);
  });

  it("Saisonwechsel: die neue Saison ohne gewertete Spieltage stempelt neu", () => {
    const alt = stempleTransferBilanzRegel(spielstand(["md-1"], "season-2"));
    const naechste = { ...alt, season: { id: "season-3", matchdayIds: ["md-1", "md-2"] }, seasonState: { ...alt.seasonState, seasonId: "season-3", matchdayResults: [] } } as never;
    const gestempelt = stempleTransferBilanzRegel(naechste) as unknown as { seasonState: { transferBilanzRegel: { seasonId: string } } };
    expect(gestempelt.seasonState.transferBilanzRegel.seasonId).toBe("season-3");
    expect(transferBilanzWirktFuer(gestempelt as never, "md-1")).toBe(true);
  });

  it("Rueckweg: Schalter alt gilt ab der naechsten Saison, Gebuchtes bleibt", () => {
    const gs = stempleTransferBilanzRegel(spielstand());
    process.env.OLY_TRANSFER_BILANZ = "alt";
    const mitRueckweg = stempleTransferBilanzRegel({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-2", matchdayId: "md-1" }] } } as never);
    expect(transferBilanzRegelFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(transferBilanzRegelFuer(mitRueckweg, "md-2")).toBe("alt");
    expect(transferBilanzWirktFuer(mitRueckweg, "md-2")).toBe(false);
    expect(transferBilanzLaeuft(mitRueckweg)).toBe(true);
  });

  it("Saison 1: Anzeige ja, Vertrauen nein (Draft zaehlt nur fuer die Anzeige)", () => {
    const gs = stempleTransferBilanzRegel(spielstand([], "season-1"));
    expect(transferBilanzRegelFuer(gs, "md-1")).toBe("neu");
    expect(transferBilanzWirktFuer(gs, "md-1")).toBe(false);
    expect(transferBilanzLaeuft(gs)).toBe(true);
  });

  it("Notbremse aus-sofort: nichts laeuft, nichts wirkt", () => {
    const gs = stempleTransferBilanzRegel(spielstand());
    expect(transferBilanzWirktFuer(gs, "md-1")).toBe(true);
    process.env.OLY_TRANSFER_BILANZ = "aus-sofort";
    expect(transferBilanzNotbremse()).toBe(true);
    expect(transferBilanzLaeuft(gs)).toBe(false);
    expect(transferBilanzWirktFuer(gs, "md-1")).toBe(false);
  });
});
