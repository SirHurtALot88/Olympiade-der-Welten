/**
 * STAR_LOHN, Talent-Teil (01.01., `docs/regeln/star-lohn.md`). Chris: „das talent muss also zum teil einngepreist werden bzw müssen einige talente
 * entsprechend mehr fordern“ und „oder er unterschreibt einfach nicht lange das ist auch ne valide option“. Zahlen sind ungemessene Vorschlaege.
 */
import { istAufstrebendesTalent } from "@/lib/contracts/leistungs-gehalt-spielstand";
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { ligaDraftDieserSaison } from "@/lib/draft/liga-draft-modell";
import { hatEgoAnspruch } from "@/lib/market/kaderrolle";
import { berechnePersoenlichkeitsWerte } from "@/lib/persoenlichkeit/persoenlichkeit-kern";
import { vertragsCharakterVon } from "@/lib/persoenlichkeit/vertrags-charakter";

export const STAR_LOHN_TALENT = {
  /** So viel vom erwarteten Gehaltsplus der naechsten Saison verlangt er schon heute, bei jeder Laufzeit. */
  anteilJetzt: 0.5,
  /** Ab diesem Ehrgeiz (oder Soeldner, Titeljaeger, Ego) glaubt er an sich. */
  ehrgeizAb: 60,
  /** Wunschgrenze und harte Grenze eines selbstbewussten Talents (Saisons). */
  hoechst: 2,
  nieUeber: 3,
} as const;

/** `null` = kein Talent oder treue Seele; sonst, ob er auf sich selbst setzt. Im laufenden Draft gilt nichts davon. */
export function talentHaltung(gameState: GameState, player: Player): "talent" | "selbstbewusst" | null {
  const draft = ligaDraftDieserSaison(gameState);
  if (draft && draft.status !== "fertig") return null;
  if (!istAufstrebendesTalent(gameState, player)) return null;
  const charakter = vertragsCharakterVon(player);
  if (charakter === "treu") return null;
  const selbstbewusst =
    charakter === "soeldner" || charakter === "titeljaeger" || hatEgoAnspruch(player) || berechnePersoenlichkeitsWerte(player).EHR >= STAR_LOHN_TALENT.ehrgeizAb;
  return selbstbewusst ? "selbstbewusst" : "talent";
}
