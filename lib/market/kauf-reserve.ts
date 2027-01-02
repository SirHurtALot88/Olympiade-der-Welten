/**
 * Was ein Klub für einen Kauf noch darf und was schon festgehalten ist. Eigene, leichte Datei, weil auch der Browser sie lädt (Leihe, Postfach);
 * `angebot-vorgang.ts` zieht den Kaufweg samt Datenbank mit.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { vorabHandgeldReserviert } from "@/lib/finance/transfer-geld-vorab";
import { abloeseGrenze, kaufRahmen } from "@/lib/finance/vorstand-budgetfreigabe";
import { kaufOptionReserviert } from "@/lib/leihe/leihe-gehalt";
import { angebotReserviert } from "@/lib/market/angebot-lesen";
import { standMitFestenVerkaeufen } from "@/lib/market/feste-verkaeufe";
import { isTransferBuyPhaseOpen } from "@/lib/market/transfer-window-policy";
import { vorvertragHandgeldReserviert } from "@/lib/market/vorvertrag-lesen";

/** Eine Gebots-Obergrenze gegen Tippfehler: ueber dem Vielfachen des Marktwerts wird nicht geboten. */
export const ANGEBOT_MAX_VIELFACHES_MW = 4;

/**
 * Gibt der Vorstand die Abloese frei? Dieselbe Rechnung wie die harte Sperre im Kaufweg (`kaufRahmen`, Kaeufe bis zum Pflichtkader nie gesperrt):
 * ein Angebot, das beim Wechsel am Vorstand scheitern muesste, wird gar nicht erst angenommen (Probe 20.12.: sonst scheiterten fast alle im Fenster).
 */
export function vorstandGibtAbloeseFrei(gameState: GameState, teamId: string, betrag: number): boolean {
  const rahmen = kaufRahmen(gameState, teamId);
  if (!rahmen.gedeckelt) return true;
  const kader = gameState.rosters.filter((eintrag) => eintrag.teamId === teamId).length;
  if (kader < rahmen.pflichtKader) return true;
  return betrag <= abloeseGrenze(rahmen, kader, betrag > 0) + 1e-9;
}

/** Kasse, die fuer Kauf-Vormerkungen UND Angebote schon festgehalten ist (ohne Rundungsabweichung zu `kaufReserviert`). */
export function kaufReserviertGesamt(gameState: GameState, teamId: string): number {
  const vormerkungen = (gameState.seasonState.kaufVormerkungen ?? [])
    .filter((eintrag) => eintrag.teamId === teamId)
    .reduce((summe, eintrag) => summe + Math.max(0, eintrag.reserviert ?? 0), 0);
  return vormerkungen + angebotReserviert(gameState, teamId) + vorvertragHandgeldReserviert(gameState, teamId) + vorabHandgeldReserviert(gameState, teamId) + kaufOptionReserviert(gameState.rosters, teamId);
}

/** FESTE VERKÄUFE (22.12.): bei geschlossenem Fenster zählt beim Bieten mit, was sicher verkauft wird. Nur zum Prüfen, nie speichern. */
export function rechenStandFuerKauf(gameState: GameState, teamId: string): GameState {
  return isTransferBuyPhaseOpen(gameState) ? gameState : standMitFestenVerkaeufen(gameState, teamId).gameState;
}

/** So viel darf dieses Team für ein Gebot noch aus der Kasse nehmen (dieselbe Rechnung wie beim Anlegen; das eigene laufende Gebot zählt zurück). */
export function kasseFreiFuerKauf(gameState: GameState, teamId: string, eigeneReservierung = 0): number {
  const cash = rechenStandFuerKauf(gameState, teamId).teams.find((team) => team.teamId === teamId)?.cash ?? 0;
  return Math.round((cash - kaufReserviertGesamt(gameState, teamId) + eigeneReservierung) * 100) / 100;
}
