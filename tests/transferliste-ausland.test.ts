/**
 * Auslandsklubs auf der Transferliste (22.12.): derselbe Eintrag wie bei unseren Teams, der Kaderplatz ist der der Klub-Sicht
 * (`ausland:Klub:Spieler`). Die Marktliste zeigt Klub und Land, ein Wechsel macht den Eintrag still ungueltig.
 */
import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { createFreshSeasonOneGameState } from "@/lib/game-state/singleplayer-state";
import { alleTransferlisten, listenEintragFuer } from "@/lib/market/transferliste";
import { ausgeschriebenerPreis, gelisteteMarktSpieler } from "@/lib/market/transferliste-markt";
import { stempleAuslandDirektkaufNeuesSpiel } from "@/lib/resolve/ausland-direktkauf";
import { stempleTransferlisteRegel } from "@/lib/resolve/transferliste-regel";
import { stempleVerhandlungRegel } from "@/lib/resolve/verhandlung-regel";
import { SCHATTEN_STAMM } from "@/lib/schatten/schatten-spielstand";
import type { SchattenWeltDaten } from "@/lib/schatten/schatten-typen";

const klub = SCHATTEN_STAMM[0]!;

function spielstand() {
  const basis = createFreshSeasonOneGameState();
  const vergeben = new Set(basis.rosters.map((r) => r.playerId));
  const frei = basis.players.filter((p) => !vergeben.has(p.id) && p.marketValue >= 10).slice(0, 12);
  const schattenWelt = {
    teams: [{ id: klub.id, k: klub.kontinent, liga: 1, kasse: 100, spieler: frei.map((p) => ({ p: p.id, g: 1, e: 3 })) }],
  } as unknown as SchattenWeltDaten;
  const spielerId = frei[0]!.id;
  const liste = [{ id: "t1", teamId: klub.id, activePlayerId: `ausland:${klub.id}:${spielerId}`, playerId: spielerId, seasonId: basis.season.id, seit: null, quelle: "ki" as const, grund: null, wunschpreis: 12.5 }];
  const gameState = stempleAuslandDirektkaufNeuesSpiel(
    stempleTransferlisteRegel(stempleVerhandlungRegel({ ...basis, schattenWelt, seasonState: { ...basis.seasonState, transferliste: liste } } as GameState)),
  );
  return { gameState, spielerId, meinTeam: basis.teams[0]!.teamId };
}

describe("Transferliste: Auslandsklubs", () => {
  it("steht in der Marktliste mit Klub, Land und Wunschpreis, ohne dass die Sicht gespeichert wird", () => {
    const { gameState, spielerId, meinTeam } = spielstand();
    expect(alleTransferlisten(gameState)).toHaveLength(1);
    expect(listenEintragFuer(gameState, klub.id, spielerId)).not.toBeNull();
    const zeile = gelisteteMarktSpieler(gameState, meinTeam).find((z) => z.player.id === spielerId)!;
    expect(zeile.info.teamName).toBe(klub.name);
    expect(zeile.info.land?.liga).toBe(klub.ligaStufe);
    expect(zeile.info.wunschpreis).toBe(12.5);
    expect(ausgeschriebenerPreis(gameState, klub.id, spielerId)).toBe(12.5);
    expect(gameState.teams.some((t) => t.teamId === klub.id)).toBe(false);
  });

  it("faellt still weg, sobald der Vertrag beim Klub endet, und ohne Kaufweg ins Ausland", () => {
    const { gameState, spielerId } = spielstand();
    const gewechselt = { ...gameState, schattenWelt: { ...gameState.schattenWelt!, teams: gameState.schattenWelt!.teams.map((t) => ({ ...t, spieler: t.spieler.filter((v) => v.p !== spielerId) })) } };
    expect(alleTransferlisten(gewechselt)).toHaveLength(0);
    const ohneRegel = { ...gameState, seasonState: { ...gameState.seasonState, auslandDirektkauf: undefined } } as GameState;
    expect(alleTransferlisten(ohneRegel)).toHaveLength(0);
  });
});
