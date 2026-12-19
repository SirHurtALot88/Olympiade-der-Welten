/**
 * FUNDAMENT DES LIGA-SPLITS — PR 1 aus docs/design/liga-split-plan.md, Abschnitt 9, AKTIVIERT IN PR
 * 2+3+6 (Fixture-Generator, liga-lokales Scoring, Aktivierung fuer NEUE Spiele).
 *
 * `isLeagueSplitActive` gab in PR 1 bewusst IMMER `false` zurueck (kein Produktionscode setzte
 * `seasonState.leagueByTeamId`). Seit PR 6 setzt `buildNewGameStateFromBaseline`
 * (lib/game/new-game-setup-service.ts) dieses Feld fuer JEDES neu angelegte Spiel — der Schalter hier
 * liest ab jetzt genau das: Feld gesetzt und nicht leer → Split aktiv. Bestehende/laufende Saves ohne
 * das Feld bleiben unveraendert im Legacy-32er-Modus (Migration bestehender Saves ist explizit NICHT
 * Teil dieser PRs, siehe Plan-Abschnitt 8 / PR 8).
 *
 * `buildInitialLeagueAssignment` ist die einzige Funktion hier, die schon "richtig" sein muss: sie
 * bildet Plan-Abschnitt 0, Fund 1 nach (Budget-Startraenge 1..16 → Liga 1, 17..32 → Liga 2, sortiert
 * wie `buildStartRankByTeamId` in lib/game/new-game-setup-service.ts) — dieselbe Sortierung liefert
 * dort auch den liga-lokalen Rang 1..16 rein arithmetisch aus dem globalen Budget-Startrang 1..32
 * (Liga 1: unveraendert, Liga 2: Rang minus LEAGUE_SIZE), ohne ein zweites Mal zu sortieren.
 */
import type { GameState, Team } from "@/lib/data/olyDataTypes";
import { liga40Zuordnung } from "@/lib/season/liga-format";

/**
 * Groesse EINER Liga nach dem Split. Der Rangraum, in dem Sponsor/Scoring/Standings kuenftig laufen.
 *
 * MUSS EIN VIELFACHES VON 4 SEIN (Chris' Entscheidung, mini-dm-spielplan-verankerung, 14.09.):
 * Mini-DMs 4-Team-Pods (`lib/season/mini-dm-pod-schedule.ts`) zerlegen genau diese Zahl restlos in
 * Vierergruppen -- 16 ist bereits ein Vielfaches von 4 (vier saubere Pods je Liga), keine
 * Rest-/Bye-Behandlung noetig. Diese Konstante ist heute fest verdrahtet, nicht user-konfigurierbar
 * (keine Liga-/Team-Groessen-UI im Repo, s. `TEAM_COUNT_TOTAL` unten und
 * `lib/game/league-setup-draft-service.ts`, das ebenfalls fest von 32 Teams ausgeht) -- diese
 * Invariante ist damit bereits erfuellt, nicht bloss angestrebt. `tests/mini-dm-pod-schedule.test.ts`
 * baut auf genau dieser Zahl auf; wer sie je aendert, muss `mini-dm-pod-schedule.ts` erneut pruefen.
 */
export const LEAGUE_SIZE = 16;
// LIGA-FORMAT 40 (18.12., lib/season/liga-format.ts): `LEAGUE_SIZE` und `TEAM_COUNT_TOTAL` sind die Werte des BISHERIGEN Spiels (2 x 16) und
// Rueckfall, wenn kein Spielstand zur Hand ist. Wer einen Spielstand hat, fragt `ligaGroesseFuer(gameState)` bzw. `teamAnzahlFuer(gameState)`:
// ein neues Spiel mit 40 Teams hat 2 x 20, ein laufendes 32er-Spiel bleibt bei 2 x 16.

/**
 * Teams IM SAVE insgesamt — bleibt 32, Split oder nicht (Plan-Abschnitt 0, Fund 7).
 *
 * Ebenfalls ein Vielfaches von 4 (Mini-DM-Pods im Legacy-32er-Modus ohne Liga-Split, s.
 * `mini-dm-pod-schedule.ts`s Ein-Pool-Fallback) — derselbe Grund wie bei `LEAGUE_SIZE` oben.
 */
export const TEAM_COUNT_TOTAL = 32;

/** Anzahl Auf-/Absteiger je Saisonuebergang (Plan-Abschnitt 1). */
export const RELEGATION_COUNT = 3;

export type LeagueTier = "liga1" | "liga2";

/**
 * DER EINE SCHALTER Legacy-32 vs. 2×16 (Plan-Abschnitt 2.1, 8).
 *
 * Aktiv, sobald `seasonState.leagueByTeamId` gesetzt UND nicht leer ist — das ist seit PR 6 fuer
 * jedes NEU angelegte Spiel der Fall (`buildNewGameStateFromBaseline` in
 * lib/game/new-game-setup-service.ts). Ein fehlendes oder leeres Feld heisst weiterhin Legacy-32er-
 * Modus: jeder bestehende/laufende Save vor dieser PR hat das Feld nie gesetzt bekommen (Migration
 * bestehender Saves ist bewusst NICHT Teil dieser PRs, Plan-Abschnitt 8 / PR 8), bleibt also
 * unveraendert im 32er-Rangraum, bit-identisch zum Verhalten vor PR 1.
 */
export function isLeagueSplitActive(gameState: GameState): boolean {
  const byTeamId = gameState.seasonState.leagueByTeamId;
  return Object.keys(byTeamId ?? {}).length > 0;
}

/** Teams IM SPIELSTAND insgesamt (32 im bisherigen Spiel, 40 im Liga-Format 40). Ohne Teams der Rueckfall `TEAM_COUNT_TOTAL`. */
export function teamAnzahlFuer(gameState: Pick<GameState, "teams">): number {
  const anzahl = gameState?.teams?.length ?? 0;
  return anzahl > 0 ? anzahl : TEAM_COUNT_TOTAL;
}

/**
 * Eine Liga hat in diesem Spiel nie weniger als `LEAGUE_SIZE` Teams (2 x 16 bisher, 2 x 20 im Liga-Format 40). Zaehlt jemand weniger
 * (Teilmenge, Kurztabelle, Test-Fixture), gilt der Rueckfall `LEAGUE_SIZE` statt der kleinen Zahl.
 */
export function ligaGroesseAusAnzahl(anzahl: number): number {
  return anzahl >= LEAGUE_SIZE ? anzahl : LEAGUE_SIZE;
}

/**
 * Groesse EINER Liga in DIESEM Spielstand. Mit Liga-Split die Zahl der Liga-1-Teams (die Ligen sind gleich gross); ohne Split die Haelfte der Teams
 * (die Legacy-Tabelle ist ein Rangraum, `rangraumFuer`). Ohne Spielstand-Daten der Rueckfall `LEAGUE_SIZE`.
 */
export function ligaGroesseFuer(gameState: Pick<GameState, "teams" | "seasonState">): number {
  const byTeamId = gameState?.seasonState?.leagueByTeamId;
  if (byTeamId) {
    const liga1 = Object.values(byTeamId).filter((tier) => tier === "liga1").length;
    if (liga1 > 0) return ligaGroesseAusAnzahl(liga1);
  }
  const anzahl = gameState?.teams?.length ?? 0;
  return ligaGroesseAusAnzahl(anzahl >= 2 ? Math.floor(anzahl / 2) : 0);
}

/** Ligagroesse fuer eine Teamzahl ohne Spielstand (zwei gleich grosse Ligen). */
export function ligaGroesseFuerTeamAnzahl(teamAnzahl: number): number {
  return ligaGroesseAusAnzahl(teamAnzahl >= 2 ? Math.floor(teamAnzahl / 2) : 0);
}

/** Der Rangraum, in dem Tabellen und Raenge laufen: die Liga mit Split, sonst alle Teams. */
export function rangraumFuer(gameState: Pick<GameState, "teams" | "seasonState">): number {
  return isLeagueSplitActive(gameState as GameState) ? ligaGroesseFuer(gameState) : teamAnzahlFuer(gameState);
}

/**
 * Liga-Zugehoerigkeit eines Teams in DIESEM Spielstand — `null`, wenn keine Zuordnung existiert
 * (heute immer, siehe `isLeagueSplitActive`).
 */
export function getLeagueOf(gameState: GameState, teamId: string): LeagueTier | null {
  return gameState.seasonState.leagueByTeamId?.[teamId] ?? null;
}

/**
 * Alle Team-IDs einer Liga in DIESEM Spielstand. Leer, solange `leagueByTeamId` fehlt (heute immer).
 */
export function getLeagueTeamIds(gameState: GameState, tier: LeagueTier): string[] {
  const byTeamId = gameState.seasonState.leagueByTeamId;
  if (!byTeamId) return [];
  return Object.keys(byTeamId).filter((teamId) => byTeamId[teamId] === tier);
}

/**
 * DIE START-ZUORDNUNG (Plan-Abschnitt 0, Fund 1): Budget-Startrang 1..LEAGUE_SIZE → Liga 1, Rest →
 * Liga 2. Dieselbe Sortierung wie `buildStartRankByTeamId` in new-game-setup-service.ts (Budget
 * absteigend, Team-ID als deterministischer Tie-Breaker) — sonst koennte dieselbe Teamliste hier und
 * dort unterschiedliche Raenge ergeben.
 *
 * Rein funktional, kein GameState-Zugriff: wird von keinem bestehenden Code aufgerufen (siehe
 * Datei-Kommentar), nur getestet.
 */
export function buildInitialLeagueAssignment(teams: readonly Team[]): Record<string, LeagueTier> {
  // LIGA-FORMAT 40: genau die 40 Teams der Tabelle -> feste Zuordnung aus der Tabelle (nicht nach Budget-Rang).
  const fest = liga40Zuordnung(teams.map((team) => team.teamId));
  if (fest) return fest;
  const ligaGroesse = ligaGroesseFuerTeamAnzahl(teams.length);
  const sorted = [...teams].sort(
    (a, b) => (b.budget ?? 0) - (a.budget ?? 0) || a.teamId.localeCompare(b.teamId),
  );
  const assignment: Record<string, LeagueTier> = {};
  sorted.forEach((team, index) => {
    assignment[team.teamId] = index < ligaGroesse ? "liga1" : "liga2";
  });
  return assignment;
}

/**
 * VALIDIERT EINE (OPTIONALE) BENUTZERDEFINIERTE LIGA-ZUORDNUNG — Chris' Erweiterung vom 31.10.: der
 * Anlege-Assistent soll Liga 1/2 nicht mehr nur automatisch nach Budget zuteilen, sondern die
 * Zuteilung im Wizard anzeigen und Team-fuer-Team umstellbar machen, BEVOR das Spiel angelegt wird.
 *
 * Reine Form-Pruefung, kein Zugriff auf GameState: jedes der uebergebenen Teams muss GENAU EINER
 * Liga zugeordnet sein (keine fehlenden, keine fremden Team-IDs), und jede Liga muss exakt
 * LEAGUE_SIZE Teams haben -- dieselbe Invariante, die `buildInitialLeagueAssignment` automatisch
 * erfuellt. Faellt diese Pruefung durch (z.B. ein unvollstaendiger/manipulierter Aufruf ausserhalb
 * der UI), bleibt die automatische Zuteilung der sichere Fallback -- s. `buildNewGameStateFromBaseline`.
 */
export function isValidLeagueAssignment(
  teams: readonly Team[],
  assignment: Record<string, LeagueTier> | null | undefined,
): boolean {
  if (!assignment) return false;
  const teamIds = teams.map((team) => team.teamId);
  if (teamIds.length === 0) return false;
  let liga1 = 0;
  let liga2 = 0;
  for (const teamId of teamIds) {
    const tier = assignment[teamId];
    if (tier !== "liga1" && tier !== "liga2") return false;
    if (tier === "liga1") liga1 += 1;
    else liga2 += 1;
  }
  if (Object.keys(assignment).length !== teamIds.length) return false;
  const ligaGroesse = ligaGroesseFuerTeamAnzahl(teamIds.length);
  return liga1 === ligaGroesse && liga2 === ligaGroesse;
}
