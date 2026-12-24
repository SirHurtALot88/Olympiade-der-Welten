import { readFileSync } from "node:fs";
import { seitenInfoFuer } from "@/lib/foundation/seiten-info";
import { join } from "node:path";

import React from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";

import VerkaufsTischHost from "@/app/foundation/transfermarkt-modern/VerkaufsTischHost";
import type { FoundationMarketSellShellHostProps } from "@/app/foundation/transfermarkt-modern/verkaufs-host-props";
import { describeSellPreviewIssue } from "@/app/foundation/transfermarkt-v2/transfer-sell-view-labels";
import type { TransfermarktSellSummary } from "@/lib/foundation/tabs/use-market-sell-derivations";

/**
 * SSR-Rendertests des Verkaufsfensters (`VerkaufsTischHost` -> `VerkaufsTisch`). Sie übernehmen die Zusagen des früheren
 * `foundation-market-sell-shell-host.test.ts` (alte Verkaufsseite, entfernt 06.12.): lädt / Fehler mit Retry / blockiert mit
 * übersetztem Grund / bereit / Risiko-Bestätigung / Restgehalt (früher „Buyout“) / Vergleich gegen den Saison-MW. Zustände der
 * alten Seite, die es im Fenster nicht mehr gibt (Skeleton, Zweiklick-Fußleiste, Abschlussmoment), entfallen mit ihr: das
 * Fenster schließt nach dem Verkauf, die Bestätigung ist EIN Klick.
 */

function makeSummary(overrides: Partial<TransfermarktSellSummary> = {}): TransfermarktSellSummary {
  return {
    canSell: true,
    blockingReasons: [],
    warnings: [],
    player: { id: "player-1", name: "Sgt Dreadnought", className: "Krieger", race: "Ork" },
    team: { id: "team-cc", name: "Cash Creators", shortCode: "C-C" },
    activePlayer: {
      id: "roster-1",
      playerId: "player-1",
      status: "active",
      contractLength: 2,
      salary: 4.2,
      purchasePrice: 18,
      currentValue: 23.2,
      joinedSeasonId: "season-1",
    },
    cashBefore: 100,
    cashAfter: 123.13,
    rosterBefore: 9,
    rosterAfter: 8,
    teamSalaryBefore: 40,
    teamSalaryAfter: 35.8,
    marketValueReference: 23.2,
    saleFactor: 1.224,
    salePrice: 28.37,
    buyoutCost: 5.24,
    netProceeds: 23.13,
    profit: 5.13,
    salaryReduction: 4.2,
    projectedReadinessAfterSell: "ready",
    coaching: null,
    ...overrides,
  } as TransfermarktSellSummary;
}

// Die Zustaende unten pruefen die Rechenzeilen ohne Spielervermittler (Stempel "alt"); mit ihm zeigt das Fenster die zwei Wege.
function spielstand(vermittler: "alt" | "neu" = "alt") {
  return {
    season: { id: "season-1", currentMatchday: 1, matchdayIds: [] },
    matchdayState: { status: "open" },
    players: [],
    rosters: [],
    teams: [],
    teamIdentities: [],
    transferHistory: [],
    disciplines: [],
    seasonState: { seasonId: "season-1", spielervermittler: { seasonId: "season-1", wechsel: [{ ab: null, format: vermittler }] } },
  } as never;
}

function makeProps(overrides: Partial<FoundationMarketSellShellHostProps> = {}): FoundationMarketSellShellHostProps {
  return {
    readMetaSource: "sqlite",
    selectedTeam: null,
    marketSellPreview: null,
    marketSellSubject: {
      activePlayerId: "roster-1",
      playerId: "player-1",
      playerName: "Sgt Dreadnought",
      className: "Krieger",
      race: "Ork",
      portraitUrl: null,
    },
    marketSellBusy: false,
    marketSellError: null,
    marketSellSuccess: null,
    marketSellRiskAcknowledged: false,
    onMarketSellRiskAcknowledgedChange: () => {},
    playerRatingsById: new Map(),
    playerSeasonPerformanceMap: new Map(),
    derivationsInput: {
      gameState: spielstand(),
      selectedTeamId: "team-cc",
      getPlayerDisplayMarketValue: () => null,
      getRosterEntryDisplayMarketValue: () => null,
      getRosterEntryDisplaySalary: () => null,
      getPlayerDisplayMarketValueDelta: () => null,
      getRosterEntrySalaryDelta: () => null,
    },
    closeMarketSellModal: () => {},
    confirmTransfermarktSell: () => {},
    retryMarketSellPreview: () => {},
    ...overrides,
  };
}

function render(overrides: Partial<FoundationMarketSellShellHostProps> = {}) {
  return renderToString(React.createElement(VerkaufsTischHost, makeProps(overrides)));
}

/** Der Verkaufsknopf ist im Markup als gesperrt gekennzeichnet. */
function knopfGesperrt(html: string) {
  const knopf = /<button[^>]*data-testid="tm-verkaufen"[^>]*>/.exec(html)?.[0] ?? "";
  expect(knopf, "Verkaufsknopf nicht gefunden").not.toBe("");
  return /\sdisabled=""/.test(knopf);
}

function coachingMitAck(): NonNullable<TransfermarktSellSummary["coaching"]> {
  return {
    doctrinePersona: "balanced",
    doctrineHint: "",
    strategyFitSummary: "Passt zur Linie.",
    sellDecisionLabel: "Halten",
    sellPriority: 2,
    sellIntentScore: 10,
    keepIntentScore: 80,
    reasonsToSell: [],
    reasonsToKeep: ["Leistungsträger"],
    coachingWarnings: [],
    boardTrustPolicy: "normal",
    boardTrustSmiley: ":|",
    boardReaction: {
      confidenceDelta: -10,
      severity: "critical",
      title: "Board ist alarmiert",
      description: "",
      gmNote: null,
      requiresStrongAcknowledgment: true,
    },
    gmName: "GM",
    gmArchetype: "star_chaser",
    gmPressureLevel: "stable",
    gmWarning: null,
    gmDetail: null,
    gmSoftBlockStarSell: false,
    replacementSlot: null,
    pricingPolicyNotes: [],
    soldPlayerSeasonBanNote: "1 Saison Rückkauf-Sperre.",
  } as never;
}

describe("VerkaufsTischHost — Zustände des Verkaufsfensters", () => {
  it("ohne Verkaufsziel rendert nichts", () => {
    expect(render({ marketSellSubject: null })).toBe("");
  });

  it("lädt: nur der Ladehinweis, kein Fehler", () => {
    const html = render({ marketSellBusy: true });
    expect(html).toContain("Vorschau lädt");
    expect(html).not.toContain('data-testid="tm-verkauf-fehler"');
  });

  it("Fehler: genau EINE Meldung plus Retry-Aktion", () => {
    const message = "Verkaufsvorschau konnte nicht geladen werden.";
    const html = render({ marketSellError: message });
    expect(html).toContain('data-testid="tm-verkauf-fehler"');
    expect(html.split(message).length - 1).toBe(1);
    expect(html).toContain("Erneut laden");
  });

  it("Transferfenster zu: der rohe API-Token landet nie im Fenster", () => {
    const html = render({ marketSellError: "phase_blocked:sell_players:season_active" });
    expect(html).not.toContain("phase_blocked");
    expect(html).toContain("Saisonende");
  });

  it("blockiert mit Grund: der übersetzte Grund steht vorn, der Verkaufsknopf ist gesperrt", () => {
    const html = render({
      marketSellPreview: makeSummary({ canSell: false, blockingReasons: ["sell_only_at_season_end"] }),
    });
    expect(html).toContain('data-testid="tm-verkauf-sperre"');
    expect(html).toContain("Verkaufsfenster am Season-End");
    expect(html).not.toContain("sell_only_at_season_end");
    expect(knopfGesperrt(html)).toBe(true);
    // Die Vorschau-Zahlen bleiben lesbar.
    expect(html).toContain("Was der Verkauf bedeutet");
  });

  it("Sperre nennt den echten Grund, nie „Kader ist am Minimum“ (Meldung 33c172)", () => {
    const html = render({
      marketSellPreview: makeSummary({
        canSell: false,
        blockingReasons: ["sale_price_missing"],
        warnings: ["team_would_fall_under_player_min"],
      }),
    });
    expect(html).toContain("Verkaufspreis");
    expect(html).not.toContain("Kader ist am Minimum");
  });

  it("bereit: Verkaufsknopf aktiv und mit dem Preis beschriftet, keine Sperrzeile", () => {
    const html = render({ marketSellPreview: makeSummary() });
    expect(html).toContain("Für 28,4 C verkaufen");
    expect(knopfGesperrt(html)).toBe(false);
    expect(html).not.toContain('data-testid="tm-verkauf-sperre"');
  });

  it("Risiko-Bestätigung: Board-Warnung sperrt den Verkauf, bis die Checkbox gesetzt ist", () => {
    const coaching = coachingMitAck();
    const ohne = render({ marketSellPreview: makeSummary({ coaching }) });
    expect(ohne).toContain('data-testid="transfer-sell-risk-ack"');
    expect(knopfGesperrt(ohne)).toBe(true);
    expect(ohne).toContain("Bitte die Board-Warnung bestätigen.");

    const mit = render({ marketSellPreview: makeSummary({ coaching }), marketSellRiskAcknowledged: true });
    expect(knopfGesperrt(mit)).toBe(false);
  });

  it("Restgehalt: eigene Zeile, der Verkäufer zahlt es (Chris 25.11.), Netto steht daneben", () => {
    const html = render({ marketSellPreview: makeSummary({ buyoutCost: 5.24, salePrice: 28.37, netProceeds: 23.13 }) });
    expect(html).toContain("Restgehalt zahlt der Verkäufer");
    expect(html).toContain("Netto");
  });

  it("Verkaufen ist immer erlaubt: eine kleine Kadergröße sperrt den Verkaufsknopf nicht", () => {
    const html = render({ marketSellPreview: makeSummary({ warnings: ["team_would_fall_under_7"], rosterAfter: 6 }) });
    // Die Regel steht seit 07.12. im ⓘ-Infofenster der Seite (Chris: Erklärkästen nicht dauerhaft auf der Seite).
    expect(JSON.stringify(seitenInfoFuer("transfermarkt"))).toContain("Verkaufen ist immer erlaubt");
    expect(knopfGesperrt(html)).toBe(false);
    expect(html).not.toContain("unter 7 Spieler");
  });
});

describe("VerkaufsTischHost — mit Spielervermittler nur noch zwei Wege (Chris 22.12.)", () => {
  it("kein Sofortverkauf und keine Abzuege: Kaufpreis und „Selbst verkaufen“ mit Verkaufswert heute", () => {
    const basis = makeProps();
    const html = render({
      derivationsInput: { ...basis.derivationsInput, gameState: spielstand("neu") },
      marketSellPreview: makeSummary({
        abloese: { richtpreis: 17.4, marktwert: 23.2, faktoren: { vertrag: 0.75 }, restSaisons: 1, begrenztDurch: null, abloesefrei: false, hover: "" },
      } as never),
    });
    expect(html).not.toContain('data-testid="tm-verkaufen"');
    expect(html).toContain("Gekauft für");
    expect(html).toContain("Selbst verkaufen");
    expect(html).toContain("25 % unter Marktwert, weil der Vertrag nach dieser Saison ausläuft");
    expect(html).not.toMatch(/Netto|Restgehalt zahlt|Ausstiegsklausel|Richtpreis|undefined|NaN/);
  });
});

describe("VerkaufsTischHost — der Saison-MW ist als solcher benannt (Chris-Meldung zuxbr3)", () => {
  it("Preis über dem Saison-MW: positiver Abstand, „zum Saison-MW“, nie „zum Marktwert“", () => {
    const html = render({
      marketSellPreview: makeSummary({ salePrice: 30, buyoutCost: 0, netProceeds: 30, marketValueReference: 20 }),
    });
    expect(html).toContain('bc-plus">+10,0</span> zum Saison-MW');
    expect(html).not.toContain("zum Marktwert");
  });

  it("Preis unter dem Saison-MW: negativer Abstand", () => {
    const html = render({
      marketSellPreview: makeSummary({ salePrice: 15, buyoutCost: 0, netProceeds: 15, marketValueReference: 20 }),
    });
    expect(html).toContain('bc-minus">−5,0</span> zum Saison-MW');
  });

  it("das Restgehalt dreht den Vergleich nicht: verglichen wird der BRUTTO-Preis", () => {
    const html = render({
      marketSellPreview: makeSummary({
        salePrice: 30.1,
        buyoutCost: 8.8,
        netProceeds: 21.3,
        marketValueReference: 24.9,
        saleFactor: 1.21,
      }),
    });
    expect(html).toContain('bc-plus">+5,2</span> zum Saison-MW');
    expect(html).not.toContain('bc-minus">−3,6</span> zum Saison-MW');
  });

  it("ohne Referenzwert steht kein erfundener Vergleich da", () => {
    const html = render({ marketSellPreview: makeSummary({ marketValueReference: null }) });
    expect(html).not.toMatch(/[+−]\d[\d,]* zum Saison-MW/);
  });

  it("beide Zahlen stehen da: Saison-MW (eingefroren) und MW aktuell (laufend)", () => {
    const html = render({ marketSellPreview: makeSummary() });
    expect(html).toContain("<span>Saison-MW</span>");
    expect(html).toContain("<span>MW aktuell</span>");
    expect(html).not.toContain("auf Saison-MW");
  });
});

describe("describeSellPreviewIssue — Einordnung der Preview-Fehler", () => {
  it("ordnet phase_blocked:sell_players:* als regulären Fensterzustand ein (kein Fehler)", () => {
    for (const phase of ["season_active", "season_completed", "transfer_buy_phase", "lineup_setup"]) {
      const issue = describeSellPreviewIssue(`phase_blocked:sell_players:${phase}`);
      expect(issue.kind).toBe("window_closed");
      expect(issue.title).toBe("Transferfenster geschlossen");
      expect(issue.message.length).toBeGreaterThan(10);
      expect(issue.message).not.toContain("phase_blocked");
    }
  });

  it("nennt beim laufenden Spielbetrieb das Saisonende als Öffnungszeitpunkt (Manager Mode, ohne Argument)", () => {
    const issue = describeSellPreviewIssue("phase_blocked:sell_players:season_active");
    expect(issue.message).toContain("Saisonende");
    expect(issue.message).toContain("Spieltag 10");
  });

  // W4 (docs/design/battle-mode-20-spieltage-recherche-06-09.md Abschnitt 1.5/5): im Battle Mode
  // mit 20 Spieltagen muss der Hinweis "Spieltag 20" nennen, nicht hart "10".
  it("nennt beim laufenden Spielbetrieb die echte Saisonlaenge (Battle Mode, 20 Spieltage)", () => {
    const issue = describeSellPreviewIssue("phase_blocked:sell_players:season_active", 20);
    expect(issue.message).toContain("Saisonende");
    expect(issue.message).toContain("Spieltag 20");
    expect(issue.message).not.toContain("Spieltag 10");
  });

  it("lässt ausformulierte Fehlermeldungen unverändert und liefert einen nächsten Schritt", () => {
    const issue = describeSellPreviewIssue("Verkaufsvorschau konnte nicht geladen werden.");
    expect(issue.kind).toBe("error");
    expect(issue.message).toBe("Verkaufsvorschau konnte nicht geladen werden.");
    expect(issue.hint).toBeTruthy();
  });

  it("übersetzt Token-Fehler in Spieltext statt snake_case", () => {
    const issue = describeSellPreviewIssue("save_not_found");
    expect(issue.kind).toBe("error");
    expect(issue.message).not.toContain("_");
  });
});

describe("VerkaufsTisch — benutzt die gemeinsamen Beschriftungen statt eigener Kopien", () => {
  const source = readFileSync(join(process.cwd(), "app/foundation/transfermarkt-modern/VerkaufsTisch.tsx"), "utf8");

  it("übersetzt Sperrgründe, Warnungen und Fehler über transfer-sell-view-labels", () => {
    expect(source).toContain("translateSellBlockingReason(");
    expect(source).toContain("translateSellWarning(");
    expect(source).toContain("describeSellPreviewIssue(");
  });
});
