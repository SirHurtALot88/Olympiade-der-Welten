/**
 * STÄRKE-ANKER (Chris, 20.12.): der Maßstab der Anzeige „Stärke“ im Spielerprofil. Reine Anzeige, keine Wertung.
 *
 * Stärke = Mittel der zwölf Attribute, gemessen an allen Spielern der Welt: die Mitte (Median) aller Spieler wird 60, der Beste 100,
 * dazwischen und darüber linear, ohne Kappung (kein harter Deckel). Weil kein Spieler in allen Attributen 100 hat, würde das rohe Mittel
 * sonst nie in die Nähe von 100 kommen.
 *
 * Der Anker wird EINMAL gemessen (neues Spiel bzw. beim ersten Laden eines alten Spielstands) und steht dann im Spielstand
 * (`seasonState.staerkeAnker`); er wandert nicht mit jeder Saison mit, sonst wären Stärken über die Jahre nicht vergleichbar.
 * Ein Spielstand ohne Anker wird für die Anzeige im Speicher gemessen (gleiches Ergebnis wie beim Stempeln), ohne zu schreiben.
 */
import type { GameState, Player } from "@/lib/data/olyDataTypes";

export const STAERKE_ANKER_MITTE = 60;
export const STAERKE_ANKER_BESTER = 100;

export type StaerkeAnker = NonNullable<NonNullable<GameState["seasonState"]>["staerkeAnker"]>;

const ATTRIBUTE = ["power", "health", "determination", "stamina", "speed", "dexterity", "awareness", "intelligence", "will", "charisma", "spirit", "torment"] as const;

/** Mittel der zwölf Attribute (ohne Größe); `null`, wenn ein Wert fehlt. */
export function mittelDerZwoelfAttribute(player: Pick<Player, "attributeSheetStats">): number | null {
  const stats = player.attributeSheetStats as Partial<Record<(typeof ATTRIBUTE)[number], number>> | undefined;
  if (!stats) return null;
  let summe = 0;
  for (const attribut of ATTRIBUTE) {
    const w = stats[attribut];
    if (typeof w !== "number" || !Number.isFinite(w)) return null;
    summe += w;
  }
  return summe / ATTRIBUTE.length;
}

/** Misst den Anker an allen Spielern; `null` ohne Spreizung (weniger als zwei Spieler oder alle gleich). Rein. */
export function messeStaerkeAnker(gameState: Pick<GameState, "players" | "season">): StaerkeAnker | null {
  const mittel: number[] = [];
  for (const player of gameState.players ?? []) {
    const m = mittelDerZwoelfAttribute(player);
    if (m != null) mittel.push(m);
  }
  if (mittel.length < 2) return null;
  mittel.sort((a, b) => a - b);
  const mitte = mittel.length / 2;
  const median = Number.isInteger(mitte) ? (mittel[mitte - 1]! + mittel[mitte]!) / 2 : mittel[Math.floor(mitte)]!;
  const best = mittel[mittel.length - 1]!;
  if (!(best > median)) return null;
  return { gemessenIn: gameState.season?.id ?? null, median, best, anzahl: mittel.length };
}

/** LADE-MIGRATION und NEUES SPIEL: legt den Anker einmal ab; ein vorhandener bleibt unverändert. Rein und idempotent. */
export function stempleStaerkeAnker<T extends Pick<GameState, "players" | "season" | "seasonState">>(gameState: T): T {
  if (!gameState.seasonState || gameState.seasonState.staerkeAnker) return gameState;
  const anker = messeStaerkeAnker(gameState);
  if (!anker) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, staerkeAnker: anker } };
}

const SPEICHER = new WeakMap<object, StaerkeAnker | null>();

/** Der Anker der Anzeige: der gespeicherte, sonst einmal im Speicher gemessen. `null` ohne Spreizung. */
export function staerkeAnkerFuer(gameState: Pick<GameState, "players" | "season" | "seasonState">): StaerkeAnker | null {
  const gespeichert = gameState.seasonState?.staerkeAnker;
  if (gespeichert) return gespeichert;
  if (SPEICHER.has(gameState)) return SPEICHER.get(gameState) ?? null;
  const gemessen = messeStaerkeAnker(gameState);
  SPEICHER.set(gameState, gemessen);
  return gemessen;
}

/** Rohmittel auf die Skala der Stärke: Mitte 60, Bester 100, linear, ohne Kappung. */
export function staerkeAufSkala(roh: number, anker: Pick<StaerkeAnker, "median" | "best">): number {
  return STAERKE_ANKER_MITTE + ((roh - anker.median) * (STAERKE_ANKER_BESTER - STAERKE_ANKER_MITTE)) / (anker.best - anker.median);
}
