/**
 * KADERBANK IM STARTDRAFT (Stempel `kiDraftBank`, Doku `docs/regeln/ki-draft-bank.md`).
 *
 * Anlass (Chris, 01.01.): ein Klub steckte fast alles in drei Stars und stellte in den Disziplinen mit 5 oder 6 Plätzen zu dünne Leute.
 * Die KI hält deshalb beim Kauf Geld für die restlichen Plätze des Kerns frei. Kein Verbot: Stars bleiben erlaubt, und wer gern wagt, wagt weiter.
 */
import { KADERPLAN_PLATZ_MIN_MW } from "@/lib/ai/organic-squad/draft-builder";
import type { KiStufe } from "@/lib/resolve/ki-stufen";

/** @stellschraube */
export const KI_DRAFT_BANK_WERTE = {
  /** So viele Spieler gehören zum Kern: ein Spieltag bindet bis zu 6 + 6, minus einen Doppelstarter. */
  kernSpieler: 11,
  /** Anteil des Wegs vom Platzpreis (12) zum Preis eines Stammspielers, den jeder Kernplatz bekommt. */
  anteil: { leichenschmaus: 0, blutzoll: 0.25, fegefeuer: 0.5 } satisfies Record<KiStufe, number>,
  /** Ab dieser Risikofreude (0 bis 10) baut der Sportchef weiter auf seine Stars. */
  wagnisAb: 7,
} as const;

/** `undefined` = keine Vorgabe (niedrigste Stufe oder ein Sportchef, der das Wagnis will). */
export function draftKaderBank(input: {
  stufe: KiStufe;
  risiko: number | undefined;
  stammPreis: () => number;
}): { spieler: number; platzPreis: number } | undefined {
  const anteil = KI_DRAFT_BANK_WERTE.anteil[input.stufe];
  if (anteil <= 0 || (input.risiko ?? 0) >= KI_DRAFT_BANK_WERTE.wagnisAb) return undefined;
  const stamm = input.stammPreis();
  if (!(stamm > KADERPLAN_PLATZ_MIN_MW)) return undefined;
  return { spieler: KI_DRAFT_BANK_WERTE.kernSpieler, platzPreis: KADERPLAN_PLATZ_MIN_MW + anteil * (stamm - KADERPLAN_PLATZ_MIN_MW) };
}
