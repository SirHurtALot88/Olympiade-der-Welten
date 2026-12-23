/**
 * KI FUELLT DIE ENTWICKLUNGSPLAETZE (20.12., Regel `lib/resolve/entwicklungsplaetze.ts`, Kader `lib/foundation/entwicklungsplaetze-kader.ts`).
 *
 * Chris: manche Teams sollen die zwei Plaetze aktiv fuellen wollen (Teamcharakter), die uebrigen freien Spieler eher guenstig oder unpassend.
 * Die KI merkt dafuer junge freie Spieler (bis 23) im selben Vormerkweg vor wie sonst (`lib/ai/ki-vormerken.ts`, Feld `zweck: "entwicklung"`).
 *
 * Wer will? Das Team hat sein Kaderziel (`playerOpt`) erreicht, hat noch Platz (normal oder Entwicklungsplatz) und die Lust passt:
 * Lust = 0,45 + 0,5 x Entwicklungsneigung (`getTeamDevelopmentTendency`, 0 bis 1). Die Lust entscheidet ueber einen
 * festen Hash je Team und Saison, nie ueber einen Zufallswurf (gleicher Spielstand, gleiches Ergebnis). Keine harte Zahl: ein Team mit
 * Lust 0,4 holt nur in manchen Saisons, ein Entwickler-Team fast immer.
 * Welche? Hohes Potenzial bei niedrigem Marktwert (`pot^1,5 / (mw + 5)`), aus den besten Kandidaten je Team mit festem Versatz gewaehlt,
 * damit nicht alle Teams denselben Spieler wollen. Rein, deterministisch, ohne node:-Importe.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { alterVonSpieler } from "@/lib/alter/lebenslauf";
import type { KlubWissen } from "@/lib/scouting/klub-wissen";
import { darfAufEntwicklungsplatz, entwicklungsKaderVon, entwicklungsplaetzeAnzahl, istEntwicklungsAlter } from "@/lib/foundation/entwicklungsplaetze-kader";
import { resolvePlannerRosterTargets } from "@/lib/foundation/roster-limits";
import { getTeamGeneralManager } from "@/lib/foundation/team-general-managers";
import { getTeamDevelopmentTendency } from "@/lib/foundation/team-development-tendency";
import { getTeamStrategyProfile } from "@/lib/foundation/team-strategy-profiles";
import { istKiGeldKlub } from "@/lib/ai/ki-geld-ziel";
import { KI_KADER_ZIEL_UNTEN } from "@/lib/resolve/kader-regel";

/** Hoechstens so viele Kandidaten je Team (die besten, danach Versatz je Team). */
export const KI_ENTWICKLUNG_KANDIDATEN = 40;
/** Hoechstens so viele Preisabfragen je Team und Lauf fuer Entwicklungsspieler. */
export const KI_ENTWICKLUNG_PRUEFEN_MAX = 3;

export type EntwicklungsKandidat = { playerId: string; wert: number };

function hash01(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 100000) / 100000;
}

/** Junge freie Spieler (bis 23), beste zuerst: Potenzial pro Marktwert. Einmal je Lauf, nicht je Team. */
export function freieJungeSpieler(gameState: GameState, besetzt: Set<string>, klub?: KlubWissen | null): EntwicklungsKandidat[] {
  const potenzial = new Map((gameState.playerPotential ?? []).map((p) => [p.playerId, p.hiddenPotentialScore ?? null] as const));
  const liste: EntwicklungsKandidat[] = [];
  for (const spieler of gameState.players) {
    if (besetzt.has(spieler.id)) continue;
    if (!istEntwicklungsAlter(alterVonSpieler(gameState, spieler.id))) continue;
    // KI_KLUB_WISSEN: mit `klub` zählen Potenzial und Marktwert so, wie dieses Team sie sieht.
    const roh = potenzial.get(spieler.id);
    const pot = klub && typeof roh === "number" ? klub.potenzial(spieler, roh) : roh;
    const mw = Math.max(0, klub ? klub.spieler(spieler).marktwert : (spieler.marketValue ?? 0));
    // Ohne Potenzialdaten zaehlt der Spieler nur als Notnagel (hinten), nie als Talent.
    const wert = typeof pot === "number" && Number.isFinite(pot) ? Math.pow(Math.max(1, pot), 1.5) / (mw + 5) : 0;
    liste.push({ playerId: spieler.id, wert });
  }
  return liste.sort((a, b) => b.wert - a.wert || (a.playerId < b.playerId ? -1 : 1)).slice(0, KI_ENTWICKLUNG_KANDIDATEN * 6);
}

/** Lust des Teams auf Entwicklungsspieler, 0 bis 1: Teamcharakter (Entwicklungsneigung). Die Kasse prueft der Preischeck der Vormerkung. */
export function entwicklungsLust(gameState: GameState, teamId: string): number {
  const team = gameState.teams.find((t) => t.teamId === teamId);
  if (!team) return 0;
  const identitaet = gameState.teamIdentities.find((i) => i.teamId === teamId);
  let neigung = 0;
  try {
    neigung = getTeamDevelopmentTendency({
      team,
      identity: identitaet,
      profile: getTeamStrategyProfile(gameState, teamId),
      gmArchetype: getTeamGeneralManager(gameState, teamId)?.profile.archetype ?? null,
    }).score;
  } catch {
    neigung = 0;
  }
  return Math.min(1, 0.45 + 0.5 * neigung);
}

/**
 * Wuenscht das Team in diesem Lauf einen Entwicklungsspieler, und welche Kandidaten (nach Wunsch geordnet)? Leer: nein.
 * `offen` = schon vorgemerkte Zugaenge des Teams (zaehlen als belegte Plaetze). `freieJunge` darf erst bei Bedarf gerechnet werden (Sicht je Team).
 */
export function entwicklungsWuensche(
  gameState: GameState,
  teamId: string,
  freieJungeOderBau: EntwicklungsKandidat[] | (() => EntwicklungsKandidat[]),
  offen: number,
): string[] {
  if (entwicklungsplaetzeAnzahl(gameState) <= 0) return [];
  const kader = entwicklungsKaderVon(gameState, teamId);
  if (kader.groesse + offen >= kader.normalMax + kader.plaetze) return [];
  const ziele = resolvePlannerRosterTargets(gameState, teamId);
  // KI_GELD_NUTZEN: die zwei Entwicklungsplaetze sind billig und fuellen die Breite; KI-Klubs ab dem Zielkader 14 wollen sie immer.
  const kiGeld = istKiGeldKlub(gameState, teamId);
  if (kader.groesse + offen < (kiGeld ? KI_KADER_ZIEL_UNTEN : ziele.playerOpt)) return [];
  const saison = gameState.season.id;
  if (!kiGeld && hash01(`lust|${teamId}|${saison}`) >= entwicklungsLust(gameState, teamId)) return [];
  const freieJunge = typeof freieJungeOderBau === "function" ? freieJungeOderBau() : freieJungeOderBau;
  if (freieJunge.length === 0) return [];
  const versatz = Math.floor(hash01(`versatz|${teamId}|${saison}`) * Math.min(KI_ENTWICKLUNG_KANDIDATEN, freieJunge.length));
  const fenster = freieJunge.slice(0, Math.min(freieJunge.length, KI_ENTWICKLUNG_KANDIDATEN * 2));
  const geordnet = [...fenster.slice(versatz), ...fenster.slice(0, versatz)].slice(0, KI_ENTWICKLUNG_KANDIDATEN);
  return geordnet.filter((k) => darfAufEntwicklungsplatz(gameState, teamId, k.playerId) || kader.groesse + offen < kader.normalMax).map((k) => k.playerId);
}

/** Bleibt eine bestehende Entwicklungs-Vormerkung gueltig? Regel gilt, Spieler frei und noch jung. */
export function entwicklungsVormerkungGueltig(gameState: GameState, playerId: string, besetzt: Set<string>): boolean {
  return entwicklungsplaetzeAnzahl(gameState) > 0 && !besetzt.has(playerId) && istEntwicklungsAlter(alterVonSpieler(gameState, playerId));
}
