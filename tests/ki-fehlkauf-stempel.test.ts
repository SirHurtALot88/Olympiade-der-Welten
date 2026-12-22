import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { kiFehlkaufAktivFuer, kiFehlkaufSchalter, stempleKiFehlkauf, stempleKiFehlkaufNeuesSpiel } from "@/lib/resolve/ki-fehlkauf";

const ENV = ["OLY_KI_FEHLKAUF", "NEXT_PUBLIC_OLY_KI_FEHLKAUF"] as const;
const gemerkt: Record<string, string | undefined> = {};

function spielstand(gewertet = 0) {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds: ["md-1", "md-2", "md-3"] },
    seasonState: {
      seasonId: "season-1",
      matchdayResults: Array.from({ length: gewertet }, (_, i) => ({ seasonId: "season-1", matchdayId: `md-${i + 1}` })),
    },
  } as never;
}

describe("ki-fehlkauf: Stempel nur fuer neue Spiele", () => {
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

  it("Schalter: leer = neu, alt = alt", () => {
    expect(kiFehlkaufSchalter()).toBe("neu");
    process.env.OLY_KI_FEHLKAUF = "alt";
    expect(kiFehlkaufSchalter()).toBe("alt");
  });

  it("neues Spiel bekommt die Regel, ein laufender Spielstand nie", () => {
    expect(kiFehlkaufAktivFuer(stempleKiFehlkaufNeuesSpiel(spielstand()))).toBe(true);
    expect(kiFehlkaufAktivFuer(stempleKiFehlkauf(spielstand(2)))).toBe(false);
  });

  it("Notbremse alt-sofort schaltet auch ein neues Spiel ab", () => {
    const neu = stempleKiFehlkaufNeuesSpiel(spielstand());
    process.env.OLY_KI_FEHLKAUF = "alt-sofort";
    expect(kiFehlkaufAktivFuer(neu)).toBe(false);
  });
});
