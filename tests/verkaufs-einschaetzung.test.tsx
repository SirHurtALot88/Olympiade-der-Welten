/**
 * VERKAUFS-EINSCHÄTZUNG im neuen Stil (07.12., Liste 29.11. „Verkaufs-Einschätzung noch im alten Stil“) und Lücken des Verhandlungstischs
 * (Apron-Balken, erwartete PP, Liga-Rang OVR). Wächter:
 *  1. die Einschätzung ist ein Fenster im Stil des Verkaufstischs (`.dlg`, `.dg`), mit Board-Bilanz, Einheit C, ohne „8.2M“;
 *  2. sie rechnet nicht selbst: Preise kommen aus der Vorschau, Spieler und Leistung aus derselben Lese-Seite wie das Verkaufsfenster;
 *  3. die alte blaue Randleiste und ihre CSS-Klassen sind weg;
 *  4. Apron-Anzeige und erwartete PP am Verhandlungstisch.
 */
import fs from "node:fs";
import path from "node:path";

import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { VerkaufsEinschaetzungFenster } from "@/app/foundation/transfermarkt-modern/VerkaufsEinschaetzung";
import VerhandlungsTisch, { type TischProps } from "@/app/foundation/transfermarkt-modern/VerhandlungsTisch";
import { APRON_ZONE_TEXT, type ApronAnzeige } from "@/lib/market/apron-anzeige";
import type { GeldFreigabe } from "@/lib/market/transfermarkt-geld-freigabe";
import { besteEignungMitPp } from "@/lib/market/verhandlung-eignung";
import type { TransfermarktSellSummary } from "@/lib/foundation/tabs/use-market-sell-derivations";
import type { GameState } from "@/lib/data/olyDataTypes";
import { makePlayer, makeRosterEntry, makeTeam, makeTeamIdentity } from "./_fixtures/game-entity-fixtures";

// Ohne Spielervermittler (Stempel "alt") rechnet das Fenster die alten Zeilen Abloese/Restgehalt/Netto; mit ihm zeigt es die zwei Wege.
function verkaufsZustand(spielerId: string, vermittler: "alt" | "neu" = "alt"): GameState {
  return {
    season: { id: "season-2", name: "Season 2", year: 2, currentMatchday: 1, matchdayIds: ["md-1"], totalMatchdays: 20 },
    gamePhase: "season_active",
    matchdayState: { matchdayId: "md-1", status: "open" },
    teams: [makeTeam({ teamId: "team-1", shortCode: "T1", name: "Test United", cash: 50, budget: 100 })],
    teamIdentities: [makeTeamIdentity({ teamId: "team-1" })],
    teamStrategyProfiles: [],
    players: [makePlayer({ id: spielerId, name: "Test Spieler", salaryDemand: 10 })],
    rosters: [makeRosterEntry({ id: "r1", teamId: "team-1", playerId: spielerId, salary: 9.6 })],
    disciplines: [],
    transferHistory: [],
    playerProgressionEvents: [],
    seasonState: { seasonId: "season-2", spielervermittler: { seasonId: "season-2", wechsel: [{ ab: null, format: vermittler }] }, boardConfidence: {}, loans: [], standings: {}, matchdayResults: [], disciplineResults: [], playerDisciplinePerformances: [], formCards: [], facilityEvents: [], teamFacilities: {} },
  } as unknown as GameState;
}

const lies = (datei: string) => fs.readFileSync(path.join(process.cwd(), datei), "utf8");

const VORSCHAU = {
  canSell: true,
  blockingReasons: [],
  warnings: [],
  player: null,
  team: { id: "team-1", name: "Test United", shortCode: "T1" },
  activePlayer: { id: "r1", playerId: "p1", status: "active", contractLength: 2, salary: 9.6, purchasePrice: null, currentValue: null, joinedSeasonId: "season-1" },
  cashBefore: 50,
  cashAfter: 80,
  rosterBefore: 9,
  rosterAfter: 8,
  teamSalaryBefore: 50,
  teamSalaryAfter: 40,
  marketValueReference: 34.8,
  saleFactor: 1.01,
  salePrice: 35,
  buyoutCost: 4.3,
  netProceeds: 30.7,
  profit: 1,
  salaryReduction: 9.6,
  projectedReadinessAfterSell: null,
  coaching: {
    doctrinePersona: "balanced",
    doctrineHint: "Ausgewogen",
    strategyFitSummary: "Passt eher zum Teamprofil.",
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
    gmName: "Mogrul Redtusk",
    gmArchetype: null,
    gmPressureLevel: "low",
    gmWarning: null,
    gmDetail: null,
  },
} as unknown as TransfermarktSellSummary;

function einschaetzung(preview: TransfermarktSellSummary | null, busy = false, error: string | null = null, vermittler: "alt" | "neu" = "alt"): string {
  return renderToStaticMarkup(
    <VerkaufsEinschaetzungFenster
      subject={{ activePlayerId: "r1", playerId: "p1", playerName: "Test Spieler", className: "POW", race: "Mensch", portraitUrl: "/p.png" }}
      preview={preview}
      busy={busy}
      error={error}
      gameState={verkaufsZustand("p1", vermittler)}
      onClose={() => {}}
      onOpenSell={() => {}}
      rahmenRef={{ current: null }}
    />,
  );
}

describe("Verkaufs-Einschätzung im neuen Stil", () => {
  it("Fenster wie der Verkaufstisch: vier Spalten, Zahlen in C, Board-Bilanz mit Dafür und Dagegen", () => {
    const html = einschaetzung(VORSCHAU);
    expect(html).toContain('class="dlg ve-fenster"');
    expect(html).toContain('data-testid="roster-sell-peek"');
    expect(html).toContain("Verkaufs-Einschätzung zu Test Spieler");
    expect(html).toContain('data-testid="tisch-leistung"');
    expect(html).toContain("35,0");
    expect(html).toContain("Restgehalt zahlt der Verkäufer");
    expect(html).toContain('data-testid="transfer-sell-coaching-panel"');
    expect(html).toContain("Verkaufen");
    expect(html).toContain("Halten");
    expect(html).toContain("Dafür");
    expect(html).toContain("Dagegen");
    expect(html).toContain("kurze Restvertragslänge");
    expect(html).toContain('data-testid="roster-sell-peek-open-sell"');
    expect(html).not.toMatch(/Mio|[0-9]M\b|undefined|NaN/);
  });

  it("mit Spielervermittler: Marktwert, Kaufpreis und „Selbst verkaufen“ statt Sofortverkauf-Rechnung (Chris 22.12.)", () => {
    const abloese = { richtpreis: 26.1, marktwert: 34.8, faktoren: { vertrag: 0.75 }, restSaisons: 1, begrenztDurch: null, abloesefrei: false, hover: "" };
    const vorschau = { ...VORSCHAU, activePlayer: { ...VORSCHAU.activePlayer!, purchasePrice: 40 }, abloese } as unknown as TransfermarktSellSummary;
    const html = einschaetzung(vorschau, false, null, "neu");
    expect(html).toContain("Gekauft für");
    expect(html).toContain("Selbst verkaufen");
    expect(html).toContain("etwa 26,1");
    expect(html).toContain("−13,9 C gegen den Kaufpreis");
    expect(html).toContain("25 % unter Marktwert, weil der Vertrag nach dieser Saison ausläuft");
    expect(html).not.toMatch(/Restgehalt zahlt der Verkäufer|Ausstiegsklausel|Richtpreis|undefined|NaN/);
  });

  it("Plus und Minus laufen über bc-delta", () => {
    expect(einschaetzung(VORSCHAU)).toContain("bc-delta bc-plus");
  });

  it("gesperrter Verkauf nennt den Grund und sperrt „Zum Verkauf“", () => {
    const html = einschaetzung({ ...VORSCHAU, canSell: false, blockingReasons: ["sell_blocked:season_transition_running"] } as TransfermarktSellSummary);
    expect(html).toContain('data-testid="roster-sell-peek-sperre"');
    expect(html).toMatch(/data-testid="roster-sell-peek-open-sell"[^>]*>|disabled=""[^>]*data-testid="roster-sell-peek-open-sell"/);
    expect(html).toContain("disabled");
  });

  it("Laden und Fehler sind sichtbar, ohne Board-Lücke zu behaupten", () => {
    expect(einschaetzung(null, true)).toContain('data-testid="roster-sell-peek-busy"');
    expect(einschaetzung(null, false, "boom")).toContain('data-testid="roster-sell-peek-error"');
    expect(einschaetzung({ ...VORSCHAU, coaching: null } as TransfermarktSellSummary)).toContain('data-testid="roster-sell-peek-no-coaching"');
  });

  it("die alte Randleiste ist weg: keine Datei, keine CSS-Klassen, kein Aufruf", () => {
    expect(fs.existsSync(path.join(process.cwd(), "app/foundation/teams-v2/FoundationRosterSellPeekDrawer.tsx"))).toBe(false);
    expect(fs.existsSync(path.join(process.cwd(), "app/foundation/transfermarkt-v2/TransferSellBoardBalance.tsx"))).toBe(false);
    const css = lies("app/globals.css");
    expect(css).not.toContain(".roster-sell-peek-");
    expect(css).not.toContain("transfer-sell-board-card");
    expect(lies("app/foundation/FoundationShellRouterBody.tsx")).not.toContain("FoundationRosterSellPeekDrawer");
  });

  it("sie rechnet nicht selbst: Zahlen aus der Vorschau, Leseseite geteilt mit dem Verkaufsfenster", () => {
    const quelle = lies("app/foundation/transfermarkt-modern/VerkaufsEinschaetzung.tsx");
    expect(quelle).toContain("useVerkaufsKontext(");
    expect(quelle).toContain("preview?.buyoutCost");
    expect(quelle).toContain("preview?.netProceeds");
    expect(quelle).not.toContain("process.env");
    expect(quelle).not.toMatch(/teams\[0\]|user_local|"Chris"/);
  });

  it("Beträge der Begründungen stehen in C, nie als „8.2M“", () => {
    const dienst = lies("lib/ai/ai-transfermarkt-sell-preview-service.ts");
    expect(dienst).not.toMatch(/\}M würde/);
    expect(dienst).toContain("zahlC(-profitDelta)} C würde Teamwert");
  });
});

describe("Verhandlungstisch Verlängerung: Lücken laut Mockup", () => {
  const basis: TischProps = {
    modus: "verl",
    saveId: "s",
    seasonId: "season-1",
    teamId: "t1",
    teamName: "Team Eins",
    source: "sqlite",
    controlMode: null,
    roomContext: null,
    playerId: "x",
    name: "Karthogg",
    klasse: "Hero",
    rasse: "Lizard",
    bildUrl: null,
    kulisseUrl: null,
    disziplinName: "Hockey",
    eignungText: null,
    wirkungen: [],
    disziplinNamen: {},
    cash: 100,
    teamGehalt: 81.9,
    kader: 8,
    kaderMin: 8,
    gesperrtGrund: null,
    onSchliessen: () => {},
    onAbgeschlossen: () => {},
  };

  const geldMit = (apron: ApronAnzeige | null) => ({ daten: { apron } }) as unknown as GeldFreigabe;

  it("Apron-Balken: Basis, Zone und beide Linien", () => {
    const html = renderToStaticMarkup(<VerhandlungsTisch {...basis} geld={geldMit({ basis: 81.9, linie1: 87.4, linie2: 102.6, zone: "unter" })} />);
    expect(html).toContain('data-testid="tisch-apron"');
    expect(html).toContain("Apron · Gehaltssumme gegen Liga-Median");
    expect(html).toContain(APRON_ZONE_TEXT.unter);
    expect(html).toContain("Linie 1: 87,4 · Linie 2: 102,6");
    expect(html).toContain("81,9 C");
  });

  it("ohne Apron-Daten und im Kauf keine leere Zeile", () => {
    expect(renderToStaticMarkup(<VerhandlungsTisch {...basis} />)).not.toContain("tisch-apron");
    expect(renderToStaticMarkup(<VerhandlungsTisch {...basis} modus="kauf" geld={geldMit({ basis: 1, linie1: 2, linie2: 3, zone: "unter" })} />)).not.toContain("tisch-apron");
  });

  it("erwartete PP je Einsatz in der besten Disziplin", () => {
    const html = renderToStaticMarkup(<VerhandlungsTisch {...basis} erwartetePp={{ disziplinName: "Hockey", eignung: 55, pp: 2.16 }} />);
    expect(html).toContain('data-testid="tisch-erwartete-pp"');
    expect(html).toContain("Hockey · erwartete PP je Einsatz");
    expect(html).toContain("2,2");
    expect(html).toContain("Eignung 55");
  });

  it("beste Eignung mit erwarteter PP: eine Rechnung (`erwartetePp`), Gleichstand und leere Werte sicher", () => {
    expect(besteEignungMitPp({ hockey: 55, tennis: 40 }, { hockey: "Hockey" })).toMatchObject({ disziplinId: "hockey", disziplinName: "Hockey", eignung: 55 });
    expect(besteEignungMitPp({ hockey: 55 }, {})?.pp).toBeCloseTo((55 - 28) / 12.5, 5);
    expect(besteEignungMitPp({}, {})).toBeNull();
    expect(besteEignungMitPp(null, {})).toBeNull();
  });

  it("Apron kommt über die Geld-Tafel des Teams, PP aus dem Spieler: beide Einstiege (Host und Transfermarkt-Reiter Verträge) zeigen dasselbe", () => {
    expect(lies("lib/market/transfermarkt-geld-freigabe.ts")).toContain("apron: apronAnzeige(gameState, teamId)");
    expect(lies("app/foundation/transfermarkt-modern/VerlaengerungsTischHost.tsx")).toContain("besteEignungMitPp(player?.disciplineRatings, disziplinNamen)");
    expect(lies("app/foundation/transfermarkt-modern/TransfermarktModern.tsx")).toContain("besteEignungMitPp(reihe.disciplineRatings, disziplinNamen)");
    const apron = lies("lib/market/apron-anzeige.ts");
    expect(apron).toContain("getTeamApronSalaryBase");
    expect(apron).toContain("resolveSeasonApronLinesForTeam");
    expect(apron).not.toContain("process.env");
  });
});
