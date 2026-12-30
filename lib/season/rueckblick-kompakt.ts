import type { DisciplineResultRecord, PlayerDisciplinePerformanceRecord, SeasonSnapshotRecord } from "@/lib/data/olyDataTypes";
import { snapshotPerformanceRowHasAxisData } from "@/lib/foundation/snapshot-player-performance";

/**
 * SAISON-RÜCKBLICKE KOMPAKT (19.12.): eine vergangene Saison behält, was Anzeigen aus ihr lesen, und gibt die Einzelzeilen ab.
 *
 * WARUM: Ein Schnappschuss wog bei 32 Teams etwa 8,7 MB JSON je Saison, fast die Hälfte davon die Auftrittszeilen
 * (`playerDisciplinePerformances`, 680 Byte je Zeile mit drei langen Ids). Gelesen werden sie aus einem Schnappschuss von nur vier
 * Stellen: der Ewigen Spielertabelle (Auftritte und Punkte je Spieler und Team), der Ermüdungs-Anzeige (Spieltage mit Einsatz)
 * und der Formbonus-Rechnung (`disciplineResults`: Spieltag, Team, Disziplin, Formwirkung). Genau das bleibt, als Zusammenfassung.
 *
 * WANN: nur für Saisonen, die NICHT die laufende sind (die laufende Saison liegt in `seasonState` und im eigenen Schnappschuss
 * voll vor, solange sie läuft), nur wenn jede Spielerzeile des Rückblicks Bereichswerte trägt (sonst bräuchte die Rekonstruktion
 * in `snapshot-player-performance.ts` die Einzelzeilen noch) und nur einmal (Marke `verdichtet`). Idempotent und ohne Uhr: dieselbe
 * Eingabe gibt dieselbe Ausgabe.
 *
 * RÜCKWEG: `OLY_RUECKBLICK_KOMPAKT=alt` hört auf zu verdichten (Server-Schalter, wie `OLY_BLOB_ABLAGE`). Schon verdichtete Saisonen
 * bleiben verdichtet, die Zeilen lassen sich nicht zurückholen; dafür gibt es die Sicherung des Spielstands (`docs/regeln/backup.md`).
 */
export const RUECKBLICK_KOMPAKT_VERSION = 1 as const;

export function rueckblickKompaktAktiv(env: Record<string, string | undefined> = process.env): boolean {
  return env.OLY_RUECKBLICK_KOMPAKT?.trim().toLowerCase() !== "alt";
}

/** Dieselbe Rundung wie `runde` in `eternal-player-table.ts`; die Summe muss Zeile für Zeile gleich entstehen. */
function runde1(value: number) {
  return Number(value.toFixed(1));
}

function kannVerdichtetWerden(snapshot: SeasonSnapshotRecord): boolean {
  if (snapshot.verdichtet != null) return false;
  if (snapshot.status === "dry_run") return false;
  const auftritte = snapshot.playerDisciplinePerformances ?? [];
  const spielerZeilen = snapshot.playerPerformances ?? [];
  if (auftritte.length === 0 || spielerZeilen.length === 0) return false;
  // Jede Spielerzeile muss ihre Bereichswerte tragen, und jeder Spieler mit Auftritt muss eine Spielerzeile haben.
  if (!spielerZeilen.every(snapshotPerformanceRowHasAxisData)) return false;
  const mitZeile = new Set(spielerZeilen.map((zeile) => zeile.playerId));
  return auftritte.every((auftritt) => mitZeile.has(auftritt.playerId));
}

export function auftrittsSummen(auftritte: readonly PlayerDisciplinePerformanceRecord[]) {
  const jeSchluessel = new Map<string, { playerId: string; teamId: string; auftritte: number; punkte: number }>();
  for (const auftritt of auftritte) {
    if (!auftritt.playerId || !auftritt.teamId) continue;
    const punkte = typeof auftritt.scoreContribution === "number" ? auftritt.scoreContribution : 0;
    const schluessel = `${auftritt.playerId}\u0000${auftritt.teamId}`;
    const eintrag = jeSchluessel.get(schluessel);
    if (eintrag) {
      eintrag.auftritte += 1;
      eintrag.punkte = runde1(eintrag.punkte + punkte);
    } else {
      jeSchluessel.set(schluessel, { playerId: auftritt.playerId, teamId: auftritt.teamId, auftritte: 1, punkte: runde1(punkte) });
    }
  }
  return [...jeSchluessel.values()];
}

function einsatzSpieltage(snapshot: SeasonSnapshotRecord) {
  const spieltagJeErgebnis = new Map((snapshot.matchdayResults ?? []).map((ergebnis) => [ergebnis.id, ergebnis.matchdayId] as const));
  const jeSpieler = new Map<string, Set<string>>();
  for (const auftritt of snapshot.playerDisciplinePerformances ?? []) {
    const spieltag = spieltagJeErgebnis.get(auftritt.matchdayResultId);
    if (!spieltag) continue;
    const menge = jeSpieler.get(auftritt.playerId) ?? new Set<string>();
    menge.add(spieltag);
    jeSpieler.set(auftritt.playerId, menge);
  }
  return Object.fromEntries([...jeSpieler.entries()].map(([playerId, menge]) => [playerId, [...menge]]));
}

/** Nur das, was `berechnePpAreaFormBonusJeSpieltag` aus einer vergangenen Saison liest. */
function schlankesDisziplinErgebnis(ergebnis: DisciplineResultRecord): DisciplineResultRecord {
  return {
    matchdayResultId: ergebnis.matchdayResultId,
    teamId: ergebnis.teamId,
    disciplineId: ergebnis.disciplineId,
    ...(ergebnis.formModifier != null ? { formModifier: ergebnis.formModifier } : {}),
  } as DisciplineResultRecord;
}

/** Gibt den Schnappschuss unverändert (gleiches Objekt) zurück, wenn es nichts zu verdichten gibt. */
export function verdichteSchnappschuss(snapshot: SeasonSnapshotRecord): SeasonSnapshotRecord {
  if (!kannVerdichtetWerden(snapshot)) return snapshot;
  const auftritte = snapshot.playerDisciplinePerformances ?? [];
  return {
    ...snapshot,
    verdichtet: { version: RUECKBLICK_KOMPAKT_VERSION, auftritte: auftritte.length },
    auftrittsSummen: auftrittsSummen(auftritte),
    einsatzSpieltage: einsatzSpieltage(snapshot),
    playerDisciplinePerformances: [],
    disciplineResults: (snapshot.disciplineResults ?? []).map(schlankesDisziplinErgebnis),
    disciplineHighlights: [],
  };
}

/** Alle Schnappschüsse einer vergangenen Saison verdichten; `laufendeSaisonId` bleibt unberührt. */
export function verdichteVergangeneSchnappschuesse(
  snapshots: readonly SeasonSnapshotRecord[],
  laufendeSaisonId: string,
): SeasonSnapshotRecord[] {
  return snapshots.map((snapshot) => (snapshot.seasonId === laufendeSaisonId ? snapshot : verdichteSchnappschuss(snapshot)));
}
