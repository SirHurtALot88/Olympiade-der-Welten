/**
 * MARKTRUNDEN, ANZEIGE (K4, `docs/regeln/ki-marktrunden.md`): Namen der drei Runden und die Angebots-Leiter eines Klubs, der
 * nachlegt. Rein, nur öffentliche Zahlen. „Seit der letzten Runde“ und die eigenen Gebote stehen in `markt-feed.ts`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { angeboteDerSaison } from "@/lib/market/angebot-lesen";

export const MARKT_RUNDEN_NAMEN = ["Auftakt", "Gegenangebote", "Deadline Day"] as const;

export const MARKT_RUNDEN_UNTER = ["Wer jemanden will, meldet sich.", "Wer abgeblitzt ist, legt nach.", "Danach ist Schluss mit Ablösen."] as const;

/** Wohin „Weiter“ am Ende der ersten bzw. zweiten Runde führt (nach der dritten: in die nächste Woche). */
export const MARKT_RUNDEN_ZIEL = ["zu den Gegenangeboten", "zum Deadline Day"] as const;

export type MarktGebotStufe = { id: string; betrag: number; offen: boolean };

/** Was der Spieler zu diesem Gebot sagt (nur beim Nachlegen), sonst `null`. */
export function umworbenSatz(gameState: GameState, angebotId: string): string | null {
  const liga = gameState.seasonState.kiNachfassen?.find((e) => e.neuesAngebotId === angebotId)?.reaktion?.satz;
  return liga ?? gameState.seasonState.auslandsAngebotListe?.find((a) => a.id === angebotId)?.reaktion?.satz ?? null;
}

/** Alle Gebote desselben Klubs für denselben Spieler in dieser Saison, ältestes zuerst. Leer, wenn es nur eines ist. */
export function gebotsLeiter(gameState: GameState, kaeuferTeamId: string, playerId: string): MarktGebotStufe[] {
  const alle = angeboteDerSaison(gameState).filter((a) => a.kaeuferTeamId === kaeuferTeamId && a.playerId === playerId);
  if (alle.length < 2) return [];
  return alle.map((a) => ({ id: a.id, betrag: a.betrag, offen: a.status === "offen" }));
}
