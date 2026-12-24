/**
 * FORTSCHRITT DES FENSTERS ZUM SAISONWECHSEL: die Kette meldet, wo sie steht; wer zuhoert (der Hintergrundlauf,
 * `scripts/saisonwechsel-lauf.ts`), setzt den Melder. Ohne Melder passiert nichts.
 */
export const WECHSEL_SCHRITTE = [
  "Vorgemerkte Käufe buchen",
  "Angebote zwischen den Klubs",
  "Klubs rücken nach",
  "Handel mit dem Ausland",
  "Letzte Wechsel buchen",
  "Neue Saison vorbereiten",
] as const;

export type WechselFortschritt = {
  /** 1-basiert, Index in `WECHSEL_SCHRITTE`. */
  schritt: number;
  /** Innerhalb der Angebote: „x von y“. */
  fertig?: number;
  gesamt?: number;
};

type Melder = (fortschritt: WechselFortschritt) => void;

let melder: Melder | null = null;
let schritt = 1;

export function setzeWechselMelder(neu: Melder | null): void {
  melder = neu;
  schritt = 1;
}

export function meldeWechselSchritt(nummer: number): void {
  schritt = nummer;
  melder?.({ schritt });
}

export function meldeWechselAnteil(fertig: number, gesamt: number): void {
  melder?.({ schritt, fertig, gesamt });
}

/** Meldung, wenn der Lauf wegen knappem Arbeitsspeicher nicht startet (Server und Oberfläche zeigen denselben Satz). */
export const WECHSEL_SPEICHER_KNAPP_TEXT =
  "Der Server hat gerade zu wenig freien Speicher. Bitte in ein bis zwei Minuten noch einmal auf „Transferfenster öffnen“ klicken.";
