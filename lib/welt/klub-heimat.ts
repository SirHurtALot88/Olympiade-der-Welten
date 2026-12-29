/**
 * HEIMATORTE DER KLUBS (28.12., Schritt 1 von „Heimat, Reisen und die Pause“).
 *
 * Die eine Liste steht in `data/welt/klub-heimat.json` (teamId → Ort oder Gebiet aus `weltkarte.json`). Karte, Teamprofil und
 * später Derbys und Reisen lesen dieselbe Liste und dieselbe Entfernung. Reine Anzeige: nichts davon steht im Spielstand.
 */
import daten from "@/data/welt/klub-heimat.json";
import { EINTRAG_NACH_ID, type KartenEintrag } from "@/lib/welt/weltkarte";

/** Bis zu diesem Abstand (Karteneinheiten) sind zwei Klubs Nachbarn. */
export const NACHBAR_BIS = 200;

export const KLUB_HEIMAT: Readonly<Record<string, string>> = daten.klubs;

/** Der Heimatort eines Klubs; `null` für Klubs ohne Eintrag (Ausland). */
export function heimatVon(teamId: string): KartenEintrag | null {
  const ortId = KLUB_HEIMAT[teamId];
  return ortId ? (EINTRAG_NACH_ID.get(ortId) ?? null) : null;
}

/** Luftlinie zwischen zwei Heimatorten in Karteneinheiten (Karte 2400 × 1600); `null`, wenn ein Ort fehlt. */
export function heimatEntfernung(teamA: string, teamB: string): number | null {
  const a = heimatVon(teamA);
  const b = heimatVon(teamB);
  return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : null;
}

export function sindNachbarn(teamA: string, teamB: string): boolean {
  if (teamA === teamB) return false;
  const weg = heimatEntfernung(teamA, teamB);
  return weg != null && weg <= NACHBAR_BIS;
}

/** Die Nachbarn unter den übergebenen Klubs, nächste zuerst. */
export function nachbarnVon(teamId: string, teamIds: readonly string[]): string[] {
  return teamIds
    .filter((anderer) => sindNachbarn(teamId, anderer))
    .sort((a, b) => heimatEntfernung(teamId, a)! - heimatEntfernung(teamId, b)! || a.localeCompare(b));
}
