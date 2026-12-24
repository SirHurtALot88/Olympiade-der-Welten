import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  charakterAnweisungenFuer,
  charakterAnweisungenUmschlag,
  stempleCharakterAnweisungen,
  stempleCharakterAnweisungenNeuesSpiel,
} from "@/lib/resolve/charakter-anweisungen";

const ENV = ["OLY_CHARAKTER", "NEXT_PUBLIC_OLY_CHARAKTER"] as const;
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

describe("charakter-anweisungen: Stempel und Rueckweg", () => {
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

  it("neues Spiel bekommt die Regel, Umschlag nur fuer TDM, Zeitfahren und alle", () => {
    const gs = stempleCharakterAnweisungenNeuesSpiel(spielstand());
    expect(charakterAnweisungenFuer(gs, "md-1")).toBe("neu");
    for (const d of ["tdm", "time-trial", "alle"]) expect(charakterAnweisungenUmschlag(gs, d, "md-1")).toEqual({ charakter: "neu" });
    expect(charakterAnweisungenUmschlag(gs, "hockey", "md-1")).toEqual({});
  });

  it("laufender Spielstand bleibt alt, auch nach dem Laden", () => {
    const gs = stempleCharakterAnweisungen(spielstand(["md-1"]));
    expect(charakterAnweisungenFuer(gs, "md-2")).toBe("alt");
    expect(charakterAnweisungenUmschlag(gs, "tdm", "md-2")).toEqual({});
  });

  it("Rueckweg wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleCharakterAnweisungenNeuesSpiel(spielstand());
    process.env.OLY_CHARAKTER = "alt";
    const zurueck = stempleCharakterAnweisungen({ ...(gs as object), seasonState: { ...(gs as { seasonState: object }).seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(charakterAnweisungenFuer(zurueck, "md-1")).toBe("neu");
    expect(charakterAnweisungenFuer(zurueck, "md-2")).toBe("alt");
  });

  it("Notbremse schaltet sofort ab", () => {
    const gs = stempleCharakterAnweisungenNeuesSpiel(spielstand());
    process.env.OLY_CHARAKTER = "alt-sofort";
    expect(charakterAnweisungenFuer(gs, "md-1")).toBe("alt");
  });
});
