/**
 * KLEINES SPEICHERN (28.12.; auch eine Runde am Spieler-Tisch ohne Unterschrift, `seasonState.spielerTisch`): Eine Gelesen-Marke im Postfach oder ein Stern auf der Merkliste schrieb bisher den ganzen Spielstand
 * (gemessen rund 0,65 s, auf dem Server mehr). Ändert sich NUR `seasonState.inboxGelesen` und/oder `merkliste`, werden allein diese
 * Felder in der `game_metadata`-Zeile ersetzt, zusammen mit der Speicher-Nummer, in EINER Transaktion (`schreibeKleineAenderung`).
 * Kein verzögertes Schreiben: wenn der Aufruf zurückkommt, steht es in der Datenbank.
 *
 * Alles andere, und jeder Zweifel, geht den bisherigen Weg `saveSingleplayerState`. Rückweg: `OLY_KLEINES_SPEICHERN=aus`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { pruefeStandNachAusleihe } from "@/lib/pc-abgleich/ausleihe";
import { gesammelterStand } from "@/lib/persistence/gesammelt-speichern";
import { assertKeinVeralteterKoopSchreibvorgang } from "@/lib/persistence/koop-schreibkonflikt";
import { schreibeKleineAenderung } from "@/lib/persistence/save-repository";
import { getDatabase } from "@/lib/persistence/sqlite";
import type { PersistedSaveGame, PersistenceService } from "@/lib/persistence/types";

export function kleinesSpeichernAn(env: Record<string, string | undefined> = process.env): boolean {
  return env.OLY_KLEINES_SPEICHERN?.trim().toLowerCase() !== "aus";
}

type Zeile = Record<string, unknown>;

/** Alle Schlüssel, die nicht dasselbe Objekt sind. */
function geaenderteSchluessel(vorher: object, nachher: object): string[] {
  const a = vorher as Zeile;
  const b = nachher as Zeile;
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((schluessel) => a[schluessel] !== b[schluessel]);
}

/** Unterscheidet sich `nachher` von `vorher` NUR in Gelesen-Marken, Tisch-Runden und Merkliste? Verglichen werden Objekte, nicht Inhalte: im Zweifel nein. */
export function istKleineAenderung(vorher: GameState, nachher: GameState): boolean {
  return geaenderteSchluessel(vorher, nachher).every(
    (schluessel) =>
      schluessel === "merkliste" ||
      (schluessel === "seasonState" && geaenderteSchluessel(vorher.seasonState, nachher.seasonState).every((feld) => feld === "inboxGelesen" || feld === "spielerTisch")),
  );
}

export function speichereKleineAenderung(persistence: PersistenceService, saveId: string, gameState: GameState): PersistedSaveGame {
  if (kleinesSpeichernAn() && !gesammelterStand(saveId)) {
    const vorhanden = persistence.getSaveById(saveId);
    if (vorhanden && istKleineAenderung(vorhanden.gameState, gameState)) {
      assertKeinVeralteterKoopSchreibvorgang({ saveId, geleseneVersion: gameState.saveVersion, gespeicherteVersion: vorhanden.gameState.saveVersion });
      pruefeStandNachAusleihe(getDatabase(), saveId, gameState.saveVersion, vorhanden.gameState.saveVersion);
      const geschrieben = schreibeKleineAenderung(vorhanden, gameState);
      if (geschrieben) return geschrieben;
    }
  }
  return persistence.saveSingleplayerState(saveId, gameState);
}
