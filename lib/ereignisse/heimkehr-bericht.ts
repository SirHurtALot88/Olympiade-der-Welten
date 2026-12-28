/**
 * HEIMKEHR IM POSTFACH (Teil `herz`, `lib/wechsel/herz.ts`): ist ein Spieler frei oder im letzten Vertragsjahr und sein Herzensklub ein
 * Menschen-Klub, steht es dort als Bericht (keine Wahl, keine Pflicht, bucht nichts). Kein Wort zu Alter oder verbleibenden Jahren.
 */
import type { GameState, Team } from "@/lib/data/olyDataTypes";
import { aktuelleSaisonId, ereignisEintraege, mitEreignisBuch } from "@/lib/ereignisse/buch";
import type { EreignisEintrag } from "@/lib/ereignisse/typen";
import { klubBuchVon } from "@/lib/klub/klub-buch";
import { auslandVertragVon, vereinsName } from "@/lib/market/ausland-direktkauf";
import { pronomen } from "@/lib/text/pronomen";
import { heimkehrFuer, herzAktiv, herzensklubVon } from "@/lib/wechsel/herz";

export const HEIMKEHR_NR = "HK1";

export function meldeHeimkehrWuensche(gameState: GameState, spieltag: number, istMensch: (team: Team) => boolean): GameState {
  if (!herzAktiv(gameState)) return gameState;
  const vorhanden = new Set(ereignisEintraege(gameState).map((e) => e.id));
  const kader = new Map(gameState.rosters.map((r) => [r.playerId, r] as const));
  const neu: EreignisEintrag[] = [];
  for (const playerId of Object.keys(klubBuchVon(gameState)?.paare ?? {})) {
    const klub = herzensklubVon(gameState, playerId);
    const id = `heimkehr:${playerId}:${aktuelleSaisonId(gameState)}`;
    if (!klub || vorhanden.has(id)) continue;
    const eintrag = kader.get(playerId);
    if (eintrag && eintrag.contractLength > 1) continue;
    // Im Ausland unter Vertrag ist nicht „ohne Klub“: erst im letzten Jahr meldet er sich, mit dem Klubnamen.
    const ausland = eintrag ? null : auslandVertragVon(gameState, playerId);
    if (ausland && ausland.restSaisons > 1) continue;
    const team = gameState.teams.find((t) => t.teamId === klub.teamId);
    if (!team || !istMensch(team) || !heimkehrFuer(gameState, playerId, klub.teamId)) continue;
    const player = gameState.players.find((p) => p.id === playerId);
    if (!player) continue;
    const pr = pronomen(player.gender);
    neu.push({
      id,
      katalogNr: HEIMKEHR_NR,
      ebene: "spieler",
      absender: "kabine",
      art: "bericht",
      pflicht: false,
      nachtrag: true,
      platz: "nachtrag",
      standardOptionId: null,
      fristSpieltage: null,
      teamId: team.teamId,
      spielerId: playerId,
      seasonId: aktuelleSaisonId(gameState),
      spieltag,
      matchdayId: gameState.season.matchdayIds?.[spieltag - 1] ?? gameState.season.matchdayIds?.at(-1) ?? "",
      titel: `${player.name} würde gern heimkommen`,
      text: [
        eintrag
          ? `${pr.sein("")} Vertrag läuft aus, und ${pr.er} hat eure Jahre nicht vergessen. ${pr.Er} käme gern zurück und würde dafür beim Gehalt nachgeben.`
          : ausland
            ? `${pr.sein("")} Vertrag bei ${vereinsName(gameState, ausland.klub.id)} läuft aus, und ${pr.er} hat eure Jahre nicht vergessen. ${pr.Er} käme gern zurück und würde dafür beim Gehalt nachgeben.`
            : `${pr.Er} ist ohne Klub und hat eure Jahre nicht vergessen. ${pr.Er} käme gern zurück und würde dafür beim Gehalt nachgeben.`,
      ],
    });
  }
  return neu.length ? mitEreignisBuch(gameState, [...ereignisEintraege(gameState), ...neu]) : gameState;
}
