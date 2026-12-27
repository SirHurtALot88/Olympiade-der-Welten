/**
 * MARKTRUNDEN, ANZEIGE (K4, `docs/regeln/ki-marktrunden.md`): Namen der drei Runden, was seit der letzten Runde passiert ist und
 * die Angebots-Leiter eines Klubs, der nachlegt. Rein, nur öffentliche Zahlen (Gebote an mich, abgeschlossene Wechsel).
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { angeboteDerSaison } from "@/lib/market/angebot-lesen";

export const MARKT_RUNDEN_NAMEN = ["Auftakt", "Gegenangebote", "Deadline Day"] as const;

export const MARKT_RUNDEN_UNTER = ["Wer jemanden will, meldet sich.", "Wer abgeblitzt ist, legt nach.", "Danach ist Schluss mit Ablösen."] as const;

/** Höchstens so viele Zeilen „Seit der letzten Runde“. */
export const MARKT_FEED_ZEILEN = 5;

export type MarktFeedZeile = {
  id: string;
  art: "wechsel" | "nachgelegt" | "ausgestiegen";
  playerId: string;
  text: string;
  /** Betrifft mein Team: steht oben. */
  mein: boolean;
};

const zahl = (wert: number) => `${wert.toLocaleString("de-DE", { maximumFractionDigits: 1 })} C`;

/** Was seit der letzten Runde passiert ist, das Wichtigste zuerst. `runde`: die laufende Runde (1 bis 3). */
export function marktRundenFeed(gameState: GameState, teamId: string, runde: number): MarktFeedZeile[] {
  const klub = (id: string | null) => gameState.teams.find((t) => t.teamId === id)?.name ?? "Ein Klub von außen";
  const spieler = (id: string) => gameState.players.find((p) => p.id === id)?.name ?? "Ein Spieler";
  const zeilen: MarktFeedZeile[] = [];
  const offen = new Map(angeboteDerSaison(gameState).filter((a) => a.status === "offen" || a.status === "gegenforderung").map((a) => [a.id, a]));

  for (const eintrag of gameState.seasonState.kiNachfassen ?? []) {
    if (eintrag.seasonId !== gameState.season.id || eintrag.verkaeuferTeamId !== teamId) continue;
    // Nur, was im Schritt vor dieser Runde entschieden wurde: `saisonAbschnitt` hängt in der Marktwoche „:rN“ an.
    const inRunde = /:r(\d+)$/.exec(eintrag.abschnitt ?? "")?.[1];
    if (Number(inRunde ?? 1) !== Math.max(1, runde)) continue;
    const neues = eintrag.neuesAngebotId ? offen.get(eintrag.neuesAngebotId) : null;
    if (neues) {
      zeilen.push({ id: `nach-${eintrag.id}`, art: "nachgelegt", playerId: eintrag.playerId, mein: true, text: `${klub(eintrag.kaeuferTeamId)}: neues Gebot für ${spieler(eintrag.playerId)}, ${zahl(neues.betrag)}.` });
    } else if (eintrag.art === "aufgegeben") {
      zeilen.push({ id: `raus-${eintrag.id}`, art: "ausgestiegen", playerId: eintrag.playerId, mein: true, text: `${klub(eintrag.kaeuferTeamId)} ist bei ${spieler(eintrag.playerId)} raus.` });
    }
  }

  const stand = gameState.seasonState.kiMarktRunden;
  const schritt = runde <= 1 ? "auftakt" : `runde${runde - 1}`;
  const wechsel = stand?.seasonId === gameState.season.id ? (stand.wechsel[schritt] ?? []) : [];
  for (const w of wechsel) {
    zeilen.push({
      id: `wechsel-${w.playerId}-${w.zuTeamId}`,
      art: "wechsel",
      playerId: w.playerId,
      mein: w.vonTeamId === teamId || w.zuTeamId === teamId,
      text: `${spieler(w.playerId)} geht von ${klub(w.vonTeamId)} zu ${klub(w.zuTeamId)} (${zahl(w.betrag)}).`,
    });
  }
  return zeilen.sort((a, b) => Number(b.mein) - Number(a.mein)).slice(0, MARKT_FEED_ZEILEN);
}

export type MarktGebotStufe = { id: string; betrag: number; offen: boolean };

/** Was der Spieler zu diesem Gebot sagt (nur beim Nachlegen), sonst `null`. */
export function umworbenSatz(gameState: GameState, angebotId: string): string | null {
  return gameState.seasonState.kiNachfassen?.find((e) => e.neuesAngebotId === angebotId)?.reaktion?.satz ?? null;
}

/** Alle Gebote desselben Klubs für denselben Spieler in dieser Saison, ältestes zuerst. Leer, wenn es nur eines ist. */
export function gebotsLeiter(gameState: GameState, kaeuferTeamId: string, playerId: string): MarktGebotStufe[] {
  const alle = angeboteDerSaison(gameState).filter((a) => a.kaeuferTeamId === kaeuferTeamId && a.playerId === playerId);
  if (alle.length < 2) return [];
  return alle.map((a) => ({ id: a.id, betrag: a.betrag, offen: a.status === "offen" }));
}
