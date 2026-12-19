/**
 * GEMELDET: „wenn hier gesagt wird sponsoren + preisgeld dann training und dann kader, würde ich
 * erwarten dass wenn ich da drauf gehe auch meine verträge verlängern und spieler verkaufen kann!
 * sonst ist das n fehler im system"
 *
 * War es. Der Saisonabschluss-Bildschirm zaehlte vier Schritte auf und schickte zum Kader („Im
 * Kader kannst du verhandeln"). Am echten Spielstand in Phase `season_completed` gemessen:
 *
 *   renew_contract   GESPERRT   phase_blocked:renew_contract:season_completed
 *   sell_players     GESPERRT   phase_blocked:sell_players:season_completed
 *   buy_players      GESPERRT   phase_blocked:buy_players:season_completed
 *   set_training     GESPERRT   phase_blocked:set_training:season_completed
 *
 * Alle vier. Die Liste beschrieb einen Ablauf, den die Phase nicht zuliess — und zwar ohne es
 * zu merken, weil sie die Phase gar nicht las.
 *
 * Zwei Dinge fehlten: ein Weg vom Saisonende bis zur ersten Phase mit offenem Transferfenster
 * (vier Stationen), und die Bereitschaft der Liste, ueberhaupt nach der Phase zu fragen.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import type { GamePhase } from "@/lib/data/olyDataTypes";
import { evaluateGamePhaseAction } from "@/lib/foundation/game-phase-action-policy";
import { getPhaseAfterStep, isSeasonEndPhase } from "@/lib/season/season-transition-chain";
import { SEASON_TRANSITION_STEPS } from "@/lib/season/season-transition-steps";

// GEMEINSAMES TRANSFERFENSTER (Chris 18.11.): diese Datei prueft die Checkliste des Saisonabschlusses mit Verkaufsfenster am Saisonende,
// also den ALTEN Ablauf. Er bleibt ueber `OLY_TRANSFERFENSTER_GEMEINSAM=0` erreichbar; der neue Standard (Kaufen
// und Verkaufen gemeinsam vor Spieltag 1) steht in `tests/transferfenster-gemeinsam.test.ts`.
process.env.OLY_TRANSFERFENSTER_GEMEINSAM = "0";

const read = (relativePath: string) => readFileSync(join(process.cwd(), relativePath), "utf8");
const panel = () => read("app/foundation/season-v2/FoundationSeasonFinalePanel.tsx");

/**
 * Saisonende nachgestellt: letzter Spieltag gerechnet, Ergebnis liegt vor. Mit dem Stempel `transferWechsel` "alt": diese Datei prueft den
 * ALTEN Ablauf (nie Kauf und Verkauf zugleich); das Fenster zum Saisonwechsel (19.12.) steht in `tests/transfer-wechsel-fenster.test.ts`.
 */
const mkState = (phase: GamePhase) =>
  ({
    gamePhase: phase,
    season: { id: "s1", currentMatchday: 10, matchdayIds: Array.from({ length: 10 }, (_, i) => `md-${i + 1}`) },
    matchdayState: { matchdayId: "md-10", status: "resolved" },
    seasonState: {
      matchdayResults: [{ seasonId: "s1", matchdayId: "md-10" }],
      transferWechsel: { seasonId: "s1", wechsel: [{ ab: null, format: "alt" }] },
    },
  }) as never;

/** Die neue Saison, bevor ihr erster Spieltag gerechnet ist — die Kaufphase. */
const neueSaison = () =>
  ({
    gamePhase: "season_active",
    season: { id: "s2", currentMatchday: 1, matchdayIds: Array.from({ length: 10 }, (_, i) => `s2-md-${i + 1}`) },
    matchdayState: { matchdayId: "s2-md-1", status: "open" },
    seasonState: { matchdayResults: [] },
  }) as never;

describe("Saisonabschluss: die Checkliste verspricht nichts, was die Phase verbietet", () => {
  it("in season_completed ist WIRKLICH alles gesperrt, was die Liste anbot", () => {
    // Der gemeldete Zustand. Faellt eine dieser Sperren je weg, ist der Schritt „Transferfenster
    // öffnen" halb ueberfluessig — das soll auffallen, nicht stillschweigend passieren.
    const state = mkState("season_completed");
    for (const action of ["renew_contract", "sell_players", "buy_players", "set_training"] as const) {
      expect(evaluateGamePhaseAction(state, action).allowed, `${action} sollte gesperrt sein`).toBe(false);
    }
  });

  it("die erste Station oeffnet Verkaufen, Verlaengern und Training — aber NICHT Kaufen", () => {
    // Deshalb reicht EIN Schritt in der Liste: `season_end_management` schaltet Verhandeln,
    // Verkaufen und Training gemeinsam frei — es braucht keine drei Zeilen dafuer.
    const state = mkState("season_end_management");
    for (const action of ["renew_contract", "sell_players", "set_training"] as const) {
      expect(evaluateGamePhaseAction(state, action).allowed, `${action} sollte offen sein`).toBe(true);
    }

    // GEMELDET: „Man soll noch NICHT kaufen. Kaufen findet in S2 vor MD1 statt! Das muss sauber
    // getrennt sein". War es nicht: `season_end_management` stand in `TRANSFER_BUY_PHASES`, der
    // Knopf im Saisonabschluss schaltete genau dorthin, und die Zeile sagte es sogar laut
    // („verkaufen und kaufen sind freigeschaltet"). Ohne den Fix ist diese Zeile rot.
    const kauf = evaluateGamePhaseAction(state, "buy_players");
    expect(kauf.allowed, "Kaufen gehoert nicht ans Saisonende").toBe(false);
    expect(kauf.reason).toBe("phase_blocked:buy_players:season_end_management");
  });

  it("Kaufen oeffnet dort, wo Chris es haben will: neue Saison, vor dem 1. Spieltag", () => {
    // Der Weg, den die Checkliste selbst geht — verkaufen/verlaengern, dann „Neue Saison
    // starten". Danach steht der Spielstand auf `season_active` mit offenem Spieltag 1, und
    // GENAU dort geht das Kaufen auf (`isEarlySeasonTransferSetup`).
    expect(evaluateGamePhaseAction(neueSaison(), "buy_players").allowed).toBe(true);
  });

  it("und im Saisonstart wird NICHT MEHR verkauft", () => {
    // GEMELDET: „zu beginn der neuen saison wird eingekauft dafür wird dort NICHT MEHR
    // verkauft!". War es nicht: `isEarlySeasonTransferSetup` zaehlte fuer BEIDE Richtungen, das
    // Verkaufsfenster lief also ueber den Saisonwechsel hinweg einfach weiter. Ohne den Fix ist
    // diese Zeile rot.
    const verkauf = evaluateGamePhaseAction(neueSaison(), "sell_players");
    expect(verkauf.allowed, "Verkaufen gehoert ans Saisonende").toBe(false);
    expect(verkauf.reason).toBe("phase_blocked:sell_players:season_active");
  });

  it("die beiden Fenster ueberlappen nirgends — auch nicht ueber den Saisonwechsel", () => {
    // „Das muss sauber getrennt sein" als Regel, nicht als Einzelfall: es darf KEINEN Zustand
    // geben, in dem Kaufen und Verkaufen gleichzeitig offen sind. Geprueft ueber jede Station
    // der Saisonende-Kette PLUS den Saisonstart — die beiden Enden des Uebergangs, an denen die
    // Fenster bisher ineinandergelaufen sind.
    const zustaende: Array<{ name: string; state: never }> = [
      ...SEASON_TRANSITION_STEPS.map(getPhaseAfterStep)
        .filter((phase): phase is GamePhase => phase !== null)
        .map((phase) => ({ name: phase, state: mkState(phase) })),
      { name: "Saisonstart (neue Saison, vor MD1)", state: neueSaison() },
    ];

    const beide = zustaende
      .filter(
        ({ state }) =>
          evaluateGamePhaseAction(state, "buy_players").allowed &&
          evaluateGamePhaseAction(state, "sell_players").allowed,
      )
      .map(({ name }) => name);
    expect(beide, "Zustaende mit gleichzeitig offenem Kauf- und Verkaufsfenster").toEqual([]);
  });

  it("jede Richtung hat ueberhaupt ein Fenster — sonst waere die Trennung nur eine Sperre", () => {
    // Gegenprobe zur Disjunktheit: zwei leere Mengen ueberlappen auch nirgends. Verkaufen MUSS
    // am Saisonende gehen und Kaufen MUSS im Saisonstart gehen, sonst ist der Weg zu.
    const saisonende = SEASON_TRANSITION_STEPS.map(getPhaseAfterStep)
      .filter((phase): phase is GamePhase => phase !== null)
      .filter((phase) => evaluateGamePhaseAction(mkState(phase), "sell_players").allowed);
    expect(saisonende.length, "keine einzige Saisonende-Phase laesst verkaufen").toBeGreaterThan(0);
    expect(evaluateGamePhaseAction(neueSaison(), "buy_players").allowed).toBe(true);
  });

  it("die Liste liest die Regel, statt sie nachzubauen", () => {
    // Ein eigener Phasenvergleich in der Ansicht waere eine zweite Vorstellung davon, was
    // erlaubt ist — und genau daran koennte sie wieder etwas versprechen, das der Server
    // ablehnt. Sie fragt deshalb dieselbe Funktion wie die Route.
    const text = panel();
    expect(text).toContain('evaluateGamePhaseAction(gameState, "renew_contract")');
    expect(text).toContain("onOpenTransferWindow");
  });

  it("schickt nicht in den Kader, solange dort nichts geht", () => {
    // Der Kern der Meldung: ein Knopf, der irgendwohin fuehrt, wo die Handlung gesperrt ist.
    const text = panel();
    const zeile = text.slice(text.indexOf('key: "contracts"'), text.indexOf('key: "next-season"'));
    // Seit „verlängern oder freigeben“ (19.11.) fuehrt die Zeile nur bei offenem Fenster weiter: zum Kader nur noch fuer
    // Aufrufer ohne die Knoepfe in der Liste, die Knoepfe selbst sind bei geschlossenem Fenster abgeschaltet.
    expect(zeile).toContain("sellWindowOpen && !(onRenewPlayer && onReleasePlayer)");
    expect(zeile).toContain('{ label: "Zum Kader"');
    expect(zeile).toContain("erst „Verträge öffnen“");
    expect(text).toContain("disabled={busy || readOnly || !(sellWindowOpen || eintrag.nachzuholen)}");
  });

  it("die Zeile verspricht kein Kaufen mehr — und sagt, wann es dran ist", () => {
    // Die Beschriftung war der zweite Teil der Meldung: „Transferfenster öffnen" klang nach
    // allem auf einmal. Sie heisst jetzt nach dem, was sie wirklich aufmacht.
    const text = panel();
    const zeile = text.slice(text.indexOf('key: "transfer-window"'), text.indexOf('key: "contracts"'));
    // Mit gemeinsamem Transferfenster (Chris 18.11.) heisst die Zeile „Verträge öffnen", im alten Ablauf wie bisher.
    expect(zeile).toContain('title: gemeinsamesFenster ? "Verträge öffnen" : "Verkäufe & Verträge öffnen"');
    expect(zeile).not.toContain("verkaufen und kaufen sind freigeschaltet");
    expect(zeile).toContain("vor dem 1. Spieltag");
  });
});

describe("isSeasonEndPhase: der Bildschirm verschwindet nicht mitten im Ablauf", () => {
  it("kennt jede Station der Kette, nicht nur die ersten beiden", () => {
    // Vorher stand in der Router-Bedingung `season_completed || season_review` — die Liste war
    // also genau ab dem Moment weg, in dem der Spieler ueber den Rueckblick hinaus war und die
    // restlichen Schritte noch vor sich hatte.
    expect(isSeasonEndPhase("season_completed")).toBe(true);
    for (const step of SEASON_TRANSITION_STEPS) {
      const phase = getPhaseAfterStep(step);
      if (!phase) continue;
      expect(isSeasonEndPhase(phase), `Saisonende-Phase nicht erkannt: ${phase}`).toBe(true);
    }
  });

  it("haelt die laufende Saison heraus", () => {
    expect(isSeasonEndPhase("season_active")).toBe(false);
    expect(isSeasonEndPhase(null)).toBe(false);
    expect(isSeasonEndPhase(undefined)).toBe(false);
  });

  it("wird abgeleitet, nicht aufgezaehlt — sonst driftet sie mit der naechsten Station", () => {
    const quelle = read("lib/season/season-transition-chain.ts");
    expect(quelle).toContain("SEASON_TRANSITION_STEPS.map(getPhaseAfterStep)");
  });
});
