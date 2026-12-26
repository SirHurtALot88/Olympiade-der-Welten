/**
 * FORMWOCHE (26.12., Spur Menschen M9a, Teil „form“): höchstens zwei Spieler je Team und Spieltag. Die Formwoche bringt
 * Form (lib/morale/form-lenken.ts) und kostet an diesem Spieltag die Hälfte des Trainingszuwachses
 * (`berechneSpieltagsZuwachs`). Gespeichert in `seasonState.formwochen`, nur die laufende Saison.
 *
 * Mensch: `setzeFormwoche` über `POST /api/training/formwoche` (ganze Auswahl des Teams für den offenen Spieltag).
 * KI-Klubs und delegiertes Training: `kiFormwochenSetzen` nach dem Spieltag für den nächsten, dieselben Regeln; was der
 * Mensch danach selbst setzt, ersetzt die Wahl der KI.
 */
import type { FormwocheEintrag, GameState } from "@/lib/data/olyDataTypes";
import { getPlayerAvailabilityView } from "@/lib/fatigue/fatigue-injury-service";
import { isBereichDelegiert } from "@/lib/foundation/team-delegation";
import { getTeamControlSettings } from "@/lib/foundation/team-control-settings";
import { menschenTeilAktiv } from "@/lib/resolve/menschen-regel";

export const FORMWOCHE_MAX_JE_TEAM = 2;
/** Anteil des Trainingszuwachses, der in einer Formwoche übrig bleibt. */
export const FORMWOCHE_TRAININGS_FAKTOR = 0.5;
/** Die KI setzt eine Formwoche erst bei einem Tief: Form höchstens so hoch (am Abbild vom 26.12. etwa jeder zwanzigste, so bleibt der Trainingsverlust der Liga klein). */
export const FORMWOCHE_KI_BIS_FORM = 30;

/** So viele Spieltage ohne Formwoche, und sie wirkt beim selben Spieler wieder voll. */
export const FORMWOCHE_ERHOLUNG_SPIELTAGE = 3;

/**
 * GEWÖHNUNG (26.12.): dieselbe Stufung wie bei den Ereignis-Briefen (`gewoehnungsFaktor`). Jede Formwoche desselben Spielers,
 * zwischen denen weniger als `FORMWOCHE_ERHOLUNG_SPIELTAGE` Spieltage Pause liegen, zählt als Wiederholung: die zweite wirkt
 * halb, ab der dritten ein Viertel. Nur die Form nutzt sich ab, der Preis im Training bleibt.
 */
export function formwocheFaktor(gameState: GameState, playerId: string, matchdayId: string): number {
  const seasonId = gameState.season.id;
  const nummer = (id: string) => gameState.season.matchdayIds?.indexOf(id) ?? -1;
  const jetzt = nummer(matchdayId);
  if (jetzt < 0) return 1;
  const frueher = (gameState.seasonState.formwochen ?? [])
    .filter((e) => e.seasonId === seasonId && e.playerId === playerId)
    .map((e) => nummer(e.matchdayId))
    .filter((i) => i >= 0 && i < jetzt)
    .sort((a, b) => b - a);
  let wiederholungen = 0;
  let zuletzt = jetzt;
  for (const i of frueher) {
    if (zuletzt - i > FORMWOCHE_ERHOLUNG_SPIELTAGE) break;
    wiederholungen += 1;
    zuletzt = i;
  }
  return wiederholungen === 0 ? 1 : wiederholungen === 1 ? 0.5 : 0.25;
}

/** Ist für diesen Spieler an diesem Spieltag eine Formwoche angesetzt (und gilt die Regel)? */
export function formwocheAngesetzt(
  gameState: GameState,
  input: { playerId: string; teamId: string | null | undefined; matchdayId: string | null | undefined },
): boolean {
  const { playerId, teamId, matchdayId } = input;
  if (!teamId || !matchdayId || !menschenTeilAktiv(gameState, "form", matchdayId)) return false;
  const seasonId = gameState.season.id;
  return (gameState.seasonState.formwochen ?? []).some(
    (e) => e.seasonId === seasonId && e.matchdayId === matchdayId && e.teamId === teamId && e.playerId === playerId,
  );
}

/** Verletzt an diesem Spieltag (dieselbe Sicht wie der Trainingsausfall, `bestimmeAusfallSpielerFuerSpieltag`). */
export function formwocheVerletzte(gameState: GameState, matchdayId: string): Set<string> {
  const ausfall = new Set<string>();
  for (const e of gameState.seasonState.playerAvailabilityState ?? []) {
    if (e.injuryStatus !== "injured") continue;
    if (getPlayerAvailabilityView(gameState, e.playerId, e.teamId, matchdayId, { matchdayBookkeeping: true }).isUnavailable) ausfall.add(e.playerId);
  }
  return ausfall;
}

/** Die Auswahl eines Teams für einen Spieltag. */
export function formwochenVon(gameState: GameState, teamId: string, matchdayId: string): string[] {
  const seasonId = gameState.season.id;
  return (gameState.seasonState.formwochen ?? [])
    .filter((e) => e.seasonId === seasonId && e.matchdayId === matchdayId && e.teamId === teamId)
    .map((e) => e.playerId);
}

export type FormwocheFehler =
  | "regel_aus"
  | "kein_offener_spieltag"
  | "zu_viele"
  | "nicht_im_kader"
  | "verletzt";

/** Der Spieltag, für den man jetzt noch setzen kann: offen und noch nicht (auch nicht halb) gewertet. */
export function offenerFormwochenSpieltag(gameState: GameState): string | null {
  const matchdayId = gameState.matchdayState?.matchdayId;
  if (!matchdayId || gameState.matchdayState.status === "resolved") return null;
  if (gameState.gamePhase === "season_completed" || gameState.gamePhase === "season_review") return null;
  const seasonId = gameState.season.id;
  const gewertet = (gameState.seasonState.matchdayResults ?? []).some((e) => e.seasonId === seasonId && e.matchdayId === matchdayId);
  return gewertet ? null : matchdayId;
}

function ersetze(gameState: GameState, teamId: string, matchdayId: string, playerIds: readonly string[]): GameState {
  const seasonId = gameState.season.id;
  const rest = (gameState.seasonState.formwochen ?? []).filter(
    (e) => e.seasonId === seasonId && !(e.matchdayId === matchdayId && e.teamId === teamId),
  );
  const neu: FormwocheEintrag[] = playerIds.map((playerId) => ({ seasonId, matchdayId, teamId, playerId }));
  return { ...gameState, seasonState: { ...gameState.seasonState, formwochen: [...rest, ...neu] } };
}

/** Schreibt die Auswahl eines Teams (0 bis 2 Spieler) für den offenen Spieltag. Rein; die Rechte prüft der Aufrufer. */
export function setzeFormwoche(
  gameState: GameState,
  input: { teamId: string; playerIds: readonly string[] },
): { ok: true; gameState: GameState; matchdayId: string } | { ok: false; fehler: FormwocheFehler } {
  const matchdayId = offenerFormwochenSpieltag(gameState);
  if (!matchdayId) return { ok: false, fehler: "kein_offener_spieltag" };
  if (!menschenTeilAktiv(gameState, "form", matchdayId)) return { ok: false, fehler: "regel_aus" };
  const playerIds = [...new Set(input.playerIds)];
  if (playerIds.length > FORMWOCHE_MAX_JE_TEAM) return { ok: false, fehler: "zu_viele" };
  const kader = new Set(gameState.rosters.filter((r) => r.teamId === input.teamId).map((r) => r.playerId));
  if (playerIds.some((id) => !kader.has(id))) return { ok: false, fehler: "nicht_im_kader" };
  const ausfall = formwocheVerletzte(gameState, matchdayId);
  if (playerIds.some((id) => ausfall.has(id))) return { ok: false, fehler: "verletzt" };
  return { ok: true, matchdayId, gameState: ersetze(gameState, input.teamId, matchdayId, playerIds) };
}

/** Entscheidet hier die KI? Alle KI- und passiven Klubs, dazu Menschen-Teams mit delegiertem Training. */
function kiEntscheidet(gameState: GameState, teamId: string): boolean {
  const settings = getTeamControlSettings(gameState, teamId);
  return settings?.controlMode !== "manual" || isBereichDelegiert(settings, "training");
}

/**
 * KI-Wahl für den offenen Spieltag: die tiefsten gesunden Spieler mit Form im Tief, höchstens zwei je Team. Wer noch an
 * eine Formwoche gewöhnt ist, bleibt außen vor (voller Preis für halbe Wirkung).
 */
export function kiFormwochenSetzen(gameState: GameState): GameState {
  const matchdayId = offenerFormwochenSpieltag(gameState);
  if (!matchdayId || !menschenTeilAktiv(gameState, "form", matchdayId)) return gameState;
  const seasonId = gameState.season.id;
  const form = new Map((gameState.playerFormState ?? []).filter((z) => z.lastSeasonId === seasonId).map((z) => [z.playerId, z.form]));
  const ausfall = formwocheVerletzte(gameState, matchdayId);
  const jeTeam = new Map<string, Array<{ playerId: string; form: number }>>();
  for (const roster of gameState.rosters) {
    const wert = form.get(roster.playerId);
    if (wert == null || wert > FORMWOCHE_KI_BIS_FORM || ausfall.has(roster.playerId)) continue;
    if (formwocheFaktor(gameState, roster.playerId, matchdayId) < 1) continue;
    const liste = jeTeam.get(roster.teamId) ?? [];
    liste.push({ playerId: roster.playerId, form: wert });
    jeTeam.set(roster.teamId, liste);
  }
  let stand = gameState;
  for (const [teamId, liste] of jeTeam) {
    if (!kiEntscheidet(gameState, teamId) || formwochenVon(gameState, teamId, matchdayId).length) continue;
    liste.sort((a, b) => a.form - b.form || a.playerId.localeCompare(b.playerId));
    stand = ersetze(stand, teamId, matchdayId, liste.slice(0, FORMWOCHE_MAX_JE_TEAM).map((z) => z.playerId));
  }
  return stand;
}
