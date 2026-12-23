import { describe, expect, it } from "vitest";

/**
 * VERTRAGSENDE-ANZEIGE (Chris, 22.12.): „Laufzeit müsste also als Datum dort stehen Vertrag bis einschl. S1 und nicht eine 1“.
 * S = laufende Saison. Vor der Alterung endet ein Vertrag mit S + Laufzeit − 1, danach mit S + Laufzeit.
 */
import type { GameState, RosterEntry } from "@/lib/data/olyDataTypes";
import { SEASON_END_CONTRACT_TICK_STEP_ID } from "@/lib/contracts/saisonende-alterung-marke";
import {
  bisEinschlText,
  laufzeitAuswahlText,
  laufzeitKlammerText,
  naechsteSaisonNummer,
  neuerVertragEndSaison,
  transferVertragsEndSaison,
  vertragsEndSaison,
  vertragsEndSaisonFuerSpieler,
  vertragsEndeText,
} from "@/lib/contracts/vertragsende";

type Eintrag = Pick<RosterEntry, "contractLength" | "contractEndSeasonNumber" | "teamId" | "playerId">;

const eintrag = (contractLength: number, contractEndSeasonNumber?: number): Eintrag => ({
  teamId: "A-A",
  playerId: "p1",
  contractLength,
  contractEndSeasonNumber,
});

function stand(input: {
  saison: number;
  phase?: GameState["gamePhase"];
  gealtert?: boolean;
  events?: unknown[];
  rosters?: Eintrag[];
  ausland?: Array<{ p: string; e: number }>;
}): GameState {
  const seasonId = `season-${input.saison}`;
  return {
    season: { id: seasonId, name: `Season ${input.saison}` },
    gamePhase: input.phase ?? "matchday",
    rosters: input.rosters ?? [],
    schattenWelt: input.ausland ? { teams: [{ spieler: input.ausland }] } : undefined,
    seasonState: {
      contractEvents: input.events ?? [],
      preSeasonWorkflowLogs: input.gealtert
        ? [{ stepId: SEASON_END_CONTRACT_TICK_STEP_ID, fromSeasonId: seasonId, status: "applied" }]
        : [],
    },
  } as unknown as GameState;
}

describe("Ende eines laufenden Vertrags", () => {
  it.each([
    [1, 3],
    [2, 4],
    [3, 5],
    [4, 6],
  ])("vor der Alterung: %i Saisons ab S3 reichen bis einschl. S%i", (laufzeit, ende) => {
    expect(vertragsEndSaison(stand({ saison: 3 }), eintrag(laufzeit))).toBe(ende);
  });

  it.each([
    [0, 3],
    [1, 4],
    [2, 5],
    [4, 7],
  ])("nach der Alterung von S3: Countdown %i reicht bis einschl. S%i", (countdown, ende) => {
    expect(vertragsEndSaison(stand({ saison: 3, gealtert: true }), eintrag(countdown))).toBe(ende);
  });

  it("Laufzeit 0 vor der Alterung endet mit der Vorsaison und in S1 ohne Angabe", () => {
    expect(vertragsEndSaison(stand({ saison: 3 }), eintrag(0))).toBe(2);
    expect(vertragsEndSaison(stand({ saison: 1 }), eintrag(0))).toBeNull();
    expect(vertragsEndeText(stand({ saison: 1 }), eintrag(0))).toBe("Laufzeit offen");
  });

  it("verkürzter Altvertrag: die gespeicherte Endsaison liegt eine Saison zu hoch und wird nicht angezeigt", () => {
    expect(vertragsEndSaison(stand({ saison: 2 }), eintrag(1, 3))).toBe(2);
    expect(vertragsEndeText(stand({ saison: 2 }), eintrag(1, 3))).toBe("bis einschl. S2");
  });

  it("in diesem Saisonende vor der Alterung verlängert: die gewählten Saisons zählen ab der kommenden", () => {
    const events = [{ eventType: "contract_renewed", seasonId: "season-2", teamId: "A-A", playerId: "p1", newLength: 2 }];
    const gs = stand({ saison: 2, phase: "season_review", events });
    expect(vertragsEndSaison(gs, eintrag(2, 4))).toBe(4);
    // Ein Ereignis über eine andere Laufzeit oder aus einer anderen Saison zählt nicht.
    expect(vertragsEndSaison(gs, eintrag(1, 4))).toBe(2);
    expect(vertragsEndSaison(stand({ saison: 3, events }), eintrag(2, 5))).toBe(4);
  });

  it("findet den Spieler im Kader, sonst im Ausland", () => {
    const gs = stand({ saison: 2, rosters: [eintrag(3)], ausland: [{ p: "p9", e: 5 }] });
    expect(vertragsEndSaisonFuerSpieler(gs, "p1")).toBe(4);
    expect(vertragsEndSaisonFuerSpieler(gs, "p9")).toBe(5);
    expect(vertragsEndSaisonFuerSpieler(gs, "p9", "A-A")).toBeNull();
    expect(vertragsEndSaisonFuerSpieler(gs, "niemand")).toBeNull();
  });
});

describe("Neue Unterschrift und Auswahltext", () => {
  it("während der Saison zählt die laufende, im Saisonende-Fenster erst die kommende", () => {
    expect(neuerVertragEndSaison(stand({ saison: 2 }), 3)).toBe(4);
    expect(neuerVertragEndSaison(stand({ saison: 2, phase: "season_review" }), 3)).toBe(5);
  });

  it("Vormerkung und Vorvertrag beginnen nächste Saison", () => {
    const gs = stand({ saison: 2 });
    expect(neuerVertragEndSaison(gs, 2, naechsteSaisonNummer(gs))).toBe(4);
  });

  it("schreibt Länge und Ende aus", () => {
    const gs = stand({ saison: 2 });
    expect(laufzeitAuswahlText(gs, 3)).toBe("3 Saisons, bis einschl. S4");
    expect(laufzeitAuswahlText(gs, 1)).toBe("1 Saison, bis einschl. S2");
    expect(laufzeitKlammerText(gs, 3)).toBe("3 Saisons (bis einschl. S4)");
    expect(laufzeitAuswahlText(null, 3)).toBe("3 Saisons");
    expect(bisEinschlText(4)).toBe("bis einschl. S4");
  });
});

describe("Vertrag laut Transfer-Chronik", () => {
  const buchung = (input: { transferType: "buy" | "sell" | "contract_exit"; laufzeit: number; spieltag?: number; phase?: string }) => ({
    seasonId: "season-1",
    matchdayId: `matchday-${input.spieltag ?? 11}`,
    phase: input.phase ?? "manual_transfer_window",
    transferType: input.transferType,
    remainingContractLength: input.laufzeit,
  });

  it("Zugang zur Saisonmitte deckt die laufende Saison, im Saisonende-Fenster erst die kommende", () => {
    expect(transferVertragsEndSaison(buchung({ transferType: "buy", laufzeit: 2 }), 20)).toBe(2);
    expect(transferVertragsEndSaison(buchung({ transferType: "buy", laufzeit: 2, spieltag: 20 }), 20)).toBe(3);
    expect(transferVertragsEndSaison(buchung({ transferType: "buy", laufzeit: 2, phase: "season_review" }), 20)).toBe(3);
  });

  it("Abgang zeigt den Restvertrag, Vertragsende die Saison der Buchung", () => {
    expect(transferVertragsEndSaison(buchung({ transferType: "sell", laufzeit: 2, spieltag: 20 }), 20)).toBe(2);
    expect(transferVertragsEndSaison(buchung({ transferType: "contract_exit", laufzeit: 0, spieltag: 20 }), 20)).toBe(1);
  });
});
