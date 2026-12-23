/**
 * WAS NACH DEM SAISONABSCHLUSS PASSIERT, ZÄHLT NICHT MEHR ZUR ABGELAUFENEN SAISON (23.12.).
 *
 * Das Transferfenster zum Saisonwechsel bucht seine Wechsel noch unter der alten Saison-Id. Das Archiv (samt
 * Auszeichnungen) ist zu diesem Zeitpunkt schon eingefroren; die Anzeige des Rückblicks rechnet dagegen neu und muss
 * dieselbe Grenze ziehen, sonst wechselt „Bester Transfer“ nach dem Fenster den Sieger.
 *
 * Die Grenze ist der Zeitpunkt der Archivierung: auf dem Server aus dem Schnappschuss, im Browser aus der
 * mitgelieferten Kurzfassung `foundationSeasonHistory` (Schnappschüsse kommen dort nicht an).
 */
import type { GameState, TransferHistoryEntry } from "@/lib/data/olyDataTypes";

type Quelle = Pick<GameState, "season" | "seasonState" | "transferHistory">;

function saisonAbschlussZeit(gameState: Quelle): number | null {
  const istDieseSaison = (eintrag: { seasonId: string; status?: string | null }) =>
    eintrag.seasonId === gameState.season.id && eintrag.status === "completed";
  const archiv =
    (gameState.seasonState.seasonSnapshots ?? []).find(istDieseSaison) ??
    (gameState.seasonState.foundationSeasonHistory ?? []).find(istDieseSaison);
  const zeit = Date.parse(archiv?.archivedAt ?? "");
  return Number.isFinite(zeit) ? zeit : null;
}

/** Die Wechsel der laufenden Saison bis zu ihrem Abschluss. Vor dem Abschluss sind das alle. */
export function transfersBisSaisonAbschluss(gameState: Quelle): TransferHistoryEntry[] {
  const abschluss = saisonAbschlussZeit(gameState);
  return (gameState.transferHistory ?? []).filter(
    (eintrag) => eintrag.seasonId === gameState.season.id && !(abschluss != null && Date.parse(eintrag.happenedAt) > abschluss),
  );
}

/** Stand der Spieler am Saisonende bei diesem Team, auch wenn er erst im Saisonwechsel gegangen ist. */
export function warBeiSaisonAbschlussImKader(gameState: Quelle & Pick<GameState, "rosters">, teamId: string, playerId: string): boolean {
  if (gameState.rosters.some((eintrag) => eintrag.teamId === teamId && eintrag.playerId === playerId)) return true;
  const abschluss = saisonAbschlussZeit(gameState);
  if (abschluss == null) return false;
  return (gameState.transferHistory ?? []).some(
    (eintrag) =>
      eintrag.transferType === "sell" &&
      eintrag.fromTeamId === teamId &&
      eintrag.playerId === playerId &&
      Date.parse(eintrag.happenedAt) > abschluss,
  );
}
