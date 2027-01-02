import { describe, expect, it } from "vitest";

import { bandZwischen, familienPaare, familienWort, meinFamilienWort } from "@/lib/beziehungen/familie";
import { bucheBeziehungPaar, eintragVon, verblasseSpielerBeziehungen } from "@/lib/beziehungen/spieler-beziehungen";
import type { GameState } from "@/lib/data/olyDataTypes";
import { FAMILIE_BREMSE_AB, freundeImKlub, freundschaftStandZeilen, verkaufTrifft } from "@/lib/morale/freundschaft-moral";
import { markiereFamilie } from "@/lib/resolve/lore-beziehungen-regel";
import stats from "@/data/generated/oly-player-stats.json";

const LEONA = "player-1118-leona";
const TRISH = "player-1656-trish";
const ADRIANA = "player-1802-adriana";
const MIRANDA = "player-1692-miranda";
const GABRIEL = "player-1647-gabriel";

function spielstand(teile: string[], ids: string[]): GameState {
  return {
    season: { id: "season-1", matchdayIds: ["matchday-1"] },
    players: ids.map((id) => ({ id, name: id.replace(/^player-\d+-/, "") })),
    rosters: ids.map((playerId) => ({ playerId, teamId: "t1" })),
    transferHistory: [],
    seasonState: {
      seasonId: "season-1",
      menschenRegel: { seasonId: "season-1", ursprung: "neu", teile, wechsel: [{ ab: null, format: "neu" }] },
      spielerBeziehungenRegel: { seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] },
      spielerBeziehungen: { version: 1, von: {} },
    },
  } as unknown as GameState;
}

const NEU = ["freundschaft-moral", "familie"];
const summe = (zeilen: Array<{ valueDelta: number }>) => zeilen.reduce((s, z) => s + z.valueDelta, 0);

describe("Familienbande", () => {
  it("jedes Paar steht einmal da und zeigt auf echte Spieler", () => {
    const ids = new Set((stats as Array<{ id: string }>).map((p) => p.id));
    const paare = familienPaare();
    expect(paare.filter((p) => !ids.has(p.a) || !ids.has(p.b))).toEqual([]);
    expect(new Set(paare.map((p) => [p.a, p.b].sort().join("|"))).size).toBe(paare.length);
  });

  it("sagt mit Richtung, wer was ist", () => {
    expect(familienWort(LEONA, TRISH)).toBe("Tochter");
    expect(familienWort(TRISH, LEONA)).toBe("Mutter");
    expect(familienWort(TRISH, GABRIEL)).toBe("Vater");
    expect(familienWort(GABRIEL, ADRIANA)).toBe("Tochter");
    expect(meinFamilienWort(LEONA, TRISH)).toBe("meine Tochter");
    expect(meinFamilienWort(LEONA, GABRIEL, "dat")).toBe("meinem Ehemann");
    expect(bandZwischen(ADRIANA, TRISH)?.band).toBe("geschwister");
    expect(bandZwischen(LEONA, "player-1537-kiti")).toBeNull();
  });
});

describe("Familie auf die Moral", () => {
  it("ein Kind im Kader bringt 4, ohne den Teil nichts", () => {
    expect(summe(freundschaftStandZeilen(spielstand(NEU, [LEONA, TRISH]), LEONA, "t1"))).toBe(4);
    expect(freundschaftStandZeilen(spielstand(["freundschaft-moral"], [LEONA, TRISH]), LEONA, "t1")).toEqual([]);
  });

  it("eine grosse Familie wird weich gebremst, nicht gedeckelt", () => {
    const zeilen = freundschaftStandZeilen(spielstand(NEU, [LEONA, TRISH, ADRIANA, MIRANDA, GABRIEL]), LEONA, "t1");
    // Staffel 4 + 2 + 1 + 1 = 8, ueber 6 zaehlt halb.
    expect(summe(zeilen)).toBe(FAMILIE_BREMSE_AB + 1);
    expect(zeilen[0]!.label).toContain("(Tochter)");
  });

  it("zerstritten zaehlt -3 und trauert nicht", () => {
    const basis = spielstand(NEU, [LEONA, TRISH]);
    basis.seasonState.spielerBeziehungen = bucheBeziehungPaar(null, LEONA, TRISH, { laufend: -40 }, { laufend: -40 });
    expect(summe(freundschaftStandZeilen(basis, LEONA, "t1"))).toBe(-3);
    expect(verkaufTrifft(basis, TRISH, "t1")).toEqual([]);
  });

  it("der Verkauf der Tochter kostet 10 und nennt das Wort", () => {
    const stand = spielstand(NEU, [LEONA, TRISH]);
    expect(verkaufTrifft(stand, TRISH, "t1")).toEqual([expect.objectContaining({ playerId: LEONA, stufe: "familie", punkte: -10, familie: "Tochter" })]);
    expect(freundeImKlub(stand, TRISH, "t1")).toEqual([{ playerId: LEONA, stufe: "familie", punkte: -10 }]);
  });
});

describe("Familie verblasst nicht", () => {
  it("markierte Eintraege behalten ihren laufenden Anteil, fremde nicht", () => {
    let stand = bucheBeziehungPaar(null, LEONA, TRISH, { laufend: 25, narbe: 40, begegnet: false }, { laufend: 25, narbe: 40, begegnet: false });
    stand = bucheBeziehungPaar(stand, LEONA, "x", { laufend: 25, narbe: 40, begegnet: false }, { laufend: 25, narbe: 40, begegnet: false });
    const neu = verblasseSpielerBeziehungen(markiereFamilie(spielstand(NEU, []), stand))!;
    expect(eintragVon(neu, LEONA, TRISH)?.laufend).toBe(25);
    expect(eintragVon(neu, LEONA, "x")?.laufend).toBe(17.5);
    const alt = verblasseSpielerBeziehungen(markiereFamilie(spielstand(["freundschaft-moral"], []), stand))!;
    expect(eintragVon(alt, LEONA, TRISH)?.laufend).toBe(17.5);
  });
});
