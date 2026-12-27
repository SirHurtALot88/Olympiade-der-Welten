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

/** So viel legt der Sieger auf die Grenze des Vorletzten (C). */
export const BIETER_SCHRITT = 0.5;
/** Unter diesem Anteil des Verkaufswerts fragt er gar nicht erst, um „zu teuer“ von „kein Bedarf“ zu unterscheiden. */
export const UMFRAGE_BODEN = 0.6;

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

/** Vorschlag für den Mindestpreis: 90 % des Verkaufswerts (unteres Ende dessen, was ein einzelner Klub zahlt), auf halbe C abgerundet. */
export function mindestVorschlag(verkaufswert: number): number {
  return Math.max(0.5, Math.floor(verkaufswert * 1.8 + 1e-9) / 2);
}
