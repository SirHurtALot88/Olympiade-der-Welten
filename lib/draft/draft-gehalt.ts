/**
 * GEHALT EINES DRAFT-PICKS, gezeigt = gebucht. Der Kaufweg mit `draftFestkonditionen` bucht das Grundgehalt mal Gehaltskurve (kein
 * Verhandlungs-Zuschlag); Brett, „Mein Draft“, Profil und Vorschlagskarten rechnen mit dieser Funktion dasselbe. Der Markt-Feed liefert
 * nur das Grundgehalt ohne Kurve.
 *
 * `norm`: die Normierung der Kurve haengt ab etwa Runde 10 an den Kadern. Die Seite rechnet mit der Normierung des Servers
 * (`LigaDraftAnsicht.gehaltNorm`), weil ihre eigenen Kader den letzten Picks hinterherhinken koennen.
 *
 * Nicht enthalten: der Zuschlag eines Spielers, den das eigene Team kuerzlich abgegeben hat (im Start-Draft gibt es den nicht).
 */
import { gehaltskurveFaktorFuer, gehaltskurveNormFuer } from "@/lib/contracts/gehaltskurve";
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { resolvePlayerEconomyContract } from "@/lib/foundation/player-economy-contract";

export function draftGehaltFuer(gameState: GameState, player: Player, norm?: number | null): number | null {
  const grund = resolvePlayerEconomyContract({ player }).salary;
  if (grund == null) return null;
  let faktor = gehaltskurveFaktorFuer(gameState, player);
  if (faktor !== 1 && norm != null) {
    const eigene = gehaltskurveNormFuer(gameState);
    if (eigene !== norm) faktor = (faktor / eigene) * norm;
  }
  return faktor !== 1 ? Number((grund * faktor).toFixed(2)) : grund;
}
