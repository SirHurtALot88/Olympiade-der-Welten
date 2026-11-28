/**
 * KAPITAEN-REGEL DER ARENA JE SAISON (28.11., docs/design/kapitaen-arena-28-11.md; Muster `lib/medaillen/medaillen-regel.ts`).
 *
 * Bis 28.11. kannte der Arena-Motor den Captain nicht: das C der Einsatzliste wirkte nur im Legacy-Pfad (Beitrag x 1,5), alle
 * arena-gebuchten Ergebnisse ignorierten ihn. Die Regel haengt an der SAISON und steht IM SPIELSTAND (`seasonState.kapitaenRegel`),
 * gesetzt beim Anlegen eines Spiels und beim Saisonwechsel; ein Neustart schaltet nie mitten in der Saison um (gezeigt = gebucht).
 *
 *   "an"    der Captain wirkt in der Arena (Zuschlag im Formkanal, `kapitaenZuschlag`)
 *   "aus"   alte Regel: Captain ohne Arena-Wirkung
 *
 * BESTEHENDE SAVES: ohne Stempel gilt "aus"; die Lade-Migration schreibt fuer die laufende Saison "aus" fest, ab dem naechsten
 * Saisonwechsel gilt der Schalter.
 *
 * SCHALTER `OLY_KAPITAEN_ARENA` (nur Server, compose + .env, kein NEXT_PUBLIC):
 *   nicht gesetzt | "an"   neue Saisons bekommen "an" (Standard)
 *   "aus"                  Rueckweg: neue Saisons bekommen "aus"
 *   "aus-sofort"           Notbremse: Wirkung auch mitten in der Saison aus
 *
 * Jeder Rechenweg fragt `kapitaenArenaAktiv(gameState)`, nie die Variable.
 */
import type { GameState, SeasonState } from "@/lib/data/olyDataTypes";
import faktorenJson from "@/data/generated/kapitaen-arena-faktoren.json";

export type KapitaenRegelStempel = { seasonId: string; regel: "an" | "aus" };

type Schalter = "an" | "aus" | "aus-sofort";

function leseSchalter(wert: string | undefined): Schalter | null {
  const w = (wert ?? "").trim().toLowerCase();
  if (w === "") return null;
  if (w === "aus-sofort" || w === "aus_sofort" || w === "notbremse") return "aus-sofort";
  if (w === "aus" || w === "0" || w === "false" || w === "nein" || w === "off" || w === "alt") return "aus";
  return "an";
}

export function kapitaenSchalter(): Schalter {
  return leseSchalter(process.env.OLY_KAPITAEN_ARENA) ?? "an";
}

export type KapitaenQuelle =
  | { season?: { id?: string } | null; seasonState?: (Pick<SeasonState, "seasonId"> & { kapitaenRegel?: KapitaenRegelStempel | null }) | null }
  | null
  | undefined;

export function kapitaenRegelFuerNeueSaison(seasonId: string): KapitaenRegelStempel {
  return { seasonId, regel: kapitaenSchalter() === "an" ? "an" : "aus" };
}

export function stempleKapitaenBeimAnlegen(gameState: GameState): GameState {
  const seasonId = gameState.seasonState?.seasonId ?? gameState.season?.id;
  if (!seasonId || !gameState.seasonState) return gameState;
  if (gameState.seasonState.kapitaenRegel?.seasonId === seasonId) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, kapitaenRegel: kapitaenRegelFuerNeueSaison(seasonId) } };
}

export function stempleKapitaenNachLaden<T extends { seasonState?: SeasonState | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const seasonId = gameState.seasonState.seasonId;
  if (!seasonId || gameState.seasonState.kapitaenRegel?.seasonId === seasonId) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, kapitaenRegel: { seasonId, regel: "aus" as const } } };
}

/** Wirkt der Captain in der Arena dieser Saison? Gueltiger Stempel "an" und keine Notbremse. Ohne Spielstand: nein. */
export function kapitaenArenaAktiv(gameState: KapitaenQuelle): boolean {
  if (kapitaenSchalter() === "aus-sofort") return false;
  const stempel = gameState?.seasonState?.kapitaenRegel;
  const seasonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id;
  return Boolean(stempel && seasonId && stempel.seasonId === seasonId && stempel.regel === "an");
}

/**
 * Captain-Zuschlag der Arena in Eignungspunkten: Faktor x Disziplin-Eignung, im Formkanal des Aufstellungseintrags. Der Faktor ist je Disziplin
 * am Motor kalibriert (`data/generated/kapitaen-arena-faktoren.json`, scripts/miss-kapitaen-arena.mjs, docs/design/kapitaen-arena-28-11.md):
 * der Beitrag des Captains soll etwa das 1,5-fache betragen wie ohne Captain (Legacy: `captainMultiplier` 1,5), nicht mehr. Disziplinen, in denen
 * der Motor frueh saettigt, bleiben beim Standardfaktor und erreichen dann weniger als 1,5 (nie mehr).
 */
export const KAPITAEN_ARENA_FAKTOR = faktorenJson.standard;

export function kapitaenArenaFaktor(disciplineId?: string | null): number {
  const je = disciplineId ? (faktorenJson.jeDisziplin as Record<string, number>)[disciplineId] : undefined;
  return typeof je === "number" ? je : KAPITAEN_ARENA_FAKTOR;
}

export function kapitaenZuschlag(eignung: number | null | undefined, disciplineId?: string | null): number {
  return typeof eignung === "number" && Number.isFinite(eignung) && eignung > 0 ? Math.round(eignung * kapitaenArenaFaktor(disciplineId) * 10) / 10 : 0;
}
