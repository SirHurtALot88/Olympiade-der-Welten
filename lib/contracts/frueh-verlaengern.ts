/**
 * VORZEITIG VERLAENGERN (Chris 23.12., Stempel `fruehVerlaengern`, Doku `docs/regeln/frueh-verlaengern.md`).
 *
 * „man kann alle spieler vorverlängern“. Ein Vertrag, der noch laenger als diese eine Saison laeuft, ist der FRUEHE Fall; die letzte Saison
 * bleibt, wie sie war. Hier stehen die Regeln des fruehen Falls, fuer Mensch und KI, Server und Knopf (browser-tauglich, nur Lesen und Rechnen).
 */
import { alterVerlaufFuer } from "@/lib/contracts/laufzeit-forderung-spielstand";
import { alterVonSpieler } from "@/lib/alter/lebenslauf";
import type { GameState, Player, RosterEntry } from "@/lib/data/olyDataTypes";
import { getCurrentSeasonNumber } from "@/lib/foundation/season-history-clamp";
import { alleTraitsVon } from "@/lib/marketing/marketing-klausel";
import { fruehVerlaengernAktivFuer } from "@/lib/resolve/frueh-verlaengern";

export const FRUEH_VERLAENGERN = {
  /** Laenger als fuenf Saisons laeuft kein Vertrag. */
  HOECHST_LAUFZEIT: 5,
  /** Wer noch mehr erwartet (junges Talent oder Ehrgeiziger), verlangt fuer die fruehe Unterschrift mehr. */
  HOFFNUNG_AUFSCHLAG: 0.1,
  TALENT_BIS_ALTER: 23,
} as const;

type Eintrag = Pick<RosterEntry, "teamId" | "playerId" | "contractLength" | "salary"> &
  Partial<Pick<RosterEntry, "contractStatus" | "negotiatedAnnualSalary">>;

/** Laeuft der Vertrag noch laenger als bis zum Ende dieser (bzw. der kommenden) Saison? */
export function istFruehFall(entry: Eintrag): boolean {
  return (entry.contractLength ?? 0) > 1 && entry.contractStatus !== "renewal_pending" && entry.contractStatus !== "out_of_contract";
}

/** Die neue Laufzeit muss laenger sein als der Rest. */
export function fruehMindestLaufzeit(entry: Eintrag): number {
  return (entry.contractLength ?? 0) + 1;
}

/** Ohne eigene Wahl: die uebliche Laenge, mindestens eine Saison mehr als der Rest. */
export function gewaehlteLaufzeit(gameState: GameState, entry: Eintrag | null, gewuenscht: number | null | undefined, standard: number): number {
  const frueh = entry != null && istFruehFall(entry) && fruehVerlaengernAktivFuer(gameState);
  const wert = Math.round(gewuenscht ?? (frueh ? Math.max(standard, fruehMindestLaufzeit(entry)) : standard));
  return Math.max(1, Math.min(FRUEH_VERLAENGERN.HOECHST_LAUFZEIT, Number.isFinite(wert) ? wert : standard));
}

/**
 * Kein zweites Mal im selben Fenster: in dieser Saison schon verlaengert, oder (solange die neue Saison noch nicht begonnen hat) in der
 * vorigen — Saisonende und Saisonstart sind EIN Fenster.
 */
export function schonVerlaengertImFenster(gameState: GameState, teamId: string, playerId: string): boolean {
  const saison = getCurrentSeasonNumber(gameState);
  const nochNichtGespielt = !(gameState.seasonState.matchdayResults ?? []).some((r) => r.seasonId === gameState.season.id);
  return (gameState.seasonState.contractEvents ?? []).some((e) => {
    if (e.eventType !== "contract_renewed" || e.teamId !== teamId || e.playerId !== playerId) return false;
    if (e.seasonId === gameState.season.id) return true;
    return nochNichtGespielt && saison != null && Number(/(\d+)\s*$/.exec(e.seasonId)?.[1] ?? Number.NaN) === saison - 1;
  });
}

/** Sperre, die schon vor jedem Angebot feststeht (fuer den Knopf); `null` = verhandeln geht. Nur fuer den fruehen Fall. */
export function fruehSperrGrund(gameState: GameState, entry: Eintrag): "early_renewal_max_length" | "early_renewal_already_done" | null {
  if (entry.contractLength >= FRUEH_VERLAENGERN.HOECHST_LAUFZEIT) return "early_renewal_max_length";
  if (schonVerlaengertImFenster(gameState, entry.teamId, entry.playerId)) return "early_renewal_already_done";
  return null;
}

export const FRUEH_SPERR_TEXT = {
  early_renewal_max_length: `Sein Vertrag läuft schon die vollen ${FRUEH_VERLAENGERN.HOECHST_LAUFZEIT} Saisons`,
  early_renewal_already_done: "Gerade erst verlängert, erst nächste Saison wieder",
} as const;

/** Fuer die Oberflaeche: `null` = Regel aus oder kein frueher Fall (dann gelten die alten Knopf-Texte). */
export function fruehStatus(gameState: GameState, entry: Eintrag | null | undefined): { sperrText: string | null } | null {
  if (!entry || !istFruehFall(entry) || !fruehVerlaengernAktivFuer(gameState)) return null;
  const grund = fruehSperrGrund(gameState, entry);
  return { sperrText: grund ? FRUEH_SPERR_TEXT[grund] : null };
}

/** Unter dem heutigen Jahresgehalt unterschreibt niemand frueh: so laesst sich kein schwacher Moment billig festschreiben. */
export function fruehGehaltsBoden(entry: Eintrag): number {
  return entry.negotiatedAnnualSalary ?? entry.salary ?? 0;
}

/**
 * Unter welches Gehalt er fuer DIESE Laenge nicht geht: wer im Abstieg ist, verzichtet fuer die Sicherheit einer langen Laufzeit
 * (Preis der Vertragsjahre, `alterLaufzeitRegel`), alle anderen nicht unter das heutige Gehalt.
 */
export function fruehGehaltsBodenFuer(gameState: GameState, player: Player | null | undefined, entry: Eintrag, laufzeit: number): number {
  const boden = fruehGehaltsBoden(entry);
  const verlauf = player ? alterVerlaufFuer(gameState, player) : null;
  if (!verlauf) return boden;
  const preis = verlauf.preis[Math.max(0, Math.min(verlauf.preis.length, Math.round(laufzeit)) - 1)] ?? 1;
  return preis < ABSTIEG_AB_PREIS || verlauf.laesstNach ? boden * Math.min(1, preis) : boden;
}

/** Ab diesem Preis der Laufzeit (mehr als 5 % unter heute) gilt ein Spieler als im Abstieg. */
const ABSTIEG_AB_PREIS = 0.95;

/** Hofft er auf mehr? Junges Talent oder ehrgeizig. */
export function hofftAufMehr(gameState: GameState, player: Player): boolean {
  const alter = alterVonSpieler(gameState, player.id);
  return (alter != null && alter <= FRUEH_VERLAENGERN.TALENT_BIS_ALTER) || alleTraitsVon(player).includes("ambitious");
}
