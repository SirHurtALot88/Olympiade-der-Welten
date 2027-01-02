/**
 * REGEL SKILL_BAUM (02.01., Doku `docs/regeln/skill-baum.md`).
 *
 * Chris, 31.12.: will einen grafischen Skilltree „wie in Diablo“, Pfade gelost. Haupt- und Nebenpfad werden je neuem Spiel gelost und
 * stehen danach fest. NUR NEUE SPIELE: allein der Weg „neues Spiel“ setzt `seasonState.skillBaum`; das Feld wandert mit dem
 * `seasonState` durch die Saisonwechsel, laufende Spiele bekommen es nie. Rueckweg `OLY_SKILL_BAUM=aus` (gilt fuer neu angelegte Spiele).
 * Reine Anzeige: nichts hier bewegt die Wertung.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { getCurrentSeasonNumber } from "@/lib/foundation/season-history-clamp";

export type SkillBaumStempel = { saat: number; abSaison: number };

function schalterAus(): boolean {
  const roh = (process.env.NEXT_PUBLIC_OLY_SKILL_BAUM ?? process.env.OLY_SKILL_BAUM ?? "").trim().toLowerCase();
  return ["aus", "alt", "0", "false", "nein", "off"].includes(roh);
}

/** FNV-1a: kein Zufall in `lib/resolve/**`. */
export function skillHash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** NEUES SPIEL (einziger Weg): rein und idempotent. Die Saat kommt aus der Spannen-Saat, die je Spiel eine eigene ist. */
export function stempleSkillBaumNeuesSpiel<T extends Pick<GameState, "seasonState" | "season">>(gameState: T): T {
  if (!gameState?.seasonState || gameState.seasonState.skillBaum || schalterAus()) return gameState;
  const spannen = gameState.seasonState.spannenSaat?.saat ?? 0;
  const saat = skillHash(`skill:${spannen}`);
  const abSaison = getCurrentSeasonNumber(gameState as unknown as GameState) ?? 1;
  return { ...gameState, seasonState: { ...gameState.seasonState, skillBaum: { saat, abSaison } } };
}

export function skillBaumStempel(gameState: { seasonState?: { skillBaum?: SkillBaumStempel | null } | null } | null | undefined): SkillBaumStempel | null {
  return gameState?.seasonState?.skillBaum ?? null;
}
