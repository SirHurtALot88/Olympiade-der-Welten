/**
 * LIEBLINGSSPIELER-ZIEL „verlängern“ (24.12., Stempel `lieblingZiel`, `docs/regeln/liebling-ziel.md`):
 * offen bis zur Unterschrift; ein auslaufender Vertrag zählt nach dem letzten Spieltag wie ein Verkauf; wer während der Saison nicht
 * verlängern konnte, zahlt nichts.
 */
import { describe, expect, it, vi } from "vitest";

import { lieblingVertrag, lieblingVertragSatz } from "@/lib/board/liebling-ziel";
import { baueLieblingsspielerZiel, LIEBLING_VERKAUF_VERTRAUEN, LIEBLING_VERLAENGERUNG_VERTRAUEN } from "@/lib/board/vorstand-ziele-erweitert";
import { berechneZielKurs } from "@/lib/board/ziel-kurs";
import type { GameState, TeamSeasonObjectiveRecord } from "@/lib/data/olyDataTypes";
import { pronomen } from "@/lib/text/pronomen";

const moral = vi.hoisted(() => ({ absicht: "willing_to_extend" }));
vi.mock("@/lib/morale/player-morale-service", async (original) => ({
  ...(await original<typeof import("@/lib/morale/player-morale-service")>()),
  assessPlayerMorale: () => ({ contractIntent: moral.absicht }),
}));

function stand(opts: { laufzeit?: number; gespielt?: number; verlaengert?: boolean; saison?: number; draft?: boolean; extra?: Record<string, unknown> } = {}): GameState {
  const saison = `season-${opts.saison ?? 3}`;
  const ids = ["md-1", "md-2", "md-3"];
  return {
    season: { id: saison, name: `Season ${opts.saison ?? 3}`, matchdayIds: ids },
    gamePhase: "season_active",
    seasonState: {
      seasonId: saison,
      schedule: [],
      // Regel „neu“ fest gestempelt: ohne Stempel bliebe ein Stand mit gebuchten Spieltagen erst einmal „alt“.
      lieblingZiel: { seasonId: saison, wechsel: [{ ab: null, format: "neu" }] },
      matchdayResults: ids.slice(0, opts.gespielt ?? 1).map((matchdayId, i) => ({ id: `r${i}`, seasonId: saison, matchdayId })),
      playerDisciplinePerformances: [{ id: "a", matchdayResultId: "r0", teamId: "H", playerId: "p", scoreContribution: 9 }],
      seasonSnapshots: [],
      contractEvents: opts.verlaengert ? [{ eventId: "e", seasonId: saison, teamId: "H", playerId: "p", eventType: "contract_renewed" }] : [],
      ...opts.extra,
    },
    teams: [{ teamId: "H", name: "H", humanControlled: true }],
    players: [{ id: "p", name: "Redcap", gender: "m", marketValue: 20 }],
    rosters: [{ id: "r", teamId: "H", playerId: "p", contractLength: opts.laufzeit ?? 2, salary: 3, draftPickS1: opts.draft }],
  } as unknown as GameState;
}

describe("Lieblingsspieler-Ziel: verlängern statt halten", () => {
  it("laufender Vertrag: offen ohne Kosten, auch nach dem letzten Spieltag", () => {
    for (const gespielt of [0, 1, 3]) {
      const ziel = baueLieblingsspielerZiel(stand({ laufzeit: 2, gespielt }), "H");
      if (!ziel) continue; // vor dem ersten Spieltag ohne Regel „neues Gespräch“ gibt es keine Wahl
      expect(ziel.label).toBe("Vertrag mit Redcap verlängern");
      expect(ziel.status).toBe("open");
      expect(ziel.currentValue).toBe("noch offen");
      expect(ziel.boardConfidenceDelta).toBe(0);
    }
  });

  it("auslaufender Vertrag: während der Saison offen, nach dem letzten Spieltag wie verkauft", () => {
    const vorher = baueLieblingsspielerZiel(stand({ laufzeit: 1, gespielt: 2 }), "H")!;
    expect(vorher.status).toBe("open");
    expect(vorher.detail).toContain("bis zum letzten Spieltag");
    const ende = baueLieblingsspielerZiel(stand({ laufzeit: 1, gespielt: 3 }), "H")!;
    expect(ende.status).toBe("failed");
    expect(ende.currentValue).toBe("nicht verlängert");
    expect(ende.boardConfidenceDelta).toBe(LIEBLING_VERKAUF_VERTRAUEN);
  });

  it("verlängert: erfüllt und +0,3", () => {
    const ziel = baueLieblingsspielerZiel(stand({ laufzeit: 4, gespielt: 3, verlaengert: true }), "H")!;
    expect(ziel.status).toBe("completed");
    expect(ziel.boardConfidenceDelta).toBe(LIEBLING_VERLAENGERUNG_VERTRAUEN);
  });

  it("Saison-1-Draft ohne Verlängerungs-Plan: während der Saison nicht möglich, also kein Minus", () => {
    const gs = stand({ laufzeit: 1, gespielt: 3, saison: 1, draft: true });
    const v = lieblingVertrag(gs, "H", "p", false)!;
    expect(v.stand).toBe("erst_saisonende");
    expect(v.auslaufenKostet).toBe(false);
    expect(baueLieblingsspielerZiel(gs, "H")!.status).toBe("open");
  });

  it("er will nicht verlängern (Moral): kein Minus, kein „Verlängere“", () => {
    moral.absicht = "refuses_extension";
    try {
      const gs = stand({ laufzeit: 1, gespielt: 3 });
      const v = lieblingVertrag(gs, "H", "p", false)!;
      expect(v.stand).toBe("will_nicht");
      expect(v.auslaufenKostet).toBe(false);
      const ziel = baueLieblingsspielerZiel(gs, "H")!;
      expect(ziel.status).toBe("open");
      expect(ziel.boardConfidenceDelta).toBe(0);
      expect(ziel.detail).toContain("Er will zurzeit nicht verlängern");
    } finally {
      moral.absicht = "willing_to_extend";
    }
  });

  it("delegierte Verträge: kein Minus fürs Auslaufen", () => {
    const gs = stand({ laufzeit: 1, gespielt: 3, extra: { teamControlSettings: { H: { teamId: "H", controlMode: "manual", delegation: { bereiche: { transfers: "ki" } } } } } });
    expect(lieblingVertrag(gs, "H", "p", false)!.auslaufenKostet).toBe(false);
  });

  it("der Satz sagt, ab wann verlängert werden kann", () => {
    const v = lieblingVertrag(stand({ laufzeit: 3 }), "H", "p", false)!;
    expect(v.stand).toBe("erst_letztes_jahr");
    const satz = lieblingVertragSatz(v, "Redcap", pronomen("m"));
    expect(`${satz.vor}${satz.fett}${satz.nach}`).toBe("Sein Vertrag läuft bis einschl. S5. Verlängern geht erst in Saison 5, bis dahin nicht verkaufen.");
  });

  it("zeigt „Offen“ statt „Auf Kurs“", () => {
    const gs = stand({ laufzeit: 2 });
    const ziel = { ...baueLieblingsspielerZiel(gs, "H")!, teamId: "H", seasonId: gs.season.id } as unknown as TeamSeasonObjectiveRecord;
    expect(berechneZielKurs(gs, ziel).label).toBe("Offen");
  });

  it("Rückweg: mit Stempel „alt“ bleibt es beim Halten", () => {
    const gs = stand({ laufzeit: 1, gespielt: 3, extra: { lieblingZiel: { seasonId: "season-3", wechsel: [{ ab: null, format: "alt" }] } } });
    const ziel = baueLieblingsspielerZiel(gs, "H")!;
    expect(ziel.label).toBe("Lieblingsspieler Redcap halten");
    expect(ziel.status).toBe("open");
    expect(ziel.currentValue).toBe("im Kader");
  });
});
