import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { abstiegsKlauselFuer, abstiegsKlauselSchalter, stempleAbstiegsKlausel, stempleAbstiegsKlauselNeuesSpiel } from "@/lib/resolve/abstiegs-klausel";

const ENV = ["OLY_ABSTIEGSKLAUSEL", "NEXT_PUBLIC_OLY_ABSTIEGSKLAUSEL"] as const;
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

describe("abstiegs-klausel: Stempel und Rueckweg", () => {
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
    expect(abstiegsKlauselSchalter()).toBe("neu");
    process.env.OLY_ABSTIEGSKLAUSEL = "alt";
    expect(abstiegsKlauselSchalter()).toBe("alt");
    process.env.OLY_ABSTIEGSKLAUSEL = "irgendwas";
    expect(abstiegsKlauselSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleAbstiegsKlausel(spielstand());
    expect(gs.seasonState.abstiegsKlausel).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleAbstiegsKlausel(gs)).toBe(gs);
  });

  it("laufender Spielstand: gebuchte Spieltage bleiben alt, der naechste wechselt", () => {
    const gs = stempleAbstiegsKlausel(spielstand(["md-1"]));
    expect(abstiegsKlauselFuer(gs, "md-1")).toBe("alt");
    expect(abstiegsKlauselFuer(gs, "md-2")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleAbstiegsKlausel(spielstand());
    process.env.OLY_ABSTIEGSKLAUSEL = "alt";
    const mitRueckweg = stempleAbstiegsKlausel({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(abstiegsKlauselFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(abstiegsKlauselFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("laufender Spielstand: heutige Vertraege bleiben ohne Klausel, neues Spiel nicht", () => {
    const rosters = [{ id: "r1", teamId: "a", playerId: "p" }];
    const alt = stempleAbstiegsKlausel({ ...(spielstand() as object), rosters } as never) as { rosters: unknown; seasonState: { abstiegsKlauselAltvertraege?: string[] } };
    expect(alt.seasonState.abstiegsKlauselAltvertraege).toEqual(["r1"]);
    expect(alt.rosters).toBe(rosters);
    const neu = stempleAbstiegsKlauselNeuesSpiel({ ...(spielstand() as object), rosters } as never) as { seasonState: { abstiegsKlauselAltvertraege?: string[] } };
    expect(neu.seasonState.abstiegsKlauselAltvertraege).toBeUndefined();
  });
});
