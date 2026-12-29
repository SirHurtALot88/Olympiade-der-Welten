/**
 * SCHULDEN (29.12., Teil des Klub-Geldplans): wann gilt ein Klub als zu hoch verschuldet? Eigene Datei ohne Markt-Importe, damit auch die Kaufsperre
 * (`ki-kredit-sperre.ts`) und der Vermittler sie lesen koennen. Ablauf: `ki-schulden-verkauf.ts`, Doku `docs/regeln/klub-geldplan.md`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { MAX_TERM_SEASONS, SAISON_KREDIT_AUFSTOCKEN_RATEN_GRENZE } from "@/lib/finance/kredit-konditionen-rein";
import { abstiegsLage } from "@/lib/contracts/abstiegs-wagnis";
import { erwarteteEinnahmenFuer } from "@/lib/finance/sponsor-erwartung";
import { getTeamControlSettings } from "@/lib/foundation/team-control-settings";
import { klubGeldplanAktivFuer } from "@/lib/resolve/klub-geldplan";

export const SCHULDEN_VERKAUF = {
  /** Jahresraten aller offenen Kredite im Verhaeltnis zu den festen Einnahmen (derselbe Deckel wie beim Saison-Kredit). `@stellschraube` */
  ratenGrenze: SAISON_KREDIT_AUFSTOCKEN_RATEN_GRENZE,
  /** Nie unter diesen Kader verkaufen; danach wird auf den Pflichtkader aufgefuellt. `@stellschraube` */
  kaderBoden: 9,
  /** Der ganze Schuldentopf (alle offenen Kredite) hoechstens so viel mal die festen Jahreseinnahmen. `@stellschraube` */
  topfGrenze: 1,
  /** Hoechstens so viele neue Kredite je KI-Klub und Saison. `@stellschraube` */
  kredite: 2,
  /** Puffer auf den Bedarf laut Vorschau, damit ein Kredit reicht statt vieler kleiner. `@stellschraube` */
  puffer: 0.1,
  /** Kein neuer Kredit laeuft laenger (Chris 29.12.). `@stellschraube` */
  laufzeitMax: 5,
  /** KI: kleine Kredite kurz. Bis `bis` C hoechstens `saisons` Saisons. `@stellschraube` */
  laufzeitNachGroesse: [{ bis: 5, saisons: 1 }, { bis: 15, saisons: 2 }, { bis: 30, saisons: 3 }],
  /** Schon in der Saison verkauft, wer tiefer als so viele C oder als dieser Anteil der Jahreseinnahmen im Minus ist (was zuerst eintritt). `@stellschraube` */
  tiefesMinus: 20,
  tiefesMinusAnteil: 0.25,
  /** Dauerlast = (Gehaelter + Jahresraten) / feste Einnahmen. Ueber 1 ist sie hoechstens so viele Saisons in Folge erlaubt ... `@stellschraube` */
  dauerlastSaisons: 2,
  /** ... und ueber diesem Wert gar nicht. `@stellschraube` */
  dauerlastSofort: 1.2,
} as const;

const runde = (wert: number) => Math.round(wert * 100) / 100;

export type SchuldenLage = {
  /** Jahresraten aller offenen Kredite (auch im Verzug). */
  rate: number;
  einnahmen: number;
  schuld: number;
  verzug: boolean;
  zuHoch: boolean;
};

/** Je Stand einmal gerechnet: die Einnahmen-Vorschau ist teuer und wird beim Markt je Bieter gefragt. */
const lageMerker = new WeakMap<GameState, Map<string, SchuldenLage>>();

export function schuldenLage(gameState: GameState, teamId: string): SchuldenLage {
  let jeTeam = lageMerker.get(gameState);
  if (!jeTeam) lageMerker.set(gameState, (jeTeam = new Map()));
  let lage = jeTeam.get(teamId);
  if (!lage) jeTeam.set(teamId, (lage = rechneSchuldenLage(gameState, teamId)));
  return lage;
}

function rechneSchuldenLage(gameState: GameState, teamId: string): SchuldenLage {
  const offen = (gameState.seasonState.loans ?? []).filter(
    (loan) => loan.borrowerTeamId === teamId && (loan.status === "active" || loan.status === "defaulted"),
  );
  const einnahmen = erwarteteEinnahmenFuer(gameState, teamId);
  const rate = runde(offen.reduce((summe, loan) => summe + (loan.installmentPerSeason ?? 0), 0));
  const schuld = runde(offen.reduce((summe, loan) => summe + loan.principalOutstanding, 0));
  const verzug = offen.some((loan) => loan.status === "defaulted");
  const ueberDeckel = einnahmen > 0 && (rate > einnahmen * SCHULDEN_VERKAUF.ratenGrenze + 1e-9 || schuld > einnahmen * SCHULDEN_VERKAUF.topfGrenze + 1e-9);
  return { rate, einnahmen, schuld, verzug, zuHoch: schuld > 0 && (verzug || ueberDeckel) };
}

/** Gehaelter plus alle Jahresraten im Verhaeltnis zu den festen Einnahmen (0 ohne Einnahmen). */
export function dauerlastQuote(gameState: GameState, teamId: string): number {
  const lage = schuldenLage(gameState, teamId);
  const gehaelter = gameState.rosters.filter((r) => r.teamId === teamId).reduce((summe, r) => summe + (r.salary ?? 0), 0);
  return lage.einnahmen > 0 ? (gehaelter + lage.rate) / lage.einnahmen : 0;
}

/** Sofort ueber 120 %, oder die dritte Saison in Folge ueber 100 % (gezaehlt beim Saisonwechsel, `seasonState.dauerlast`). */
export function dauerlastZuHoch(gameState: GameState, teamId: string): boolean {
  const quote = dauerlastQuote(gameState, teamId);
  if (quote > SCHULDEN_VERKAUF.dauerlastSofort + 1e-9) return true;
  return quote > 1 + 1e-9 && (gameState.seasonState.dauerlast?.[teamId]?.jahre ?? 0) > SCHULDEN_VERKAUF.dauerlastSaisons;
}

/** Einmal je Saison (vor dem ersten Spieltag): wie viele Saisons in Folge traegt ein KI-Klub schon mehr, als er fest einnimmt? */
export function zaehleDauerlast(gameState: GameState, teamIds: readonly string[]): GameState {
  if (!regelNeu(gameState)) return gameState;
  const saison = gameState.season.id;
  const stand = { ...(gameState.seasonState.dauerlast ?? {}) };
  let geaendert = false;
  for (const teamId of teamIds) {
    if (stand[teamId]?.seasonId === saison || saisonBegonnen(gameState, teamId)) continue;
    stand[teamId] = { seasonId: saison, jahre: dauerlastQuote(gameState, teamId) > 1 + 1e-9 ? (stand[teamId]?.jahre ?? 0) + 1 : 0 };
    geaendert = true;
  }
  return geaendert ? { ...gameState, seasonState: { ...gameState.seasonState, dauerlast: stand } } : gameState;
}

const regelNeu = (gameState: GameState) => klubGeldplanAktivFuer(gameState, gameState.matchdayState?.matchdayId ?? null);
const istKi = (gameState: GameState, teamId: string) => getTeamControlSettings(gameState, teamId)?.controlMode === "ai";

/** Ist in dieser Saison schon ein Spieltag des Teams gebucht? Davor liegt die Abrechnung vom Saisonende. */
export function saisonBegonnen(gameState: GameState, teamId: string): boolean {
  const saison = gameState.seasonState.seasonId ?? gameState.season.id;
  return (gameState.seasonState.spieltagFinanzen ?? []).some((zeile) => zeile.seasonId === saison && zeile.teamId === teamId);
}

/** Der Vorstand greift ein: frisch auf- oder abgestiegen, Schulden, und die Gehaelter liegen ueber den festen Einnahmen. */
function vorstandGreiftEin(gameState: GameState, teamId: string, lage: SchuldenLage): boolean {
  if (lage.schuld <= 0 || lage.einnahmen <= 0) return false;
  const gehaelter = gameState.rosters.filter((r) => r.teamId === teamId).reduce((summe, r) => summe + (r.salary ?? 0), 0);
  if (gehaelter <= lage.einnahmen) return false;
  const logs = gameState.seasonState.leagueMovementLogs ?? [];
  if (logs[logs.length - 1]?.promotedTeamIds?.includes(teamId)) return true;
  const abstieg = abstiegsLage(gameState, teamId);
  return abstieg === "spart" || abstieg === "gescheitert";
}

/** Verschuldeter KI-Klub unter der Regel: er verkauft und kauft ueber dem Pflichtkader niemanden dazu. */
export function istInSchuldenNot(gameState: GameState, teamId: string): boolean {
  if (!regelNeu(gameState) || !istKi(gameState, teamId)) return false;
  const lage = schuldenLage(gameState, teamId);
  if (lage.zuHoch || dauerlastZuHoch(gameState, teamId) || vorstandGreiftEin(gameState, teamId, lage)) return true;
  const kasse = gameState.teams.find((t) => t.teamId === teamId)?.cash ?? 0;
  const tief = Math.min(SCHULDEN_VERKAUF.tiefesMinus, lage.einnahmen > 0 ? lage.einnahmen * SCHULDEN_VERKAUF.tiefesMinusAnteil : SCHULDEN_VERKAUF.tiefesMinus);
  return kasse < (saisonBegonnen(gameState, teamId) ? -tief : -0.05);
}

/** KI-Klubs, deren Schulden in diesem Fenster abgebaut werden muessen. Leer, wenn die Regel aus ist. */
export function klubsMitSchuldenNot(gameState: GameState, teamIds: readonly string[]): string[] {
  return teamIds.filter((teamId) => istInSchuldenNot(gameState, teamId));
}

export function kreditDeckelAktiv(gameState: GameState): boolean {
  return regelNeu(gameState);
}

/** Die laengste Laufzeit eines neuen Kredits: fuer alle 5 Saisons, KI-Klubs zahlen kleine Betraege schneller zurueck. */
export function laufzeitDeckel(gameState: GameState, teamId: string, betrag: number): number {
  if (!regelNeu(gameState)) return MAX_TERM_SEASONS;
  const stufe = istKi(gameState, teamId) ? SCHULDEN_VERKAUF.laufzeitNachGroesse.find((s) => betrag <= s.bis) : undefined;
  return stufe?.saisons ?? SCHULDEN_VERKAUF.laufzeitMax;
}

export const KREDIT_SPERRE_TOPF = "debt_cap_income";

/** Warum dieses Team gerade keinen neuen Kredit ueber `betrag` bekommt; `null` = erlaubt. Der Notkredit der Kasse fragt nicht hier. */
export function kreditSperrGrund(gameState: GameState, teamId: string, betrag: number): string | null {
  if (!regelNeu(gameState)) return null;
  const lage = schuldenLage(gameState, teamId);
  if (lage.einnahmen > 0 && lage.schuld + betrag > lage.einnahmen * SCHULDEN_VERKAUF.topfGrenze + 1e-9) return KREDIT_SPERRE_TOPF;
  // Chris (29.12.): hoechstens zwei Kredite je Saison, auch fuer Menschen; danach Dispo.
  const neu = (gameState.seasonState.loans ?? []).filter((l) => l.borrowerTeamId === teamId && l.originatedSeasonId === gameState.season.id);
  if (neu.length >= SCHULDEN_VERKAUF.kredite) return "kredit_max_je_saison";
  if (!istKi(gameState, teamId)) return null;
  if (lage.verzug) return "distress_defaulted_debt";
  return dauerlastZuHoch(gameState, teamId) ? "kredit_dauerlast" : null;
}

/** KI unter der Regel: keine Aufstockung (jeder Nachschlag ist ein eigener Kredit, hoechstens zwei je Saison) und kein ungefragter Notkredit -- sonst Dispo. */
export function kiAbrechnungAmSaisonende(gameState: GameState, teamId: string): boolean {
  return regelNeu(gameState) && istKi(gameState, teamId);
}

/** Jahresraten fuer den 40-%-Deckel: unter der Regel zaehlt jeder laufende Kredit mit seiner vollen Jahresrate, auch ein geplatzter. */
export function ratenFuerDeckel(gameState: GameState, teamId: string, rateDerSaison: number): number {
  return regelNeu(gameState) ? Math.max(rateDerSaison, schuldenLage(gameState, teamId).rate) : rateDerSaison;
}

/** Fuer andere KI-Bausteine (Kaeufe, Topspieler-Ziel): darf dieser Klub gerade noch `betrag` leihen? Ohne Stempel immer ja. */
export function darfNochLeihen(gameState: GameState, teamId: string, betrag = 1): boolean {
  return kreditSperrGrund(gameState, teamId, betrag) === null;
}
