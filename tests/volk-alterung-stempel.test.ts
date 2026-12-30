import { gegenhaltenModusAusland, WACHSTUMS_FORMEL } from "@/lib/training/wachstums-formel";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { volkAlterungFuer, volkAlterungSchalter, stempleVolkAlterung } from "@/lib/resolve/volk-alterung";

const ENV = ["OLY_VOLK_ALTERUNG", "NEXT_PUBLIC_OLY_VOLK_ALTERUNG"] as const;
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

describe("volk-alterung: Stempel und Rueckweg", () => {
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
    expect(volkAlterungSchalter()).toBe("neu");
    process.env.OLY_VOLK_ALTERUNG = "alt";
    expect(volkAlterungSchalter()).toBe("alt");
    process.env.OLY_VOLK_ALTERUNG = "irgendwas";
    expect(volkAlterungSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleVolkAlterung(spielstand());
    expect(gs.seasonState.volkAlterung).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleVolkAlterung(gs)).toBe(gs);
  });

  it("laufender Spielstand: erst ab dem naechsten Saisonwechsel", () => {
    const gs = stempleVolkAlterung(spielstand(["md-1"]));
    expect(volkAlterungFuer(gs, "md-2")).toBe("alt");
  });

  it("Manager-Spielstand: Regel gilt nicht", () => {
    const gs = { ...(spielstand() as object), scenarioMeta: { gameMode: "manager" } } as never;
    expect(volkAlterungFuer(stempleVolkAlterung(gs))).toBe("alt");
  });
});

describe("Gegenhalten im Alter (29.12.)", () => {
  it("5, 10 und 15 Prozent des Altersabbaus; im Ausland dieselbe Mischung aus der Auslosung", () => {
    expect(WACHSTUMS_FORMEL.gegenhalten).toEqual({ leicht: 0.05, mittel: 0.1, hart: 0.15 });
    expect([0.2, 0.55, 0.9].map(gegenhaltenModusAusland)).toEqual(["leicht", "mittel", "hart"]);
  });
});
