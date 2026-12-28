/**
 * „DIE KI SOLL DAS MACHEN“: die KI beantwortet die offenen Angebote an EIN Team nach denselben Regeln wie ein KI-Klub (`antwortDerVerkaeuferKi`,
 * gebucht über `antworteAlsVerkaeufer`, also mit Handschlag-Prüfung). Gerechnet wird auf einer Sicht, in der das Team als KI-Klub erscheint (dann gilt
 * auch der Mindestkader); der Steuermodus im Spielstand ändert sich nie. Genutzt von der Winterpause und der Marktwoche.
 */
import type { AngebotVorgangRecord, GameState } from "@/lib/data/olyDataTypes";
import { getTeamControlSettings } from "@/lib/foundation/team-control-settings";
import { angeboteDerSaison } from "@/lib/market/angebot-lesen";
import { antworteAlsVerkaeufer, antwortDerVerkaeuferKi } from "@/lib/market/angebot-vorgang";
import { vertragslosHoechstpreis } from "@/lib/market/schnaeppchen-weiterverkauf";

/** Nur zum Rechnen: das Team erscheint als KI-Klub. */
export function sichtAlsKi(gameState: GameState, teamId: string): GameState {
  const settings = getTeamControlSettings(gameState, teamId);
  if (!settings) return gameState;
  return {
    ...gameState,
    teams: gameState.teams.map((t) => (t.teamId === teamId ? { ...t, humanControlled: false } : t)),
    seasonState: {
      ...gameState.seasonState,
      teamControlSettings: {
        ...gameState.seasonState.teamControlSettings,
        [teamId]: { ...settings, controlMode: "ai", aiTransferPreviewEnabled: true, aiSellPreviewEnabled: true },
      },
    },
  };
}

export type KiAntwortErgebnis = {
  gameState: GameState;
  angenommen: number;
  gegengefordert: number;
  abgelehnt: number;
  /** Blieb liegen, weil eine Zusage gerade nicht geht (Käufer ohne Platz oder Geld). */
  offen: number;
};

/** Ist er schon jemandem zugesagt? Selbst geprüft, weil `handschlagFuer` nur bei KI-Verkäufern zählt. */
const schonZugesagt = (stand: GameState, teamId: string, playerId: string): boolean =>
  angeboteDerSaison(stand).some((a) => a.verkaeuferTeamId === teamId && a.playerId === playerId && a.status === "angenommen") ||
  (stand.seasonState.auslandsAngebotListe ?? []).some((a) => a.seasonId === stand.season.id && a.teamId === teamId && a.playerId === playerId && a.status === "angenommen");

/** Höchstes Gebot zuerst: ist der Spieler zugesagt, bekommen die übrigen eine Absage. Rein. */
export function kiBeantwortetAnfragen(
  gameState: GameState,
  saveId: string,
  teamId: string,
  auslassen: (stand: GameState, angebot: AngebotVorgangRecord) => boolean = () => false,
): KiAntwortErgebnis {
  const ergebnis: KiAntwortErgebnis = { gameState, angenommen: 0, gegengefordert: 0, abgelehnt: 0, offen: 0 };
  const anMich = angeboteDerSaison(gameState)
    .filter((a) => a.verkaeuferTeamId === teamId && a.status === "offen" && !auslassen(gameState, a))
    .sort((a, b) => b.betrag - a.betrag);
  for (const angebot of anMich) {
    const stand = ergebnis.gameState;
    const antworte = (antwort: Parameters<typeof antworteAlsVerkaeufer>[3]) => {
      const gebucht = antworteAlsVerkaeufer(stand, teamId, angebot.id, antwort);
      if (gebucht.ok) ergebnis.gameState = gebucht.gameState;
      return gebucht.ok;
    };
    const absage = () => {
      if (antworte({ art: "ablehnen" })) ergebnis.abgelehnt += 1;
      else ergebnis.offen += 1;
    };
    // Die Sicht „als KI“ kennt den Schutz für Menschen-Teams nicht, er wird hier am echten Stand geprüft.
    if (schonZugesagt(stand, teamId, angebot.playerId) || vertragslosHoechstpreis(stand, { teamId, playerId: angebot.playerId }) != null) {
      absage();
      continue;
    }
    const urteil = antwortDerVerkaeuferKi(sichtAlsKi(stand, teamId), angebot, saveId);
    if (urteil.status === "angenommen") {
      if (antworte({ art: "annehmen" })) ergebnis.angenommen += 1;
      else ergebnis.offen += 1;
    } else if (urteil.status === "gegenforderung" && urteil.gegenBetrag != null && urteil.gegenBetrag > angebot.betrag && antworte({ art: "gegenfordern", betrag: urteil.gegenBetrag })) {
      ergebnis.gegengefordert += 1;
    } else {
      absage();
    }
  }
  return ergebnis;
}
