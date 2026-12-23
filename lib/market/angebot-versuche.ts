/**
 * ANGEBOTS_STREUUNG: jeder Angebotsversuch der Saison mit Spieltag und Ausgang. Die Vorgaenge selbst werden gekappt (`ANGEBOT_ARCHIV_MAX`), diese Liste nicht.
 */
import type { AngebotVorgangRecord, GameState } from "@/lib/data/olyDataTypes";
import { angebotsStreuungAktivFuer } from "@/lib/resolve/angebots-streuung";

/** Uebernimmt Spieltag und Ausgang aller Vorgaenge dieser Saison in `seasonState.angebotVersuche`. Rein; ohne Regel oder ohne Aenderung dieselbe Referenz. */
export function merkeAngebotVersuche(gameState: GameState, angebote: readonly AngebotVorgangRecord[] = gameState.seasonState.angebote ?? []): GameState {
  if (!angebotsStreuungAktivFuer(gameState)) return gameState;
  const saison = gameState.season.id;
  const alt = gameState.seasonState.angebotVersuche?.seasonId === saison ? gameState.seasonState.angebotVersuche.liste : [];
  const nachId = new Map(alt.map((e) => [e.id, e] as const));
  let geaendert = false;
  for (const a of angebote) {
    if (a.seasonId !== saison) continue;
    const vorher = nachId.get(a.id);
    if (vorher && vorher.ausgang === a.status && (vorher.grund ?? null) === (a.grund ?? null)) continue;
    nachId.set(a.id, { id: a.id, spieltag: a.gestelltAm ?? null, ausgang: a.status, grund: a.grund ?? null });
    geaendert = true;
  }
  if (!geaendert) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, angebotVersuche: { seasonId: saison, liste: [...nachId.values()] } } };
}
