/**
 * HANDGELD AM SPIELSTAND (Scheibe H1, 19.12., Doku `docs/regeln/handgeld.md`). Liest, was die reine Rechnung `lib/contracts/handgeld.ts`
 * braucht (Marktwert-Perzentil des Spielers in der Liga) und fragt den Stempel `handgeldAktivFuer` — EINE Frage fuer Vorschau, Buchung
 * (Mensch und KI), Apron-Basis und GuV. Ohne gueltigen Stempel kommt `null` und alles rechnet wie vorher.
 */
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { berechneHandgeld, type HandgeldInfo } from "@/lib/contracts/handgeld";
import { resolvePlayerEconomyContract } from "@/lib/foundation/player-economy-contract";
import { handgeldAktivFuer } from "@/lib/resolve/handgeld-regel";

// Marktwerte der ganzen Spielerliste, aufsteigend, je Liste (Identitaet) gemerkt.
const mwListeCache = new WeakMap<object, number[]>();

function marktwertVon(player: Player): number {
  const mw = resolvePlayerEconomyContract({ player }).marketValue;
  return typeof mw === "number" && Number.isFinite(mw) ? mw : 0;
}

/**
 * Perzentil (0 bis 1) des Marktwerts in der GANZEN Spielerliste (Gleichstaende zaehlen halb). Die ganze Liste, nicht nur die Spieler unter Vertrag:
 * die Kader sind oberlastig, dort laege die Schwelle „Superstar" (Top 3 %) bei einem Marktwert von etwa 47 statt etwa 65, den die
 * Marktklassen der KI meinen (`MARKET_BRACKET_DEFINITIONS`). Dieselbe Wahl wie die Gehaltskurve (L1).
 */
export function marktwertPerzentilListe(gameState: Pick<GameState, "players">, player: Player): number {
  const liste = gameState.players;
  if (!Array.isArray(liste) || liste.length === 0) return 0.5;
  let werte = mwListeCache.get(liste);
  if (!werte) {
    werte = liste.map(marktwertVon).sort((a, b) => a - b);
    mwListeCache.set(liste, werte);
  }
  const mw = marktwertVon(player);
  let lo = 0;
  let hi = werte.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (werte[mid]! < mw) lo = mid + 1;
    else hi = mid;
  }
  const kleiner = lo;
  hi = werte.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (werte[mid]! <= mw) lo = mid + 1;
    else hi = mid;
  }
  return (kleiner + (lo - kleiner) / 2) / werte.length;
}

/** Das Handgeld eines neuen Vertrags, oder `null`, solange die Regel nicht gilt. */
export function handgeldFuerKauf(
  gameState: GameState | null | undefined,
  player: Player | null | undefined,
  vertrag: { jahresgehalt: number | null | undefined; laufzeit: number },
): HandgeldInfo | null {
  if (!gameState || !player || !handgeldAktivFuer(gameState)) return null;
  return berechneHandgeld({ perzentil: marktwertPerzentilListe(gameState, player), jahresgehalt: vertrag.jahresgehalt, laufzeit: vertrag.laufzeit });
}

/** Was auf den Kadereintrag und in die Transferhistorie kommt (schlank). */
export function handgeldBuchung(info: HandgeldInfo | null): { betrag: number; proJahr: number; laufzeit: number } | null {
  if (!info || info.betrag <= 0) return null;
  return { betrag: info.betrag, proJahr: info.proJahr, laufzeit: info.laufzeit };
}
