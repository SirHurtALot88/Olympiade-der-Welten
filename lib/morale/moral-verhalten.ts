/**
 * MORAL, DIE VERHALTEN AENDERT (26.12., Spur Menschen M9b, Teil „moral-verhalten“; Doku docs/regeln/menschen.md).
 *
 * Drei Wirkungen, fuer Mensch und KI gleich:
 *   1. TRAININGSERTRAG: die eigene Moral hebt oder senkt den Zuwachs des Trainingstags.
 *   2. HILFE FUER JUNGE: zufriedene Erfahrene im Kader helfen den Jungen, unzufriedene bremsen sie.
 *   3. WECHSELWUNSCH: bleibt die Moral mehrere Spieltage tief, will der Spieler weg, bis sie sich klar erholt
 *      (Schritt `lib/season/menschen/moral-verhalten.ts`, gelesen ueber `wechselwunschAktiv`).
 *
 * LIGA-SCHNITT BLEIBT: 1 und 2 sind Umverteilungen. Jeder Anteil wird gegen den Liga-Schnitt gerechnet (Moral je
 * Altersgruppe, Hilfe ueber alle Jungen), so bleibt die Entwicklung der Liga gleich, auch wenn die Moral im Ganzen
 * steigt oder faellt. Ohne Gruppen verschoebe der Faktor Entwicklung von den Jungen (im Schnitt tiefere Moral) zu den
 * Alten (Ueberschlag am Abbild vom 26.12.: -1,8 % Junge, +1,7 % ab 28).
 *
 * Gelesen wird nur der GESPEICHERTE Moralwert (`playerMoraleState`, nach jedem Spieltag fortgeschrieben): Buchung,
 * Vorschau und Prognose sehen dieselbe Zahl. Die Zahlen sind Vorschlaege und ungemessen.
 */
import { alterVonSpieler } from "@/lib/alter/lebenslauf";
import type { GameState, Player, PlayerMoraleState } from "@/lib/data/olyDataTypes";
import { menschenTeilAktiv } from "@/lib/resolve/menschen-regel";

export const MORAL_VERHALTEN_TEIL = "moral-verhalten";

export const MORAL_VERHALTEN_ZAHLEN = {
  /** Trainingsertrag: hoechstens fast ±max, weich auslaufend um den Nullpunkt (keine harten Stufen). */
  training: { max: 0.08, nullpunkt: 60, weite: 25 },
  /** Hilfe: Summe ueber die Erfahrenen (Moral − Nullpunkt) / weite, weich auf ±max. Mehr Zufriedene helfen mehr. */
  hilfe: { max: 0.06, jungBis: 22, erfahrenAb: 28, weite: 40 },
  /** Wechselwunsch: so viele Spieltage in Folge unter der Schwelle; vorbei erst ab Schwelle + erholung. */
  wunsch: { schwelle: 40, schwelleTreu: 30, schwelleEhrgeizig: 46, spieltage: 3, erholung: 8 },
} as const;

export type MoralTraining = {
  /** Faktor aus der eigenen Moral. */
  moral: number;
  /** Faktor aus der Hilfe der Erfahrenen (1 fuer alle, die nicht jung sind). */
  hilfe: number;
  /** Beide zusammen; damit wird der Zuwachs des Tages malgenommen. */
  gesamt: number;
};

const NEUTRAL: MoralTraining = { moral: 1, hilfe: 1, gesamt: 1 };

type Lage = { rosters: GameState["rosters"]; seasonId: string; faktoren: Map<string, MoralTraining> };
/** Die Liga-Rechnung je Moralstand nur einmal: Buchung und Prognosen fragen sie je Spieler und Tag ab. */
const lagen = new WeakMap<PlayerMoraleState[], Lage>();

const mittel = (werte: number[]) => (werte.length ? werte.reduce((a, b) => a + b, 0) / werte.length : 0);

function rechneLage(gameState: GameState, moralStand: PlayerMoraleState[]): Lage {
  const { training, hilfe } = MORAL_VERHALTEN_ZAHLEN;
  const jeSpieler = new Map(moralStand.map((z) => [z.playerId, z]));
  const zeilen = gameState.rosters.map((r) => {
    const stand = jeSpieler.get(r.playerId);
    const moral = stand && stand.teamId === r.teamId ? stand.morale : null;
    const alter = alterVonSpieler(gameState, r.playerId);
    const jung = alter != null && alter <= hilfe.jungBis;
    const erfahren = alter != null && alter >= hilfe.erfahrenAb;
    return { playerId: r.playerId, teamId: r.teamId, moral, jung, erfahren, gruppe: jung ? 0 : erfahren ? 2 : 1 };
  });

  const kurve = (moral: number) => training.max * Math.tanh((moral - training.nullpunkt) / training.weite);
  const gruppenMittel = [0, 1, 2].map((g) => mittel(zeilen.filter((z) => z.gruppe === g && z.moral != null).map((z) => kurve(z.moral!))));

  const summeErfahrene = new Map<string, number>();
  for (const z of zeilen) {
    if (z.erfahren && z.moral != null) summeErfahrene.set(z.teamId, (summeErfahrene.get(z.teamId) ?? 0) + (z.moral - training.nullpunkt) / hilfe.weite);
  }
  const hilfeVon = (teamId: string) => hilfe.max * Math.tanh(summeErfahrene.get(teamId) ?? 0);
  const hilfeMittel = mittel(zeilen.filter((z) => z.jung).map((z) => hilfeVon(z.teamId)));

  const faktoren = new Map<string, MoralTraining>();
  for (const z of zeilen) {
    const moral = z.moral == null ? 1 : 1 + kurve(z.moral) - gruppenMittel[z.gruppe]!;
    const hilfeF = z.jung ? 1 + hilfeVon(z.teamId) - hilfeMittel : 1;
    faktoren.set(z.playerId, { moral, hilfe: hilfeF, gesamt: moral * hilfeF });
  }
  return { rosters: gameState.rosters, seasonId: gameState.season.id, faktoren };
}

/** Faktor auf den Trainingszuwachs eines Kaderspielers an diesem Spieltag; 1 ohne Regel oder ohne Moralstand. */
export function moralTrainingsFaktor(gameState: GameState, playerId: string, matchdayId?: string | null): MoralTraining {
  const moralStand = gameState.playerMoraleState;
  if (!moralStand?.length || !menschenTeilAktiv(gameState, MORAL_VERHALTEN_TEIL, matchdayId)) return NEUTRAL;
  let lage = lagen.get(moralStand);
  if (!lage || lage.rosters !== gameState.rosters || lage.seasonId !== gameState.season.id) {
    lage = rechneLage(gameState, moralStand);
    lagen.set(moralStand, lage);
  }
  return lage.faktoren.get(playerId) ?? NEUTRAL;
}

export type MoralTrainingErklaerung = MoralTraining & {
  eigeneMoral: number;
  /** Jung genug, dass die Erfahrenen mitwirken. */
  jung: boolean;
  /** Summe der Erfahrenen dieses Kaders wie in `rechneLage`: ueber 0 helfen sie, unter 0 bremsen sie. */
  erfahrenenSumme: number;
  /** IDs der Erfahrenen, die in Richtung der Summe ziehen, die staerksten zuerst. */
  erfahrene: string[];
};

/**
 * Die Zerlegung hinter `moralTrainingsFaktor` fuer die Anzeige (Trainingsseite, „Woher der Zuwachs kommt“): dieselben
 * Zahlen, dazu die eigene Moral und wer von den Erfahrenen wirkt. `null` ohne Regel oder ohne Moralstand dieses Spielers.
 */
export function moralTrainingsErklaerung(gameState: GameState, playerId: string, teamId: string, matchdayId?: string | null): MoralTrainingErklaerung | null {
  if (!menschenTeilAktiv(gameState, MORAL_VERHALTEN_TEIL, matchdayId)) return null;
  const moralStand = gameState.playerMoraleState ?? [];
  const eigene = moralStand.find((z) => z.playerId === playerId && z.teamId === teamId);
  if (!eigene) return null;
  const { training, hilfe } = MORAL_VERHALTEN_ZAHLEN;
  const alter = alterVonSpieler(gameState, playerId);
  const erfahrene = gameState.rosters
    .filter((r) => r.teamId === teamId && (alterVonSpieler(gameState, r.playerId) ?? 0) >= hilfe.erfahrenAb)
    .flatMap((r) => {
      const zeile = moralStand.find((z) => z.playerId === r.playerId && z.teamId === teamId);
      return zeile ? [{ playerId: r.playerId, beitrag: (zeile.morale - training.nullpunkt) / hilfe.weite }] : [];
    });
  const erfahrenenSumme = erfahrene.reduce((summe, e) => summe + e.beitrag, 0);
  return {
    ...moralTrainingsFaktor(gameState, playerId, matchdayId),
    eigeneMoral: eigene.morale,
    jung: alter != null && alter <= hilfe.jungBis,
    erfahrenenSumme,
    erfahrene: erfahrene
      .filter((e) => e.beitrag * erfahrenenSumme > 0)
      .sort((a, b) => Math.abs(b.beitrag) - Math.abs(a.beitrag) || a.playerId.localeCompare(b.playerId))
      .map((e) => e.playerId),
  };
}

/** Ab welcher Moral es nach Wesen kritisch wird: Treue halten laenger aus, Ehrgeizige gehen frueher. */
export function wunschSchwelle(player: Pick<Player, "traitsPositive" | "traitsNegative">): number {
  const { schwelle, schwelleTreu, schwelleEhrgeizig } = MORAL_VERHALTEN_ZAHLEN.wunsch;
  const zuege = new Set([...(player.traitsPositive ?? []), ...(player.traitsNegative ?? [])].map((t) => t.toLowerCase().replace(/[^a-z]/g, "")));
  if (zuege.has("loyal")) return schwelleTreu;
  return ["ambitious", "mercenary", "egomaniac", "diva"].some((t) => zuege.has(t)) ? schwelleEhrgeizig : schwelle;
}

export const WECHSEL_AM_TISCH_TEIL = "wechsel-am-tisch";
/** Wer weg will, verlangt bei der Verlaengerung so viel mehr (Anteil am Gehalt), oben auf den Moral-Faktor. Vorschlag, ungemessen. */
export const WECHSEL_AUFSCHLAG = 0.12;

/** Aufschlag auf die Gehaltsforderung: 0 ohne Regel oder ohne offenen Wunsch. */
export function wechselAufschlag(gameState: GameState, playerId: string, teamId: string): number {
  return menschenTeilAktiv(gameState, WECHSEL_AM_TISCH_TEIL) && wechselwunschAktiv(gameState, playerId, teamId) && !wunschBehoben(gameState, playerId, teamId) ? WECHSEL_AUFSCHLAG : 0;
}

/** Die Moral steht schon wieder ueber der Ruecknahme-Grenze: der Grund ist behoben, ohne auf den naechsten Spieltag zu warten. */
export function wunschBehoben(gameState: GameState, playerId: string, teamId: string): boolean {
  const stand = gameState.playerMoraleState?.find((z) => z.playerId === playerId && z.teamId === teamId);
  const player = gameState.players?.find((p) => p.id === playerId);
  if (!stand || !player) return false;
  if (gameState.seasonState.wechselWuensche?.some((w) => w.beschwerde && w.seit != null && w.playerId === playerId && w.teamId === teamId)) return false;
  // Wie `wunschErholung` (wechsel-pflege), hier inline, damit kein Import-Kreis entsteht.
  const erholung = menschenTeilAktiv(gameState, "wechsel-pflege") ? 4 : MORAL_VERHALTEN_ZAHLEN.wunsch.erholung;
  return stand.morale >= wunschSchwelle(player) + erholung;
}

/** Hat der Spieler in diesem Klub einen offenen Wechselwunsch (und gilt die Regel)? */
export function wechselwunschAktiv(gameState: GameState, playerId: string, teamId: string): boolean {
  if (!menschenTeilAktiv(gameState, MORAL_VERHALTEN_TEIL)) return false;
  return (gameState.seasonState.wechselWuensche ?? []).some((w) => w.seit != null && w.playerId === playerId && w.teamId === teamId);
}
