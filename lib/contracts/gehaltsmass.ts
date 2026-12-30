/**
 * GEHAELTER MIT MASS (29.12., Teil `gehaltsmass` der Spur Menschen, Doku `docs/regeln/menschen.md`, „Gehälter mit Maß“).
 *
 * Fuenf-Saisons-Lauf: die Gehaltssumme stieg um 47 %, die Marktwerte um 4 %. Der groesste Teil ist Aufholen nach dem billigen Startdraft. Dauerhaft
 * trieben zwei Dinge: der Lohnregler der Olympiade hob die Hoehe jede Saison um 3 % (Soll-Kader 14, wirklich 16 bis 17), und Verlaengerungen kannten
 * die Konjunktur nicht, Kaeufe schon. Kein Deckel: beides sind Regler, die Forderung eines Spielers bleibt seine Lage.
 */
import { konjunkturForderungFuer } from "@/lib/contracts/forderung-aufschlag";
import type { GameState } from "@/lib/data/olyDataTypes";
import { menschenTeilAktiv } from "@/lib/resolve/menschen-regel";

export const GEHALTSMASS_TEIL = "gehaltsmass";

/** Kader je Klub, bei denen der Lohnregler unserer Ligen ruht: „wir um 14“, erlaubt sind 16 + 2 Entwicklungsplaetze; am Saisonende liegt das Ligamittel bei 16 bis 17. */
export const GEHALTSMASS_KADER = { von: 14, bis: 18 } as const;

/** Wie `lohnGebietAbstand`, aber gegen das Band statt gegen ein festes Soll: je Liga der Abstand des Mittels zum naechsten Rand. Rein. */
export function kaderBandAbstand(kaderLiga1: readonly number[], kaderLiga2: readonly number[]): number {
  const abstand = (l: readonly number[]) => {
    if (l.length === 0) return 0;
    const mittel = l.reduce((a, b) => a + b, 0) / l.length;
    return mittel > GEHALTSMASS_KADER.bis ? mittel - GEHALTSMASS_KADER.bis : Math.min(0, mittel - GEHALTSMASS_KADER.von);
  };
  return (abstand(kaderLiga1) + abstand(kaderLiga2)) / 2;
}

/**
 * Faktor auf eine VERLAENGERUNG: in mageren Zeiten folgt sie der Konjunktur wie ein Kauf (`konjunkturForderungFuer`), im Boom bleibt der heutige
 * Preis. Wer besser geworden ist, fordert ueber seinen Marktwert trotzdem mehr. 1 ohne den Teil.
 */
export function verlaengerungsKonjunkturFuer(gameState: GameState): number {
  return menschenTeilAktiv(gameState, GEHALTSMASS_TEIL) ? Math.min(1, konjunkturForderungFuer(gameState)) : 1;
}
