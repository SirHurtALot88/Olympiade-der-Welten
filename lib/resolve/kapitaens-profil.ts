/**
 * REGEL KAPITAENS-PROFIL (07.12., docs/design/kapitaen-konzept-07-12.md, Bau docs/design/kapitaen-bau-07-12.md).
 *
 * ANLASS, Chris am 07.12.: „ich finde beim kapitän sollte je nach stats oder traits des captains andere faktoren mehr oder weniger
 * positiv sein die sich dann aufsummieren.“ Freigabe 07.12.: „ja neues kapitänsmockup viel besser! … übernimm deine vorschläge direkt mit“.
 *
 * Die Regel haengt an der SAISON und steht IM SPIELSTAND (`seasonState.kapitaensProfil`), Muster `kapitaen-regel.ts`:
 *   "profil"  der Saison-Kapitaen rechnet ein Profil aus acht Wirkungen (`lib/morale/kapitaens-profil-rechner.ts`)
 *   "alt"     alte Regel: Fuehrungswert-Formel (Moral-Puffer, Rivalitaets-Druck, Vorstands-Daempfung)
 *
 * NEUES SPIEL: ab Saison 1 (`stempleKapitaensProfilBeimAnlegen`). LAUFENDER SPIELSTAND: ohne Stempel schreibt die Lade-Migration fuer die
 * laufende Saison "alt" fest; ab dem naechsten Saisonwechsel gilt der Schalter (`kapitaensProfilFuerNeueSaison`). Gebuchte Spieltage behalten
 * ihre Regel, weil eine Saison nur eine Regel hat.
 *
 * SCHALTER `OLY_KAPITAENS_PROFIL` (nur Server, compose + .env, kein NEXT_PUBLIC):
 *   nicht gesetzt | "profil" | "an"   neue Saisons bekommen "profil" (Standard)
 *   "alt" | "aus" | "0" | "false"     Rueckweg: neue Saisons bekommen "alt"
 *   "alt-sofort" | "aus-sofort"       Notbremse: ab sofort auch in der laufenden Saison "alt"
 *
 * Jeder Rechenweg fragt `kapitaensProfilFuer(gameState)` bzw. `kapitaensProfilAktiv(gameState)`, nie die Variable.
 */
import type { SeasonState } from "@/lib/data/olyDataTypes";

export type KapitaensProfilRegel = "profil" | "alt";

export type KapitaensProfilStempel = { seasonId: string; regel: KapitaensProfilRegel };

type Schalter = KapitaensProfilRegel | "alt-sofort";

export function leseKapitaensProfilSchalter(wert: string | undefined): Schalter | null {
  const w = (wert ?? "").trim().toLowerCase();
  if (w === "") return null;
  if (w === "alt-sofort" || w === "aus-sofort" || w === "alt_sofort" || w === "notbremse") return "alt-sofort";
  if (["alt", "aus", "0", "false", "nein", "off", "standard"].includes(w)) return "alt";
  return "profil";
}

/** Der Wert des Server-Schalters. Nur hier und in der Notbremse gelesen. */
export function kapitaensProfilSchalter(): Schalter {
  return leseKapitaensProfilSchalter(process.env.OLY_KAPITAENS_PROFIL) ?? "profil";
}

export type KapitaensProfilQuelle =
  | { season?: { id?: string } | null; seasonState?: (Pick<SeasonState, "seasonId"> & { kapitaensProfil?: KapitaensProfilStempel | null }) | null }
  | null
  | undefined;

/**
 * SAISONWECHSEL: Stempel der neuen Saison aus dem Schalter. Nur Battle-Spielstaende bekommen "profil": dort bucht die Arena alle zwanzig
 * Disziplinen und der Formkanal des Aufstellungs-Adapters traegt Spielplan und Nervenstaerke. Der Manager-Modus wertet im Legacy-Pfad und
 * behaelt die alte Regel.
 */
export function kapitaensProfilFuerNeueSaison(seasonId: string, gameMode?: string | null): KapitaensProfilStempel {
  return { seasonId, regel: kapitaensProfilSchalter() === "profil" && gameMode === "battle" ? "profil" : "alt" };
}

/** NEUES SPIEL: ab Saison 1. Rein und idempotent. */
export function stempleKapitaensProfilBeimAnlegen<
  T extends { season?: { id?: string } | null; seasonState?: SeasonState | null; scenarioMeta?: { gameMode?: string | null } | null },
>(gameState: T): T {
  const seasonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id;
  if (!seasonId || !gameState.seasonState) return gameState;
  if (gameState.seasonState.kapitaensProfil?.seasonId === seasonId) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, kapitaensProfil: kapitaensProfilFuerNeueSaison(seasonId, gameState.scenarioMeta?.gameMode) } };
}

/** LADE-MIGRATION: ein laufender Spielstand ohne Stempel der laufenden Saison rechnet diese Saison noch "alt". Rein und idempotent. */
export function stempleKapitaensProfilNachLaden<T extends { seasonState?: SeasonState | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const seasonId = gameState.seasonState.seasonId;
  if (!seasonId || gameState.seasonState.kapitaensProfil?.seasonId === seasonId) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, kapitaensProfil: { seasonId, regel: "alt" as const } } };
}

/** NOTBREMSE `alt-sofort`: die einzige Stelle neben dem Saisonwechsel, die den Prozess fragt. */
export function kapitaensProfilNotbremse(): boolean {
  return kapitaensProfilSchalter() === "alt-sofort";
}

/** Die Regel dieser Saison (EINE Quelle fuer Moral, Vorstand, Marketing, Erschoepfung, Formkanal und Anzeige). */
export function kapitaensProfilFuer(gameState: KapitaensProfilQuelle): KapitaensProfilRegel {
  if (kapitaensProfilNotbremse()) return "alt";
  const stempel = gameState?.seasonState?.kapitaensProfil;
  const seasonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id;
  return stempel && seasonId && stempel.seasonId === seasonId && stempel.regel === "profil" ? "profil" : "alt";
}

/** Kurzform: rechnet der Saison-Kapitaen dieser Saison das Profil? Ohne Spielstand: nein. */
export function kapitaensProfilAktiv(gameState: KapitaensProfilQuelle): boolean {
  return kapitaensProfilFuer(gameState) === "profil";
}
