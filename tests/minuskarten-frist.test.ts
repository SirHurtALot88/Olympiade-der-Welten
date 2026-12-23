import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { minuskartenDringend, minuskartenFristFuer, minuskartenHinweis, minuskartenPflichtText } from "@/lib/lineups/minuskarten-frist";

const SPIELTAGE = Array.from({ length: 10 }, (_, i) => `md-${i + 1}`);

/** 10 Spieltage, je 2 Disziplinen; `werte` sind die offenen Minuskarten des Teams. */
function stand(input: { heute: number; werte: number[]; drafts?: unknown[] }): GameState {
  return {
    season: { id: "s1", matchdayIds: SPIELTAGE, currentMatchday: input.heute },
    matchdayState: { matchdayId: `md-${input.heute}` },
    disciplines: [],
    seasonState: {
      disciplineSchedule: [],
      lineupDrafts: input.drafts ?? [],
      matchdayResults: [],
      disciplineResults: [],
      formCards: input.werte.map((wert, i) => ({ id: `k${i}`, seasonId: "s1", teamId: "A", cardValue: -wert, cardColor: "red" })),
    },
  } as unknown as GameState;
}

const zehn = [2, 2, 2, 4, 4, 4, 4, 4, 4, 6];
const draft = (heute: number, d1: string | null, d2: string | null) => ({
  lineupId: "l1",
  seasonId: "s1",
  matchdayId: `md-${heute}`,
  teamId: "A",
  modifiers: { d1: { primaryFormCardId: d1 }, d2: { primaryFormCardId: d2 } },
});

describe("minuskartenFristFuer", () => {
  it("meldet nichts Dringendes, solange noch Platz ist, und nennt den Spieltag", () => {
    const frist = minuskartenFristFuer(stand({ heute: 4, werte: zehn }), "A");
    expect(frist).toMatchObject({ offen: 10, strafpunkte: 18, abSpieltag: 6, heutePflicht: 0, sicherePunkte: 0 });
    expect(minuskartenPflichtText(frist)).toBeNull();
    expect(minuskartenHinweis(frist)).toBe(`10 offen, Pflicht ab Spieltag 6 · liegen lassen kostet ${frist!.strafpunkte} P.`);
  });

  it("verlangt am letztmöglichen Spieltag genau so viele, wie sonst übrig blieben", () => {
    expect(minuskartenFristFuer(stand({ heute: 6, werte: zehn }), "A")).toMatchObject({ abSpieltag: 6, heutePflicht: 2 });
    const neun = minuskartenFristFuer(stand({ heute: 6, werte: zehn.slice(1) }), "A");
    expect(neun).toMatchObject({ heutePflicht: 1, sicherePunkte: 0 });
    expect(minuskartenPflichtText(neun)?.titel).toBe("Heute eine Minuskarte legen");
  });

  it("ist erst ab dem Pflicht-Spieltag dringend und nennt dann Kosten und Ort", () => {
    expect(minuskartenDringend(minuskartenFristFuer(stand({ heute: 4, werte: zehn }), "A"))).toBe(false);
    const frist = minuskartenFristFuer(stand({ heute: 6, werte: zehn }), "A");
    expect(minuskartenDringend(frist)).toBe(true);
    expect(minuskartenPflichtText(frist)?.satz).toContain(`10 Minuskarten noch offen, liegen lassen kostet ${frist!.strafpunkte} Strafpunkte. Lege sie in der Aufstellung`);
  });

  it("nennt die sicheren Strafpunkte, wenn nicht mehr alle passen", () => {
    // Spieltag 9: noch vier Plätze, zehn Karten. Liegen bleiben die sechs kleinsten: (2+2+2+4+4+4)/2.
    const frist = minuskartenFristFuer(stand({ heute: 9, werte: zehn }), "A");
    expect(frist).toMatchObject({ heutePflicht: 2, sicherePunkte: 9, abSpieltag: null });
    expect(minuskartenPflichtText(frist)?.satz).toContain("9 Strafpunkte sind schon sicher");
  });

  it("zählt eine heute schon gelegte Minuskarte und ihren belegten Platz", () => {
    const frist = minuskartenFristFuer(stand({ heute: 6, werte: zehn, drafts: [draft(6, "k9", null)] }), "A");
    expect(frist).toMatchObject({ offen: 9, heuteFrei: 1, heutePflicht: 1, sicherePunkte: 0 });
    const beide = minuskartenFristFuer(stand({ heute: 6, werte: zehn, drafts: [draft(6, "k9", "k8")] }), "A");
    expect(beide).toMatchObject({ offen: 8, heutePflicht: 0 });
    expect(minuskartenPflichtText(beide)).toBeNull();
  });

  it("rechnet mit der Wahl auf dem Schirm, auch bevor sie gespeichert ist", () => {
    const modifiers = draft(6, "k9", "k8").modifiers as never;
    const frist = minuskartenFristFuer(stand({ heute: 6, werte: zehn }), "A", { heuteModifiers: modifiers });
    expect(frist).toMatchObject({ offen: 8, heutePflicht: 0 });
  });

  it("schweigt ohne offene Minuskarte", () => {
    expect(minuskartenFristFuer(stand({ heute: 10, werte: [] }), "A")).toBeNull();
  });
});
