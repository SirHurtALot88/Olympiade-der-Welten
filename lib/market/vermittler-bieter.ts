/**
 * VERMITTLER MIT ECHTEN BIETERN (27.12., Paket KM4, Stempel `vermittlerBieter`, Doku `docs/regeln/vermittler-bieter.md`). Rein.
 *
 * Jeder Bieter ist ein echter Klub mit Bedarf und Geld; seine `grenze` ist der höchste Preis, den er zahlen würde (dieselbe Rechnung wie bei den
 * KI-Käufen). Einer allein zahlt wie bisher rund 89 bis 99 % des Verkaufswerts, mindestens den Mindestpreis. Mehrere überbieten sich, bis der
 * Vorletzte aussteigt; der Sieger zahlt nie mehr als seine Grenze. Gebot, Anzeige und Buchung lesen diese eine Funktion.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { interesseStufenAktivFuer } from "@/lib/resolve/interesse-stufen";
import { vermittlerBieterAktivFuer } from "@/lib/resolve/vermittler-bieter";
import { verkaufsAbschnitt } from "@/lib/market/verkaufs-chance";

/** So viel legt der Sieger auf die Grenze des Vorletzten (C). */
export const BIETER_SCHRITT = 0.5;
/** Unter diesem Anteil des Verkaufswerts fragt er gar nicht erst, um „zu teuer“ von „kein Bedarf“ zu unterscheiden. */
export const UMFRAGE_BODEN = 0.6;

/** AUSLAND IST NUR DER NOTAUSGANG (27.12.): nur ohne zahlenden Klub unserer Ligen, nicht in jedem Fenster da, ein oder zwei Bieter, mit Abschlag. */
export const AUSLAND_DA = 0.5;
export const AUSLAND_ANTEIL_MIN = 0.7;
export const AUSLAND_ANTEIL_MAX = 0.85;
export const AUSLAND_MAX_BIETER = 2;
/** So viele Spieler verkauft ein Verein je Fenster höchstens über den Vermittler ins Ausland. */
export const AUSLAND_JE_FENSTER = 2;

/** Schlüssel des Verkaufsfensters: Saison und Abschnitt. */
export const vermittlerFensterSchluessel = (gameState: GameState) => `${gameState.season.id}:${verkaufsAbschnitt(gameState).nummer}`;

/** Wie oft der Vermittler in diesem Fenster schon mit diesem Spieler losgeschickt wurde. */
export function vermittlerVersuche(gameState: GameState, playerId: string): number {
  const stand = gameState.seasonState.vermittlerFenster;
  return stand?.schluessel === vermittlerFensterSchluessel(gameState) ? (stand.versuche[playerId] ?? 0) : 0;
}

/** Zählt einen neuen Auftrag; ein neues Fenster fängt bei null an. */
export function merkeVermittlerVersuch(gameState: GameState, playerId: string): GameState {
  const schluessel = vermittlerFensterSchluessel(gameState);
  const bisher = gameState.seasonState.vermittlerFenster?.schluessel === schluessel ? gameState.seasonState.vermittlerFenster.versuche : {};
  return { ...gameState, seasonState: { ...gameState.seasonState, vermittlerFenster: { schluessel, versuche: { ...bisher, [playerId]: (bisher[playerId] ?? 0) + 1 } } } };
}

/** ES SPRICHT SICH HERUM: ab dem zweiten Versuch im selben Fenster zahlen alle 10 % weniger je Versuch, höchstens 30 %. */
export function vorsichtFaktor(versuche: number): number {
  return 1 - 0.1 * Math.min(3, Math.max(0, versuche - 1));
}

const runde2 = (wert: number) => Math.round(wert * 100) / 100;

/** Gilt die Regel? Sie baut auf der Interesse-Liste auf (KM3). */
export function vermittlerBieterRegel(gameState: GameState, matchdayId?: string | null): boolean {
  return vermittlerBieterAktivFuer(gameState, matchdayId) && interesseStufenAktivFuer(gameState, matchdayId);
}

export type BieterEingabe = { grenze: number };

export type BieterAuktion<T> = Array<T & { preis: number }>;

/**
 * Sieger zuerst mit seinem Preis, dahinter die Ausgestiegenen mit dem Betrag, bei dem sie aussteigen. `soll` = was ein einzelner Klub zahlt.
 * Wer den Mindestpreis nicht erreicht, ist nicht dabei.
 */
export function bieterAuktion<T extends BieterEingabe>(gebote: readonly T[], mindestPreis: number, soll: number): BieterAuktion<T> {
  const bieter = gebote.filter((g) => g.grenze >= mindestPreis - 1e-9).sort((a, b) => b.grenze - a.grenze);
  if (bieter.length === 0) return [];
  const sieger = bieter[0]!;
  const unten = Math.max(mindestPreis, soll);
  const gegen = bieter.length > 1 ? Math.max(unten, bieter[1]!.grenze + BIETER_SCHRITT) : unten;
  const preis = runde2(Math.min(sieger.grenze, gegen));
  return [{ ...sieger, preis }, ...bieter.slice(1).map((b) => ({ ...b, preis: runde2(Math.min(b.grenze, preis)) }))];
}

/** Vorschlag für den Mindestpreis: 80 % des Verkaufswerts (darunter liegt nur noch das Ausland), auf halbe C abgerundet. */
export function mindestVorschlag(verkaufswert: number): number {
  return Math.max(0.5, Math.floor(verkaufswert * 1.6 + 1e-9) / 2);
}
