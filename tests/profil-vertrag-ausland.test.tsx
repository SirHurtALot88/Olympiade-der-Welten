/**
 * AUSLANDSSPIELER IM PROFIL (27.12.): der Reiter Vertrag suchte den Vertrag nur in unseren Kadern. Folge: „vertragslos“ ohne „Angebot machen“
 * und eine Kabinen-Zusage („Hol meinen Freund“), die niemand einlösen konnte.
 */
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { describe, expect, it } from "vitest";

import { TabVertrag } from "@/app/foundation/spielerprofil/TabVertrag";
import type { SpielerprofilModell } from "@/app/foundation/spielerprofil/use-spielerprofil-modell";
import type { GameState } from "@/lib/data/olyDataTypes";
import { buildPlayerDrawerDataFromGameState } from "@/lib/foundation/player-detail-drawer";
import { createFreshSeasonOneGameState } from "@/lib/game-state/singleplayer-state";
import { stempleAngebotVorgang } from "@/lib/resolve/angebot-vorgang";
import { stempleAuslandDirektkaufNeuesSpiel } from "@/lib/resolve/ausland-direktkauf";
import { SCHATTEN_STAMM } from "@/lib/schatten/schatten-spielstand";
import type { SchattenWeltDaten } from "@/lib/schatten/schatten-typen";

const klub = SCHATTEN_STAMM[0]!;

function spielstand(): { gameState: GameState; playerId: string; teamId: string } {
  const basis = createFreshSeasonOneGameState();
  const vergeben = new Set(basis.rosters.map((r) => r.playerId));
  const frei = basis.players.filter((p) => !vergeben.has(p.id) && p.marketValue >= 10).slice(0, 14);
  const team = basis.teams[0]!;
  const schattenWelt = { teams: [{ id: klub.id, k: klub.kontinent, liga: 1, kasse: 100, spieler: frei.map((p) => ({ p: p.id, g: 1, e: 3 })) }] } as unknown as SchattenWeltDaten;
  let gameState: GameState = { ...basis, schattenWelt };
  gameState = stempleAuslandDirektkaufNeuesSpiel(stempleAngebotVorgang(gameState));
  return { gameState, playerId: frei[0]!.id, teamId: team.teamId };
}

describe("Reiter Vertrag bei einem Auslandsspieler", () => {
  it("zeigt den Klub und „Angebot machen“ statt „vertragslos“", () => {
    const { gameState, playerId, teamId } = spielstand();
    const eingabe = { gameState, playerId, manageableTeamIds: [teamId] } as unknown as Parameters<typeof buildPlayerDrawerDataFromGameState>[0];
    const data = buildPlayerDrawerDataFromGameState(eingabe)!;
    const modell = { gameState, fremdesTeam: { name: data.teamName ?? "", kurz: "X" } } as unknown as SpielerprofilModell;
    const html = renderToStaticMarkup(
      createElement(TabVertrag, { data, modell, aktionen: { darfHandeln: true, grundGesperrt: null, angebotWeg: { meinTeamId: teamId, biete: async () => ({ ok: true, reason: null }) } } }),
    );
    expect(html).not.toContain("vertragslos");
    expect(html).toContain("Angebot machen");
  });
});
