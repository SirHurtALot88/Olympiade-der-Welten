import { afterEach, describe, expect, it } from "vitest";

import { LIGA_ANSEHEN, ligaAnsehenAusbildung, ligaAnsehenBremse, ligaAnsehenHalten, schreibeLigaAnsehenFort } from "@/lib/liga/liga-ansehen";
import { MENSCHEN_NACHRUESTBAR, ruesteMenschenTeileNach, stempleMenschenRegelNeuesSpiel } from "@/lib/resolve/menschen-regel";

/** 400 Spieler, 2 davon im Kader und beide schwach: bei den Besten sind wir unter dem halben Anteil, die Bremse ist offen. */
function spielstand(saison = 1, staerkeKader = 10) {
  const attribute = (w: number) => Object.fromEntries(["power", "health", "stamina", "intelligence", "awareness", "determination", "speed", "dexterity", "charisma", "will", "spirit", "torment"].map((k) => [k, w]));
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: `season-${saison}`, matchdayIds: ["md-1"] },
    seasonState: { seasonId: `season-${saison}`, matchdayResults: [] },
    rosters: [{ playerId: "k1" }, { playerId: "k2" }],
    players: [
      ...["k1", "k2"].map((id) => ({ id, marketValue: 50, attributeSheetStats: attribute(staerkeKader) })),
      ...Array.from({ length: 398 }, (_, i) => ({ id: `a${i}`, marketValue: i < 3 ? 60 : 5, attributeSheetStats: attribute(50) })),
    ],
  } as never;
}

function naechsteSaison(gs: never, saison: number): never {
  const s = gs as { season: object; seasonState: object };
  return { ...s, season: { ...s.season, id: `season-${saison}` }, seasonState: { ...s.seasonState, seasonId: `season-${saison}` } } as never;
}

describe("Liga-Ansehen", () => {
  afterEach(() => {
    delete process.env.OLY_MENSCHEN_AUS;
  });

  it("ohne Teil bleibt alles wie es ist", () => {
    const gs = spielstand();
    expect(schreibeLigaAnsehenFort(gs)).toBe(gs);
    expect(ligaAnsehenAusbildung(gs, "k1")).toBe(1);
    expect(ligaAnsehenHalten(gs)).toBe(1);
  });

  it("waechst je Saisonwechsel abnehmend und wirkt nur auf unsere Kader", () => {
    let gs = stempleMenschenRegelNeuesSpiel(spielstand());
    expect(ligaAnsehenAusbildung(gs, "k1")).toBe(1);
    const stufen: number[] = [];
    for (let saison = 2; saison <= 4; saison += 1) {
      gs = schreibeLigaAnsehenFort(naechsteSaison(gs as never, saison));
      stufen.push((gs as { seasonState: { ligaAnsehen: { stufe: number } } }).seasonState.ligaAnsehen.stufe);
    }
    expect(stufen).toEqual([0.25, 0.438, 0.578]);
    expect(schreibeLigaAnsehenFort(gs)).toBe(gs);
    expect(ligaAnsehenAusbildung(gs, "k1")).toBeCloseTo(1 + LIGA_ANSEHEN.ausbildungPlus * 0.578, 5);
    expect(ligaAnsehenAusbildung(gs, "a0")).toBe(1);
    expect(ligaAnsehenHalten(gs)).toBeCloseTo(1 + LIGA_ANSEHEN.haltenPlus * 0.578, 5);
    process.env.OLY_MENSCHEN_AUS = "liga-ansehen";
    const aus = schreibeLigaAnsehenFort(naechsteSaison(stempleMenschenRegelNeuesSpiel(spielstand()) as never, 2));
    expect(ligaAnsehenHalten(aus)).toBe(1);
  });

  it("die Bremse nimmt ab, je naeher wir dem gleichen Anteil an den Besten sind", () => {
    expect(ligaAnsehenBremse(20, 300, 600, 3000)).toBe(1);
    expect(ligaAnsehenBremse(45, 300, 600, 3000)).toBeCloseTo(0.5, 5);
    expect(ligaAnsehenBremse(60, 300, 600, 3000)).toBe(0);
    expect(ligaAnsehenBremse(90, 300, 600, 3000)).toBe(0);
  });

  it("ein markiertes laufendes Spiel bekommt den Teil erst beim Saisonwechsel", () => {
    expect(MENSCHEN_NACHRUESTBAR).toContain("liga-ansehen");
    const alt = stempleMenschenRegelNeuesSpiel(spielstand()) as { seasonState: { menschenRegel: { teile: string[] } } };
    alt.seasonState.menschenRegel.teile = alt.seasonState.menschenRegel.teile.filter((t) => t !== "liga-ansehen");
    const nach = ruesteMenschenTeileNach(naechsteSaison(alt as never, 2));
    expect(nach.neu).toContain("liga-ansehen");
    expect(ligaAnsehenHalten(schreibeLigaAnsehenFort(nach.gameState))).toBeGreaterThan(1);
  });
});
