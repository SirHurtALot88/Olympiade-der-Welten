/**
 * SPIELER-TISCH, Stand lesen (28.12., Schritt 6). Schmal und ohne Vertragsdienst, damit der Dienst selbst und der Browser fragen koennen,
 * ohne einen Import-Kreis zu bauen. Doku `docs/regeln/spieler-tisch.md`.
 */
import { gespielteSpieltage, istSaisonDurchgespielt } from "@/lib/contracts/verlaengerung-in-saison";
import { fensterFuerSpieltag, gespraechImFenster, type SpielerTischFenster, type SpielerTischLage } from "@/lib/contracts/spieler-tisch-kern";
import type { GameState } from "@/lib/data/olyDataTypes";
import { menschenTeilAktiv } from "@/lib/resolve/menschen-regel";

export const SPIELER_TISCH_TEIL = "spieler-tisch";

export function spielerTischAktiv(gameState: GameState): boolean {
  return menschenTeilAktiv(gameState, SPIELER_TISCH_TEIL);
}

export const spielerTischSchluessel = (teamId: string, playerId: string) => `${teamId}|${playerId}`;

export function aktuellesFenster(gameState: GameState): { fenster: SpielerTischFenster; spieltag: number } {
  const spieltag = gespielteSpieltage(gameState) + 1;
  const phase = gameState.gamePhase ?? "season_active";
  const vorbei = istSaisonDurchgespielt(gameState) || (phase !== "season_active" && phase !== "preseason_management");
  return { fenster: fensterFuerSpieltag(spieltag, vorbei), spieltag };
}

export function spielerTischLage(gameState: GameState, teamId: string, playerId: string): SpielerTischLage {
  const alt = gameState.seasonState.spielerTisch?.[spielerTischSchluessel(teamId, playerId)] ?? null;
  return gespraechImFenster(alt, gameState.season.id, aktuellesFenster(gameState).fenster);
}

/** Er hat am Tisch abgewinkt (Nein oder Geduld weg): dann unterschreibt er auch auf keinem anderen Weg (Assistentin, Vormerkung, KI-Uebernahme). */
export function spielerTischGeschlossen(gameState: GameState, teamId: string, playerId: string): boolean {
  if (!spielerTischAktiv(gameState)) return false;
  const lage = spielerTischLage(gameState, teamId, playerId);
  return !lage.offen && lage.grund !== "schon_einig";
}

/** Den Tisch schreibt nur der Server: ein veralteter Stand aus dem Browser darf Geduld und genannte Zahlen nicht zuruecksetzen. */
export function uebernehmeServerSpielerTisch<T extends Pick<GameState, "seasonState">>(vomClient: T, vomServer: Pick<GameState, "seasonState">): T {
  if (vomClient.seasonState.spielerTisch === vomServer.seasonState.spielerTisch) return vomClient;
  return { ...vomClient, seasonState: { ...vomClient.seasonState, spielerTisch: vomServer.seasonState.spielerTisch } };
}
