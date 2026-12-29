import { gegenhaltenModusAusland, WACHSTUMS_FORMEL } from "@/lib/training/wachstums-formel";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { altersRisikoFuer, altersRisikoSchalter, stempleAltersRisiko } from "@/lib/resolve/alters-risiko";

const ENV = ["OLY_ALTERS_RISIKO", "NEXT_PUBLIC_OLY_ALTERS_RISIKO"] as const;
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

describe("alters-risiko: Stempel und Rueckweg", () => {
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
    expect(altersRisikoSchalter()).toBe("neu");
    process.env.OLY_ALTERS_RISIKO = "alt";
    expect(altersRisikoSchalter()).toBe("alt");
    process.env.OLY_ALTERS_RISIKO = "irgendwas";
    expect(altersRisikoSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleAltersRisiko(spielstand());
    expect(gs.seasonState.altersRisiko).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleAltersRisiko(gs)).toBe(gs);
  });

  it("laufender Spielstand: erst ab dem naechsten Saisonwechsel", () => {
    const gs = stempleAltersRisiko(spielstand(["md-1"]));
    expect(altersRisikoFuer(gs, "md-2")).toBe("alt");
  });

  it("Manager-Spielstand: Regel gilt nicht", () => {
    const gs = { ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never;
    expect(altersRisikoFuer(stempleAltersRisiko(gs))).toBe("alt");
  });
});

describe("Gegenhalten im Alter (29.12.)", () => {
  it("5, 10 und 15 Prozent des Altersabbaus; im Ausland dieselbe Mischung aus der Auslosung", () => {
    expect(WACHSTUMS_FORMEL.gegenhalten).toEqual({ leicht: 0.05, mittel: 0.1, hart: 0.15 });
    expect([0.2, 0.55, 0.9].map(gegenhaltenModusAusland)).toEqual(["leicht", "mittel", "hart"]);
  });
});
