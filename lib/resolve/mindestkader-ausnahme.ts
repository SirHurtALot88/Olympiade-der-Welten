/**
 * REGEL MINDESTKADER_AUSNAHME (22.12.; Chris: „Kader fuellen hat Vorrang“, Doku `docs/regeln/mindestkader-ausnahme.md`).
 *
 * Anlass (Messlauf 22.12.): Am Start von Saison 2 standen 9 KI-Teams bei 11 Spielern. Der Vorstand sperrt jeden Kauf ueber dem Pflichtkader (11), sobald Gehalt ueber den festen Einnahmen liegt;
 * der Mindestkader (Spitzenbedarf + 2 = 13) kam darum bei Teams ueber dem Gehaltsrahmen nie zustande.
 *
 *   "neu"  Die Pflicht-Ausnahme des Kaufschlosses (heute: bis 11 Spieler nie gesperrt) gilt bis zum Mindestkader (Spitzenbedarf + 2, hoechstens das Kadermaximum), nur fuer VEREINSLOSE bis Marktwert 15
 *          und nur, wenn die Kasse nach der Abloese das Gehalt bis Saisonende traegt, ohne ins Minus zu gehen. Gleiche Regel fuer Mensch und KI (dasselbe Kaufschloss). Kein harter Deckel auf das Gehalt.
 *   "alt"  wie vorher (Ausnahme nur bis zum Pflichtkader)
 *
 * NUR NEUE SPIELE: nur der Weg „neues Spiel“ (`stempleMindestkaderAusnahmeNeuesSpiel`) stempelt `neu`; Laden, Saisonwechsel und Spieltag fuehren den Wert fort und schalten nie von `alt` auf `neu`.
 * Rueckweg `OLY_MINDESTKADER_AUSNAHME=alt` (ab dem naechsten gewerteten Spieltag), Notbremse `alt-sofort`. Abfrage nur `mindestkaderAusnahmeAktivFuer(gameState)`.
 */
import { MINDESTKADER } from "@/lib/resolve/kader-regel";
import { resolveSpitzenbedarf } from "@/lib/ai/ki-schonung-reha-regeln";
import type { GameState } from "@/lib/data/olyDataTypes";
import { resolvePlayerEconomyContract } from "@/lib/foundation/player-economy-contract";
import { getTeamPlayerMax } from "@/lib/foundation/roster-limits";
import { schattenSpielerIds } from "@/lib/schatten/schatten-spielstand";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type MindestkaderAusnahme = "alt" | "neu";

export type MindestkaderAusnahmeWechsel = RegelWechsel<MindestkaderAusnahme>;

/** `ursprung: "neu"` = das Spiel wurde als Mindestkader-Ausnahme-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type MindestkaderAusnahmeStempel = RegelStempel<MindestkaderAusnahme> & { ursprung?: "neu" };

export const MINDESTKADER_AUSNAHME_VORGABE: MindestkaderAusnahme = "neu";

const kern = definiereRegelStempel<MindestkaderAusnahme>({
  feld: "mindestkaderAusnahme",
  envName: "OLY_MINDESTKADER_AUSNAHME",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: MINDESTKADER_AUSNAHME_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const mindestkaderAusnahmeSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { mindestkaderAusnahme?: MindestkaderAusnahmeStempel | null } | null };

function istMindestkaderAusnahmeSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.mindestkaderAusnahme?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Mindestkader-Ausnahme-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): MindestkaderAusnahme {
  return istMindestkaderAusnahmeSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function mindestkaderAusnahmeStempelNachLaden(gameState: Quelle, schalter?: MindestkaderAusnahme): MindestkaderAusnahmeStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<MindestkaderAusnahme> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: MindestkaderAusnahmeStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).mindestkaderAusnahme;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, mindestkaderAusnahme: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.mindestkaderAusnahme`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleMindestkaderAusnahme<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, mindestkaderAusnahmeStempelNachLaden(gameState as Quelle), istMindestkaderAusnahmeSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleMindestkaderAusnahmeNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.mindestkaderAusnahme) && !istMindestkaderAusnahmeSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function mindestkaderAusnahmeFuer(gameState: Quelle, matchdayId?: string | null): MindestkaderAusnahme {
  const stempel = gameState?.seasonState?.mindestkaderAusnahme;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_MINDESTKADER_AUSNAHME=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function mindestkaderAusnahmeNotbremse(): boolean {
  const roh = (process.env["OLY_MINDESTKADER_AUSNAHME"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt die Mindestkader-Ausnahme? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function mindestkaderAusnahmeAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || mindestkaderAusnahmeNotbremse()) return false;
  return mindestkaderAusnahmeFuer(gameState, matchdayId) === "neu";
}

/** Marktwert-Grenze (C) der Vereinslosen, fuer die die Ausnahme gilt (dieselbe Zahl wie die Reparatur-Obergrenze der Vorsaison, `PRESEASON_REPAIR_MARKET_VALUE_CAP`). */
export const MINDESTKADER_AUSNAHME_MW_MAX = 15;

/** Ersatzspieler ueber dem Spitzenbedarf (dieselbe Zahl wie `KI_MINDESTKADER_ERSATZ`). */
const ERSATZ_UEBER_SPITZENBEDARF = 2;

/** Mindestkader eines Teams: Spitzenbedarf + 2, hoechstens das Kadermaximum (dieselbe Rechnung wie `resolveMindestkaderZiel`, hier ohne Persistenz). */
export function mindestkaderZielFuer(gameState: GameState, teamId: string): number {
  const team = gameState.teams.find((entry) => entry.teamId === teamId);
  const identity = gameState.teamIdentities.find((entry) => entry.teamId === teamId);
  return Math.min(resolveSpitzenbedarf(gameState) + ERSATZ_UEBER_SPITZENBEDARF, getTeamPlayerMax(team, identity));
}

/**
 * Greift die Ausnahme fuer DIESEN Kauf? Alle Bedingungen zusammen: Regel aktiv (Stempel), der Kader liegt unter dem Mindestkader, der Spieler ist vereinslos (Aufrufer) mit Marktwert bis 15,
 * und die Kasse traegt nach der Abloese (inklusive Handgeld) das Gehalt bis Saisonende (hier das ganze Jahresgehalt, vorsichtig), ohne ins Minus zu gehen. Mensch und KI gleich.
 */
export function mindestkaderAusnahmeGilt(
  gameState: GameState,
  teamId: string,
  input: { fee: number; salary: number; rosterBefore: number; vereinslosMarktwert?: number | null },
): boolean {
  if (input.vereinslosMarktwert == null || !(input.vereinslosMarktwert <= MINDESTKADER_AUSNAHME_MW_MAX)) return false;
  if (!mindestkaderAusnahmeAktivFuer(gameState)) return false;
  if (!(input.rosterBefore < mindestkaderZielFuer(gameState, teamId))) return false;
  const kasse = gameState.teams.find((entry) => entry.teamId === teamId)?.cash ?? 0;
  return kasse - Math.max(0, input.fee) - Math.max(0, input.salary) >= 0;
}

/** Marktwert des Spielers, wenn er vereinslos ist (in keinem Kader, nicht in der Schatten-Welt); sonst `null`. Fuer die drei Kaufwege des Transfermarkts. */
export function vereinslosMarktwertFuer(gameState: GameState, playerId: string): number | null {
  if (gameState.rosters.some((entry) => entry.playerId === playerId)) return null;
  if (schattenSpielerIds(gameState).has(playerId)) return null;
  const player = gameState.players.find((entry) => entry.id === playerId);
  if (!player) return null;
  const marktwert = resolvePlayerEconomyContract({ player }).marketValue;
  return typeof marktwert === "number" && Number.isFinite(marktwert) ? marktwert : null;
}

/** Messzaehler (nur Prozess, keine Spielregel): Pruefungen, die ohne die Ausnahme am Rahmen gescheitert waeren, je Team mit Ablöse und Gehalt. */
const ausnahmeFaelle: Array<{ teamId: string; fee: number; salary: number; rosterBefore: number }> = [];
export function mindestkaderAusnahmeZaehlen(teamId: string, input: { fee: number; salary: number; rosterBefore: number }): void {
  ausnahmeFaelle.push({ teamId, fee: input.fee, salary: input.salary, rosterBefore: input.rosterBefore });
}
export function mindestkaderAusnahmeFaelle(): ReadonlyArray<{ teamId: string; fee: number; salary: number; rosterBefore: number }> {
  return ausnahmeFaelle;
}

/** Unter dieser Kadergroesse hebt die Ausnahme auch die globale Verkaufssperre (Vertragsende) fuer Vereinslose auf (Chris 22.12. an den PM delegiert; fuer den letzten Verein des Spielers bleibt die Sperre). */
export const MINDESTKADER_AUSNAHME_SPERRE_UNTER = MINDESTKADER;

/** Darf der Kauf die Verkaufssperre umgehen? Regel aktiv, Vereinsloser bis MW 15, Kader unter 12. Den Verein des Abgangs schliesst der Aufrufer weiter aus (`fromTeamId`). */
export function mindestkaderSperreFrei(gameState: GameState, teamId: string, rosterBefore: number, vereinslosMarktwert: number | null): boolean {
  if (vereinslosMarktwert == null || !(vereinslosMarktwert <= MINDESTKADER_AUSNAHME_MW_MAX)) return false;
  if (!mindestkaderAusnahmeAktivFuer(gameState)) return false;
  void teamId;
  return rosterBefore < MINDESTKADER_AUSNAHME_SPERRE_UNTER;
}
