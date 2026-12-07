/**
 * BOARD-BILANZ im Verkaufsfenster (07.12., Chris „ok“ auf „Board-Bilanz ‚Verkaufen X · Halten Y‘ zurück?“, Fund aus #1965).
 * Wächter: die Zeile steht im Fenster, liest dieselben Zahlen wie die Verkaufs-Einschätzung (`boardBilanzZahlen`, eine Quelle),
 * bleibt reine Information (keine Sperre, kein Grün/Amber/Rot) und fehlt ehrlich, wenn die Vorschau kein Coaching liefert.
 */
import fs from "node:fs";
import path from "node:path";

import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import VerkaufsTisch from "@/app/foundation/transfermarkt-modern/VerkaufsTisch";
import { VerkaufsEinschaetzungFenster } from "@/app/foundation/transfermarkt-modern/VerkaufsEinschaetzung";
import { boardBilanzZahlen } from "@/app/foundation/transfermarkt-modern/verkaufs-kontext";
import type { TransfermarktSellSummary } from "@/lib/foundation/tabs/use-market-sell-derivations";
import type { GameState } from "@/lib/data/olyDataTypes";
import { makePlayer, makeRosterEntry, makeTeam, makeTeamIdentity } from "./_fixtures/game-entity-fixtures";

const gameState = {
  season: { id: "season-2", name: "Season 2", year: 2, currentMatchday: 1, matchdayIds: ["md-1"], totalMatchdays: 20 },
  gamePhase: "season_active",
  matchdayState: { matchdayId: "md-1", status: "open" },
  teams: [makeTeam({ teamId: "team-1", shortCode: "T1", name: "Test United", cash: 50, budget: 100 })],
  teamIdentities: [makeTeamIdentity({ teamId: "team-1" })],
  teamStrategyProfiles: [],
  players: [makePlayer({ id: "p1", name: "Test Spieler", salaryDemand: 10 })],
  rosters: [makeRosterEntry({ id: "r1", teamId: "team-1", playerId: "p1", salary: 9.6 })],
  disciplines: [],
  transferHistory: [],
  playerProgressionEvents: [],
  seasonState: { seasonId: "season-2", boardConfidence: {}, loans: [], standings: {}, matchdayResults: [], disciplineResults: [], playerDisciplinePerformances: [], formCards: [], facilityEvents: [], teamFacilities: {} },
} as unknown as GameState;

const subject = { activePlayerId: "r1", playerId: "p1", playerName: "Test Spieler", className: "POW", race: "Mensch", portraitUrl: "/p.png" };

const COACHING = {
  doctrinePersona: "balanced",
  doctrineHint: "Ausgewogen",
  strategyFitSummary: null,
  sellDecisionLabel: null,
  sellPriority: 53,
  sellIntentScore: 68,
  keepIntentScore: 25,
  reasonsToSell: ["kurze Restvertragslänge", "Cash-Reserve ist zu knapp"],
  reasonsToKeep: ["passt gut zum Teamprofil"],
  coachingWarnings: [],
  boardTrustPolicy: null,
  boardTrustSmiley: null,
  boardReaction: { confidenceDelta: 0, severity: "info", title: "Board neutral", description: "Kein Einwand.", gmNote: null, requiresStrongAcknowledgment: false },
  gmName: null,
  gmArchetype: null,
  gmPressureLevel: "low",
  gmWarning: null,
  gmDetail: null,
};

const VORSCHAU = {
  canSell: true,
  blockingReasons: [],
  warnings: [],
  player: null,
  team: { id: "team-1", name: "Test United", shortCode: "T1" },
  activePlayer: { id: "r1", playerId: "p1", status: "active", contractLength: 2, salary: 9.6, purchasePrice: null, currentValue: null, joinedSeasonId: "season-1" },
  cashBefore: 50, cashAfter: 80, rosterBefore: 9, rosterAfter: 8, teamSalaryBefore: 50, teamSalaryAfter: 40,
  marketValueReference: 34.8, saleFactor: 1.01, salePrice: 35, buyoutCost: 4.3, netProceeds: 30.7, profit: 1, salaryReduction: 9.6,
  projectedReadinessAfterSell: null,
  coaching: COACHING,
} as unknown as TransfermarktSellSummary;

function tisch(preview: TransfermarktSellSummary | null): string {
  return renderToStaticMarkup(
    <VerkaufsTisch
      subject={subject}
      preview={preview}
      busy={false}
      error={null}
      gameState={gameState}
      teamId="team-1"
      readOnly={false}
      riskAcknowledged={false}
      onRiskAcknowledgedChange={() => {}}
      onSchliessen={() => {}}
      onVerkaufen={() => {}}
    />,
  );
}

describe("Board-Bilanz im Verkaufsfenster", () => {
  it("zeigt „Board-Bilanz: Verkaufen X · Halten Y“ mit Kategorie-Tags", () => {
    const html = tisch(VORSCHAU);
    expect(html).toContain('data-testid="tm-verkauf-bilanz"');
    expect(html).toContain("Board-Bilanz:");
    expect(html).toMatch(/Verkaufen <b class="t">68<\/b>/);
    expect(html).toMatch(/Halten <b class="t">25<\/b>/);
    expect(html).toContain("Dafür · Vertrag");
    expect(html).toContain("Dafür · Finanzen");
    expect(html).toContain("Dagegen · Strategie");
  });

  it("dieselbe Zahlenquelle wie die Verkaufs-Einschätzung", () => {
    const z = boardBilanzZahlen(COACHING as never);
    expect(z).toEqual({ verkaufen: 68, halten: 25, anteil: 73.1 });
    const einschaetzung = renderToStaticMarkup(
      <VerkaufsEinschaetzungFenster subject={subject} preview={VORSCHAU} busy={false} error={null} gameState={gameState} onClose={() => {}} onOpenSell={() => {}} rahmenRef={{ current: null }} />,
    );
    for (const html of [tisch(VORSCHAU), einschaetzung]) {
      expect(html).toMatch(/Verkaufen <b class="t">68<\/b>/);
      expect(html).toMatch(/Halten <b class="t">25<\/b>/);
      expect(html).toContain("flex-basis:73.1%");
    }
    const quelle = fs.readFileSync(path.join(process.cwd(), "app/foundation/transfermarkt-modern/VerkaufsEinschaetzung.tsx"), "utf8");
    expect(quelle).toContain("boardBilanzZahlen");
  });

  it("ohne Coaching oder ohne Zahlen keine erfundene Zeile", () => {
    expect(tisch({ ...VORSCHAU, coaching: null } as TransfermarktSellSummary)).not.toContain("tm-verkauf-bilanz");
    expect(boardBilanzZahlen(null)).toBeNull();
    expect(boardBilanzZahlen({ ...COACHING, sellIntentScore: null, keepIntentScore: null } as never)).toBeNull();
  });

  it("reine Information: Verkaufen bleibt möglich, keine Ampelfarben im CSS der Zeile", () => {
    expect(tisch(VORSCHAU)).not.toMatch(/data-testid="tm-verkaufen"[^>]*disabled/);
    const css = fs.readFileSync(path.join(process.cwd(), "app/foundation/transfermarkt-modern/transfermarkt-modern.css"), "utf8");
    const zeilen = css.split("\n").filter((l) => l.includes(".vk-bilanz"));
    expect(zeilen.length).toBeGreaterThan(3);
    for (const l of zeilen) expect(l).not.toMatch(/var\(--(gut|warn|plus|minus)\)/);
  });
});
