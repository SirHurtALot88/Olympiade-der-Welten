/**
 * KEINE GELDMASCHINE MIT „ZU HABEN“ (27.12., Konzept Abschnitt 4.10, Doku `docs/regeln/zu-haben.md`): wer einen Spieler unter Marktwert von einem KI-Klub holt und im
 * selben oder nächsten Fenster weiterverkauft, bekommt als Grundlage höchstens seinen Kaufpreis. Danach zählt wieder der Verkaufswert.
 * Gelesen wird nur die Transfer-Historie (Ablöse und damaliger Marktwert stehen dort); nichts wird zusätzlich gemerkt.
 */
import { istReinerKiKlub } from "@/lib/ai/ki-delegierte-transfers";
import type { GameState, RosterEntry, TransferHistoryEntry } from "@/lib/data/olyDataTypes";
import { wechselKlubs } from "@/lib/foundation/wechsel-wege";
import { istAuslandKlubId } from "@/lib/market/ausland-direktkauf";
import { marktKaufpreisFuer } from "@/lib/market/markt-preis-gleich";
import { vertragslosWeiterverkaufAktivFuer } from "@/lib/resolve/vertragslos-weiterverkauf";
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

/** Ab diesem Vielfachen des Marktwerts beim Kauf gilt der Spieler als entwickelt (kleine Schwankungen zählen nicht). */
export const ENTWICKELT_AB = 1.1;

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
  const vertragslos = vertragslosHoechstpreis(gameState, roster);
  if (vertragslos != null) return vertragslos;
  if (!gameState.seasonState.zuHaben || !zuHabenAktivFuer(gameState) || istReinerKiKlub(gameState, roster.teamId)) return null;
  const kauf = letzterKauf(gameState, roster.teamId, roster.playerId);
  if (!kauf || !(kauf.fee > 0) || !(kauf.fee < kauf.marketValue)) return null;
  // Käufe bei Klubs unserer Ligen tragen den Verkäufer nur in der Gegenbuchung. Nachgetragen mit derselben Regel wie die Vertragslosen (nur neue Spiele).
  const von = kauf.fromTeamId ?? (vertragslosWeiterverkaufAktivFuer(gameState) ? wechselKlubs(gameState, kauf).vonId : null);
  if (!von || !(istAuslandKlubId(von) || istReinerKiKlub(gameState, von))) return null;
  return nochFrisch(gameState, kauf) ? kauf.fee : null;
}

/** Untergrenze, wenn er gar nichts gekostet hat: ein Preis von 0 ließe sich nicht buchen, ein Gewinn von unter 0,5 C lohnt keine Maschine. */
export const VERTRAGSLOS_MINDESTGRUNDLAGE = 0.5;

/**
 * VERTRAGSLOS_WEITERVERKAUF (27.12., nur neue Spiele, Doku `docs/regeln/vertragslos-weiterverkauf.md`): wer vertragslos geholt wurde (Ablöse 0) und im selben
 * oder nächsten Fenster weitergeht, bringt von KI-Klubs höchstens das, was er gekostet hat (Handgeld), plus was sein Marktwert seitdem gestiegen ist. Ohne
 * Sprung bei 10 %: nur die Entwicklung zahlt sich aus, nie das Umsonst-Holen. Nur Menschen-Teams; `null` = keine Grenze.
 */
export function vertragslosHoechstpreis(gameState: GameState, roster: Pick<RosterEntry, "teamId" | "playerId">): number | null {
  if (!vertragslosWeiterverkaufAktivFuer(gameState) || istReinerKiKlub(gameState, roster.teamId)) return null;
  const kauf = letzterKauf(gameState, roster.teamId, roster.playerId);
  if (!kauf || kauf.fromTeamId || kauf.fee !== 0 || !imSelbenOderNaechstenFenster(gameState, kauf)) return null;
  const spieler = gameState.players.find((p) => p.id === roster.playerId);
  const heute = spieler ? marktKaufpreisFuer(spieler, gameState) : null;
  const zuwachs = heute != null && kauf.marketValue > 0 ? Math.max(0, heute - kauf.marketValue) : 0;
  return Math.max(VERTRAGSLOS_MINDESTGRUNDLAGE, Math.round(((kauf.handgeld ?? 0) + zuwachs) * 100) / 100);
}

function imSelbenOderNaechstenFenster(gameState: GameState, kauf: TransferHistoryEntry): boolean {
  const jetzt = nummerVon(gameState, gameState.season.id, gameState.matchdayState.matchdayId);
  return jetzt - nummerVon(gameState, kauf.seasonId, kauf.matchdayId) <= 1;
}

/** Selbes oder nächstes Fenster und nicht entwickelt. */
function nochFrisch(gameState: GameState, kauf: TransferHistoryEntry): boolean {
  if (!imSelbenOderNaechstenFenster(gameState, kauf)) return false;
  // Wer ihn weitergebracht hat, darf daran verdienen: ist der Marktwert seit dem Kauf deutlich gestiegen, gilt keine Grenze.
  const spieler = gameState.players.find((p) => p.id === kauf.playerId);
  const marktwertJetzt = spieler ? marktKaufpreisFuer(spieler, gameState) : null;
  return !(marktwertJetzt != null && marktwertJetzt >= kauf.marketValue * ENTWICKELT_AB);
}

/**
 * VERTRAGSLOS GEHOLT (nur Handgeld, Ablöse 0) und noch frisch: die Bieter beim Vermittler zahlen höchstens den Marktwert. Sonst brächte erst das Überbieten
 * mehrerer Klubs das Doppelte für jemanden, der eben noch umsonst zu haben war. Nur Menschen-Teams; `null` = keine Grenze.
 */
export function vertragslosGrenze(gameState: GameState, roster: Pick<RosterEntry, "teamId" | "playerId">): number | null {
  if (istReinerKiKlub(gameState, roster.teamId)) return null;
  const kauf = letzterKauf(gameState, roster.teamId, roster.playerId);
  if (!kauf || kauf.fromTeamId || kauf.fee !== 0 || !nochFrisch(gameState, kauf)) return null;
  const spieler = gameState.players.find((p) => p.id === roster.playerId);
  return (spieler ? marktKaufpreisFuer(spieler, gameState) : null) ?? kauf.marketValue;
}

/** Deckelt, was ein KI-Klub (Liga, Ausland, Transferliste) für ein frisches Schnäppchen zahlt: höchstens den Kaufpreis. Sonst bleibt der Betrag. */
export function hoechstensKaufpreis(gameState: GameState, verkaeuferTeamId: string, playerId: string, betrag: number): number {
  const hoechstens = schnaeppchenGrundlage(gameState, { teamId: verkaeuferTeamId, playerId });
  return hoechstens != null && betrag > hoechstens ? hoechstens : betrag;
}
