// MUTATOR-TEXTE JE SPIELMODUS (O47). Reine Anzeige, die Wertung bleibt unberuehrt.
//
// Battle-Modus: Mutator = Form, keine Punkte (Chris, 18.11.): ein Treffer gibt +3,5 Form (bzw. +3,5 auf jedes
// Attribut im Motor), nie Score oder PP. Manager-Modus: unveraendert +6 Score je passendem Trait (max +12) und
// +0,3 Player-PP je betroffenem Spieler (`lib/lineups/legacy-lineup-modifiers.ts`).
// Der Modus kommt aus dem Spielstand (`isBattleModeSave(gameState)`), nie aus einer Prozessvariable.

import { MUTATOR_FORM_JE_TREFFER } from "@/lib/battle/battle-mutator-organisch";
import { traitAnzeige } from "@/lib/traits/trait-anzeige";

export const MUTATOR_MANAGER_SCORE_JE_TREFFER = 6;
export const MUTATOR_MANAGER_PP_JE_SPIELER = 0.3;

export type MutatorTexte = {
  /** Hinweiszeile unter den Mutator-Chips im Vorspiel. */
  hinweis: string;
  /** Tooltip der Spalte „Mutator“ in der Wertungstabelle. */
  spalteTitel: string;
  /** Tooltip der Spalte „Gesamt“. */
  gesamtTitel: string;
  /** Tooltip, wenn in den aufgedeckten Disziplinen nichts zu sehen ist. */
  keinBonusTitel: string;
  /** Legendenbaustein der Spaltenerklaerung (nach dem Symbol ◆). */
  legende: string;
};

function de1(wert: number): string {
  return wert.toFixed(1).replace(".", ",");
}

export function mutatorTexte(battleModus: boolean): MutatorTexte {
  if (battleModus) {
    const form = `+${de1(MUTATOR_FORM_JE_TREFFER)} Form je Treffer`;
    return {
      hinweis: `◆ Spieler mit passendem Wesenszug treten in dieser Disziplin mit besserer Form an (${form}, keine Punkte)`,
      spalteTitel: `Mutator-Treffer: ${form} für den Spieler, keine Punkte und keine PP`,
      gesamtTitel: "Gesamt = Spieltags-Punkte (der Mutator wirkt über die Form, nicht über Punkte)",
      keinBonusTitel: "Kein Mutator-Treffer in den aufgedeckten Disziplinen.",
      legende: "Mutator-Form (keine Punkte)",
    };
  }
  return {
    hinweis: `◆ Spieler mit passendem Wesenszug bekommen Bonus-Score (+${MUTATOR_MANAGER_SCORE_JE_TREFFER} je Treffer, höchstens +${MUTATOR_MANAGER_SCORE_JE_TREFFER * 2}) und Bonus-PP (+${de1(MUTATOR_MANAGER_PP_JE_SPIELER)}) gutgeschrieben`,
    spalteTitel: `Mutator-Bonus-PP (${de1(MUTATOR_MANAGER_PP_JE_SPIELER)}er) — dem Spieler gutgeschrieben, separat vom Team-PP`,
    gesamtTitel: "Gesamt = Spieltags-Punkte + Mutator-Bonus",
    keinBonusTitel: "Kein Mutator-Bonus in den aufgedeckten Disziplinen.",
    legende: "Mutator-PP",
  };
}
