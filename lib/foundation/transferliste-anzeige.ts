/**
 * TRANSFERLISTE IN PROFIL UND TEAMANSICHT (22.12.): was die Oberflaeche zu einem Spieler zeigt. Nur Lesen, EINE Quelle fuer Marke,
 * Knoepfe und Fenster. Gelesen wird aus dem Spielstand (`seasonState.transferliste`), geschrieben ueber `/api/transfermarkt/transferliste`.
 * „Zu verkaufen“ ist etwas anderes als „Vertrag läuft aus“: die Liste aendert am Vertrag nichts.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { gueltigerWunschpreis, listenEintragFuer, transferlisteAktiv } from "@/lib/market/transferliste";

export type TransferlisteStand = {
  teamId: string;
  activePlayerId: string;
  playerId: string;
  gelistet: boolean;
  /** `null` = Preis offen. */
  wunschpreis: number | null;
};

/** `null`, wenn die Liste in diesem Spielstand nicht gilt oder der Spieler in keinem Kader steht. */
export function transferlisteStandFuer(gameState: GameState | null | undefined, playerId: string | null | undefined): TransferlisteStand | null {
  if (!gameState || !playerId || !transferlisteAktiv(gameState)) return null;
  const roster = gameState.rosters.find((r) => r.playerId === playerId);
  if (!roster) return null;
  const eintrag = listenEintragFuer(gameState, roster.teamId, playerId);
  return {
    teamId: roster.teamId,
    activePlayerId: roster.id,
    playerId,
    gelistet: eintrag != null,
    wunschpreis: gueltigerWunschpreis(eintrag?.wunschpreis),
  };
}

export const preisText = (wert: number) => `${wert.toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} C`;

/** Text der Marke am Spieler. */
export function transferlisteMarkenText(stand: Pick<TransferlisteStand, "wunschpreis">): string {
  return stand.wunschpreis != null ? `Zu verkaufen · ${preisText(stand.wunschpreis)}` : "Zu verkaufen";
}

export function transferlisteMarkenTitel(stand: Pick<TransferlisteStand, "wunschpreis">): string {
  return stand.wunschpreis != null
    ? `Steht auf der Transferliste. Wunschpreis ${preisText(stand.wunschpreis)}.`
    : "Steht auf der Transferliste. Preis offen: die Bieter schätzen selbst.";
}
