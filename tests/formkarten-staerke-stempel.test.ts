import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { formkartenStaerkeFuer, formkartenStaerkeSchalter, stempleFormkartenStaerke } from "@/lib/resolve/formkarten-staerke";

const ENV = ["OLY_FORMKARTEN_STAERKE", "NEXT_PUBLIC_OLY_FORMKARTEN_STAERKE"] as const;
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

describe("formkarten-staerke: Stempel und Rueckweg", () => {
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
    expect(formkartenStaerkeSchalter()).toBe("neu");
    process.env.OLY_FORMKARTEN_STAERKE = "alt";
    expect(formkartenStaerkeSchalter()).toBe("alt");
    process.env.OLY_FORMKARTEN_STAERKE = "irgendwas";
    expect(formkartenStaerkeSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleFormkartenStaerke(spielstand());
    expect(gs.seasonState.formkartenStaerke).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleFormkartenStaerke(gs)).toBe(gs);
  });

  it("laufender Spielstand: gebuchte Spieltage bleiben alt, der naechste wechselt", () => {
    const gs = stempleFormkartenStaerke(spielstand(["md-1"]));
    expect(formkartenStaerkeFuer(gs, "md-1")).toBe("alt");
    expect(formkartenStaerkeFuer(gs, "md-2")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleFormkartenStaerke(spielstand());
    process.env.OLY_FORMKARTEN_STAERKE = "alt";
    const mitRueckweg = stempleFormkartenStaerke({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(formkartenStaerkeFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(formkartenStaerkeFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("Manager-Spielstand: Regel gilt nicht, eindeutiger Stempel alt", () => {
    const gs = { ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never;
    const gestempelt = stempleFormkartenStaerke(gs);
    expect(gestempelt.seasonState.formkartenStaerke).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "alt" }] });
    expect(formkartenStaerkeFuer(gestempelt, "md-1")).toBe("alt");
  });
});
