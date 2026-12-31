/**
 * GUETE EINES EINZELNEN EINSATZES (31.12., Stempel `leistungJeSpiel`, Doku `docs/regeln/wachstums-formel.md`).
 *
 * Chris, 31.12.: "Die kann im besten Falle, wenn du sehr gut performst, deutlich mehr ... ausmachen als das Training. Wenn du aber schlecht performst, dann ist
 * das halt nur so ein kleines Fitzelchen." Statt des Saisonrangs zaehlt das Spiel: Platz im Starterfeld des Tages (beide Ligen) und Platz gegen den nach der
 * gebuchten Erwartung (`erwartetePp`) erwarteten Platz. Bestleistung = meiste Entwicklung, ohne Preisklassen.
 */
import type { GameState, Player, PlayerDisciplinePerformanceRecord } from "@/lib/data/olyDataTypes";
import { leistungJeSpielFuer } from "@/lib/resolve/leistung-je-spiel";

export const SPIEL_GUETE = {
  /** Spanne des Platzes im Feld: Erster +0,6, Letzter -0,6. */
  platz: 1.2,
  /** Je Anteil des Felds, um den er besser (schlechter) war als erwartet. */
  erwartung: 2,
  min: 0.1,
  max: 2,
  /** Haelt den Liga-Schnitt des Zuwachses wie bei der Saisonrang-Guete (Testlauf 31.12., Saison 3 und 5). */
  skala: 1.07,
  /** Prognose: so viele Einsaetze wiegt der Vorwert gegen die schon gespielten. */
  vorwertEinsaetze: 5,
};

/** Guete aus Platz (1 = Bester), Feldgroesse und erwartetem Platz (`null` ohne Erwartung). */
export function gueteAusSpiel(platz: number, feld: number, erwarteterPlatz: number | null): number {
  const anteil = feld > 1 ? 1 - (platz - 1) / (feld - 1) : 0.5;
  const gegenErwartung = erwarteterPlatz == null ? 0 : (erwarteterPlatz - platz) / Math.max(1, feld);
  const roh = 1 + SPIEL_GUETE.platz * (anteil - 0.5) + SPIEL_GUETE.erwartung * gegenErwartung;
  return Math.max(SPIEL_GUETE.min, Math.min(SPIEL_GUETE.max, roh)) * SPIEL_GUETE.skala;
}

const cache = new WeakMap<PlayerDisciplinePerformanceRecord[], Map<string, Map<string, number>>>();

function baueIndex(gameState: GameState, zeilen: PlayerDisciplinePerformanceRecord[]): Map<string, Map<string, number>> {
  const spieltag = new Map((gameState.seasonState.matchdayResults ?? []).map((r) => [r.id, r.matchdayId]));
  const felder = new Map<string, PlayerDisciplinePerformanceRecord[]>();
  for (const z of zeilen) {
    if (!spieltag.has(z.matchdayResultId)) continue;
    const schluessel = `${z.matchdayResultId}|${z.disciplineId}`;
    const feld = felder.get(schluessel);
    if (feld) feld.push(z);
    else felder.set(schluessel, [z]);
  }
  const index = new Map<string, Map<string, number>>();
  for (const feld of felder.values()) {
    const erwartet = feld.flatMap((z) => (z.erwartetePp == null ? [] : [z.erwartetePp])).sort((a, b) => b - a);
    for (const z of feld) {
      const schluessel = `${z.playerId}|${spieltag.get(z.matchdayResultId)}`;
      const je = index.get(schluessel) ?? new Map<string, number>();
      je.set(z.disciplineId, gueteAusSpiel(z.rankInDiscipline, feld.length, z.erwartetePp == null ? null : erwartet.indexOf(z.erwartetePp) + 1));
      index.set(schluessel, je);
    }
  }
  return index;
}

/** Guete je Disziplin eines Spielers an einem Spieltag; `null` ohne Regel oder ohne gebuchte Leistungszeile. */
export function spielGueten(gameState: GameState, playerId: string, spieltagId: string): Map<string, number> | null {
  if (leistungJeSpielFuer(gameState, spieltagId) !== "neu") return null;
  const zeilen = gameState.seasonState.playerDisciplinePerformances;
  if (!zeilen) return null;
  let index = cache.get(zeilen);
  if (!index) cache.set(zeilen, (index = baueIndex(gameState, zeilen)));
  return index.get(`${playerId}|${spieltagId}`) ?? null;
}

/** Erwartete Guete des naechsten Einsatzes (Prognosen): eigener Schnitt dieser Saison, gemischt mit der Vorsaison. `null` ohne Regel. */
export function erwarteteSpielGuete(gameState: GameState, player: Player): number | null {
  if (leistungJeSpielFuer(gameState) !== "neu") return null;
  const akku = player.seasonTrainingAccumulator;
  const diese = (akku && akku.seasonId === gameState.season.id ? (akku.verlauf ?? []) : []).flatMap((e) => Object.values(e.y ?? {}));
  const vor = Object.values(player.leistungsErwartung?.jeDisziplin ?? {});
  const vorN = vor.reduce((a, z) => a + z.n, 0);
  const vorwert = vorN > 0 ? 1 + vor.reduce((a, z) => a + z.summe, 0) / vorN : SPIEL_GUETE.skala;
  return (diese.reduce((a, y) => a + 1 + y, 0) + SPIEL_GUETE.vorwertEinsaetze * vorwert) / (diese.length + SPIEL_GUETE.vorwertEinsaetze);
}
