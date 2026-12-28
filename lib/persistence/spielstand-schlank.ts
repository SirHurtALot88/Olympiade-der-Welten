import type { GameState, InjuryEventRecord, SeasonSnapshotRecord } from "@/lib/data/olyDataTypes";
import {
  computePlayerSeasonAverageMatchdayFatigue,
  getMatchdayLoadDeductionForStats,
} from "@/lib/foundation/player-season-fatigue-stats";
import { spielstandSchlankAktiv } from "@/lib/persistence/spielstand-schlank-schalter";

/**
 * SPIELSTAND SCHLANK (Chris, 28.12.): „dass wir dann die Daten speichern, die wir tracken wollen und alle anderen kommen weg",
 * Altes „festgeschrieben irgendwo einfach nur als Zahl".
 *
 * 1. BELASTUNG VERGANGENER SAISONS. Je Einsatz liegt ein gesunder Verletzungs-Wurf im Spielstand (etwa 6.000 je Saison bei
 *    40 Klubs, 2 MB). Nach dem Saisonwechsel liest ihn nur noch der Schnitt „Belastung vor dem Spieltag" je Spieler und Team.
 *    Dieser Schnitt wird mit derselben Funktion wie die Anzeige EINMAL gerechnet, am Saison-Schnappschuss festgeschrieben
 *    (`belastungSchnitt`), und die gesunden Würfe der Saison fallen weg. Verletzte Würfe bleiben alle.
 *    Nur für Saisonen ab `seasonState.spielstandSchlankAb` (die beim ersten Schreiben laufende): was in einem bestehenden
 *    Spielstand schon Vergangenheit ist, wird nicht angefasst.
 * 2. RECHEN-ZWISCHENSTÄNDE DER VORSAISON (Spieltags-Vorschau, Ausrüstungs-Momentaufnahmen): Schlüssel sind saisongebunden,
 *    nach dem Wechsel findet sie niemand mehr; sie fielen bisher erst beim ersten Spieltag weg.
 *
 * Rückweg `OLY_SPIELSTAND_SCHLANK=aus` (nur Server): ab dann fällt nichts mehr weg. Schon festgeschriebene Saisonen bleiben so.
 */

const saisonNummer = (seasonId: string | null | undefined) => {
  const nummer = Number(/season-(\d+)/i.exec(seasonId ?? "")?.[1]);
  return Number.isFinite(nummer) ? nummer : null;
};

function schnittJeSpieler(gameState: GameState, snapshot: SeasonSnapshotRecord, injuryEvents: InjuryEventRecord[]) {
  const spieler = new Set<string>(Object.keys(snapshot.einsatzSpieltage ?? {}));
  for (const auftritt of snapshot.playerDisciplinePerformances ?? []) spieler.add(auftritt.playerId);
  const jeSpieler = new Map<string, InjuryEventRecord[]>();
  for (const event of injuryEvents) {
    if (event.seasonId !== snapshot.seasonId) continue;
    const liste = jeSpieler.get(event.playerId);
    if (liste) liste.push(event);
    else jeSpieler.set(event.playerId, [event]);
  }
  const matchdayLoadDeduction = getMatchdayLoadDeductionForStats(gameState);
  const schnitt: Record<string, number> = {};
  for (const playerId of spieler) {
    const wert = computePlayerSeasonAverageMatchdayFatigue({
      playerId,
      seasonId: snapshot.seasonId,
      performances: snapshot.playerDisciplinePerformances ?? [],
      matchdayResults: snapshot.matchdayResults ?? [],
      einsatzSpieltage: snapshot.einsatzSpieltage?.[playerId] ?? null,
      injuryEvents: jeSpieler.get(playerId) ?? [],
      matchdayLoadDeduction,
    });
    if (wert != null) schnitt[playerId] = wert;
  }
  return schnitt;
}

function schreibeBelastungFest(gameState: GameState): GameState {
  const seasonState = gameState.seasonState;
  const events = seasonState.injuryEvents;
  const laufende = saisonNummer(gameState.season?.id);
  if (!events?.length || laufende == null) return gameState;

  const ab = seasonState.spielstandSchlankAb;
  if (ab == null) {
    if (!events.some((event) => event.seasonId === gameState.season.id)) return gameState;
    return { ...gameState, seasonState: { ...seasonState, spielstandSchlankAb: laufende } };
  }

  const vergangenGesund = new Set<string>();
  for (const event of events) {
    if (event.result === "injured" || event.seasonId === gameState.season.id) continue;
    const nummer = saisonNummer(event.seasonId);
    if (nummer != null && nummer >= ab && nummer < laufende) vergangenGesund.add(event.seasonId);
  }
  if (vergangenGesund.size === 0) return gameState;

  const festgeschrieben = new Set<string>();
  let geaendert = false;
  const snapshots = (seasonState.seasonSnapshots ?? []).map((snapshot) => {
    if (!vergangenGesund.has(snapshot.seasonId) || snapshot.status === "dry_run") return snapshot;
    if (snapshot.belastungSchnitt) {
      festgeschrieben.add(snapshot.seasonId);
      return snapshot;
    }
    const belastungSchnitt = schnittJeSpieler(gameState, snapshot, events);
    // Ohne einen einzigen Wert gibt es nichts festzuschreiben; dann bleiben die Würfe liegen.
    if (Object.keys(belastungSchnitt).length === 0) return snapshot;
    festgeschrieben.add(snapshot.seasonId);
    geaendert = true;
    return { ...snapshot, belastungSchnitt };
  });
  if (festgeschrieben.size === 0) return gameState;

  return {
    ...gameState,
    seasonState: {
      ...seasonState,
      ...(geaendert ? { seasonSnapshots: snapshots } : {}),
      injuryEvents: events.filter((event) => event.result === "injured" || !festgeschrieben.has(event.seasonId)),
    },
  };
}

function raeumeVorsaisonZwischenstaende(gameState: GameState): GameState {
  const saison = gameState.season?.id;
  if (!saison) return gameState;
  let stand = gameState;

  const vorschauen = stand.seasonState.matchdayResolveSnapshots;
  if (vorschauen?.some((eintrag) => eintrag.seasonId !== saison)) {
    stand = {
      ...stand,
      seasonState: { ...stand.seasonState, matchdayResolveSnapshots: vorschauen.filter((eintrag) => eintrag.seasonId === saison) },
    };
  }

  const momente = stand.ausruestung?.schnappschuss;
  if (momente && Object.keys(momente).some((schluessel) => !schluessel.startsWith(`${saison}|`))) {
    stand = {
      ...stand,
      ausruestung: {
        ...stand.ausruestung!,
        schnappschuss: Object.fromEntries(Object.entries(momente).filter(([schluessel]) => schluessel.startsWith(`${saison}|`))),
      },
    };
  }
  return stand;
}

/** Vor dem Schreiben. Idempotent; ohne Arbeit kommt derselbe Zustand zurück. */
export function macheSpielstandSchlank(gameState: GameState): GameState {
  if (!spielstandSchlankAktiv()) return gameState;
  return raeumeVorsaisonZwischenstaende(schreibeBelastungFest(gameState));
}
