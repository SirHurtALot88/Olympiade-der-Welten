import type { FoundationSeasonHistoryEntry } from "@/lib/persistence/foundation-season-history-projection";

/**
 * PP EINES TEAMS = SUMME DER PP SEINER SPIELER (Seiten-Sichtung 22.12., Fund M10).
 *
 * Das Team-Profil zeigte unter „PP gesamt" die Tabellenpunkte (im Duell-Spiel sind `ppsTotal` und `disciplinePoints` die Tabellenwährung 2/1/0), also
 * weniger als eine einzelne Spielerin allein. Saisonstand und Bestenliste zählen die PP der Spieler; das Team-Profil liest jetzt dieselbe Zahl.
 */
export function teamPpAusSaison(saison: Pick<FoundationSeasonHistoryEntry, "players">, teamId: string): number | null {
  const zeilen = (saison.players ?? []).filter((zeile) => zeile.teamId === teamId && typeof zeile.totalPoints === "number" && Number.isFinite(zeile.totalPoints));
  if (zeilen.length === 0) return null;
  return Math.round(zeilen.reduce((summe, zeile) => summe + (zeile.totalPoints as number), 0) * 10) / 10;
}
