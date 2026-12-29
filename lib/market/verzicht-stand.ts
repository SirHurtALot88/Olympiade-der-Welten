/**
 * VERZICHT FUER DEN BROWSER (Schritt 9). Dem Browser fehlen Daten der Rechnung (vor allem der Klub-Plan der KI), er kaeme auf andere Betraege
 * und Angebote als die Buchung. Deshalb rechnet der Server die Antwort der Spieler aller vom Betrachter gefuehrten Teams aus dem VOLLEN Stand
 * und legt sie in den ausgelieferten Stand. Sie wird nie gespeichert (`uebernehmeServerKassen` wirft sie weg), der Server liest sie nie.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { fremdeTeamIds } from "@/lib/finance/nebel-kasse-filter";
import { buildTeamControlSettingsMap } from "@/lib/foundation/team-control-settings";
import { verzichtAktiv, verzichtFuer, type Verzicht } from "@/lib/market/aufloesung-verzicht";

export function mitVerzichtStand<T extends GameState>(ziel: T, voll: GameState, ownerId: string | null | undefined, erstellerId?: string | null): T {
  if (!verzichtAktiv(voll)) return ziel;
  const fremd = new Set(fremdeTeamIds(voll, ownerId, erstellerId));
  const kontrolle = buildTeamControlSettingsMap(voll.teams, voll.seasonState.teamControlSettings);
  const stand: Record<string, Verzicht> = {};
  for (const r of voll.rosters) {
    if (fremd.has(r.teamId) || kontrolle[r.teamId]?.controlMode !== "manual") continue;
    stand[`${r.teamId}:${r.playerId}`] = verzichtFuer(voll, r.teamId, r.playerId);
  }
  return { ...ziel, seasonState: { ...ziel.seasonState, verzichtStand: stand } };
}
