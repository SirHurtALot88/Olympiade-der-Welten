/**
 * HANDGELD AM SPIELSTAND (Scheibe H1, 19.12., Doku `docs/regeln/handgeld.md`). Liest, was die reine Rechnung `lib/contracts/handgeld.ts`
 * braucht (Marktwert-Perzentil des Spielers in der Liga) und fragt den Stempel `handgeldAktivFuer` — EINE Frage fuer Vorschau, Buchung
 * (Mensch und KI), Apron-Basis und GuV. Ohne gueltigen Stempel kommt `null` und alles rechnet wie vorher.
 */
import { gemerkt, merkerAktiv } from "@/lib/foundation/rechen-merker";
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { berechneHandgeld, handgeldAnteilAusMarktwert, type HandgeldInfo } from "@/lib/contracts/handgeld";
import { spielerWirtschaftGemerkt } from "@/lib/foundation/player-economy-contract";
import { marktwertFuer, marktwertUeberschreibung } from "@/lib/marktwert/marktwert-spielstand";
import { handgeldMarktwertAktivFuer } from "@/lib/resolve/handgeld-marktwert";
import { handgeldAktivFuer } from "@/lib/resolve/handgeld-regel";
import { handgeldAufschlagAktivFuer } from "@/lib/resolve/handgeld-aufschlag";
import { handgeldNurFreiAktivFuer } from "@/lib/resolve/handgeld-nur-frei";
import { pflichtKaderFuer } from "@/lib/finance/vorstand-budgetfreigabe";
import { MINDESTKADER_AUSNAHME_MW_MAX } from "@/lib/resolve/mindestkader-ausnahme";

// Marktwerte der ganzen Spielerliste, aufsteigend, je Liste (Identitaet) gemerkt.
// MARKTWERT-MODELL (21.12.): das Buch gehoert zum Schluessel, damit die Liste nach der Fortschreibung neu gebaut wird.
/** `hoeher` = der hoehere von Leistungswert und Marktwert (Handgeld-Staffel); `leistung` = nur der Leistungswert (Wunschlaufzeit, Gehaltsseite). */
export type PerzentilQuelle = "hoeher" | "leistung";
const mwListeCache: Record<PerzentilQuelle, WeakMap<object, { buch: unknown; werte: number[] }>> = { hoeher: new WeakMap(), leistung: new WeakMap() };

/** Der Wert fuer die Handgeld-Staffel: der HOEHERE von Leistungswert und Marktwert (Chris 21.12.); ohne Stempel `neu` wie bisher der Wert aus dem Vertrag. */
function marktwertVon(player: Player, gameState?: Pick<GameState, "players" | "season" | "seasonState" | "rosters"> | null, quelle: PerzentilQuelle = "hoeher"): number {
  const mw = spielerWirtschaftGemerkt(player).marketValue;
  const alt = typeof mw === "number" && Number.isFinite(mw) ? mw : 0;
  if (quelle === "leistung") return alt;
  const neu = marktwertUeberschreibung(gameState as never, player);
  return neu == null ? alt : Math.max(alt, neu);
}

/**
 * Perzentil (0 bis 1) des Marktwerts in der GANZEN Spielerliste (Gleichstaende zaehlen halb). Die ganze Liste, nicht nur die Spieler unter Vertrag:
 * die Kader sind oberlastig, dort laege die Schwelle „Superstar" (Top 3 %) bei einem Marktwert von etwa 47 statt etwa 65, den die
 * Marktklassen der KI meinen (`MARKET_BRACKET_DEFINITIONS`). Dieselbe Wahl wie die Gehaltskurve (L1).
 */
export function marktwertPerzentilListe(gameState: Pick<GameState, "players"> & Partial<Pick<GameState, "season" | "seasonState" | "rosters">>, player: Player, quelle: PerzentilQuelle = "hoeher"): number {
  const liste = gameState.players;
  if (!Array.isArray(liste) || liste.length === 0) return 0.5;
  const voll = gameState as Pick<GameState, "players" | "season" | "seasonState" | "rosters">;
  const buch = (voll.seasonState as { marktwertBuch?: unknown } | undefined)?.marktwertBuch ?? null;
  let eintrag = mwListeCache[quelle].get(liste);
  if (!eintrag || eintrag.buch !== buch) {
    eintrag = { buch, werte: liste.map((p) => marktwertVon(p, voll, quelle)).sort((a, b) => a - b) };
    mwListeCache[quelle].set(liste, eintrag);
  }
  const werte = eintrag.werte;
  const mw = marktwertVon(player, voll, quelle);
  let lo = 0;
  let hi = werte.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (werte[mid]! < mw) lo = mid + 1;
    else hi = mid;
  }
  const kleiner = lo;
  hi = werte.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (werte[mid]! <= mw) lo = mid + 1;
    else hi = mid;
  }
  return (kleiner + (lo - kleiner) / 2) / werte.length;
}

/** Steht der Spieler in einem Kader? Im Abschluss je Kaderliste einmal gesammelt (die KI fragt jeden Spieler des Markts). */
function imKader(gameState: GameState, playerId: string): boolean {
  const kader = gameState.rosters;
  if (!kader) return false;
  if (!merkerAktiv()) return kader.some((eintrag) => eintrag.playerId === playerId);
  return gemerkt("handgeld-kader", kader, () => new Set(kader.map((eintrag) => eintrag.playerId))).has(playerId);
}

/** Der Marktwert, auf dem das Handgeld nach Marktwert beruht: der, den das Spiel zeigt. */
function handgeldMarktwertVon(gameState: GameState, player: Player): number {
  const wert = marktwertFuer(gameState, player);
  return Number.isFinite(wert) && wert > 0 ? wert : (spielerWirtschaftGemerkt(player).marketValue ?? 0);
}

/** Laeuft der Startdraft (oder steht er bevor)? Seine Picks kosten ihre Ablöse, kein Handgeld. */
function startdraftLaeuft(gameState: GameState): boolean {
  const draft = gameState.seasonState?.ligaDraft;
  if (draft && draft.saisonId === gameState.season?.id) return draft.status !== "fertig";
  return (gameState.rosters ?? []).length === 0;
}

/** Ab dieser Ersatz-Quote verkauft eine KI nicht: ginge mehr als die Haelfte des Erloeses gleich wieder ins Handgeld eines gleichwertigen Ersatzes, lohnt es nicht. */
export const KI_ERSATZ_HANDGELD_ANTEIL_MAX = 0.5;

/**
 * KI-VERKAUF mit Handgeld nach Marktwert: lohnt sich `erloes`, wenn der Klub den Spieler durch einen gleich teuren Abloesefreien ersetzen muss?
 * Ohne die Regel immer ja.
 */
export function verkaufLohntTrotzHandgeld(gameState: GameState, player: Player, erloes: number): boolean {
  if (!handgeldAktivFuer(gameState) || !handgeldMarktwertAktivFuer(gameState)) return true;
  const mw = handgeldMarktwertVon(gameState, player);
  return mw * handgeldAnteilAusMarktwert(mw) <= erloes * KI_ERSATZ_HANDGELD_ANTEIL_MAX + 1e-9;
}

/**
 * DIE KI-FRAGE beim Verkaufen (Auslandsangebot und Spielervermittler): wer im Minus ist oder ueber seinem Kaderziel liegt, braucht keinen Ersatz bzw. das Geld und
 * verkauft wie bisher; sonst nur, wenn sich der Ersatz samt Handgeld lohnt. `erloes` ist der Nettoerloes.
 */
export function kiErsatzLohnt(gameState: GameState, teamId: string, playerId: string, erloes: number): boolean {
  const player = gameState.players.find((p) => p.id === playerId);
  if (!player) return true;
  if ((gameState.teams.find((t) => t.teamId === teamId)?.cash ?? 0) < 0) return true;
  const ziel = gameState.teamIdentities?.find((t) => t.teamId === teamId)?.playerOpt ?? 0;
  if (ziel > 0 && gameState.rosters.filter((r) => r.teamId === teamId).length > ziel) return true;
  return verkaufLohntTrotzHandgeld(gameState, player, erloes);
}

/**
 * MINDESTKADER (Handgeld nach Marktwert): unter der Pflichtgroesse haelt fehlendes Geld fuers Handgeld einen billigen Vertragslosen (MW bis 15) nicht auf;
 * das Handgeld wird trotzdem gebucht, die Kasse kann dabei ins Minus gehen. Sonst bliebe ein Kader ohne Geld unter dem Minimum haengen.
 */
export function handgeldBlockiertNicht(gameState: GameState, rosterBefore: number, vereinslosMarktwert: number | null | undefined): boolean {
  if (!handgeldMarktwertAktivFuer(gameState) || vereinslosMarktwert == null || !(vereinslosMarktwert <= MINDESTKADER_AUSNAHME_MW_MAX)) return false;
  return rosterBefore < pflichtKaderFuer(gameState);
}

/** Das Handgeld eines neuen Vertrags, oder `null`, solange die Regel nicht gilt (mit `handgeldNurFrei` auch `null` bei jedem Kauf mit Ablöse, also für Spieler, die noch in einem Kader stehen). */
export function handgeldFuerKauf(
  gameState: GameState | null | undefined,
  player: Player | null | undefined,
  vertrag: { jahresgehalt: number | null | undefined; laufzeit: number; mitAbloese?: boolean; aufschlag?: number | null },
): HandgeldInfo | null {
  if (!gameState || !player || !handgeldAktivFuer(gameState)) return null;
  // HANDGELD-NUR-FREI (Chris 21.12.: „keine Ablöse, kein Handgeld“): wer noch in einem Kader steht, wird gekauft (Ablöse), dann gibt es kein Handgeld obendrauf. Nur Vertragslose bekommen es.
  // Beim Vollzug ist der Verkauf schon gebucht und der Spieler in keinem Kader mehr: dann sagt es der Aufrufer (`mitAbloese`).
  // HANDGELD_MARKTWERT (Chris 24.12.): jeder Abloesefreie kostet nach Marktwert, sonst keiner (laufender Vertrag = Abloese). Im Startdraft gelten Festkonditionen.
  const nachMarktwert = handgeldMarktwertAktivFuer(gameState);
  if ((nachMarktwert || handgeldNurFreiAktivFuer(gameState)) && (vertrag.mitAbloese || imKader(gameState, player.id))) return null;
  if (nachMarktwert && startdraftLaeuft(gameState)) return null;
  const aufschlag = vertrag.aufschlag && handgeldAufschlagAktivFuer(gameState) ? vertrag.aufschlag : 0;
  return berechneHandgeld({
    perzentil: marktwertPerzentilListe(gameState, player),
    jahresgehalt: vertrag.jahresgehalt,
    laufzeit: vertrag.laufzeit,
    aufschlag,
    ...(nachMarktwert ? { marktwert: handgeldMarktwertVon(gameState, player) } : {}),
  });
}

/**
 * DRAFT_VERHANDLUNG (24.12.): beim Draft-Pick ist die Ablöse fällig, also kein Handgeld der Marktklasse. Gebucht wird nur das freiwillige
 * Extra (Stempel `handgeldAufschlag`), mit dem der Mensch ein knappes Gehaltsangebot versüßt.
 */
export function draftExtraHandgeld(
  gameState: GameState,
  player: Player,
  vertrag: { jahresgehalt: number | null | undefined; laufzeit: number; aufschlag: number },
): HandgeldInfo | null {
  if (!(vertrag.aufschlag > 0) || !handgeldAktivFuer(gameState) || !handgeldAufschlagAktivFuer(gameState)) return null;
  const info = berechneHandgeld({ perzentil: marktwertPerzentilListe(gameState, player), jahresgehalt: vertrag.jahresgehalt, laufzeit: vertrag.laufzeit, aufschlag: vertrag.aufschlag });
  return { ...info, anteil: 0, betrag: info.aufschlag, proJahr: Math.round((info.aufschlag / info.laufzeit) * 100) / 100 };
}

/** Was auf den Kadereintrag und in die Transferhistorie kommt (schlank). */
export function handgeldBuchung(info: HandgeldInfo | null): { betrag: number; proJahr: number; laufzeit: number } | null {
  if (!info || info.betrag <= 0) return null;
  return { betrag: info.betrag, proJahr: info.proJahr, laufzeit: info.laufzeit };
}
