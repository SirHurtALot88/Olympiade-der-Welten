import type { GameState } from "@/lib/data/olyDataTypes";
import type { PlayerDetailDrawerData } from "@/lib/foundation/player-detail-drawer";
import type { TransfermarktSellPreviewSubject } from "@/lib/foundation/tabs/use-market-sell-derivations";
import type { ForderungsAnzeige } from "@/lib/morale/forderungs-anzeige";
import type { AngebotWeg, VertragsAktionen } from "./TabVertrag";

/**
 * Verlängern und Verkaufen aus dem Profil: dieselben Wege wie in der Teamansicht (Verhandlungsfenster, Verkaufs-Einschätzung),
 * nur hier aufgerufen. Handeln darf, wer das Team steuert und nicht im Lesemodus ist (wie `canManageTeamId` der Shell).
 */
export function baueVertragsAktionen(eingabe: {
  data: PlayerDetailDrawerData;
  gameState: GameState | null;
  readOnly: boolean;
  manageableTeamIds: readonly string[];
  openRenewal?: (angaben: { teamId: string; playerId: string; playerName: string; contractLength?: number | null }) => void | Promise<void>;
  openSell?: (subject: TransfermarktSellPreviewSubject, teamId?: string) => void | Promise<void>;
  nachAktion?: () => void;
  /** Fenster „Transferliste“ (22.12.); ohne ihn gibt es den Knopf nicht. */
  openTransferliste?: (playerId: string) => void;
  /** Angebot an ein anderes Team (20.12.): der Weg der Shell; ohne ihn zeigt das Profil keinen Angebots-Kasten. */
  angebotWeg?: AngebotWeg;
  /** Forderungen (O21): die vorhandenen Schreibwege; ohne sie gibt es nur die Marke. */
  forderungen?: {
    annehmen?: (f: ForderungsAnzeige) => void;
    ablehnen?: (f: ForderungsAnzeige) => void;
  };
}): VertragsAktionen {
  const { data, gameState, readOnly, manageableTeamIds } = eingabe;
  const teamId = data.teamId;
  // Ein Ehemaliger (Teil `nachfolger`) ist nur noch Akte: nichts zu verhandeln, nichts zu kaufen.
  const beendet = Boolean(data.nachfolge?.karriereEnde);
  const steuerbar = Boolean(teamId && manageableTeamIds.includes(teamId));
  const darfHandeln = steuerbar && !readOnly && eingabe.openRenewal != null;
  const grund = beendet
    ? "Karriere beendet: es gibt nichts mehr zu verhandeln."
    : !teamId
    ? "Vertragslos: es gibt keinen Vertrag zu verhandeln."
    : readOnly
      ? "Schreibgeschützt: Vertragsaktionen sind gesperrt."
      : !steuerbar
        ? `${data.teamName ?? "Dieses Team"} gehört nicht zu deinen steuerbaren Teams.`
        : null;
  return {
    darfHandeln,
    steuerbar,
    grundGesperrt: grund,
    angebotWeg: readOnly || beendet ? undefined : eingabe.angebotWeg,
    forderungen: eingabe.forderungen
      ? { darfHandeln: steuerbar && !readOnly, onAnnehmen: eingabe.forderungen.annehmen, onAblehnen: eingabe.forderungen.ablehnen }
      : undefined,
    onTransferliste:
      steuerbar && !readOnly && eingabe.openTransferliste
        ? () => {
            eingabe.nachAktion?.();
            eingabe.openTransferliste?.(data.playerId);
          }
        : undefined,
    onVerlaengern: darfHandeln
      ? () => {
          eingabe.nachAktion?.();
          void eingabe.openRenewal?.({
            teamId: teamId as string,
            playerId: data.playerId,
            playerName: data.name,
            contractLength: data.contractLength,
          });
        }
      : undefined,
    onVerkaufen:
      darfHandeln && eingabe.openSell
        ? () => {
            const rosterId =
              data.activePlayerId ??
              gameState?.rosters.find((eintrag) => eintrag.playerId === data.playerId && eintrag.teamId === teamId)?.id ??
              data.playerId;
            eingabe.nachAktion?.();
            void eingabe.openSell?.(
              {
                activePlayerId: rosterId,
                playerId: data.playerId,
                playerName: data.name,
                className: data.className ?? "—",
                race: data.race ?? "—",
                portraitUrl: data.portraitUrl,
              },
              teamId as string,
            );
          }
        : undefined,
  };
}
