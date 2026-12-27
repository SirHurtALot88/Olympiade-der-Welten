/**
 * GEHT MIT DIESEM SPIELER GERADE EIN GESPRÄCH? EINE Antwort für den Kaufweg (`legeAngebotAn`), den Verhandlungstisch und den Knopf „An den Tisch“, damit
 * niemand einen Tisch angeboten bekommt, an dem der Server dann Nein sagt. Leicht gehalten (nur Lesen und Rechnen), damit der Browser es laden kann.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { SCHON_VERKAUFT_GRUND, spielerSchonBezahlt } from "@/lib/finance/transfer-geld-vorab";
import { verhandlungsStandFuer } from "@/lib/market/angebot-verhandlung";
import { sichtFuerSpieler } from "@/lib/market/ausland-direktkauf";
import { handschlagFuer } from "@/lib/market/handschlag";
import { naechstesKaufFenster } from "@/lib/market/kauf-zusage";
import { getSoldPlayerSeasonBan } from "@/lib/market/transfer-sold-cooldown";
import { isTransferBuyPhaseOpen } from "@/lib/market/transfer-window-policy";
import { istUnverkaeuflich, UNVERKAEUFLICH_GRUND } from "@/lib/market/unverkaeuflich";
import { frischVerlaengertGrund, type FrischVerlaengertGrund } from "@/lib/market/verlaengert-sperre";
import { nurNochAbloesefrei } from "@/lib/market/vorvertrag-lesen";
import { verhandlungGeduldAktivFuer } from "@/lib/resolve/verhandlung-geduld";

/** So viele offene Angebote hat ein Mensch höchstens gleichzeitig. */
export const ANGEBOT_MAX_OFFEN_JE_KAEUFER = 3;

export type GespraechGrund =
  | "kein_fenster"
  | "spieler_nicht_im_kader"
  | "eigenes_team"
  | typeof UNVERKAEUFLICH_GRUND
  | FrischVerlaengertGrund
  | typeof SCHON_VERKAUFT_GRUND
  | "vertrag_endet"
  | "player_sold_this_season_unavailable"
  | "verhandlung_gesperrt";

export function gespraechGrund(
  gameState: GameState,
  kaeuferTeamId: string | null,
  playerId: string,
  /** Der Vermittler hat auch auslaufende Spieler schon immer gegen Geld vermittelt. */
  opts: { vermittler?: boolean } = {},
): GespraechGrund | null {
  if (!isTransferBuyPhaseOpen(gameState) && naechstesKaufFenster(gameState) == null) return "kein_fenster";
  const roster = sichtFuerSpieler(gameState, playerId).rosters.find((eintrag) => eintrag.playerId === playerId);
  if (!roster) return "spieler_nicht_im_kader";
  if (kaeuferTeamId && roster.teamId === kaeuferTeamId) return "eigenes_team";
  if (istUnverkaeuflich(gameState, playerId)) return UNVERKAEUFLICH_GRUND;
  const frisch = frischVerlaengertGrund(gameState, playerId);
  if (frisch) return frisch;
  if (spielerSchonBezahlt(gameState, playerId)) return SCHON_VERKAUFT_GRUND;
  const vergeben = handschlagFuer(gameState, playerId);
  if (vergeben && vergeben.kaeuferTeamId !== kaeuferTeamId) return SCHON_VERKAUFT_GRUND;
  if (!((roster.contractLength ?? 0) > 0) || (!opts.vermittler && nurNochAbloesefrei(gameState, roster))) return "vertrag_endet";
  if (kaeuferTeamId) {
    if (getSoldPlayerSeasonBan({ gameState, playerId, teamId: kaeuferTeamId })) return "player_sold_this_season_unavailable";
    if (verhandlungGeduldAktivFuer(gameState, gameState.matchdayState?.matchdayId) && verhandlungsStandFuer(gameState, kaeuferTeamId, roster.teamId).sperreRest > 0) return "verhandlung_gesperrt";
  }
  return null;
}
