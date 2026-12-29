/**
 * LIGA-ANSEHEN (29.12., Teil "liga-ansehen" der Spur Menschen, Doku `docs/regeln/liga-ansehen.md`).
 *
 * Chris: "deswegen war meine idee, dass sich unsere welt leicht positiv entwickelt im vergleich zum ausland ueber dauer damit wir mehr und mehr zugang zu besseren
 * spielern bekommen". Das Ansehen waechst mit jedem Saisonwechsel (abnehmend) und wird kleiner, je naeher wir dem gleichen Anteil an den Besten sind wie unser
 * Anteil an den Kaderspielern. Kein Deckel, kein Nachregeln am Ausland. Zwei Wirkungen: unsere Kaderspieler wachsen etwas schneller (Ausbildung), und unsere
 * KI-Klubs verlangen fuer ihre Besten vom Ausland mehr (Halten). Fortgeschrieben wird nur am Saisonwechsel; ohne Teil oder Stand ist die Stufe 0.
 */
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { menschenTeilAktiv } from "@/lib/resolve/menschen-regel";

export const LIGA_ANSEHEN_TEIL = "liga-ansehen";

export const LIGA_ANSEHEN = {
  /** Je Saisonwechsel kommt dieser Anteil des noch Fehlenden dazu (nach 1/5/10 Wechseln 0,25 / 0,76 / 0,94). */
  jeSaison: 0.25,
  /** Zuwachs eines Kaderspielers bei voller Stufe. */
  ausbildungPlus: 0.15,
  /** Aufschlag auf die Schwelle, ab der ein KI-Klub einen seiner Besten ans Ausland abgibt, bei voller Stufe. */
  haltenPlus: 0.15,
  /** "Die Besten der Welt": so viele nach der Summe der zwoelf Attribute. */
  besteWelt: 300,
  /** Ab diesem Marktwert zaehlt ein Spieler als teuer (nur fuer die Zeitung). */
  teuerAb: 40,
} as const;

export type LigaAnsehenZahlen = {
  /** Von den `besteWelt` Staerksten der Welt stehen so viele in unseren Kadern. */
  beste: number;
  /** Spieler ab `teuerAb` Marktwert: bei uns und im Rest der Welt. */
  teuerUns: number;
  teuerAndere: number;
};

export type LigaAnsehenStand = LigaAnsehenZahlen & {
  saisonId: string;
  /** Saisonwechsel, seit es den Teil in diesem Spiel gibt. */
  jahre: number;
  /** 0 bis 1. */
  stufe: number;
};

const ATTRIBUTE = ["power", "health", "stamina", "intelligence", "awareness", "determination", "speed", "dexterity", "charisma", "will", "spirit", "torment"] as const;

function staerke(player: Player): number {
  const a = player.attributeSheetStats as unknown as Record<string, number | undefined> | undefined;
  return ATTRIBUTE.reduce((s, k) => s + (a?.[k] ?? 0), 0);
}

const kaderCache = new WeakMap<object, ReadonlySet<string>>();

function kaderIds(gameState: Pick<GameState, "rosters">): ReadonlySet<string> {
  let ids = kaderCache.get(gameState.rosters);
  if (!ids) kaderCache.set(gameState.rosters, (ids = new Set(gameState.rosters.map((r) => r.playerId))));
  return ids;
}

/** Wo wir heute gegen den Rest der Welt stehen; nur gezaehlt, nichts geschaetzt. */
export function ligaAnsehenZahlen(gameState: Pick<GameState, "rosters" | "players">): LigaAnsehenZahlen {
  const kader = kaderIds(gameState);
  const beste = gameState.players
    .map((p) => ({ id: p.id, s: staerke(p) }))
    .sort((a, b) => b.s - a.s || a.id.localeCompare(b.id))
    .slice(0, LIGA_ANSEHEN.besteWelt)
    .filter((p) => kader.has(p.id)).length;
  let teuerUns = 0;
  let teuerAndere = 0;
  for (const p of gameState.players) {
    if ((p.marketValue ?? 0) < LIGA_ANSEHEN.teuerAb) continue;
    if (kader.has(p.id)) teuerUns += 1;
    else teuerAndere += 1;
  }
  return { beste, teuerUns, teuerAndere };
}

/** 1, solange wir bei den Besten hoechstens halb so stark vertreten sind wie bei den Spielern ueberhaupt; 0 beim gleichen Anteil. */
export function ligaAnsehenBremse(besteUns: number, besteGesamt: number, kader: number, welt: number): number {
  const gleich = welt > 0 ? kader / welt : 0;
  if (gleich <= 0 || besteGesamt <= 0) return 0;
  return Math.max(0, Math.min(1, (gleich - besteUns / besteGesamt) / (gleich / 2)));
}

/** NUR VOM SAISONWECHSEL GERUFEN, auf dem Stand der neuen Saison (nach dem Nachruesten). Ohne Teil oder in derselben Saison dieselbe Referenz. */
export function schreibeLigaAnsehenFort<T extends Pick<GameState, "seasonState" | "season" | "rosters" | "players">>(gameState: T): T {
  if (!menschenTeilAktiv(gameState, LIGA_ANSEHEN_TEIL)) return gameState;
  const vorher = gameState.seasonState.ligaAnsehen;
  if (vorher?.saisonId === gameState.season.id) return gameState;
  const jahre = (vorher?.jahre ?? 0) + 1;
  const zahlen = ligaAnsehenZahlen(gameState);
  const bremse = ligaAnsehenBremse(zahlen.beste, Math.min(LIGA_ANSEHEN.besteWelt, gameState.players.length), kaderIds(gameState).size, gameState.players.length);
  const stufe = Math.round((1 - (1 - LIGA_ANSEHEN.jeSaison) ** jahre) * bremse * 1000) / 1000;
  return { ...gameState, seasonState: { ...gameState.seasonState, ligaAnsehen: { saisonId: gameState.season.id, jahre, stufe, ...zahlen } } };
}

type Quelle = Parameters<typeof menschenTeilAktiv>[0] & { seasonState?: { ligaAnsehen?: LigaAnsehenStand | null } | null };

export function ligaAnsehenStufe(gameState: Quelle, spieltagId?: string | null): number {
  const stufe = gameState?.seasonState?.ligaAnsehen?.stufe ?? 0;
  return stufe > 0 && menschenTeilAktiv(gameState, LIGA_ANSEHEN_TEIL, spieltagId) ? stufe : 0;
}

/** Faktor auf den Zuwachs: nur unsere Kaderspieler (Ausland und Vereinslose 1). */
export function ligaAnsehenAusbildung(gameState: GameState, playerId: string, spieltagId?: string | null): number {
  const stufe = ligaAnsehenStufe(gameState, spieltagId);
  return stufe > 0 && kaderIds(gameState).has(playerId) ? 1 + LIGA_ANSEHEN.ausbildungPlus * stufe : 1;
}

/** Faktor auf die Schwelle, ab der ein KI-Klub einen Starken ans Ausland abgibt. */
export function ligaAnsehenHalten(gameState: GameState): number {
  return 1 + LIGA_ANSEHEN.haltenPlus * ligaAnsehenStufe(gameState);
}
