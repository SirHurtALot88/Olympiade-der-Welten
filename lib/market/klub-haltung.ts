/**
 * KLUB-HALTUNG, DER WENDEPUNKT (Stempel `klubHaltung`, Doku `docs/regeln/klub-haltung.md`). Chris 01.01.: Verkaufsgewinne sind gut, aber danach muss der
 * Turnaround kommen; langfristig zaehlt der Kaderwert, und der geht vor Gebaeuden.
 *
 *   aufbau      Kasse unter der Schwelle: verkaufen und sparen wie sonst.
 *   wendepunkt  Geld da, Kaderwert unter der Mitte der eigenen Liga: kein Leistungstraeger geht, Verstaerkungen ruecken vor.
 *   angriff     Geld da, Kaderwert in der oberen Haelfte: hoechstens ein Leistungstraeger ohne Ersatz je Saison.
 *
 * Wer Geld braucht, dessen Vertrag auslaeuft, wer nicht verlaengern will, frei gegeben ist oder ueber `bisAlter` ist, darf immer gehen.
 * Nur Klubs, die die KI fuehrt; Geldverleiher und Handelsklub leben vom Verkaufen.
 */
import { alterVonSpieler } from "@/lib/alter/lebenslauf";
import type { GameState } from "@/lib/data/olyDataTypes";
import { istGeldverleiher } from "@/lib/finance/geldverleiher";
import { istHandelsklub } from "@/lib/finance/handelsklub";
import { offenerErloes } from "@/lib/market/kauf-rechnung";
import { kaderNachWert } from "@/lib/market/stars-halten";
import { steuertKiTeam } from "@/lib/market/transferliste";
import { istFreigegeben } from "@/lib/contracts/vertrag-freigeben";
import { klubHaltungAktivFuer } from "@/lib/resolve/klub-haltung";
import { getLeagueOf } from "@/lib/season/league-split";

/** `@stellschraube` */
export const KLUB_HALTUNG_WERTE = {
  /** Leistungstraeger = die so vielen wertvollsten Spieler des Klubs. */
  kern: 6,
  bisAlter: 30,
  /** Geld da = Kasse mindestens dieses Vielfache der Jahresgehaelter; die 2. Liga muss wirtschaften. */
  geldLiga1: 1,
  geldLiga2: 2,
  /** Ersatz = in dieser Saison gekauft mit mindestens diesem Anteil am Marktwert des Verkauften. */
  ersatzAnteil: 0.7,
  /** Teiler der Lohnt-sich-Schwelle fuer Spieler, die den Kader heben. */
  eifer: 1.5,
  /** Vor dem Bauen bleibt Geld fuer einen Kauf in der Groesse des so vielten eigenen Spielers. */
  kaufRang: 3,
} as const;

export type KlubLage = "aufbau" | "wendepunkt" | "angriff";

const kaderwert = (gameState: GameState, teamId: string) => kaderNachWert(gameState, teamId).reduce((s, z) => s + z.mw, 0);

function ligaMitte(gameState: GameState, teamId: string): number {
  const liga = getLeagueOf(gameState, teamId);
  const werte = gameState.teams
    .filter((t) => getLeagueOf(gameState, t.teamId) === liga)
    .map((t) => kaderwert(gameState, t.teamId))
    .sort((a, b) => a - b);
  const mitte = Math.floor(werte.length / 2);
  return werte.length % 2 ? werte[mitte]! : ((werte[mitte - 1] ?? 0) + (werte[mitte] ?? 0)) / 2;
}

function gilt(gameState: GameState, teamId: string): boolean {
  return klubHaltungAktivFuer(gameState) && steuertKiTeam(gameState, teamId) && !istGeldverleiher(gameState, teamId) && !istHandelsklub(gameState, teamId);
}

export function klubLage(gameState: GameState, teamId: string): KlubLage {
  if (!gilt(gameState, teamId)) return "aufbau";
  const gehaelter = kaderNachWert(gameState, teamId).reduce((s, z) => s + (z.eintrag.salary ?? 0), 0);
  const kasse = gameState.teams.find((t) => t.teamId === teamId)?.cash ?? 0;
  const schwelle = getLeagueOf(gameState, teamId) === "liga2" ? KLUB_HALTUNG_WERTE.geldLiga2 : KLUB_HALTUNG_WERTE.geldLiga1;
  if (!(gehaelter > 0) || kasse < schwelle * gehaelter) return "aufbau";
  return kaderwert(gameState, teamId) < ligaMitte(gameState, teamId) ? "wendepunkt" : "angriff";
}

/** Marktwerte der Leistungstraeger, die in dieser Saison verkauft oder zugesagt sind und noch keinen Ersatz haben. */
export function offeneLuecken(gameState: GameState, teamId: string): number[] {
  const kader = kaderNachWert(gameState, teamId);
  const grenze = kader[KLUB_HALTUNG_WERTE.kern - 1]?.mw ?? 0;
  const mwVon = new Map(kader.map((z) => [z.eintrag.playerId, z.mw] as const));
  const saison = (gameState.transferHistory ?? []).filter((h) => h.seasonId === gameState.season.id);
  const zugesagt = (gameState.seasonState.auslandsAngebotListe ?? []).filter(
    (a) => a.seasonId === gameState.season.id && a.teamId === teamId && a.status === "angenommen" && mwVon.has(a.playerId),
  );
  const verkauft = [
    ...saison.filter((h) => h.transferType === "sell" && h.fromTeamId === teamId).map((h) => h.marketValue ?? 0),
    ...zugesagt.map((a) => mwVon.get(a.playerId)!),
  ]
    .filter((mw) => mw > 0 && mw >= grenze)
    .sort((a, b) => b - a);
  const zugaenge = saison
    .filter((h) => h.transferType === "buy" && h.toTeamId === teamId && mwVon.has(h.playerId))
    .map((h) => mwVon.get(h.playerId)!)
    .sort((a, b) => b - a);
  // Jeder Zugang ersetzt hoechstens einen Verkauf, der groesste zuerst.
  return verkauft.filter((mw) => {
    const i = zugaenge.findIndex((z) => z >= KLUB_HALTUNG_WERTE.ersatzAnteil * mw);
    if (i >= 0) zugaenge.splice(i, 1);
    return i < 0;
  });
}

/** Gibt der Klub diesen Spieler jetzt nicht her? Gilt fuer jeden Verkaufsweg der KI. */
export function haltungHaelt(gameState: GameState, teamId: string, playerId: string): boolean {
  if (!gilt(gameState, teamId)) return false;
  const kader = kaderNachWert(gameState, teamId);
  const rang = kader.findIndex((z) => z.eintrag.playerId === playerId);
  if (rang < 0 || rang >= KLUB_HALTUNG_WERTE.kern) return false;
  const eintrag = kader[rang]!.eintrag;
  if ((eintrag.contractLength ?? 0) <= 1 || istFreigegeben(gameState, eintrag)) return false;
  const nein = gameState.seasonState.starsNein;
  if (nein?.seasonId === gameState.season.id && nein.spieler[teamId]?.includes(playerId)) return false;
  const alter = alterVonSpieler(gameState, playerId);
  if (alter != null && alter > KLUB_HALTUNG_WERTE.bisAlter) return false;
  const lage = klubLage(gameState, teamId);
  return lage === "wendepunkt" || (lage === "angriff" && offeneLuecken(gameState, teamId).length > 0);
}

/** Verstaerkungs-Eifer: im Wendepunkt oder mit offener Luecke ruecken Spieler vor, die den Kader heben. */
export function haltungsEifer(gameState: GameState, teamId: string, basis: (marktwert: number) => number): (marktwert: number) => number {
  const lage = klubLage(gameState, teamId);
  if (lage === "aufbau") return basis;
  const luecke = offeneLuecken(gameState, teamId)[0];
  if (lage !== "wendepunkt" && luecke == null) return basis;
  const sechster = kaderNachWert(gameState, teamId)[KLUB_HALTUNG_WERTE.kern - 1]?.mw ?? 0;
  const ab = luecke == null ? sechster : Math.min(sechster, KLUB_HALTUNG_WERTE.ersatzAnteil * luecke);
  return (marktwert) => (marktwert > ab ? basis(marktwert) * KLUB_HALTUNG_WERTE.eifer : basis(marktwert));
}

/**
 * KADER VOR GEBAEUDEN (Chris 01.01.): so viel bleibt fuer den Kader liegen, bevor die KI baut. Abstand zur Liga-Mitte plus ein Verstaerkungskauf,
 * abzueglich dessen, was sie in dieser Saison schon fuer Spieler ausgegeben hat. Weich: was darueber liegt, darf in Gebaeude.
 */
export function kaderVorGebaeudeReserve(gameState: GameState, teamId: string): number {
  if (!gilt(gameState, teamId)) return 0;
  const ziel = Math.max(0, ligaMitte(gameState, teamId) - kaderwert(gameState, teamId)) + (kaderNachWert(gameState, teamId)[KLUB_HALTUNG_WERTE.kaufRang - 1]?.mw ?? 0);
  const ausgegeben = (gameState.transferHistory ?? [])
    .filter((h) => h.seasonId === gameState.season.id && h.transferType === "buy" && h.toTeamId === teamId)
    .reduce((s, h) => s + Math.max(0, h.fee ?? 0), 0);
  // KAUF_RECHNUNG: Verkaufserloes ist zuerst Transfergeld, er wird nicht verbaut.
  return Math.max(0, ziel - ausgegeben, offenerErloes(gameState, teamId));
}
