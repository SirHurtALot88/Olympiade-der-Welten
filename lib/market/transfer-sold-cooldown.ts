import { spieltagNummer } from "@/lib/season/spieltag-kennung";
import type { GameState, TransferHistoryEntry } from "@/lib/data/olyDataTypes";
import { ermittleFensterSaisonId } from "@/lib/foundation/transfer-window-zuordnung";

export const SOLD_PLAYER_SEASON_COOLDOWN_BLOCKER = "player_sold_this_season_unavailable";
export const SOLD_PLAYER_SEASON_COOLDOWN_OVERRIDE_WARNING = "player_sold_this_season_cooldown_override";

/**
 * Der Sperrcode MIT Parametern (Chris 22.11.: „… in Saison X — erst wieder ab Transferfenster Saison Y verfuegbar“):
 * `player_sold_this_season_unavailable:<art>:<saisonX>:<saisonY>` mit art `sell` (Verkauf, gilt fuer alle) oder `contract_exit` (aufgeloester Vertrag, nur alter Klub). Der Grundcode bleibt Praefix,
 * Pruefungen vergleichen mit `istSoldCooldownBlocker`.
 */
export function baueSoldCooldownBlocker(ban: Pick<SoldPlayerSeasonBan, "art" | "verkauftInSaison" | "freiAbSaison">): string {
  return `${SOLD_PLAYER_SEASON_COOLDOWN_BLOCKER}:${ban.art}:${ban.verkauftInSaison}:${ban.freiAbSaison}`;
}
export function istSoldCooldownBlocker(grund: string): boolean {
  return grund === SOLD_PLAYER_SEASON_COOLDOWN_BLOCKER || grund.startsWith(`${SOLD_PLAYER_SEASON_COOLDOWN_BLOCKER}:`);
}

export type SoldPlayerSeasonBan = {
  playerId: string;
  seasonId: string;
  fromTeamId: string;
  transferId: string;
  happenedAt: string;
  source: string | null;
  fee: number | null;
  /** "sell" = verkauft, "contract_exit" = Vertrag aufgeloest (ein AUSGELAUFENER Vertrag sperrt nicht, s. `istAusgelaufenerVertrag`). */
  art: "sell" | "contract_exit";
  /** `null` = alle Teams gesperrt (Verkauf); sonst nur dieser Klub (Vertragsaufloesung, Chris 22.12.). */
  nurFuerTeamId: string | null;
  /** Saison, in der verkauft bzw. der Vertrag aufgeloest wurde (Anzeige). */
  verkauftInSaison: string;
  /** Erste Saison, in deren Transferfenster der Spieler wieder kaufbar ist. */
  freiAbSaison: string;
};

function saisonNr(id: string): number | null {
  const m = /(\d+)\s*$/.exec(id);
  return m ? Number(m[1]) : null;
}

function naechsteSaisonId(id: string): string {
  const n = saisonNr(id);
  return n == null ? id : id.replace(/(\d+)\s*$/, String(n + 1));
}

/**
 * Ist dieser Historien-Eintrag ein AUSGELAUFENER Vertrag? Die Aufloesung eines laufenden Vertrags wird auch als `contract_exit` gebucht,
 * traegt aber eigene `source`/`phase` (`contract-dissolution-service.ts`) und ist kein Auslaufen.
 */
export function istAusgelaufenerVertrag(entry: Pick<TransferHistoryEntry, "transferType" | "source" | "phase">): boolean {
  return entry.transferType === "contract_exit" && entry.source !== "contract_dissolution_accepted" && entry.phase !== "contract_dissolution";
}

/**
 * Ist dieser Eintrag eine VERTRAGSAUFLOESUNG? Entweder die angenommene Aufloesung (`contract_exit`) oder die Abgabe ohne Kaeufer gegen
 * Abfindung (`sell` mit `aufloesung`, `abgabe-aufloesung.ts`).
 */
export function istVertragsAufloesung(entry: Pick<TransferHistoryEntry, "transferType" | "source" | "phase" | "aufloesung">): boolean {
  if (entry.transferType === "sell") return entry.aufloesung === true;
  return entry.transferType === "contract_exit" && !istAusgelaufenerVertrag(entry);
}

/** Je Spieler der juengste Abgang (Verkauf oder Vertragsende) im Verlauf. */
function juengsteAbgaenge(history: TransferHistoryEntry[]) {
  const abgaenge = new Map<string, TransferHistoryEntry>();
  for (const entry of history) {
    if ((entry.transferType !== "sell" && entry.transferType !== "contract_exit") || entry.fromTeamId == null) continue;
    const bisher = abgaenge.get(entry.playerId);
    if (!bisher || Date.parse(entry.happenedAt) >= Date.parse(bisher.happenedAt)) abgaenge.set(entry.playerId, entry);
  }
  return abgaenge;
}

/**
 * MINDEST-ABLOESE BEI DER RUECKKEHR. Seit 22.12. darf auch der alte Klub einen Spieler nach Vertragsende sofort wieder holen. Hat er am
 * Vertragsende Geld fuer ihn bekommen (laufende Spiele ohne `vertragsendeOhneGeld`), zahlt er fuer die Rueckholung mindestens diesen
 * Betrag: sonst waere „auslaufen lassen und billiger zurueckholen“ ein Gewinn ohne Gegenwert. Ohne Zahlung am Vertragsende: 0.
 * Gilt in der Saison des Vertragsendes und der folgenden.
 */
export function rueckkehrMindestAbloese(gameState: GameState, playerId: string, teamId: string): number {
  const abgang = juengsteAbgaenge(gameState.transferHistory ?? []).get(playerId);
  if (!abgang || abgang.fromTeamId !== teamId || !istAusgelaufenerVertrag(abgang)) return 0;
  const aktuell = saisonNr(gameState.season.id);
  const damals = saisonNr(abgang.seasonId);
  if (aktuell == null || damals == null || aktuell - damals > 1) return 0;
  return Math.max(0, abgang.fee ?? 0);
}

/**
 * VERKAUFS-SPERRE (Chris 22.11.: „wenn ein Spieler verkauft wurde, dann ist er fuer ALLE Teams eine Season geblockt, erst wieder im
 * naechsten Transferfenster verfuegbar“). Massgeblich ist der juengste Abgang des Spielers:
 *   - VERKAUF: gesperrt fuer jedes Team (Mensch wie KI);
 *   - VERTRAGSAUFLOESUNG (Chris 22.12.): sofort frei fuer alle, gesperrt NUR fuer den alten Klub (sonst waere Aufloesen und billiger
 *     Zurueckholen ein Trick);
 *   - AUSGELAUFENER Vertrag: sperrt niemanden, auch den alten Klub nicht (Chris 22.12.: „wenn ein vertrag nun ausläuft ist er NICHT mehr
 *     gesperrt!!!“). Ob der Spieler zurueckwill, entscheidet er selbst (`assessFreeAgentDispositionTowardTeam`).
 * Dauer: Abgang in der laufenden Saison bis zum Fenster der naechsten Saison; Verkauf am Saisonende der Vorsaison (gehoert laut
 * `ermittleFensterSaisonId` ins laufende Fenster) und Aufloesung der Vorsaison im laufenden Fenster.
 * Es gilt sofort fuer jeden Spielstand (kein Stempel).
 */
const BAN_CACHE = new WeakMap<object, Map<string, Map<string, SoldPlayerSeasonBan>>>();

/** Alle Sperren der Saison. Vor dem Sperren eines Teams `sperreGiltFuer` fragen: eine Aufloesung trifft nur den alten Klub. */
export function buildSoldPlayerSeasonBans(gameState: GameState, seasonId = gameState.season.id) {
  const history = gameState.transferHistory as unknown as object;
  const cache = BAN_CACHE.get(history);
  const hit = cache?.get(seasonId);
  if (hit) return hit;
  const bans = new Map<string, SoldPlayerSeasonBan>();
  const letzteSpieltage = new Map<string, number>();
  for (const e of gameState.transferHistory) {
    const n = spieltagNummer(e.matchdayId);
    if (n != null && n > (letzteSpieltage.get(e.seasonId) ?? 0)) letzteSpieltage.set(e.seasonId, n);
  }
  const proSaison = gameState.season?.matchdayIds?.length ?? null;
  const aktuell = saisonNr(seasonId);
  for (const entry of juengsteAbgaenge(gameState.transferHistory ?? []).values()) {
    if (entry.fromTeamId == null || istAusgelaufenerVertrag(entry)) continue;
    const aufloesung = istVertragsAufloesung(entry);
    let gesperrt = false;
    if (entry.seasonId === seasonId) {
      gesperrt = true;
    } else if (aktuell != null && saisonNr(entry.seasonId) === aktuell - 1) {
      gesperrt =
        entry.transferType === "contract_exit" ||
        ermittleFensterSaisonId(entry, letzteSpieltage, proSaison) === seasonId;
    }
    if (!gesperrt) continue;
    bans.set(entry.playerId, {
      playerId: entry.playerId,
      seasonId: entry.seasonId,
      fromTeamId: entry.fromTeamId,
      transferId: entry.id,
      happenedAt: entry.happenedAt,
      source: entry.source ?? null,
      fee: entry.fee ?? null,
      art: aufloesung ? "contract_exit" : "sell",
      nurFuerTeamId: aufloesung ? entry.fromTeamId : null,
      verkauftInSaison: entry.seasonId,
      freiAbSaison: naechsteSaisonId(seasonId),
    });
  }
  (cache ?? BAN_CACHE.set(history, new Map()).get(history)!).set(seasonId, bans);
  return bans;
}

/** Trifft die Sperre dieses Team? `teamId: null` (keine Teamsicht) fragt nur nach Sperren fuer alle. */
export function sperreGiltFuer(ban: Pick<SoldPlayerSeasonBan, "nurFuerTeamId">, teamId: string | null): boolean {
  return ban.nurFuerTeamId == null || ban.nurFuerTeamId === teamId;
}

export function getSoldPlayerSeasonBan(input: { gameState: GameState; playerId: string; teamId: string | null; seasonId?: string }) {
  const ban = buildSoldPlayerSeasonBans(input.gameState, input.seasonId ?? input.gameState.season.id).get(input.playerId);
  return ban && sperreGiltFuer(ban, input.teamId) ? ban : null;
}

export function isPlayerSoldThisSeason(input: { gameState: GameState; playerId: string; teamId: string | null; seasonId?: string }) {
  return getSoldPlayerSeasonBan(input) != null;
}

export function isPlayerTransferBuyBlocked(input: { gameState: GameState; playerId: string; teamId: string | null; seasonId?: string }) {
  return isPlayerSoldThisSeason(input);
}
