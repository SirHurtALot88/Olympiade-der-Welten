import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { topstarAnzeige, topstarZuschlag } from "@/lib/arena/fan-modell";
import { stempleTopstarFans, stempleTopstarFansNeuesSpiel, topstarFansAktivFuer } from "@/lib/resolve/topstar-fans";

const ENV = ["OLY_TOPSTAR_FANS", "NEXT_PUBLIC_OLY_TOPSTAR_FANS"] as const;
const gemerkt: Record<string, string | undefined> = {};

function spielstand() {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds: ["md-1", "md-2"] },
    seasonState: { seasonId: "season-1", matchdayResults: [] },
  } as never;
}

describe("topstar-fans: Stempel und Rueckweg", () => {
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

  it("nur neue Spiele: Laden macht einen laufenden Spielstand nie neu", () => {
    expect(topstarFansAktivFuer(stempleTopstarFans(spielstand()))).toBe(false);
    expect(topstarFansAktivFuer(stempleTopstarFans(stempleTopstarFansNeuesSpiel(spielstand())))).toBe(true);
  });

  it("Rueckweg: Notbremse schaltet sofort aus", () => {
    const neu = stempleTopstarFansNeuesSpiel(spielstand());
    process.env.OLY_TOPSTAR_FANS = "alt-sofort";
    expect(topstarFansAktivFuer(neu)).toBe(false);
  });
});

describe("topstar-fans: Zuschlag", () => {
  it("1 bis 5 % je Star, darunter nichts, jeder weitere zaehlt halb so viel", () => {
    expect(topstarZuschlag({ a: { w: 1, n: "A" } }).bonus).toBeCloseTo(0.05);
    expect(topstarZuschlag({ a: { w: 0.19, n: "A" } }).bonus).toBe(0);
    const z = topstarZuschlag({ b: { w: 0.6, n: "B" }, a: { w: 1, n: "A" }, c: { w: 0.4, n: "C" } });
    expect(z.stars.map((s) => s.prozent)).toEqual([5, 1.5, 0.5]);
    expect(z.bonus).toBeCloseTo(0.07);
  });

  it("zeigt den Grund mit Namen, Erklaerung nur im Hover; ohne Star nichts", () => {
    expect(topstarAnzeige(topstarZuschlag({ a: { w: 0.6, n: "Xavier" } }))?.zeile).toBe("+3 % Fans durch Xavier");
    expect(topstarAnzeige(topstarZuschlag({}))).toBeNull();
  });
});
