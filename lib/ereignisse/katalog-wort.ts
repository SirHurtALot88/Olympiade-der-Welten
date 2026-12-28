/**
 * „ICH SPIELE KAUM NOCH“ (28.12., Stempel `wortZaehlt`, lib/morale/wort-zaehlt.ts). Ein schwaecher gewordener Spieler, der hinter
 * dem Soll seiner Rolle liegt, fragt von sich aus nach. Zwei Antworten: ehrlich (kleinere Rolle) oder bekraeftigen (volle
 * Erwartung). Ohne Antwort und fuer die KI gilt die ehrliche.
 */
import type { GameState, KaderRolle } from "@/lib/data/olyDataTypes";
import { ereignisEintraege } from "@/lib/ereignisse/buch";
import type { EreignisKontext, EreignisVorlage } from "@/lib/ereignisse/katalog";
import { buildPlayerSeasonPerformance } from "@/lib/foundation/player-season-performance";
import { altePromisedRole, KADERROLLEN, nimmtTieferRolleGelassen, rollenIndex, rollenInfo, rollenNameFuer, sollEinsaetze } from "@/lib/market/kaderrolle";
import { erwarteteRolleImTeam } from "@/lib/contracts/tisch-vertragspunkte";
import { ausfallTage, istAbgefallen, neueRollenZusage, rohStaerke, rollenSoll, ruhtGerade, WORT_ZAEHLT } from "@/lib/morale/wort-zaehlt";
import { staerkeSkalaFuer } from "@/lib/foundation/spielerprofil-potenzial-modell";
import { wortZaehltAktivFuer } from "@/lib/resolve/wort-zaehlt";

/** Bucht die neue Rolle an den Kadereintrag; die bisher verpassten Spieltage bleiben stehen. */
export function setzeRolle(gameState: GameState, teamId: string, playerId: string, rolle: KaderRolle, stern: boolean): GameState {
  const player = gameState.players.find((p) => p.id === playerId);
  if (!player) return gameState;
  return {
    ...gameState,
    rosters: gameState.rosters.map((r) => {
      if (r.teamId !== teamId || r.playerId !== playerId) return r;
      const alt = r.rollenVersprechen;
      return {
        ...r,
        promisedRole: altePromisedRole(rolle),
        rollenVersprechen: { ...neueRollenZusage(gameState, r, player, rolle), ...(alt?.ausfall ? { ausfall: alt.ausfall } : {}), ...(stern ? { stern: true as const } : {}) },
      };
    }),
  };
}

/** Dieselbe Skala wie „Stärke“ im Profil. */
function staerkeWert(gameState: GameState, roh: number): string {
  return String(Math.round(staerkeSkalaFuer(gameState)?.relativ(roh) ?? roh));
}

/** Moral je nach Abstand zur passenden Rolle (Stufen tiefer; negativ = hoeher als seine Staerke hergibt). */
export function rollenMoral(stufenTiefer: number, gelassen: boolean): number {
  if (stufenTiefer < 0) return Math.min(WORT_ZAEHLT.moralStern, -stufenTiefer * WORT_ZAEHLT.moralJeStufeHoeher);
  const punkte = (gelassen ? 0 : WORT_ZAEHLT.moralEhrlich) + stufenTiefer * WORT_ZAEHLT.moralJeStufeTiefer * (gelassen ? 0.5 : 1);
  return Math.round(punkte);
}

function baue(ctx: EreignisKontext): ReturnType<EreignisVorlage["baue"]> {
  const { gameState, teamId, spieltag, seasonId } = ctx;
  const gewertet = spieltag - 1;
  if (!wortZaehltAktivFuer(gameState) || gewertet < WORT_ZAEHLT.fragtAbSpieltag) return null;
  const gefragt = new Set(ereignisEintraege(gameState).filter((e) => e.katalogNr === "S90" && e.seasonId === seasonId && e.teamId === teamId).map((e) => e.spielerId));
  const spieltage = gameState.season.matchdayIds?.length || 20;
  for (const eintrag of gameState.rosters) {
    const zusage = eintrag.teamId === teamId ? eintrag.rollenVersprechen : null;
    if (!zusage || zusage.stern || gefragt.has(eintrag.playerId) || ruhtGerade(gameState, teamId, eintrag.playerId)) continue;
    const player = gameState.players.find((p) => p.id === eintrag.playerId);
    if (!player || !istAbgefallen(gameState, teamId, player, zusage)) continue;
    const soll = rollenSoll(gameState, zusage, spieltage);
    const frei = Math.max(1, spieltage - ausfallTage(gameState, zusage));
    const gespielt = buildPlayerSeasonPerformance(gameState, player.id)?.appearances ?? 0;
    if ((soll * Math.max(0, gewertet - ausfallTage(gameState, zusage))) / frei - gespielt < WORT_ZAEHLT.fragtAbRueckstand) continue;

    const neu = erwarteteRolleImTeam(gameState, teamId, player);
    const altName = rollenNameFuer(rollenInfo(zusage.rolle).name, player.gender);
    const neuName = rollenNameFuer(rollenInfo(neu).name, player.gender);
    const neuSoll = sollEinsaetze(rollenInfo(neu).quote, frei);
    const gelassen = nimmtTieferRolleGelassen(player);
    // Frei waehlbar: jede Rolle von der zugesagten abwaerts. Ohne Antwort und fuer die KI gilt die passende.
    const optionen = KADERROLLEN.slice(rollenIndex(zusage.rolle)).map((info) => {
      const name = rollenNameFuer(info.name, player.gender);
      const tiefer = rollenIndex(info.key) - rollenIndex(neu);
      const punkte = rollenMoral(tiefer, gelassen);
      const passung = tiefer === 0 ? "passt zur heutigen Stärke" : tiefer < 0 ? "mehr als die heutige Stärke hergibt" : "weniger als die heutige Stärke hergibt";
      return {
        id: `rolle:${info.key}`,
        label: name,
        detail: `etwa ${sollEinsaetze(info.quote, frei)} Einsätze · ${passung}`,
        folgen: [
          { art: "rolle" as const, spielerId: player.id, wer: player.name, rolle: info.key, stern: tiefer < 0, satz: `Neue Rolle: ${name}` },
          ...(punkte ? [{ art: "moral" as const, spielerIds: [player.id], punkte, wer: player.name }] : []),
        ],
      };
    });
    return {
      spielerId: player.id,
      titel: `${player.name}: „Ich spiele kaum noch“`,
      text: [
        `„Ich spiele nicht mehr so viel, ist das richtig so?“, fragt ${player.name}. Zugesagt ist die Rolle ${altName}.`,
        `Seit deiner Zusage ist ${player.name} deutlich schwächer geworden. Heute passt eher die Rolle ${neuName}. Welche Rolle gilt jetzt?`,
        "Passt die Rolle, bleibt die Stimmung fast gleich. Zu niedrig kränkt. Zu hoch freut, muss aber mit Einsätzen gehalten werden.",
      ],
      kacheln: [
        { label: "Stärke damals", wert: staerkeWert(gameState, zusage.staerke ?? 0) },
        { label: "Stärke heute", wert: staerkeWert(gameState, rohStaerke(player)) },
        { label: "Einsätze", wert: `${gespielt} von ${soll}` },
      ],
      optionen,
      standardOptionId: `rolle:${neu}`,
    };
  }
  return null;
}

export const S90: EreignisVorlage = { nr: "S90", ebene: "spieler", absender: "kabine", art: "brief", charakter: [], baue };
