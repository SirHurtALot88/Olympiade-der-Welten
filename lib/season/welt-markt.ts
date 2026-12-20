/**
 * WELT-MARKT: der Marktindex der Welt-Börse im Spielstand (`seasonState.weltMarkt`, Stempel weltBoerse, lib/season/welt-boerse.ts).
 *
 * Marktwerte (`applyRankTableMarketValuesToGameState`) werden NUR am Saisonende geschrieben, für die kommende Saison. Dort gilt
 * `naechster`: Index der laufenden Saison mal Wirkung des Faktors der kommenden Saison (Fenster-Horizont 1). Der Saisonwechsel
 * (`preseason-workflow-service`) schreibt den Index fort. Fehlt der Eintrag (Altstand, Regel eben eingeschaltet, Regel zwischendurch aus),
 * beginnt der Index bei 1: die Marktwerte waren bis dahin unskaliert, also ist 1 der richtige Anfang.
 */
import type { GameState, SeasonState } from "@/lib/data/olyDataTypes";
import { weltBoerseUebergangAktiv } from "@/lib/resolve/welt-boerse";
import { marktIndexNach } from "@/lib/season/welt-boerse";

type WeltMarktQuelle = Pick<GameState, "season"> & { seasonState: Pick<SeasonState, "seasonEconomyFactors" | "weltMarkt"> };

export type WeltMarkt = { seasonId: string; index: number; naechster: number };

/** Faktor der kommenden Saison (Horizont 1 des gespeicherten Fensters); 1, wenn keiner da ist. */
function faktorKommendeSaison(gameState: WeltMarktQuelle): number {
  const f = gameState.seasonState.seasonEconomyFactors?.find((r) => r.horizonIndex === 1)?.factor;
  return typeof f === "number" && Number.isFinite(f) && f > 0 ? f : 1;
}

/** Der Markt der laufenden Saison (Index jetzt und für die Marktwerte am Saisonende). */
export function weltMarktFuer(gameState: WeltMarktQuelle): WeltMarkt {
  const w = gameState.seasonState.weltMarkt;
  if (w && w.seasonId === gameState.season.id && Number.isFinite(w.index) && Number.isFinite(w.naechster)) return w;
  return { seasonId: gameState.season.id, index: 1, naechster: marktIndexNach(1, faktorKommendeSaison(gameState)) };
}

/** Faktor, mit dem die Marktwerte am Saisonende (für die kommende Saison) skaliert werden; 1 ohne die Regel. */
export function marktIndexFuerSaisonende(gameState: WeltMarktQuelle): number {
  if (!weltBoerseUebergangAktiv()) return 1;
  return weltMarktFuer(gameState).naechster;
}

/**
 * Saisonwechsel: der Markt der neuen Saison. `neuesFenster` ist das frisch vorgerückte Faktor-Fenster. Ohne die Regel `null`, damit ein
 * späteres Einschalten wieder bei 1 beginnt.
 */
export function weltMarktNachSaisonwechsel(
  gameState: WeltMarktQuelle,
  neueSaisonId: string,
  neuesFenster: ReadonlyArray<{ horizonIndex: number; factor: number }>,
): WeltMarkt | null {
  if (!weltBoerseUebergangAktiv()) return null;
  const index = weltMarktFuer(gameState).naechster;
  const f1 = neuesFenster.find((r) => r.horizonIndex === 1)?.factor ?? 1;
  return { seasonId: neueSaisonId, index, naechster: marktIndexNach(index, f1) };
}
