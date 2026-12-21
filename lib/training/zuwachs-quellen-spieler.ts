/**
 * ZUWACHS NACH QUELLE FÜR EINEN SPIELER (Chris, 21.12.): Prognose bis Saisonende mit dem Ziel, das die Buchung nimmt (gesetztes Ziel oder KI-Vorschlag),
 * zerlegt nach Einsätzen, Training, Einrichtung usw. Dieselbe Rechnung wie die Trainingsseite (`prognostiziereSaisonEntwicklung`), nur ohne Kaderliste.
 * Dazu der schon gebuchte Teil der Saison (aus dem Trainingsverlauf) und die Attributwerte am Saisonende, damit Profil und Trainingsseite
 * „gebucht plus Prognose“ auf derselben Basis zeigen.
 */
import type { GameState, Player, PlayerGeneratorAttributeName } from "@/lib/data/olyDataTypes";
import { prognostiziereSaisonEntwicklung, type SaisonEntwicklungsPrognose } from "@/lib/training/saison-entwicklung-prognose";
import { baueTrainingsZielKontext, bestimmeAusfallSpielerFuerSpieltag, bestimmeTrainingsZiel } from "@/lib/training/spieltag-training";
import { gebuchteQuellen, type GebuchterTag, type TagesQuellen, type ZuwachsQuellen } from "@/lib/training/zuwachs-quellen";

export type SaisonBildSpieler = {
  /** Prognose ab dem nächsten Spieltag bis Saisonende. */
  prognose: ZuwachsQuellen;
  /** Schon gebuchte Spieltage dieser Saison. */
  gebucht: ZuwachsQuellen;
  /** Attributwerte am Saisonende laut Prognose (nur die zwölf Attribute). */
  attributeEnde: Partial<Record<PlayerGeneratorAttributeName, number>>;
};

function summe(werte: Partial<Record<PlayerGeneratorAttributeName, number>> | undefined): number {
  return Object.values(werte ?? {}).reduce<number>((a, b) => a + (b ?? 0), 0);
}

/** Gebuchte Spieltage der laufenden Saison als Summen je Tag (offene, halb gewertete Tage zählen noch nicht). */
export function gebuchteTageVon(gameState: GameState, player: Player): GebuchterTag[] {
  const akku = player.seasonTrainingAccumulator;
  if (!akku || akku.seasonId !== gameState.season.id) return [];
  return (akku.verlauf ?? [])
    .filter((e) => e.s === "t" && !e.o)
    .map((e) => ({ t: summe(e.z), l: summe(e.p), a: summe(e.a) }));
}

export function saisonBildFuerSpieler(gameState: GameState, playerId: string): SaisonBildSpieler | null {
  const player = gameState.players.find((p) => p.id === playerId);
  if (!player) return null;
  const matchdayId = gameState.matchdayState?.matchdayId ?? null;
  const ausfall = matchdayId ? bestimmeAusfallSpielerFuerSpieltag(gameState, matchdayId) : new Set<string>();
  const kontext = baueTrainingsZielKontext(gameState, matchdayId, ausfall);
  const bestimmt = bestimmeTrainingsZiel(kontext, player);
  if (!bestimmt) return null;
  const modus = player.trainingMode === "leicht" || player.trainingMode === "hart" ? player.trainingMode : "mittel";
  const saison: SaisonEntwicklungsPrognose | null = prognostiziereSaisonEntwicklung({ gameState, player, ziel: bestimmt.ziel, quelle: bestimmt.quelle, modus });
  if (!saison) return null;
  const attributeEnde: SaisonBildSpieler["attributeEnde"] = {};
  const stats = saison.spielerNachher.attributeSheetStats;
  for (const [attribut, wert] of Object.entries(stats ?? {}) as Array<[PlayerGeneratorAttributeName, unknown]>) {
    if (typeof wert === "number" && Number.isFinite(wert)) attributeEnde[attribut] = wert;
  }
  return {
    prognose: saison.quellen,
    gebucht: gebuchteQuellen(gebuchteTageVon(gameState, player), saison.referenzQuellen),
    attributeEnde,
  };
}

export function zuwachsQuellenFuerSpieler(gameState: GameState, playerId: string): ZuwachsQuellen | null {
  return saisonBildFuerSpieler(gameState, playerId)?.prognose ?? null;
}

/**
 * Die Faktoren des nächsten Trainingstags für viele Spieler auf einmal (nur Messung/Anzeige, der Kontext wird einmal gebaut): damit teilt der Saisonlauf-Bericht
 * die schon gebuchten Tage nach Quelle auf. Spieler ohne vollen Attributbogen, ohne Ziel oder ohne Trainingstag in den nächsten Spieltagen fehlen in der Antwort.
 */
export function referenzQuellenFuerSpieler(gameState: GameState, playerIds: readonly string[]): Map<string, TagesQuellen> {
  const ergebnis = new Map<string, TagesQuellen>();
  const matchdayId = gameState.matchdayState?.matchdayId ?? null;
  const ausfall = matchdayId ? bestimmeAusfallSpielerFuerSpieltag(gameState, matchdayId) : new Set<string>();
  const kontext = baueTrainingsZielKontext(gameState, matchdayId, ausfall);
  const nachId = new Map(gameState.players.map((p) => [p.id, p] as const));
  for (const id of playerIds) {
    const player = nachId.get(id);
    if (!player) continue;
    const bestimmt = bestimmeTrainingsZiel(kontext, player);
    if (!bestimmt) continue;
    const modus = player.trainingMode === "leicht" || player.trainingMode === "hart" ? player.trainingMode : "mittel";
    const saison = prognostiziereSaisonEntwicklung({ gameState, player, ziel: bestimmt.ziel, quelle: bestimmt.quelle, modus, spieltage: 3 });
    if (saison?.referenzQuellen) ergebnis.set(id, saison.referenzQuellen);
  }
  return ergebnis;
}
