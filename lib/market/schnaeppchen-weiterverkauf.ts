/**
 * KEINE GELDMASCHINE MIT „ZU HABEN“ (27.12., Konzept Abschnitt 4.10, Doku `docs/regeln/zu-haben.md`): wer einen Spieler unter Marktwert von einem KI-Klub holt und im
 * selben oder nächsten Fenster weiterverkauft, bekommt als Grundlage höchstens seinen Kaufpreis. Danach zählt wieder der Verkaufswert.
 * Gelesen wird nur die Transfer-Historie (Ablöse und damaliger Marktwert stehen dort); nichts wird zusätzlich gemerkt.
 */
import type { GameState, RosterEntry, TransferHistoryEntry } from "@/lib/data/olyDataTypes";
import { istAuslandKlubId } from "@/lib/market/ausland-direktkauf";
import { steuertKiTeam } from "@/lib/market/transferliste";
import { zuHabenAktivFuer } from "@/lib/resolve/zu-haben";
import { parseSeasonNumber } from "@/lib/season/season-economy-factors";

/**
 * Laufende Nummer des Transferfensters: je Saison zwei (vor der Hinrunde, zur Saisonmitte). `index` ist der Spieltag (0-basiert), ohne Angabe der Saisonanfang.
 * Die Buchungen der Winterpause hängen am letzten Spieltag der Hinrunde, die nach dem letzten Spieltag zählen schon zum nächsten Sommer.
 */
export function fensterNummer(saison: number, index: number, spieltage: number): number {
  if (index < 0 || spieltage < 2) return saison * 2;
  if (index >= spieltage - 1) return saison * 2 + 2;
  return saison * 2 + (index >= Math.floor(spieltage / 2) - 1 ? 1 : 0);
}

function nummerVon(gameState: GameState, seasonId: string, matchdayId: string | null | undefined): number {
  const ids = gameState.season.matchdayIds ?? [];
  // Spieltags-Kennungen früherer Saisons sind gleich aufgebaut; steht eine nicht drin, zählt der Saisonanfang.
  return fensterNummer(parseSeasonNumber(seasonId), matchdayId ? ids.indexOf(matchdayId) : -1, ids.length);
}

const JE_HISTORIE = new WeakMap<object, Map<string, TransferHistoryEntry>>();

function letzterKauf(gameState: GameState, teamId: string, playerId: string): TransferHistoryEntry | null {
  const historie = gameState.transferHistory ?? [];
  let karte = JE_HISTORIE.get(historie);
  if (!karte) {
    karte = new Map();
    for (const e of historie) {
      if (e.transferType !== "buy" || !e.toTeamId) continue;
      const schluessel = `${e.toTeamId}|${e.playerId}`;
      const bisher = karte.get(schluessel);
      if (!bisher || e.happenedAt > bisher.happenedAt) karte.set(schluessel, e);
    }
    JE_HISTORIE.set(historie, karte);
  }
  return karte.get(`${teamId}|${playerId}`) ?? null;
}

/**
 * Höchste Verkaufs-Grundlage dieses Kaderplatzes: der bezahlte Preis, solange das Schnäppchen frisch ist; sonst `null` (keine Grenze).
 * Nur Menschen-Teams, nur Käufe von KI-Klubs unter Marktwert.
 */
export function schnaeppchenGrundlage(gameState: GameState, roster: Pick<RosterEntry, "teamId" | "playerId">): number | null {
  if (!gameState.seasonState.zuHaben || !zuHabenAktivFuer(gameState) || steuertKiTeam(gameState, roster.teamId)) return null;
  const kauf = letzterKauf(gameState, roster.teamId, roster.playerId);
  if (!kauf || !(kauf.fee > 0) || !(kauf.fee < kauf.marketValue)) return null;
  const von = kauf.fromTeamId;
  if (!von || !(istAuslandKlubId(von) || steuertKiTeam(gameState, von))) return null;
  const jetzt = nummerVon(gameState, gameState.season.id, gameState.matchdayState.matchdayId);
  return jetzt - nummerVon(gameState, kauf.seasonId, kauf.matchdayId) <= 1 ? kauf.fee : null;
}

/** Deckelt, was ein KI-Klub (Liga, Ausland, Transferliste) für ein frisches Schnäppchen zahlt: höchstens den Kaufpreis. Sonst bleibt der Betrag. */
export function hoechstensKaufpreis(gameState: GameState, verkaeuferTeamId: string, playerId: string, betrag: number): number {
  const hoechstens = schnaeppchenGrundlage(gameState, { teamId: verkaeuferTeamId, playerId });
  return hoechstens != null && betrag > hoechstens ? hoechstens : betrag;
}
