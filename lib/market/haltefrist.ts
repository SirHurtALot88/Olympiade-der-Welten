/**
 * HALTEFRIST DER KI-KLUBS (29.12., Stempel `haltefrist`, Doku `docs/regeln/haltefrist.md`).
 *
 * Chris: „kaufen, wieder verkaufen, das ist ja legit eigentlich. Darf nur jetzt nicht ein Schema sein, dass man staendig hin und her kauft.“
 *
 * EINE Stelle fuer beide Fragen: darf ein KI-Klub diesen Spieler schon wieder abgeben (`haltefristSperrt`), und hat er ihn gerade selbst
 * abgegeben (`kiRueckholSperre`)? Diese beiden treffen nur KI-Klubs; `schonGewechseltImFenster` gilt fuer alle. Browser-tauglich (nur Lesen und Rechnen).
 */
import type { GameState, TransferHistoryEntry } from "@/lib/data/olyDataTypes";
import { gehaltUeberGrenze } from "@/lib/finance/klub-geldplan";
import { gemerktJe } from "@/lib/foundation/rechen-merker";
import { getTeamControlSettings } from "@/lib/foundation/team-control-settings";
import { createDefaultTeamStrategyProfile } from "@/lib/foundation/team-strategy-profiles";
import { NULA_BUY_TRANSFER_SOURCE } from "@/lib/foundation/ensure-nula-on-project-suicide";
import { istAuslandKlubId } from "@/lib/market/ausland-direktkauf";
import { listenEintragFuer } from "@/lib/market/transferliste";
import { haltefristAktivFuer, haltefristGestreutFuer } from "@/lib/resolve/haltefrist";
import { isSeasonEndPhase } from "@/lib/season/season-transition-chain";
import { isSeasonOne, isSeasonOneDraftBuySource } from "@/lib/season/transfer-season-policy";

/** `@stellschraube` */
export const HALTEFRIST_WERTE = {
  /** So viele Transferfenster (Saisonmitte, Saisonwechsel) muss er bleiben: 2 = eine Saison. */
  fenster: 2,
  /** Gestreut (30.12.): je Kauf zwischen so vielen Fenstern, 3 bis 4 = anderthalb bis zwei Saisons. */
  gestreutVon: 3,
  gestreutBis: 4,
  /** Laeuft der Vertrag vorher aus, darf der Klub bei diesem Anteil der Kaeufe doch im letzten Fenster davor verkaufen. */
  letzteChance: 0.5,
  /** Ein Angebot ab diesem Vielfachen dessen, was er gekostet hat (mindestens Marktwert beim Kauf), darf den Klub umstimmen. */
  angebotFaktor: 1.15,
  /** Ab diesem Wert „mit Gewinn weiterdrehen“ im Strategieprofil (0 bis 10) handelt ein Klub aus Ueberzeugung und haelt keine Frist. */
  haendlerAb: 8,
} as const;

const nummer = (id: string | null | undefined) => Number(/(\d+)\s*$/.exec(id ?? "")?.[1] ?? 0);

/** Laufende Nummer des Transferfensters: Saisonwechsel = gerade, Saisonmitte = ungerade. */
function fensterVon(gameState: GameState, seasonId: string | null | undefined, matchdayId: string | null | undefined, saisonende = false): number {
  const spieltage = gameState.season?.matchdayIds?.length || 20;
  const spieltag = nummer(matchdayId) || 1;
  if (saisonende || spieltag >= spieltage) return (nummer(seasonId) + 1) * 2;
  return nummer(seasonId) * 2 + (spieltag > Math.floor(spieltage / 2) ? 1 : 0);
}

function fensterJetzt(gameState: GameState): number {
  return fensterVon(gameState, gameState.season.id, gameState.matchdayState?.matchdayId, isSeasonEndPhase(gameState.gamePhase ?? "season_active"));
}

const DRAFT_PICKS = new WeakMap<object, Set<string>>();

/** Die Picks des Draft-Verlaufs als "Klub|Spieler". Ein Mensch-Pick steht im Transferverlauf wie ein Marktkauf, nur hier ist er erkennbar. */
function draftPicks(gameState: GameState): Set<string> {
  const verlauf = gameState.seasonState.ligaDraft?.verlauf;
  if (!verlauf) return new Set();
  let picks = DRAFT_PICKS.get(verlauf);
  if (!picks) {
    picks = new Set(verlauf.filter((v) => v.art === "pick").map((v) => `${v.teamId}|${v.playerId}`));
    DRAFT_PICKS.set(verlauf, picks);
  }
  return picks;
}

/**
 * Startkader: in Saison 1 vor dem ersten Spieltag gedraftet oder aufgefuellt (auch Nula). Steht als "buy" im Verlauf, ist aber kein Kauf im Sinne
 * der Frist und kein Wechsel. KI-Picks tragen die Quelle `ai_roster_fill`, Menschen-Picks nur die Marktquelle, dafuer stehen sie im Draft-Verlauf.
 * Dieselbe Quelle `ai_roster_fill` traegt spaeteres Auffuellen (ab Spieltag 2 oder ab Saison 2) — das bleibt gesperrt.
 */
function istDraftZugang(gameState: GameState, e: TransferHistoryEntry): boolean {
  if (!isSeasonOne(e.seasonId) || (nummer(e.matchdayId) || 1) !== 1) return false;
  return isSeasonOneDraftBuySource(e.source) || e.source === NULA_BUY_TRANSFER_SOURCE || draftPicks(gameState).has(`${e.toTeamId}|${e.playerId}`);
}

type Verlauf = { zugang: Map<string, TransferHistoryEntry>; abgang: Map<string, TransferHistoryEntry> };
const VERLAUF = new WeakMap<object, Verlauf>();

/** Der Verlauf ist nicht sortiert (neue Buchungen stehen teils vorn, teils hinten): es zaehlt das juengste Fenster, nicht die Reihenfolge. */
function merkeJuengsten(gameState: GameState, map: Map<string, TransferHistoryEntry>, key: string, e: TransferHistoryEntry) {
  const bisher = map.get(key);
  if (!bisher || fensterVon(gameState, e.seasonId, e.matchdayId) >= fensterVon(gameState, bisher.seasonId, bisher.matchdayId)) map.set(key, e);
}

/** Je Verlaufs-Array einmal: letzter Zugang und letzter Verkauf je Klub und Spieler. */
function verlaufVon(gameState: GameState): Verlauf {
  const traeger = gameState.transferHistory as unknown as object;
  let v = VERLAUF.get(traeger);
  if (!v) {
    v = { zugang: new Map(), abgang: new Map() };
    for (const e of gameState.transferHistory ?? []) {
      if (e.transferType === "buy" && e.toTeamId) merkeJuengsten(gameState, v.zugang, `${e.toTeamId}|${e.playerId}`, e);
      if (e.transferType === "sell" && e.fromTeamId) merkeJuengsten(gameState, v.abgang, `${e.fromTeamId}|${e.playerId}`, e);
    }
    VERLAUF.set(traeger, v);
  }
  return v;
}

function istKiKlub(gameState: GameState, teamId: string): boolean {
  return !istAuslandKlubId(teamId) && (getTeamControlSettings(gameState, teamId)?.controlMode ?? "ai") === "ai";
}

const haendler = new Map<string, boolean>();

/** Die Philosophie gehoert dem KLUB (Grundprofil), wie beim Handelsklub. */
function istHaendler(gameState: GameState, teamId: string): boolean {
  let wert = haendler.get(teamId);
  if (wert === undefined) {
    const team = gameState.teams.find((t) => t.teamId === teamId);
    wert = team ? (createDefaultTeamStrategyProfile(team, null).bias?.sellForProfitAggression ?? 0) >= HALTEFRIST_WERTE.haendlerAb : false;
    haendler.set(teamId, wert);
  }
  return wert;
}

/** Fester Wuerfel je Kauf (FNV-1a), 0 bis 1: derselbe Spielstand rechnet immer dasselbe. */
function wuerfel(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}

/**
 * Wie viele Fenster der Klub diesen Zugang haelt. Fest: 2. Gestreut (30.12.): je Kauf 3 oder 4, damit nicht alle genau eine Saison spaeter
 * gehen. Waere der Vertrag dann schon ausgelaufen, gibt ihn die Haelfte der Kaeufe im letzten Fenster davor frei (sonst verlaengern oder ziehen lassen).
 */
export function haltefristFenster(gameState: GameState, zugang: TransferHistoryEntry): number {
  const { fenster, gestreutVon, gestreutBis, letzteChance } = HALTEFRIST_WERTE;
  if (!haltefristGestreutFuer(gameState)) return fenster;
  const kauf = `${zugang.toTeamId}|${zugang.playerId}|${zugang.seasonId}|${zugang.matchdayId}`;
  const dauer = gestreutVon + Math.floor(wuerfel(kauf) * (gestreutBis - gestreutVon + 1));
  const laufzeit = zugang.remainingContractLength;
  if (!laufzeit) return dauer;
  // Ein Winterkauf zaehlt die angebrochene Saison mit: sein letztes Fenster liegt eines frueher.
  const letztes = Math.max(fenster, laufzeit * 2 - 1 - (fensterVon(gameState, zugang.seasonId, zugang.matchdayId) % 2));
  return dauer > letztes && wuerfel(`letzte|${kauf}`) < letzteChance ? letztes : dauer;
}

/**
 * Haelt der KI-Klub den Spieler noch fest? `angebot`: was gerade geboten wird (ohne Angebot zaehlt nur die Lage des Klubs).
 * EINE gemeinsame Frage fuer alle Verkaufswege (auch „Stars halten“). Ausnahmen: Kasse im Minus, Haendler-Klub, Fehlkauf (Chris 22.12.,
 * `ki-fehlkauf.md`), Angebot mit Gewinn (ab 1,15 x), Gehaelter ueber Grenze oder Einnahmen.
 */
export function haltefristSperrt(gameState: GameState, teamId: string, playerId: string, angebot?: number | null): boolean {
  if (!haltefristAktivFuer(gameState) || !istKiKlub(gameState, teamId)) return false;
  const zugang = verlaufVon(gameState).zugang.get(`${teamId}|${playerId}`);
  if (!zugang || istDraftZugang(gameState, zugang)) return false; // Startkader (Draft) und eigene Leute ohne Zugang: frei
  if (fensterJetzt(gameState) - fensterVon(gameState, zugang.seasonId, zugang.matchdayId) >= haltefristFenster(gameState, zugang)) return false;
  if ((gameState.teams.find((t) => t.teamId === teamId)?.cash ?? 0) < 0) return false;
  if (istHaendler(gameState, teamId)) return false;
  if (listenEintragFuer(gameState, teamId, playerId)?.grund === "fehlkauf") return false;
  const gekostet = Math.max((zugang.fee ?? 0) + (zugang.handgeld ?? 0), zugang.marketValue ?? 0);
  if (angebot != null && gekostet > 0 && angebot >= gekostet * HALTEFRIST_WERTE.angebotFaktor - 0.01) return false;
  // Zu teurer Kader: der Klub darf immer abbauen, sonst verschaerft die Frist die Schere. Zuletzt gefragt (teuerste Rechnung).
  return !gemerktJe("haltefrist-gehalt", gameState, teamId, () => gehaltUeberGrenze(gameState, teamId));
}

/** Sommer (auch Saisonende davor) und jeder Spieltag der Saison als eigener Platz: was davor gebucht wurde, gehoert zum selben Fenster. */
function fensterPlatz(gameState: GameState, seasonId: string, matchdayId: string | null | undefined, saisonende = false): string {
  const spieltag = nummer(matchdayId) || 1;
  return saisonende || spieltag >= (gameState.season?.matchdayIds?.length || 20) ? `${nummer(seasonId) + 1}:1` : `${nummer(seasonId)}:${spieltag}`;
}

const WECHSEL = new WeakMap<object, Map<string, TransferHistoryEntry[]>>();

/**
 * HOECHSTENS EIN WECHSEL JE FENSTER (Chris 29.12.), fuer ALLE Klubs, auch die von Menschen: ist der Spieler in diesem Fenster schon gewechselt
 * (angekommen oder ins Ausland gegangen)? Der Startdraft ist kein Wechsel. Vertrag aufloesen bleibt moeglich.
 */
export function schonGewechseltImFenster(gameState: GameState, playerId: string): boolean {
  if (!haltefristAktivFuer(gameState)) return false;
  const traeger = gameState.transferHistory as unknown as object;
  let wechsel = WECHSEL.get(traeger);
  if (!wechsel) {
    wechsel = new Map();
    for (const e of gameState.transferHistory ?? []) {
      if (e.transferType !== "buy" && !(e.transferType === "sell" && e.zielKlubId)) continue;
      const liste = wechsel.get(e.playerId);
      if (liste) liste.push(e);
      else wechsel.set(e.playerId, [e]);
    }
    WECHSEL.set(traeger, wechsel);
  }
  const jetzt = fensterPlatz(gameState, gameState.season.id, gameState.matchdayState?.matchdayId, isSeasonEndPhase(gameState.gamePhase ?? "season_active"));
  return (wechsel.get(playerId) ?? []).some((e) => fensterPlatz(gameState, e.seasonId, e.matchdayId) === jetzt && !istDraftZugang(gameState, e));
}

/** Hat dieser KI-Klub den Spieler innerhalb der Frist selbst verkauft? Dann holt er ihn nicht zurueck. */
export function kiRueckholSperre(gameState: GameState, teamId: string, playerId: string): boolean {
  if (!haltefristAktivFuer(gameState) || !istKiKlub(gameState, teamId)) return false;
  const abgang = verlaufVon(gameState).abgang.get(`${teamId}|${playerId}`);
  // Gestreut: auch das Zurueckholen wartet mindestens anderthalb Saisons, sonst liegt es genau eine Saison spaeter.
  const frist = haltefristGestreutFuer(gameState) ? HALTEFRIST_WERTE.gestreutVon : HALTEFRIST_WERTE.fenster;
  return abgang != null && fensterJetzt(gameState) - fensterVon(gameState, abgang.seasonId, abgang.matchdayId) < frist;
}
