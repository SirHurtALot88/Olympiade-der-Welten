/**
 * MARKTWERT FUER DEN BROWSER (M3, Stempel `marktwertModell`): der Schritt der Auslieferung (`foundation-browser-state-cache.ts`), der jedem Betrachter SEINEN Marktwert je Spieler
 * mitgibt (`player.marktwertAnzeige`, Regeln in `marktwert-anzeige.ts`) und das Buch (`seasonState.marktwertBuch`: gezeigter Wert, Zielwert, Staerke zu Saisonbeginn) NICHT
 * ausliefert, weil daraus verdeckte Staerken fremder Spieler abzulesen waeren (Nebel). Gerechnet wird auf dem vollen Spielstand; der Browser bekommt nur die Zahl.
 *
 * Ohne Stempel `neu` (oder bei der Notbremse) bleibt alles unveraendert. Reine Funktion; der Rueckweg in den Spielstand streicht das Feld wieder
 * (`rehydrateGameStateAfterCompactPut`), das Buch kommt aus dem Spielstand zurueck.
 */
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { fremdeTeamIds } from "@/lib/finance/nebel-kasse-filter";
import { marktwertAnzeigeVon } from "@/lib/marktwert/marktwert-anzeige";
import { marktwertFuer } from "@/lib/marktwert/marktwert-spielstand";
import { isScoutingNebelAus } from "@/lib/market/transfermarkt-nebel-einstellung";
import { marktwertModellAktivFuer } from "@/lib/resolve/marktwert-modell";
import { scoutFundWissensStufe } from "@/lib/scouting/scout-auftraege";

export function marktwertFuerBrowser<T extends GameState>(quelle: GameState, gebaut: T, ownerId: string | null | undefined, erstellerId?: string | null): T {
  if (!marktwertModellAktivFuer(quelle as never)) return gebaut;
  const fremd = new Set(fremdeTeamIds(quelle, ownerId, erstellerId));
  const eigeneTeams = quelle.teams.filter((t) => !fremd.has(t.teamId)).map((t) => t.teamId);
  const eigeneSpieler = new Set((quelle.rosters ?? []).filter((r) => eigeneTeams.includes(r.teamId)).map((r) => r.playerId));
  const betrachterTeam = eigeneTeams[0] ?? null;
  const nebelAus = isScoutingNebelAus(quelle);
  const wahre = new Map<string, Player>(quelle.players.map((p) => [p.id, p] as const));
  const players = gebaut.players.map((p) => {
    const w = wahre.get(p.id) ?? (p as Player);
    const exakt = nebelAus || eigeneSpieler.has(p.id);
    const stufe = exakt || !betrachterTeam ? 0 : scoutFundWissensStufe(quelle, betrachterTeam, p.id);
    return { ...p, marktwertAnzeige: marktwertAnzeigeVon(marktwertFuer(quelle, w), p.id, { exakt, stufe }) };
  });
  return { ...gebaut, players, seasonState: { ...gebaut.seasonState, marktwertBuch: undefined } };
}
