/**
 * BESTENLISTE: die Saisons eines Spielstands (abgeschlossene Schnappschüsse plus die laufende).
 * Reines Lesen, keine Wertung.
 */
import type { GameState, SeasonSnapshotRecord } from "@/lib/data/olyDataTypes";
import { buildSeasonPointsLedger } from "@/lib/foundation/season-points-ledger";
import { leseSaisonSchnappschuesse } from "@/lib/persistence/foundation-season-history-projection";
import { parseSeasonNumber } from "@/lib/season/season-economy-factors";

export const BL_ACHSEN = ["pow", "spe", "men", "soc"] as const;
export type BlAchse = (typeof BL_ACHSEN)[number];
export const BL_ACHSE_LABEL: Record<BlAchse, string> = { pow: "POW", spe: "SPE", men: "MEN", soc: "SOC" };
export const BL_ACHSE_VON_KATEGORIE: Record<string, BlAchse> = { power: "pow", speed: "spe", mental: "men", social: "soc" };

export type BlSaisonKopf = {
  nr: number;
  seasonId: string;
  /** Die laufende Saison (noch kein Schnappschuss). */
  laufend: boolean;
  schnappschuss: SeasonSnapshotRecord | null;
};

export type BlSaisons = {
  liste: BlSaisonKopf[];
  /** Nummer der laufenden Saison, auch wenn sie noch nichts gebucht hat. */
  aktuelleNr: number;
  /** Spieltage der laufenden Saison mit Ergebnis. */
  gespielt: number;
  spieltageJeSaison: number;
  /** Die volle Historie ist noch nicht geladen (Browser-Kurzfassung ohne Einzelzeilen). */
  archivFehlt: boolean;
};

export function saisonNr(seasonId: string, fallback: number): number {
  const n = parseSeasonNumber(seasonId);
  return Number.isFinite(n) && (n as number) > 0 ? (n as number) : fallback;
}

export function sammleSaisons(gameState: GameState): BlSaisons {
  const voll = (gameState.seasonState.seasonSnapshots?.length ?? 0) > 0;
  const archivFehlt = !voll && (gameState.seasonState.foundationSeasonHistory?.length ?? 0) > 0;
  const schnappschuesse = archivFehlt ? [] : leseSaisonSchnappschuesse(gameState).filter((s) => s.status !== "dry_run");

  const jeNr = new Map<number, BlSaisonKopf>();
  schnappschuesse.forEach((s, i) => {
    const nr = saisonNr(s.seasonId, i + 1);
    jeNr.set(nr, { nr, seasonId: s.seasonId, laufend: false, schnappschuss: s });
  });

  const seasonId = gameState.season.id;
  const hoechste = jeNr.size ? Math.max(...jeNr.keys()) : 0;
  const aktuelleNr = saisonNr(seasonId, hoechste + 1);

  const matchdayIds = gameState.season.matchdayIds ?? [];
  const gebucht = new Set<string>();
  for (const e of buildSeasonPointsLedger(gameState).pointEntries) if (e.matchdayId && e.seasonId === seasonId) gebucht.add(e.matchdayId);
  // Die laufende Saison zählt, sobald etwas gebucht ist und sie nicht schon als Schnappschuss vorliegt (nie doppelt).
  if (!jeNr.has(aktuelleNr) && gebucht.size > 0) jeNr.set(aktuelleNr, { nr: aktuelleNr, seasonId, laufend: true, schnappschuss: null });

  return {
    liste: [...jeNr.values()].sort((a, b) => a.nr - b.nr),
    aktuelleNr,
    gespielt: gebucht.size,
    spieltageJeSaison: matchdayIds.length || 20,
    archivFehlt,
  };
}
