/**
 * LEISTUNGS-GEHALT (28.12., Stempel `leistungsGehaltRegel`, Vertragspoker Schritt 1; Doku `docs/regeln/forderung-aufschlag.md`). Reine Rechnung und Nachschlagen.
 *
 * Chris 28.12.: ein Leistungstraeger soll wissen, was er wert ist. Rang nach Saisonpunkten in der eigenen Wertung (unsere beiden Ligen zusammen, jeder Kontinent fuer sich):
 * die besten `voll` (3 %) verlangen +30 %, bis `ende` (25 %) laeuft der Aufschlag gerade auf null. Alle uebrigen verlangen `rest` (unter 1), sodass die
 * Summe der Forderungen der Spieler unter Vertrag gleich bleibt. Neu berechnet wird nur am Saisonende, innerhalb einer Saison steht die Forderung fest.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { leistungsGehaltAktivFuer } from "@/lib/resolve/leistungs-gehalt";

export const LEISTUNGS_GEHALT = {
  /** Groesster Aufschlag. */
  max: 0.3,
  /** Anteil der Rangliste mit vollem Aufschlag und Anteil, ab dem es keinen mehr gibt. */
  voll: 0.03,
  ende: 0.25,
} as const;

/** Aufschlag (0 bis 0,3) fuer den Rang `index` (0 = Bester) unter `n` Spielern mit Punkten. */
export function leistungsZuschlag(index: number, n: number): number {
  if (!(n > 0) || index < 0) return 0;
  const r = index / n;
  const x = (LEISTUNGS_GEHALT.ende - r) / (LEISTUNGS_GEHALT.ende - LEISTUNGS_GEHALT.voll);
  return LEISTUNGS_GEHALT.max * Math.min(1, Math.max(0, x));
}

/** Gespeichert wird je Wertung nur die Groesse `n` und die oberen Spieler in Rangfolge. */
export type LeistungsGehaltBuch = { saison: string; rest: number; gruppen: Array<{ n: number; ids: string[] }> };

const gemerkt = new WeakMap<LeistungsGehaltBuch, Map<string, number>>();

/** Zuschlag je Spieler aus dem Buch (nur die oberen). */
export function leistungsZuschlaege(buch: LeistungsGehaltBuch): Map<string, number> {
  let je = gemerkt.get(buch);
  if (!je) {
    je = new Map();
    for (const gruppe of buch.gruppen) {
      gruppe.ids.forEach((id, i) => {
        const z = leistungsZuschlag(i, gruppe.n);
        if (z > 0) je!.set(id, Math.max(z, je!.get(id) ?? 0));
      });
    }
    gemerkt.set(buch, je);
  }
  return je;
}

/** DER FAKTOR auf die Forderung eines neuen Vertrags; 1 ohne Regel oder vor der ersten abgelaufenen Saison. */
export function leistungsGehaltFaktorFuer(gameState: Pick<GameState, "seasonState" | "season"> | null | undefined, playerId: string): number {
  const buch = gameState?.seasonState?.leistungsGehalt;
  if (!buch || !leistungsGehaltAktivFuer(gameState)) return 1;
  const z = leistungsZuschlaege(buch).get(playerId);
  return z ? 1 + z : buch.rest;
}
