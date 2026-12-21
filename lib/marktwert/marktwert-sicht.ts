/**
 * MARKTWERT FUER DEN BROWSER (M3, Stempel `marktwertModell`): der Schritt der Auslieferung (`foundation-browser-state-cache.ts`), der jedem Betrachter SEINEN Marktwert je Spieler
 * mitgibt (`player.marktwertAnzeige`, Regeln in `marktwert-anzeige.ts`; seit Chris 21.12. fuer alle Spieler genau, ohne Spanne) und das Buch (`seasonState.marktwertBuch`: gezeigter Wert, Zielwert, Staerke zu Saisonbeginn) NICHT
 * ausliefert, weil daraus verdeckte Staerken fremder Spieler abzulesen waeren (Nebel). Gerechnet wird auf dem vollen Spielstand; der Browser bekommt nur die Zahl.
 *
 * Ohne Stempel `neu` (oder bei der Notbremse) bleibt alles unveraendert. Reine Funktion; der Rueckweg in den Spielstand streicht das Feld wieder
 * (`rehydrateGameStateAfterCompactPut`), das Buch kommt aus dem Spielstand zurueck.
 */
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { marktwertAnzeigeVon } from "@/lib/marktwert/marktwert-anzeige";
import { marktwertFuer } from "@/lib/marktwert/marktwert-spielstand";
import { marktwertModellAktivFuer } from "@/lib/resolve/marktwert-modell";

export function marktwertFuerBrowser<T extends GameState>(quelle: GameState, gebaut: T, _ownerId?: string | null, _erstellerId?: string | null): T {
  if (!marktwertModellAktivFuer(quelle as never)) return gebaut;
  const wahre = new Map<string, Player>(quelle.players.map((p) => [p.id, p] as const));
  const players = gebaut.players.map((p) => {
    const w = wahre.get(p.id) ?? (p as Player);
    return { ...p, marktwertAnzeige: marktwertAnzeigeVon(marktwertFuer(quelle, w)) };
  });
  return { ...gebaut, players, seasonState: { ...gebaut.seasonState, marktwertBuch: undefined } };
}
