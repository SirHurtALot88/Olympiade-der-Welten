import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { tabellenDifferenzFuer, tabellenDifferenzSchalter, stempleTabellenDifferenz } from "@/lib/resolve/tabellen-differenz";

const ENV = ["OLY_TABELLEN_DIFFERENZ", "NEXT_PUBLIC_OLY_TABELLEN_DIFFERENZ"] as const;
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

describe("tabellen-differenz: Stempel und Rueckweg", () => {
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
    expect(tabellenDifferenzSchalter()).toBe("neu");
    process.env.OLY_TABELLEN_DIFFERENZ = "alt";
    expect(tabellenDifferenzSchalter()).toBe("alt");
    process.env.OLY_TABELLEN_DIFFERENZ = "irgendwas";
    expect(tabellenDifferenzSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleTabellenDifferenz(spielstand());
    expect(gs.seasonState.tabellenDifferenz).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleTabellenDifferenz(gs)).toBe(gs);
  });

  it("laufender Spielstand: gebuchte Spieltage bleiben alt, der naechste wechselt", () => {
    const gs = stempleTabellenDifferenz(spielstand(["md-1"]));
    expect(tabellenDifferenzFuer(gs, "md-1")).toBe("alt");
    expect(tabellenDifferenzFuer(gs, "md-2")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleTabellenDifferenz(spielstand());
    process.env.OLY_TABELLEN_DIFFERENZ = "alt";
    const mitRueckweg = stempleTabellenDifferenz({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(tabellenDifferenzFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(tabellenDifferenzFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Notbremse aus-sofort: jede Abfrage alt, auch ein schon neu gestempelter Spieltag", () => {
    const gs = stempleTabellenDifferenz(spielstand());
    expect(tabellenDifferenzFuer(gs, "md-1")).toBe("neu");
    process.env.OLY_TABELLEN_DIFFERENZ = "aus-sofort";
    expect(tabellenDifferenzFuer(gs, "md-1")).toBe("alt");
    expect(tabellenDifferenzSchalter()).toBe("alt");
  });

  it("Manager-Spielstand wird nicht gestempelt", () => {
    const gs = { ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never;
    expect(stempleTabellenDifferenz(gs)).toBe(gs);
  });
});
