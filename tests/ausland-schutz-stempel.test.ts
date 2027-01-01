import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { mitAuslandSchutz, vermittleErsetzten } from "@/lib/schatten/schatten-kern";
import { auslandSchutzFuer, auslandSchutzSchalter, stempleAuslandSchutz } from "@/lib/resolve/ausland-schutz";

const ENV = ["OLY_AUSLAND_SCHUTZ", "NEXT_PUBLIC_OLY_AUSLAND_SCHUTZ"] as const;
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

describe("ausland-schutz: Stempel und Rueckweg", () => {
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
    expect(auslandSchutzSchalter()).toBe("neu");
    process.env.OLY_AUSLAND_SCHUTZ = "alt";
    expect(auslandSchutzSchalter()).toBe("alt");
    process.env.OLY_AUSLAND_SCHUTZ = "irgendwas";
    expect(auslandSchutzSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleAuslandSchutz(spielstand());
    expect(gs.seasonState.auslandSchutz).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleAuslandSchutz(gs)).toBe(gs);
  });

  it("laufender Spielstand: gebuchte Spieltage bleiben alt, der naechste wechselt", () => {
    const gs = stempleAuslandSchutz(spielstand(["md-1"]));
    expect(auslandSchutzFuer(gs, "md-1")).toBe("alt");
    expect(auslandSchutzFuer(gs, "md-2")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleAuslandSchutz(spielstand());
    process.env.OLY_AUSLAND_SCHUTZ = "alt";
    const mitRueckweg = stempleAuslandSchutz({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(auslandSchutzFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(auslandSchutzFuer(mitRueckweg, "md-2")).toBe("alt");
  });
});

describe("ausland-schutz: Ablöse für Aussortierte", () => {
  const klub = (id: string, k: "AUR" | "BRU", kasse: number) => ({ id, k, liga: 1 as const, kasse, spieler: [] as Array<{ p: string; g: number; e: number }> });
  const verkaufe = (aktiv: boolean, verkaeuferLand: "AUR" | "BRU", kaeuferLand: "AUR" | "BRU") => {
    const verkaeufer = klub("V", verkaeuferLand, 10);
    const kaeufer = klub("K", kaeuferLand, 100);
    const stamm = (t: ReturnType<typeof klub>) => [t.id, { id: t.id, kontinent: t.k, ligaStufe: 1, ruf: 50 }] as const;
    const verkauft = mitAuslandSchutz(aktiv, () =>
      vermittleErsetzten({ teams: [verkaeufer, kaeufer], stammVon: new Map([stamm(verkaeufer), stamm(kaeufer)]) as never, verkaeufer, vertrag: { p: "x", g: 1, e: 3 }, mw: () => 20, einPlan: () => 200, saison: 2, rng: () => 0.5, bremse: "neu" }),
    );
    return { verkauft, verkaeufer, kaeufer };
  };

  it("schwaches Land zahlt einem reichen keine Ablöse, der Spieler wechselt trotzdem", () => {
    const { verkauft, verkaeufer, kaeufer } = verkaufe(true, "AUR", "BRU");
    expect(verkauft).toBe(true);
    expect([verkaeufer.kasse, kaeufer.kasse, kaeufer.spieler.length]).toEqual([10, 100, 1]);
  });

  it("ohne Regel und zwischen reichen Ländern bleibt die Ablöse", () => {
    expect(verkaufe(false, "AUR", "BRU").kaeufer.kasse).toBeLessThan(100);
    expect(verkaufe(true, "AUR", "AUR").kaeufer.kasse).toBeLessThan(100);
    expect(verkaufe(true, "BRU", "BRU").kaeufer.kasse).toBeLessThan(100);
  });
});
