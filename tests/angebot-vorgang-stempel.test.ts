import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { angebotVorgangFuer, angebotVorgangSchalter, stempleAngebotVorgang } from "@/lib/resolve/angebot-vorgang";

const ENV = ["OLY_ANGEBOT_VORGANG", "NEXT_PUBLIC_OLY_ANGEBOT_VORGANG"] as const;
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

describe("angebot-vorgang: Stempel und Rueckweg", () => {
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
    expect(angebotVorgangSchalter()).toBe("neu");
    process.env.OLY_ANGEBOT_VORGANG = "alt";
    expect(angebotVorgangSchalter()).toBe("alt");
    process.env.OLY_ANGEBOT_VORGANG = "irgendwas";
    expect(angebotVorgangSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleAngebotVorgang(spielstand());
    expect(gs.seasonState.angebotVorgang).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleAngebotVorgang(gs).seasonState.angebotVorgang).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
  });

  it("laufender Spielstand: gebuchte Spieltage bleiben alt, der naechste wechselt", () => {
    const gs = stempleAngebotVorgang(spielstand(["md-1"]));
    expect(angebotVorgangFuer(gs, "md-1")).toBe("alt");
    expect(angebotVorgangFuer(gs, "md-2")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleAngebotVorgang(spielstand());
    process.env.OLY_ANGEBOT_VORGANG = "alt";
    const mitRueckweg = stempleAngebotVorgang({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(angebotVorgangFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(angebotVorgangFuer(mitRueckweg, "md-2")).toBe("alt");
  });

  it("gilt in jedem Spielmodus (Manager-Spielstand wird auch gestempelt)", () => {
    const gs = { ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never;
    expect(stempleAngebotVorgang(gs).seasonState.angebotVorgang).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
  });
});
