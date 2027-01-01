/**
 * KAUF-RECHNUNG, HOCHTRADEN (Stempel `kaufRechnung`, Doku `docs/regeln/kauf-rechnung.md`). Chris 01.01.: entwickeln ist stark, aber der Kauf eines
 * fertigen Spielers muss sich auch lohnen, und Abloesen muessen fliessen, damit man sich hochtraden kann.
 *
 * Drei Dinge, alle weich: (1) Verkaufserloes ist zuerst Transfergeld, (2) ein fertiger, klar besserer Spieler zaehlt mehr, (3) der Wiederverkaufswert
 * mindert den gefuehlten Preis. Wie stark (2) und (3) wirken, haengt an der Kasse: ein knapper Klub rechnet fast wie vorher. Budget, Gehaltsrahmen,
 * Vorstandssperre und Preisgrenzen bleiben, niemand verschuldet sich dadurch.
 */
import { alterVonSpieler } from "@/lib/alter/lebenslauf";
import type { GameState } from "@/lib/data/olyDataTypes";
import { istGeldverleiher } from "@/lib/finance/geldverleiher";
import { istHandelsklub } from "@/lib/finance/handelsklub";
import { kaderNachWert } from "@/lib/market/stars-halten";
import { steuertKiTeam } from "@/lib/market/transferliste";
import { kaufRechnungFuer } from "@/lib/resolve/kauf-rechnung";
import { getLeagueOf } from "@/lib/season/league-split";

/** `@stellschraube` */
export const KAUF_RECHNUNG_WERTE = {
  /** Anteil des Marktwerts, den ein junger Spieler beim Wiederverkauf vom Preis nimmt. */
  wiederverkauf: 0.5,
  /** Bis zu diesem Alter voller Wiederverkaufswert, ab `alterNull` keiner mehr. */
  alterVoll: 27,
  alterNull: 33,
  /** Alter unbekannt. */
  alterUnbekannt: 0.5,
  /** Fertig und klar besser: so viel mehr zaehlt seine Staerke. */
  sofort: 0.35,
  fertigAb: 23,
  fertigBis: 31,
  /** Klar besser = so viel wertvoller als der so vielte eigene Spieler. */
  rang: 8,
  klarBesser: 1.15,
  /** So viel eines Verkaufserloeses ist zuerst fuer neue Spieler da. */
  erloesAnteil: 0.8,
  /** Auch der Erloes der so vielen Vorsaisons zaehlt noch, was davon nicht ausgegeben ist. */
  erloesSaisons: 2,
  /** So stark senkt offener Erloes hoechstens die Schwelle (Teiler 1 + eifer). */
  eifer: 1,
} as const;

function gilt(gameState: GameState, teamId: string): boolean {
  return kaufRechnungFuer(gameState) === "neu" && steuertKiTeam(gameState, teamId) && !istGeldverleiher(gameState, teamId) && !istHandelsklub(gameState, teamId);
}

const klarBesserAb = (gameState: GameState, teamId: string) =>
  (kaderNachWert(gameState, teamId)[KAUF_RECHNUNG_WERTE.rang - 1]?.mw ?? 0) * KAUF_RECHNUNG_WERTE.klarBesser;

/** 0 bis 1: Kasse gegen ein Jahresgehalt des Kaders (2. Liga: gegen zwei). */
function geldLage(gameState: GameState, teamId: string): number {
  const gehaelter = kaderNachWert(gameState, teamId).reduce((s, z) => s + (z.eintrag.salary ?? 0), 0);
  const kasse = gameState.teams.find((t) => t.teamId === teamId)?.cash ?? 0;
  if (!(gehaelter > 0)) return 0;
  const jahre = getLeagueOf(gameState, teamId) === "liga2" ? 2 : 1;
  return Math.min(1, Math.max(0, kasse / (jahre * gehaelter)));
}

/** Noch nicht wieder angelegter Verkaufserloes dieser und der letzten beiden Saisons (hoechstens, was in der Kasse liegt). */
export function offenerErloes(gameState: GameState, teamId: string): number {
  if (!gilt(gameState, teamId)) return 0;
  const nummer = /(\d+)$/.exec(gameState.season.id)?.[1];
  const saisons = new Set([gameState.season.id]);
  for (let i = 1; nummer && i <= KAUF_RECHNUNG_WERTE.erloesSaisons; i++) saisons.add(gameState.season.id.replace(/\d+$/, String(Number(nummer) - i)));
  let rein = 0;
  let raus = 0;
  for (const h of gameState.transferHistory ?? []) {
    if (!saisons.has(h.seasonId)) continue;
    if (h.transferType === "sell" && h.fromTeamId === teamId) rein += Math.max(0, h.netCashImpact ?? h.fee ?? 0);
    if (h.transferType === "buy" && h.toTeamId === teamId) raus += Math.max(0, h.fee ?? 0);
  }
  const kasse = gameState.teams.find((t) => t.teamId === teamId)?.cash ?? 0;
  return Math.max(0, Math.min(kasse, KAUF_RECHNUNG_WERTE.erloesAnteil * rein - raus));
}

/** Verkaufserloes ist zuerst Transfergeld: solange welcher offen ist, ruecken klare Verstaerkungen vor. */
export function erloesEifer(gameState: GameState, teamId: string, basis: (marktwert: number) => number): (marktwert: number) => number {
  const offen = offenerErloes(gameState, teamId);
  if (!(offen > 0)) return basis;
  const ab = klarBesserAb(gameState, teamId);
  return (marktwert) => (marktwert > ab ? basis(marktwert) * (1 + KAUF_RECHNUNG_WERTE.eifer * Math.min(1, offen / marktwert)) : basis(marktwert));
}

/** Anteil am Wiederverkaufswert nach Alter (1 jung, 0 alt). */
export function wiederverkaufNachAlter(alter: number | null | undefined): number {
  const { alterVoll, alterNull, alterUnbekannt } = KAUF_RECHNUNG_WERTE;
  if (alter == null) return alterUnbekannt;
  return Math.min(1, Math.max(0, (alterNull - alter) / (alterNull - alterVoll)));
}

/** Zusatzfelder fuer die Nutzenrechnung eines Kaufziels; `null`, wo die Regel nicht greift. */
export function kaufRechnungFuerKlub(gameState: GameState, teamId: string): ((playerId: string, marktwert: number) => { wiederverkauf: number; sofortFaktor: number }) | null {
  if (!gilt(gameState, teamId)) return null;
  const lage = geldLage(gameState, teamId);
  const ab = klarBesserAb(gameState, teamId);
  const w = KAUF_RECHNUNG_WERTE;
  return (playerId, marktwert) => {
    const alter = alterVonSpieler(gameState, playerId);
    const fertig = marktwert > ab && (alter == null || (alter >= w.fertigAb && alter <= w.fertigBis));
    return {
      wiederverkauf: w.wiederverkauf * marktwert * wiederverkaufNachAlter(alter) * lage,
      sofortFaktor: fertig ? 1 + w.sofort * lage : 1,
    };
  };
}
