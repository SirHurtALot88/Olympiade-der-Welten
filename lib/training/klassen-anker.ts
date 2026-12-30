/**
 * KLASSEN-AUSGLEICH: Anker und Startzuschläge (eigene Datei, damit der Stempel-Resolver nicht die ganze Saisonrechnung lädt). Rein und idempotent.
 */
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { kalibriereZuschlaege, werteVektor } from "@/lib/training/klassen-balance";

export function verankereKlassen<T extends Pick<GameState, "seasonState"> & Partial<Pick<GameState, "players">>>(gameState: T): T {
  const spieler = gameState.players;
  if (!spieler?.length) return gameState;
  let geaendert = false;
  const neu = spieler.map((p): Player => {
    if (p.klassenAnker) return p;
    const werte = werteVektor(p.attributeSheetStats);
    if (!werte) return p;
    geaendert = true;
    return { ...p, klassenAnker: werte };
  });
  if (!geaendert && gameState.seasonState.klassenBuch) return gameState;
  const klassenBuch = gameState.seasonState.klassenBuch ?? {
    saisonId: null,
    zuschlaege: kalibriereZuschlaege(neu.flatMap((p) => { const w = werteVektor(p.attributeSheetStats); return w ? [w] : []; })),
    wechsel: [],
  };
  return { ...gameState, players: neu, seasonState: { ...gameState.seasonState, klassenBuch } };
}
