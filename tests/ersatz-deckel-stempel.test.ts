import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { kvErsatzGrenze } from "@/lib/ai/kaeufer-verfuegbarkeit-kern";
import { ersatzDeckelAktivFuer, ersatzDeckelFuer, ersatzDeckelSchalter, stempleErsatzDeckel, stempleErsatzDeckelNeuesSpiel } from "@/lib/resolve/ersatz-deckel";

const ENV = ["OLY_ERSATZ_DECKEL", "NEXT_PUBLIC_OLY_ERSATZ_DECKEL"] as const;
const gemerkt: Record<string, string | undefined> = {};

function spielstand(gewertet: string[] = []) {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds: ["md-1", "md-2", "md-3"] },
    seasonState: { seasonId: "season-1", matchdayResults: gewertet.map((matchdayId) => ({ seasonId: "season-1", matchdayId })) },
  } as never;
}

describe("ersatz-deckel: Stempel, nur neue Spiele, Rueckweg", () => {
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
    expect(ersatzDeckelSchalter()).toBe("neu");
    process.env.OLY_ERSATZ_DECKEL = "alt";
    expect(ersatzDeckelSchalter()).toBe("alt");
  });

  it("neues Spiel traegt die Herkunft neu, ist aktiv und idempotent", () => {
    const gs = stempleErsatzDeckelNeuesSpiel(spielstand());
    expect(gs.seasonState.ersatzDeckel).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" });
    expect(ersatzDeckelAktivFuer(gs)).toBe(true);
    expect(stempleErsatzDeckelNeuesSpiel(gs)).toBe(gs);
  });

  it("laufender Spielstand ohne Herkunft bleibt alt (nur neue Spiele)", () => {
    const gs = stempleErsatzDeckel(spielstand(["md-1"]));
    expect(ersatzDeckelFuer(gs, "md-2")).toBe("alt");
    expect(ersatzDeckelAktivFuer(gs)).toBe(false);
  });

  it("Rueckweg: alt-sofort schaltet sofort ab, alt wirkt ab dem naechsten gewerteten Spieltag", () => {
    const gs = stempleErsatzDeckelNeuesSpiel(spielstand());
    process.env.OLY_ERSATZ_DECKEL = "alt-sofort";
    expect(ersatzDeckelAktivFuer(gs)).toBe(false);
    process.env.OLY_ERSATZ_DECKEL = "alt";
    const spaeter = stempleErsatzDeckel({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(ersatzDeckelFuer(spaeter, "md-1")).toBe("neu");
    expect(ersatzDeckelFuer(spaeter, "md-2")).toBe("alt");
  });
});

describe("ersatz-deckel: die Grenze", () => {
  it("alt: Preis der Alternative plus halber Mehrwert; neu: hoechstens das Doppelte ihres Preises", () => {
    const alternativen = [{ n: 38, preis: 22 }];
    expect(kvErsatzGrenze(40, alternativen).grenze).toBe(23);
    expect(kvErsatzGrenze(40, alternativen, true).grenze).toBe(40);
    expect(kvErsatzGrenze(60, [{ n: 55, preis: 20 }], true).grenze).toBe(40);
  });

  it("ohne gleichwertige Alternative gilt N voll (einzigartiger Star), auch neu", () => {
    expect(kvErsatzGrenze(70, [{ n: 50, preis: 20 }], true)).toEqual({ grenze: 70, ersatz: null });
    expect(kvErsatzGrenze(70, [], true)).toEqual({ grenze: 70, ersatz: null });
  });
});
