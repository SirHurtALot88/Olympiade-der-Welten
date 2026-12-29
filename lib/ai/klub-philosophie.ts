/**
 * KLUB-PHILOSOPHIE (29.12., Teil `philosophie` der Spur Menschen, Doku `docs/regeln/klub-philosophie.md`).
 *
 * Chris (29.12.): „es müssen nicht immer nur lücken gestopft werden - teams haben ihre eigene agenda … man kauft erfolgreich wenn man seine team
 * philosphie erfüllt! zb wizards kaufen erstaml viel mental und wenn sie dar rihctig stark sind dann expandieren sie und wenn sie nicht top 5 in
 * mental sind müssten sie dort noch n peak player eher kaufen als in die breite zu gehen und lücken zu stopfen!“
 *
 * Quelle ist die Identität des Klubs (`teamIdentities`, POW/SPE/MEN/SOC, Sportchef schon eingerechnet): die höchste Achse ist die Hauptachse, ihr
 * Anteil an der Summe sagt, wie stark der Klub eine Linie hat (ein Allrounder hat keine). Gemessen wird wie die Kaderstärke: die besten sechs.
 * Alles hier GEWICHTET nur (Reihenfolge, Preis beim Abgeben); Geld, Kaderpflicht und Aufstellung entscheidet weiter die Rechnung davor.
 */
import { istKiTeam } from "@/lib/ai/ki-merkliste";
import { managerGeschmackFuer } from "@/lib/ai/manager-geschmack";
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { MINDESTKADER } from "@/lib/resolve/kader-regel";
import { menschenTeilAktiv } from "@/lib/resolve/menschen-regel";
import { getLeagueOf } from "@/lib/season/league-split";

export const PHILOSOPHIE_TEIL = "philosophie";

export type Achse = "pow" | "spe" | "men" | "soc";
export type AchsWerte = Record<Achse, number>;
export const ACHSEN: readonly Achse[] = ["pow", "spe", "men", "soc"];
export const ACHSEN_NAME: Record<Achse, string> = { pow: "Power", spe: "Speed", men: "Mental", soc: "Social" };

export const PHILOSOPHIE = {
  /** Anteil der Hauptachse an der Identität: darunter hat der Klub keine Linie, ab `anteilVoll` die volle. */
  anteilAb: 0.28,
  anteilVoll: 0.45,
  /** Ab diesem Anteil zählt die zweite Achse als Nebenachse. */
  nebenAb: 0.2,
  /** Ziel: unter den besten so vielen der Liga auf der Hauptachse. */
  ziel: 5,
  /** Stärke = Schnitt der besten so vielen (wie die Kaderstärke). */
  beste: 6,
  /** Spitzenspieler = mindestens so gut wie der Schnitt der besten so vielen eigenen. */
  spitzeAus: 3,
  /** Linie noch nicht stark: Aufschlag für Spitzenspieler und Verstärkung auf der Hauptachse, Abschlag für alles daneben. */
  spitze: 1.2,
  hebt: 0.5,
  daneben: 0.4,
  /** Linie steht: Hauptachse halten, Nebenachse ausbauen. */
  spitzeSteht: 0.3,
  neben: 0.5,
  /** Buendeln: so viele Spieler abseits der Linie stellt der Klub zum Verkauf, solange die Linie fehlt (Geld und Gehalt fuer einen Spitzenspieler). */
  abgaben: 2,
  /** Schutz der Kerntraeger gegen das Ausland: so viel mehr verlangt der Klub. */
  auslandSchutz: 1.3,
} as const;

export type Philosophie = {
  haupt: Achse;
  neben: Achse | null;
  /** 0 (keine Linie) bis 1. */
  staerke: number;
  /** Rang auf der Hauptachse in der eigenen Liga (1 = bester). */
  rang: number;
  steht: boolean;
  /** Sportchef: −1 Spezialist bis +1 Allrounder. */
  breite: number;
  /** Eigene Werte auf Haupt- und Nebenachse, stärkste zuerst. */
  eigen: number[];
  eigenNeben: number[];
  /** Grundbedarf offen (Kader unter dem Minimum): dann zählt die Linie nicht. */
  grundbedarf: boolean;
};

export function achsWerte(spieler: Pick<Player, "coreStats"> | null | undefined): AchsWerte {
  const k = spieler?.coreStats;
  return { pow: k?.pow ?? 0, spe: k?.spe ?? 0, men: k?.men ?? 0, soc: k?.soc ?? 0 };
}

const schnitt = (werte: readonly number[], n: number) => werte.slice(0, n).reduce((s, w) => s + w, 0) / Math.max(1, n);

type Lauf = { kader: Map<string, AchsWerte[]>; jeTeam: Map<string, Philosophie | null> };
const laeufe = new WeakMap<GameState, Lauf>();

function laufFuer(gameState: GameState): Lauf {
  let lauf = laeufe.get(gameState);
  if (lauf) return lauf;
  const spieler = new Map(gameState.players.map((p) => [p.id, p] as const));
  const kader = new Map<string, AchsWerte[]>();
  for (const r of gameState.rosters) {
    const liste = kader.get(r.teamId);
    const werte = achsWerte(spieler.get(r.playerId));
    if (liste) liste.push(werte);
    else kader.set(r.teamId, [werte]);
  }
  laeufe.set(gameState, (lauf = { kader, jeTeam: new Map() }));
  return lauf;
}

const sortiert = (kader: readonly AchsWerte[], achse: Achse) => kader.map((w) => w[achse]).sort((a, b) => b - a);

function baue(gameState: GameState, teamId: string): Philosophie | null {
  if (!istKiTeam(gameState, teamId)) return null;
  const identity = gameState.teamIdentities.find((i) => i.teamId === teamId);
  if (!identity) return null;
  const summe = ACHSEN.reduce((s, a) => s + Math.max(0, identity[a] ?? 0), 0);
  if (summe <= 0) return null;
  const [haupt, zweite] = [...ACHSEN].sort((a, b) => (identity[b] ?? 0) - (identity[a] ?? 0)) as [Achse, Achse];
  const anteil = (identity[haupt] ?? 0) / summe;
  const staerke = Math.max(0, Math.min(1, (anteil - PHILOSOPHIE.anteilAb) / (PHILOSOPHIE.anteilVoll - PHILOSOPHIE.anteilAb)));
  if (staerke <= 0) return null;
  const neben = (identity[zweite] ?? 0) / summe >= PHILOSOPHIE.nebenAb ? zweite : null;
  const lauf = laufFuer(gameState);
  const kader = lauf.kader.get(teamId) ?? [];
  const eigen = sortiert(kader, haupt);
  const meine = schnitt(eigen, PHILOSOPHIE.beste);
  const liga = getLeagueOf(gameState, teamId);
  const rang =
    1 +
    gameState.teams.filter(
      (t) => t.teamId !== teamId && getLeagueOf(gameState, t.teamId) === liga && schnitt(sortiert(lauf.kader.get(t.teamId) ?? [], haupt), PHILOSOPHIE.beste) > meine,
    ).length;
  return {
    haupt,
    neben,
    staerke,
    rang,
    steht: rang <= PHILOSOPHIE.ziel,
    breite: managerGeschmackFuer(gameState, teamId)?.breite ?? 0,
    eigen,
    eigenNeben: neben ? sortiert(kader, neben) : [],
    grundbedarf: kader.length < Math.max(MINDESTKADER, identity.playerMin ?? 0),
  };
}

/** Die Linie eines KI-Klubs; `null` = Teil aus, Mensch am Steuer oder Klub ohne klare Linie. */
export function philosophieFuer(gameState: GameState, teamId: string): Philosophie | null {
  if (!menschenTeilAktiv(gameState, PHILOSOPHIE_TEIL)) return null;
  const lauf = laufFuer(gameState);
  let ph = lauf.jeTeam.get(teamId);
  if (ph === undefined) lauf.jeTeam.set(teamId, (ph = baue(gameState, teamId)));
  return ph;
}

/** Würde dieser Spieler auf der Hauptachse gleich zu den Besten des Klubs gehören? */
export function istSpitzeFuer(ph: Philosophie, werte: AchsWerte): boolean {
  return werte[ph.haupt] >= schnitt(ph.eigen, PHILOSOPHIE.spitzeAus) && werte[ph.haupt] > 0;
}

/** Gewicht eines Ziels nach der Linie des Klubs (1 = egal); `werte` so, wie der Klub den Spieler sieht. */
export function philosophieFaktor(ph: Philosophie, werte: AchsWerte): number {
  if (ph.grundbedarf) return 1;
  const g = ph.staerke;
  const breit = Math.max(0, ph.breite);
  const spitze = istSpitzeFuer(ph, werte);
  if (!ph.steht) {
    if (spitze) return 1 + PHILOSOPHIE.spitze * g * (1 - 0.35 * breit);
    if (werte[ph.haupt] > (ph.eigen[PHILOSOPHIE.beste - 1] ?? 0)) return 1 + PHILOSOPHIE.hebt * g;
    return 1 - PHILOSOPHIE.daneben * g * (1 - 0.5 * breit);
  }
  if (spitze) return 1 + PHILOSOPHIE.spitzeSteht * g;
  if (ph.neben && werte[ph.neben] > (ph.eigenNeben[PHILOSOPHIE.beste - 1] ?? 0)) return 1 + PHILOSOPHIE.neben * g * (1 - 0.5 * breit);
  return 1;
}

/** Gewicht einer Lücke (Disziplin auf `achse`) im Klub-Plan: Lücken in der eigenen Linie zuerst, fremde nur noch leiser, solange die Linie fehlt. */
export function schwaechenGewicht(ph: Philosophie | null, achse: Achse): number {
  if (!ph || ph.grundbedarf) return 1;
  if (achse === ph.haupt) return 1 + ph.staerke;
  if (ph.steht) return achse === ph.neben ? 1 + 0.3 * ph.staerke : 1;
  return 1 - 0.5 * ph.staerke * (1 - 0.5 * Math.max(0, ph.breite));
}

/** Nachwuchs: wer als Stärkstes die Haupt- (oder Neben-)Achse mitbringt, ist dem Klub mehr wert. */
export function nachwuchsFaktor(ph: Philosophie | null, werte: AchsWerte): number {
  if (!ph || ph.grundbedarf) return 1;
  const beste = ACHSEN.reduce((a, b) => (werte[b] > werte[a] ? b : a));
  if (beste === ph.haupt) return 1 + 0.4 * ph.staerke;
  if (beste === ph.neben) return 1 + 0.15 * ph.staerke;
  return 1 - 0.15 * ph.staerke;
}

/** Satz zum Kaufgrund (Zeitung): nur, wenn der Neue beim Klub wirklich unter den besten drei seiner Hauptachse steht. */
export function linienKaufgrund(gameState: GameState, teamId: string, playerId: string): { achse: string; rang: number } | null {
  const ph = philosophieFuer(gameState, teamId);
  if (!ph || !istLinienTraeger(gameState, teamId, playerId)) return null;
  const wert = achsWerte(gameState.players.find((p) => p.id === playerId))[ph.haupt];
  return { achse: ACHSEN_NAME[ph.haupt], rang: 1 + ph.eigen.filter((w) => w > wert).length };
}

/** Träger der Linie: die besten drei des Klubs auf seiner Hauptachse (die gibt man ungern ab). */
export function istLinienTraeger(gameState: GameState, teamId: string, playerId: string): boolean {
  const ph = philosophieFuer(gameState, teamId);
  if (!ph) return false;
  const schwelle = ph.eigen[PHILOSOPHIE.spitzeAus - 1] ?? 0;
  const wert = achsWerte(gameState.players.find((p) => p.id === playerId))[ph.haupt];
  return wert > 0 && wert >= schwelle && gameState.rosters.some((r) => r.teamId === teamId && r.playerId === playerId);
}
