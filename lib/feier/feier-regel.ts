/**
 * FEIER-REGEL DER SAISON (29.11., docs/design/saisonende-feier-bau-29-11.md; Muster `lib/resolve/kapitaen-regel.ts`).
 *
 * Die Saisonende-Feier (Siegerehrung je Liga, Mannschaftsfoto, Rueckblick) und die Erinnerungsfotos haengen an der SAISON und stehen IM
 * SPIELSTAND (`seasonState.feierRegel`), gesetzt beim Anlegen eines Spiels und beim Saisonwechsel; ein Neustart schaltet nie mitten in der
 * Saison um (gezeigt = gebucht).
 *
 *   "an"    am Saisonende entstehen die Erinnerungsfotos, die Feier oeffnet sich einmal je Manager von selbst
 *   "aus"   alte Regel: keine Fotos, keine Feier (das Album zeigt, was schon da ist)
 *
 * BESTEHENDE SAVES: ohne Stempel gilt "aus"; die Lade-Migration schreibt fuer die laufende Saison "aus" fest, ab dem naechsten
 * Saisonwechsel gilt der Schalter.
 *
 * SCHALTER `OLY_FEIER` (nur Server, compose + .env, kein NEXT_PUBLIC):
 *   nicht gesetzt | "an"   neue Saisons bekommen "an" (Standard)
 *   "aus"                  Rueckweg: neue Saisons bekommen "aus"
 *   "aus-sofort"           Notbremse: Fotos und Feier auch mitten in der Saison aus
 *
 * Jeder Rechenweg fragt `feierAktiv(gameState)`, nie die Variable.
 */
import type { GameState, SeasonState } from "@/lib/data/olyDataTypes";

export type FeierRegelStempel = { seasonId: string; regel: "an" | "aus" };

type Schalter = "an" | "aus" | "aus-sofort";

function leseSchalter(wert: string | undefined): Schalter | null {
  const w = (wert ?? "").trim().toLowerCase();
  if (w === "") return null;
  if (w === "aus-sofort" || w === "aus_sofort" || w === "notbremse") return "aus-sofort";
  if (w === "aus" || w === "0" || w === "false" || w === "nein" || w === "off" || w === "alt") return "aus";
  return "an";
}

export function feierSchalter(): Schalter {
  return leseSchalter(process.env.OLY_FEIER) ?? "an";
}

export type FeierQuelle =
  | { season?: { id?: string } | null; seasonState?: (Pick<SeasonState, "seasonId"> & { feierRegel?: FeierRegelStempel | null }) | null }
  | null
  | undefined;

export function feierRegelFuerNeueSaison(seasonId: string): FeierRegelStempel {
  return { seasonId, regel: feierSchalter() === "an" ? "an" : "aus" };
}

export function stempleFeierBeimAnlegen(gameState: GameState): GameState {
  const seasonId = gameState.seasonState?.seasonId ?? gameState.season?.id;
  if (!seasonId || !gameState.seasonState) return gameState;
  if (gameState.seasonState.feierRegel?.seasonId === seasonId) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, feierRegel: feierRegelFuerNeueSaison(seasonId) } };
}

export function stempleFeierNachLaden<T extends { seasonState?: SeasonState | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const seasonId = gameState.seasonState.seasonId;
  if (!seasonId || gameState.seasonState.feierRegel?.seasonId === seasonId) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, feierRegel: { seasonId, regel: "aus" as const } } };
}

/** Gilt die Feier in dieser Saison? Gueltiger Stempel "an" und keine Notbremse. Ohne Spielstand: nein. */
export function feierAktiv(gameState: FeierQuelle): boolean {
  if (feierSchalter() === "aus-sofort") return false;
  const stempel = gameState?.seasonState?.feierRegel;
  const seasonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id;
  return Boolean(stempel && seasonId && stempel.seasonId === seasonId && stempel.regel === "an");
}
