/**
 * DIE RECHTE SPALTE DER WINTERPAUSE (P5, Mockup saison-26-12 Ansicht 6): Halbzeit (Liga, Platz, Punkte), „Bei den anderen“ und die
 * Preisvorschläge für die eigenen Zeilen. Rein, läuft im Browser.
 */
import { klubName } from "@/lib/foundation/saison-woche/winterpause-brett";
import type { GameState } from "@/lib/data/olyDataTypes";
import { formatTransfermarktCurrency } from "@/lib/market/transfermarkt-formatting-contract";
import { ligaDerSaisonVon } from "@/lib/season/liga-raenge";

export type Halbzeit = { liga: string | null; platz: number | null; punkte: number | null };

/** Tabellenplatz in der eigenen Liga (ohne Liga-Split: in der ganzen Tabelle). */
export function halbzeitStand(gameState: GameState, teamId: string): Halbzeit {
  const tabelle = gameState.seasonState.standings;
  const meine = ligaDerSaisonVon(gameState, teamId);
  const eigen = tabelle[teamId];
  if (!eigen) return { liga: null, platz: null, punkte: null };
  const rang = eigen.rank ?? null;
  const platz =
    rang == null
      ? null
      : 1 + gameState.teams.filter((t) => t.teamId !== teamId && ligaDerSaisonVon(gameState, t.teamId) === meine && (tabelle[t.teamId]?.rank ?? Infinity) < rang).length;
  return {
    liga: meine === "liga1" ? "Liga 1" : meine === "liga2" ? "Liga 2" : null,
    platz,
    punkte: typeof eigen.points === "number" ? Math.round(eigen.points * 10) / 10 : null,
  };
}

export type WinterNachricht = { id: string; teamId: string; titel: string; text: string };

/** Wechsel der anderen in dieser Pause, die neuesten zuerst. Nur Verbuchtes, keine Gerüchte. */
export function winterNachrichten(gameState: GameState, teamId: string, anzahl: number): WinterNachricht[] {
  const spieltag = gameState.matchdayState.matchdayId;
  const gesehen = new Set<string>();
  const liste: WinterNachricht[] = [];
  for (let i = gameState.transferHistory.length - 1; i >= 0 && liste.length < anzahl; i -= 1) {
    const e = gameState.transferHistory[i]!;
    if (e.seasonId !== gameState.season.id || e.matchdayId !== spieltag) continue;
    if (e.transferType === "contract_exit" || gesehen.has(e.playerId) || e.toTeamId === teamId || e.fromTeamId === teamId) continue;
    const nameSpieler = e.playerName ?? gameState.players.find((p) => p.id === e.playerId)?.name;
    if (!nameSpieler) continue;
    const kaeufer = e.toTeamId ?? e.zielKlubId ?? null;
    const geld = e.fee > 0 ? formatTransfermarktCurrency(e.fee) : "ablösefrei";
    if (e.toTeamId) {
      liste.push({ id: e.id, teamId: e.toTeamId, titel: `${klubName(gameState, e.toTeamId)} holen ${nameSpieler}`, text: e.fromTeamId ? `${geld} an ${klubName(gameState, e.fromTeamId)}.` : `${geld}.` });
    } else if (e.fromTeamId) {
      liste.push({ id: e.id, teamId: e.fromTeamId, titel: `${klubName(gameState, e.fromTeamId)} verkaufen ${nameSpieler}`, text: kaeufer ? `${geld} von ${klubName(gameState, kaeufer)}.` : `${geld}.` });
    } else continue;
    gesehen.add(e.playerId);
  }
  return liste;
}

const halb = (wert: number) => Math.max(0.5, Math.round(wert * 2) / 2);

/** Schrittweite des Reglers: etwa fünf Prozent des Marktwerts, mindestens eine halbe Einheit. */
export const preisSchritt = (marktwert: number) => halb(marktwert * 0.05);

/** Vorschlag für „Dein Preis“: ein Viertel über Marktwert, nie unter dem, was geboten ist; höchstens das Vierfache. */
export function preisVorschlag(marktwert: number, gebot: number): number {
  const vorschlag = Math.round(Math.max(marktwert * 1.25, gebot * 1.1));
  return marktwert > 0 ? Math.min(Math.max(vorschlag, 1), halb(marktwert * 4)) : Math.max(vorschlag, 1);
}

/** Vorschlag für „Dein Gebot“: aus dem, was man über den Marktwert weiß (Spanne: die Mitte), nie aus dem wahren Wert. */
export const gebotVorschlag = (sicht: { von: number; bis: number }) => halb((sicht.von + sicht.bis) / 2);

/** Neues Gebot auf eine Forderung: die Mitte zwischen Gebot und Forderung. */
export const gegenVorschlag = (gebot: number, forderung: number) => halb((gebot + forderung) / 2);
