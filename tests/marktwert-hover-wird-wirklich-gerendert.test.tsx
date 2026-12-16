/**
 * MARKTWERT-/VERKAUFSPREIS-HOVER · wirklich gerendert (Chris, 16.12.).
 *
 * Zwei Regeln, die dieser Test festhaelt:
 *  1. Die Aufteilung des Marktwerts nach Disziplin und Rang (Wettessen Rang 22 ...) ist ein Spoiler
 *     (Scouting-Nebel) und steht fuer KEINEN Spieler mehr im Hover.
 *  2. Jeder Spieler mit Kader, eigene wie fremde, zeigt Verkaufsfaktor und Verkaufspreis.
 * Der Test rendert die Tabelle wirklich (statt Quelltext zu lesen), damit „steht im Markup" gilt.
 */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import SpielerModern from "@/app/foundation/spieler-modern/SpielerModern";
import type { MarktwertHerleitung } from "@/lib/foundation/marktwert-herleitung";
import { createSingleplayerGameState } from "@/lib/game-state/singleplayer-state";
import type { GameState } from "@/lib/data/olyDataTypes";

const HERLEITUNG: MarktwertHerleitung = {
  zeilen: [
    { disciplineId: "spurt", rank: 33, amount: 5.52 },
    { disciplineId: "fechten", rank: 34, amount: 5.49 },
  ],
  restAnzahl: 18,
  restSumme: 33.39,
  summeRaenge: 44.4,
  mwChangeFix: null,
  marktwert: 44.4,
};

/**
 * Baut Zeile und Props aus einem ECHTEN Spielstand, nicht aus einem Handfixture: der Spieler, die
 * Disziplinen und die Teams kommen aus dem Generator. Sonst pruefte der Fall eine Tabelle, die es
 * so nie gibt — und die Disziplin-Namen im Panel kommen aus `gameState.disciplines`.
 */
function baueUmgebung(input: { mitHerleitung: boolean; mitVk?: boolean }) {
  const gameState = createSingleplayerGameState() as unknown as GameState;
  const rosterEintrag = gameState.rosters[0]!;
  const player = gameState.players.find((eintrag) => eintrag.id === rosterEintrag.playerId)!;
  const disziplin = gameState.disciplines[0]!;

  const herleitung: MarktwertHerleitung = {
    ...HERLEITUNG,
    zeilen: [{ disciplineId: disziplin.id, rank: 33, amount: 5.52 }],
    restAnzahl: 19,
    restSumme: Number((HERLEITUNG.summeRaenge - 5.52).toFixed(2)),
  };

  const row = {
    player,
    roster: rosterEintrag,
    team: gameState.teams.find((team) => team.teamId === rosterEintrag.teamId) ?? null,
    teamId: rosterEintrag.teamId,
    playerOvr: 70,
    ovrRank: 12,
    playerMvs: 55,
    playerPps: 30,
    axisPps: { pow: 8, spe: 8, men: 7, soc: 7 },
    disciplinePpsByAxis: [],
    sellPreview: input.mitVk
      ? {
          grossSalePrice: 40.5,
          buyoutCost: 0,
          expectedSellValue: 40.5,
          purchasePrice: null,
          profitVsPurchase: null,
          saleFactorBreakdown: {
            bracket: 4,
            bracketGroupSize: 40,
            baseMarketValue: 31.2,
            mvs: 55,
            ppsSeason: 30,
            rankInBracket: 5,
            baseFactor: 1.3,
            rankBonus: 0,
            saleFactor: 1.3,
            salePrice: 40.5,
            factorSource: "bracket_mvs_live",
          },
        }
      : null,
    marketValueBreakdown: input.mitHerleitung ? herleitung : null,
    seasonPoints: 30,
    appearances: 4,
    bestDiscipline: disziplin.name,
    careerLeagueStats: null,
    isActive: true,
    isFreeAgent: false,
    transferStatus: "Active Player",
  } as never;

  return {
    gameState,
    disziplin,
    props: {
      rows: [row],
      gameState,
      viewerTeamId: null,
      activeOwnerId: null,
      playerScope: "all",
      onChangeScope: () => {},
      playerTeamFilter: "ALL",
      onChangeTeamFilter: () => {},
      playerClassFilter: "ALL",
      onChangeClassFilter: () => {},
      openPlayerDrawerById: () => {},
      openTeamProfileById: () => {},
    },
  };
}

/** Das gerenderte Markup der Tabelle — genau das, was der Browser bekaeme. */
function rendere(opt: { mitHerleitung: boolean; mitVk: boolean }) {
  const umgebung = baueUmgebung(opt);
  return { ...umgebung, markup: renderToStaticMarkup(<SpielerModern {...(umgebung.props as never)} />) };
}

describe("Marktwert-/Verkaufspreis-Hover · wirklich gerendert", () => {
  it("zeigt bei einem fremden Spieler mit Kader Verkaufsfaktor und Preis", () => {
    // viewerTeamId ist null: der Spieler ist fuer den Betrachter fremd.
    const { markup } = rendere({ mitHerleitung: true, mitVk: true });
    expect(markup).toContain("Verkaufspreis — ");
    expect(markup).toContain("Rang-Faktor");
    expect(markup).toContain("Platz 5 von 40 in Bracket 4");
    expect(markup).toContain("Rangbonus");
    expect(markup).toContain("= Verkaufsfaktor");
    expect(markup).not.toContain("Grundfaktor");
    // Hauptzahl ist der Verkaufspreis, nicht der Marktwert.
    expect(markup).toContain("40,5");
  });

  it("zeigt die Aufteilung nach Disziplin und Rang fuer niemanden mehr (Spoiler)", () => {
    for (const mitVk of [true, false]) {
      const { markup, disziplin } = rendere({ mitHerleitung: true, mitVk });
      expect(markup).not.toContain("Marktwert — ");
      expect(markup).not.toContain("weitere Disziplinen");
      expect(markup).not.toContain("Rang 33");
      expect(markup, "Disziplinname aus der Zerlegung darf nicht im Hover stehen").not.toContain(`${disziplin.name}</span>`);
    }
  });

  it("steht vor dem Darueberfahren auf `hidden` — sichtbar wird es erst per Maus", () => {
    const { markup } = rendere({ mitHerleitung: false, mitVk: true });
    const anfang = markup.indexOf('aria-label="Verkaufspreis ');
    expect(anfang).toBeGreaterThan(0);
    const oeffnend = markup.lastIndexOf("<div", anfang);
    expect(markup.slice(oeffnend, anfang + 120)).toContain("hidden");
  });

  it("rendert die Zelle weiterhin, auch ohne Verkaufsvorschau (freier Spieler: nur Marktwert, kein Panel)", () => {
    const { markup } = rendere({ mitHerleitung: false, mitVk: false });
    expect(markup).toContain("spm-mw");
    expect(markup).not.toContain("Verkaufspreis — ");
  });
});
