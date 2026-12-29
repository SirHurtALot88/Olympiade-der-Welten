/** Teil "gespraech-zwei": die Zeichen vor dem heimlichen Abschied. Eigene Datei, weil die Anzeige sie im Browser liest. */
import { beziehungFuer, spielerBeziehungenVon } from "@/lib/beziehungen/spieler-beziehungen";
import type { GameState } from "@/lib/data/olyDataTypes";
import { aktuelleSaisonId } from "@/lib/ereignisse/buch";
import { saat } from "@/lib/ereignisse/helfer";
import { gespraechZweiAktiv } from "@/lib/morale/beschwerde-vergleich";

/**
 * ZEICHEN vor dem heimlichen Abschied, fuer die Anzeige (Profil, Kabine). Sie wachsen mit den Spieltagen; etwa jeder zehnte Fall
 * bleibt ohne jedes Zeichen.
 */
export function abgangsZeichen(gameState: GameState, teamId: string, playerId: string): string[] {
  if (!gespraechZweiAktiv(gameState)) return [];
  const w = gameState.seasonState.wechselWuensche?.find((e) => e.teamId === teamId && e.playerId === playerId && e.beschwerde === "heimlich");
  if (!w || saat(`zeichen|${aktuelleSaisonId(gameState)}|${teamId}|${playerId}`) % 10 === 0) return [];
  const name = gameState.players.find((p) => p.id === playerId)?.name ?? "Der Spieler";
  const freund = gameState.rosters.find((r) => r.teamId === teamId && r.playerId !== playerId && beziehungFuer(spielerBeziehungenVon(gameState), playerId, r.playerId) >= 30);
  const freundName = freund && gameState.players.find((p) => p.id === freund.playerId)?.name;
  return [
    `${name} weicht dir aus.`,
    "In der Kabine ist es still um den Platz daneben.",
    freundName ? `${freundName} druckst herum, wenn die Rede darauf kommt.` : "Hinter den Kulissen hört man, es gebe Anrufe von anderen Klubs.",
  ].slice(0, Math.max(1, Math.min(3, w.tief)));
}
