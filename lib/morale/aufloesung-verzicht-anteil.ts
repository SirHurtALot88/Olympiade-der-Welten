/**
 * Wie viel ein Spieler beim Aufloesungswunsch nachlaesst (Moral und Charakter). Eigene Datei, damit auch `lib/market/aufloesung-verzicht.ts`
 * sie nutzen kann, ohne im Kreis zu importieren.
 */
import type { Player } from "@/lib/data/olyDataTypes";
import { derivePlayerNatureDemandSignals } from "@/lib/market/contract-negotiation-preview";

/** Moral-Schwelle, ab der ein Spieler ueber einen Wechsel nachdenkt (siehe getContractIntent). */
export const DISSOLUTION_MORALE_THRESHOLD = 34;

/**
 * WIE VIEL DER SPIELER AUFGIBT — der Anteil am offenen Rest-Buyout.
 *
 * GEMELDET: „buyout soll nicht zu 100% weg fallen sondern nur anteilig je nachdem was der
 * spieler noch für forderungen stellt. sonst wäre das ja OP. so bekommt man ggf. positiven MW +
 * kein Buyout! dann macht man sogar noch gewinn beim verkauf."
 *
 * Stimmt: mit vollem Verzicht war die Annahme IMMER besser als ein regulaerer Verkauf, also gar
 * keine Entscheidung. Zwei Groessen bestimmen den Anteil jetzt:
 *
 * 1. MORAL — der Ausloeser des Angebots und das, was der Spieler „noch fordert". An der Schwelle
 *    (34) gibt er 30 % auf, bei Moral 0 sind es 60 %. Wer unbedingt weg will, laesst mehr liegen.
 *
 * 2. CHARAKTER — dasselbe Verhandlungswesen, das auch die Nachverhandlungs-Forderung treibt
 *    (`derivePlayerNatureDemandSignals`: Traits, Subklasse, Gesinnung). Es wirkt hier GEGEN den
 *    Verzicht: ein Mercenary/Egomaniac will sein Geld und sitzt den Vertrag notfalls ab, ein
 *    loyaler/bescheidener Spieler geht sauber und guenstig. Genau der Fall aus der Rueckfrage —
 *    „müsste es bei manchen Spielern nicht sogar anders laufen?"
 *
 * Und die zweite Anfrage nach einer Ablehnung laeuft deshalb je nach Wesen in verschiedene
 * Richtungen (`DISSOLUTION_SECOND_ASK_SHIFT`): der Bescheidene fragt zerknirscht und gibt mehr
 * auf, der Harte nimmt es persoenlich und gibt weniger. Sonst waere Ablehnen ein sicherer Weg,
 * den Verzicht hochzufarmen — „so soll das ja nicht sein".
 */

/** Verzicht an der Moral-Schwelle (34) — der guenstigste Fall fuer den Spieler. */
export const DISSOLUTION_WAIVER_AT_THRESHOLD = 0.3;
/** Zusaetzlicher Verzicht bei Moral 0 — zusammen also die Spanne 30…60 %. */
export const DISSOLUTION_WAIVER_MORALE_SPAN = 0.3;
/**
 * Wie stark das Verhandlungswesen den Verzicht dreht. Der Multiplikator aus
 * `derivePlayerNatureDemandSignals` liegt in [0,85; 1,18]; mal 2 ergibt das rund [0,64; 1,30] —
 * spuerbar, aber die Moral bleibt der Haupttreiber.
 */
export const DISSOLUTION_NATURE_WEIGHT = 2;
/** Verschiebung bei der zweiten Anfrage nach einer Ablehnung — Vorzeichen je nach Wesen. */
export const DISSOLUTION_SECOND_ASK_SHIFT = 0.1;
/** Ab hier gilt ein Spieler als harter Verhandler (Multiplikator ueber neutral). */
export const DISSOLUTION_HARD_NEGOTIATOR_THRESHOLD = 1.02;
/** Der Verzicht bleibt in diesen Grenzen — weder geschenkt noch wirkungslos. */
export const DISSOLUTION_WAIVER_MIN = 0.15;
export const DISSOLUTION_WAIVER_MAX = 0.75;

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

/** Verzichtsanteil am offenen Rest-Buyout, 0…1. Getrennt gehalten, damit Tests ihn direkt messen. */
export function resolveDissolutionWaiverShare(input: {
  player: Player;
  morale: number;
  previouslyDeclined: boolean;
}): number {
  const morale = clamp(input.morale, 0, DISSOLUTION_MORALE_THRESHOLD);
  const grundVerzicht =
    DISSOLUTION_WAIVER_AT_THRESHOLD + DISSOLUTION_WAIVER_MORALE_SPAN * (1 - morale / DISSOLUTION_MORALE_THRESHOLD);

  const naturMultiplikator = derivePlayerNatureDemandSignals(input.player).salaryMultiplier;
  const charakterFaktor = 1 - (naturMultiplikator - 1) * DISSOLUTION_NATURE_WEIGHT;
  const istHartnaeckig = naturMultiplikator > DISSOLUTION_HARD_NEGOTIATOR_THRESHOLD;

  const zweiteAnfrage = input.previouslyDeclined
    ? istHartnaeckig
      ? -DISSOLUTION_SECOND_ASK_SHIFT
      : DISSOLUTION_SECOND_ASK_SHIFT
    : 0;

  return clamp(grundVerzicht * charakterFaktor + zweiteAnfrage, DISSOLUTION_WAIVER_MIN, DISSOLUTION_WAIVER_MAX);
}
