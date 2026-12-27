/**
 * MARKTRUNDEN, DER STAND (K4, `docs/regeln/ki-marktrunden.md`): gelten die Runden, und welche läuft? Ohne Server-Code, damit auch
 * die Seite und das Postfach fragen können. Gerechnet werden die Runden in `lib/ai/ki-markt-runde.ts`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { transferWechselAktiv } from "@/lib/market/transfer-wechsel-fenster";
import { kiFensterPlanAktivFuer } from "@/lib/resolve/ki-fenster-plan";
import { kalenderFuer } from "@/lib/season/saison-kalender";

/** So viele Runden hat die Marktwoche (Preseason Woche 2). */
export const MARKT_RUNDEN = 3;

/** Gelten die Runden für diesen Spielstand? Ab Saison 2 (davor gab es den Startdraft, kein Kauffenster). */
export function marktRundenAktiv(gameState: GameState): boolean {
  if (/season[-_\s]*1\b/i.test(`${gameState.season.id} ${gameState.season.name ?? ""}`)) return false;
  return kiFensterPlanAktivFuer(gameState) && kalenderFuer(gameState) != null && transferWechselAktiv(gameState);
}

/** Die laufende Runde der Marktwoche (1 bis 3), sonst `null`. */
export function marktRundeVon(gameState: GameState): number | null {
  const woche = kalenderFuer(gameState)?.aktuell;
  if (!woche || woche.art !== "preseason" || woche.imBlock !== 2 || !marktRundenAktiv(gameState)) return null;
  const gemerkt = gameState.seasonState.kalender?.marktRunde;
  return gemerkt && gemerkt.wocheNr === woche.nr ? gemerkt.runde : 1;
}
