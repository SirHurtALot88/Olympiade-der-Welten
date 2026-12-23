/**
 * OFFENER STREIT (22.12.): zwei Kaderspieler, zwischen denen es knirscht (Beziehung im Schnitt beider Sichten hoechstens -10, „Reibung“ oder schlimmer).
 * Gebraucht fuer T06 „Mannschaftsfahrt“: der schlimmste Streit endet. Nur der verblassende Anteil geht auf null, eine Narbe bleibt.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { beziehungsWert, eintragVon, spielerBeziehungenVon } from "@/lib/beziehungen/spieler-beziehungen";
import { spielerBeziehungenRegelAktivFuer } from "@/lib/resolve/spieler-beziehungen-regel";
import type { EreignisFolge } from "@/lib/ereignisse/typen";

export const STREIT_AB = -10;

export function offenerStreit(gameState: GameState, spieler: readonly { id: string; name: string }[]): { a: { id: string; name: string }; b: { id: string; name: string }; wert: number; laufend: number } | null {
  if (!spielerBeziehungenRegelAktivFuer(gameState)) return null;
  const stand = spielerBeziehungenVon(gameState);
  let schlimmster: ReturnType<typeof offenerStreit> = null;
  for (let i = 0; i < spieler.length; i += 1) {
    for (let j = i + 1; j < spieler.length; j += 1) {
      const a = spieler[i]!;
      const b = spieler[j]!;
      const ab = eintragVon(stand, a.id, b.id);
      const ba = eintragVon(stand, b.id, a.id);
      const wert = (beziehungsWert(ab) + beziehungsWert(ba)) / 2;
      const laufend = Math.min(0, ab?.laufend ?? 0, ba?.laufend ?? 0);
      if (wert <= STREIT_AB && laufend < 0 && (!schlimmster || wert < schlimmster.wert)) schlimmster = { a, b, wert, laufend };
    }
  }
  return schlimmster;
}

/** Die Folge „der Streit endet“, oder keine, wenn niemand streitet. */
export function streitEndeFolgen(gameState: GameState, spieler: readonly { id: string; name: string }[]): EreignisFolge[] {
  const streit = offenerStreit(gameState, spieler);
  if (!streit) return [];
  return [{ art: "beziehung", paare: [{ a: streit.a.id, b: streit.b.id, punkte: Math.round(-streit.laufend) }], wer: `Streit beigelegt: ${streit.a.name} und ${streit.b.name},` }];
}
