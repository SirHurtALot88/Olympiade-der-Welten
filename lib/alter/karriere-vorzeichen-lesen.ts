/**
 * KARRIERE-VORZEICHEN, Lesen (26.12., Spur Menschen M11b, Teil "karriere" des Stempels `menschenRegel`). Was ein Klub auf "ich denke uebers
 * Karriereende nach" geantwortet hat, fuer die zwei Rechenwege, die es brauchen: die Karriereende-Entscheidung (Zusatzjahr) und die
 * KI-Kaufplanung (Nachfolger). Liest nur Gespeichertes und bewusst ohne schwere Abhaengigkeiten, damit `karriere-ende.ts` importieren kann.
 */
import { ABSCHIED_TEIL, ansageBekannt, klubHeute } from "@/lib/alter/abschiedssaison-kern";
import type { GameState, KarriereVorzeichen } from "@/lib/data/olyDataTypes";
import { aktuelleSaisonId, ereignisEintraege } from "@/lib/ereignisse/buch";
import type { EreignisEintrag } from "@/lib/ereignisse/typen";
import { menschenTeilAktiv } from "@/lib/resolve/menschen-regel";

export const KARRIERE_TEIL = "karriere";
/** Katalognummer des Briefs im Ereignisbuch. */
export const VORZEICHEN_NR = "KV1";

export type VorzeichenWahl = NonNullable<KarriereVorzeichen["wahl"]>;

export function istVorzeichenWahl(wert: unknown): wert is VorzeichenWahl {
  return wert === "letzte_saison" || wert === "ersatz" || wert === "abwarten";
}

/** Die Vorzeichen der laufenden Saison. */
export function vorzeichenDerSaison(gameState: GameState): KarriereVorzeichen[] {
  const saison = aktuelleSaisonId(gameState);
  return (gameState.seasonState.karriereVorzeichen ?? []).filter((v) => v.seasonId === saison);
}

function briefVon(gameState: GameState, v: KarriereVorzeichen): EreignisEintrag | null {
  return ereignisEintraege(gameState).find((e) => e.art === "brief" && e.katalogNr === VORZEICHEN_NR && e.seasonId === v.seasonId && e.teamId === v.teamId && e.spielerId === v.playerId) ?? null;
}

/** Die Antwort des Klubs, `null` solange keine da ist. Gespeichert am Vorzeichen, sonst direkt aus dem Brief. */
export function vorzeichenWahl(gameState: GameState, v: KarriereVorzeichen): VorzeichenWahl | null {
  if (v.wahl) return v.wahl;
  const option = briefVon(gameState, v)?.antwort?.optionId;
  return istVorzeichenWahl(option) ? option : null;
}

/** Hat der Klub eine grosse Saison zugesagt und das Wort (bis jetzt) nicht gebrochen? Verletzung oder Sperre zaehlen nicht als Bruch. */
export function grosseSaisonZugesagt(gameState: GameState, teamId: string | null, playerId: string): boolean {
  if (!teamId || !menschenTeilAktiv(gameState, KARRIERE_TEIL)) return false;
  const v = vorzeichenDerSaison(gameState).find((x) => x.teamId === teamId && x.playerId === playerId);
  if (!v || vorzeichenWahl(gameState, v) !== "letzte_saison") return false;
  return briefVon(gameState, v)?.zusage?.status !== "gebrochen";
}

/**
 * Spieler, fuer die dieser Klub einen Nachfolger sucht: "Ersatz suchen" gewaehlt oder Karriereende entschieden. Die KI-Kaufplanung rechnet
 * den Kader dann ohne sie (sie bleiben im Kader und koennen bis Saisonende antreten).
 */
export function nachfolgerGesuchtFuer(gameState: GameState, teamId: string): ReadonlySet<string> {
  const ids = new Set<string>();
  if (!menschenTeilAktiv(gameState, KARRIERE_TEIL)) return ids;
  for (const v of vorzeichenDerSaison(gameState)) if (v.teamId === teamId && vorzeichenWahl(gameState, v) === "ersatz") ids.add(v.playerId);
  const buch = gameState.seasonState.karriereBuch;
  if (buch?.seasonId === gameState.season?.id) for (const e of buch.entscheidungen) if (e.ende && (menschenTeilAktiv(gameState, ABSCHIED_TEIL) ? klubHeute(gameState, e) : e.teamId) === teamId && ansageBekannt(gameState, e, teamId)) ids.add(e.playerId);
  return ids;
}
