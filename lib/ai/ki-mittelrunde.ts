/**
 * DIE EINKAUFSRUNDE ZUR SAISONMITTE UEBERLEBT EINEN NEUSTART (23.12.).
 *
 * Die KI-Seite des Fensters zur Saisonmitte laeuft minutenlang losgeloest im Hintergrund. Startete der Server in dieser Zeit neu (z. B. beim
 * Einspielen einer neuen Fassung), gingen die restlichen Kaeufe verloren und niemand holte sie nach. Jetzt steht die Runde im Spielstand
 * (`seasonState.kiMittelRunde`): „offen“ wird im selben Schreibvorgang wie der Spieltagswechsel gesetzt, „fertig“ am Ende der Runde.
 *
 * Solange sie offen ist, wird der naechste Spieltag nicht gewertet (sonst schloesse das Fenster ueber einem halben Stand), und der Server holt
 * sie nach dem Neustart bzw. beim naechsten Versuch zu spielen nach. Fertige Abschnitte laufen dabei nicht noch einmal.
 *
 * Spielstaende ohne diese Marke bleiben, wie sie sind. Bewusst ohne schwere Abhaengigkeiten (Spieltagsabschluss und Routen laden die Datei).
 */
import type { GameState, KiMittelRunde, KiMittelRundenPhase } from "@/lib/data/olyDataTypes";
import { istMittelFensterOffen } from "@/lib/market/transfer-mitte-fenster";

/** So oft wird eine Runde hoechstens begonnen. Danach gilt sie als aufgegeben: ein Fehler im Lauf darf den Spielstand nicht festsetzen. */
export const MAX_VERSUCHE = 3;

/** Grund-Code, solange die Runde das Weiterspielen sperrt. */
export const KI_MITTELRUNDE_LAEUFT = "ki_mittelrunde_laeuft";

/** Verkaufsquellen der Verkaufsrunde des Fensters (`fenster_verkauf`), siehe `ai-transfer-window-session-service`. */
const VERKAUFSRUNDEN_QUELLEN = new Set(["ai_organic_squad_sell", "ai_organic_squad_upgrade_sell"]);

/** Die Marke dieser Saison, sonst null. */
export function mittelRunde(gameState: GameState): KiMittelRunde | null {
  const marke = gameState.seasonState.kiMittelRunde;
  return marke && marke.seasonId === gameState.season.id ? marke : null;
}

/** Ist die Runde angefangen bzw. faellig, aber nicht fertig, und steht das Fenster noch offen? */
export function mittelRundeOffen(gameState: GameState): boolean {
  return mittelRunde(gameState)?.status === "offen" && istMittelFensterOffen(gameState);
}

export function mitMittelRunde(gameState: GameState, marke: KiMittelRunde): GameState {
  return { ...gameState, seasonState: { ...gameState.seasonState, kiMittelRunde: { ...marke, stand: (marke.stand ?? 0) + 1 } } };
}

/** Hat die Runde seit dem Laden dieses Browser-Stands etwas gebucht? Nur der Server schreibt die Marke. */
export function istHinterKiRunde(vomBrowser: { seasonState?: GameState["seasonState"] }, vomServer: GameState): boolean {
  const marke = mittelRunde(vomServer);
  if (!marke) return false;
  const gesehen = vomBrowser.seasonState?.kiMittelRunde;
  return gesehen?.seasonId !== marke.seasonId || (gesehen.stand ?? 0) !== (marke.stand ?? 0);
}

/** Zwischenstand einer gebuchten Stufe: nur den Zaehler weiterdrehen. */
export function mitNaechstemStand(gameState: GameState): GameState {
  const marke = mittelRunde(gameState);
  return marke ? mitMittelRunde(gameState, marke) : gameState;
}

/** „23 von 38 Klubs“: nur Anzeige, deshalb im Prozess statt im Spielstand (kein Schreibvorgang je Klub, nach einem Neustart ohnehin neu). */
export type KiMittelRundenFortschritt = { schritt: "planen" | "verkaufen" | "kaufen" | "nachkaufen" | "abschluss"; erledigt: number; gesamt: number };

const prozess = globalThis as typeof globalThis & { __olyKiFortschritt?: Map<string, KiMittelRundenFortschritt> };

/** Im Nebenprozess (`scripts/mittelrunde-lauf.ts`): reicht den Fortschritt an den Server weiter. */
let melder: ((fortschritt: KiMittelRundenFortschritt) => void) | null = null;
export function setzeFortschrittsMelder(neu: typeof melder) {
  melder = neu;
}

export function merkeFortschritt(saveId: string, fortschritt: KiMittelRundenFortschritt | null) {
  if (fortschritt) melder?.(fortschritt);
  const karte = (prozess.__olyKiFortschritt ??= new Map());
  if (fortschritt) karte.set(saveId, fortschritt);
  else karte.delete(saveId);
}

export function leseFortschritt(saveId: string): KiMittelRundenFortschritt | null {
  return prozess.__olyKiFortschritt?.get(saveId) ?? null;
}

/** Beim Spieltagsabschluss: oeffnet sich das Fenster zur Saisonmitte, steht die Runde ab jetzt als „offen“ im Spielstand. */
export function merkeMittelRundeOffen(gameState: GameState, jetzt: string = new Date().toISOString()): GameState {
  if (!istMittelFensterOffen(gameState) || mittelRunde(gameState)) return gameState;
  if (gameState.seasonState.aiPreseasonAutomationRuns?.[`${gameState.season.id}@mitte`]) return gameState;
  return mitMittelRunde(gameState, {
    seasonId: gameState.season.id,
    status: "offen",
    seit: jetzt,
    versuche: 0,
    fertigePhasen: [],
    kaeufe: 0,
    verkaeufe: 0,
  });
}

/** Haelt einen fertigen Abschnitt samt seiner Transferzahlen fest. */
export function mitFertigerPhase(
  gameState: GameState,
  phase: KiMittelRundenPhase,
  zahlen: { kaeufe?: number; verkaeufe?: number } = {},
): GameState {
  const marke = mittelRunde(gameState);
  if (!marke || marke.status !== "offen") return gameState;
  return mitMittelRunde(gameState, {
    ...marke,
    fertigePhasen: marke.fertigePhasen.includes(phase) ? marke.fertigePhasen : [...marke.fertigePhasen, phase],
    kaeufe: marke.kaeufe + (zahlen.kaeufe ?? 0),
    verkaeufe: marke.verkaeufe + (zahlen.verkaeufe ?? 0),
  });
}

export function mitFertigerRunde(gameState: GameState, aufgegeben = false): GameState {
  const marke = mittelRunde(gameState);
  if (!marke || marke.status === "fertig") return gameState;
  return mitMittelRunde(gameState, { ...marke, status: "fertig", ...(aufgegeben ? { aufgegeben: true } : {}) });
}

/**
 * Teams, die in einem abgebrochenen Anlauf dieser Runde schon verkauft haben: sie verkaufen beim Nachholen nicht ein zweites Mal
 * (die Obergrenze je Team zaehlt nur innerhalb einer Sitzung).
 */
export function teamsMitVerkaufInDieserRunde(gameState: GameState): Set<string> {
  const marke = mittelRunde(gameState);
  const teams = new Set<string>();
  if (!marke) return teams;
  for (const eintrag of gameState.transferHistory) {
    if (
      eintrag.seasonId === marke.seasonId &&
      eintrag.transferType === "sell" &&
      eintrag.fromTeamId &&
      VERKAUFSRUNDEN_QUELLEN.has(eintrag.source ?? "") &&
      eintrag.happenedAt >= marke.seit
    ) {
      teams.add(eintrag.fromTeamId);
    }
  }
  return teams;
}
