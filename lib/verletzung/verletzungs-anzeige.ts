/**
 * VERLETZUNG ANZEIGEN (V3, 22.12.): EINE Quelle für Name, Ursache und Restdauer einer laufenden Verletzung. Postfach, Profil, Depth Chart, Listen und Einsatzliste lesen hier,
 * gebucht und gezeigt ist damit dasselbe (Ereignis im Spielstand, kein neuer Wurf in der Anzeige).
 *
 * Ohne benannte Verletzung (Spielstand ohne Stempel `verletzungsFolgen`, ältere Ereignisse) liefern die Funktionen `null`, und jede Stelle behält ihren bisherigen Text.
 */
import type { GameState, InjuryEventRecord } from "@/lib/data/olyDataTypes";
import { SCHWERE_NAME, type VerletzungsSchwere } from "@/lib/verletzung/verletzungs-tabelle";

/**
 * Hat diese Verletzung die Leistung an ihrem Spieltag halbiert? Nur die Ausdauerverletzung steht in der Roll-Map der Wertung; eine reine Einsatzverletzung (`ohneAbzug`) wirkt erst ab dem
 * nächsten Einsatz (bis V2 den Moment in die Wertung bringt). Jede „× 50 %“-Anzeige fragt hier.
 */
export function halbiertAmSpieltag(event: Pick<InjuryEventRecord, "result" | "ohneAbzug">): boolean {
  return event.result === "injured" && !event.ohneAbzug;
}

export type VerletzungsAngabe = {
  diagnose: string;
  schwere: VerletzungsSchwere;
  schwereName: string;
  ursache: "ausdauer" | "einsatz" | "training";
  /** „Einsatz: Football“ bzw. „Erschöpfung: Football“ (ohne Disziplin nur das erste Wort). */
  ursacheText: string;
  /** Spieltage, die er noch fehlt; `null`, wenn er bis zum Saisonende ausfällt. */
  restSpieltage: number | null;
  /** „noch 5 Spieltage“ bzw. „bis Saisonende“. */
  restText: string;
  /** „Kreuzbandriss · noch 12 Spieltage“ */
  kurz: string;
  /** „Kreuzbandriss (sehr schwer) · Einsatz: Football · noch 12 Spieltage“ */
  satz: string;
};

export function spieltageText(anzahl: number): string {
  return anzahl === 1 ? "1 Spieltag" : `${anzahl} Spieltage`;
}

const SCHLUESSEL = (seasonId: string, playerId: string, matchdayId: string) => `${seasonId}::${playerId}::${matchdayId}`;
const INDEX = new WeakMap<InjuryEventRecord[], Map<string, InjuryEventRecord>>();

/** Verletzungs-Ereignisse der Liste nach Saison, Spieler und Spieltag; gesunde Würfe (die große Mehrheit) fallen weg. */
function verletzungsEreignisse(events: InjuryEventRecord[]): Map<string, InjuryEventRecord> {
  let index = INDEX.get(events);
  if (!index) {
    index = new Map();
    for (const event of events) {
      if (event.result === "injured") index.set(SCHLUESSEL(event.seasonId, event.playerId, event.matchdayId), event);
    }
    INDEX.set(events, index);
  }
  return index;
}

function disziplinName(gameState: GameState, disziplinId: string | null | undefined): string | null {
  if (!disziplinId) return null;
  return gameState.disciplines?.find((d) => d.id === disziplinId)?.name ?? null;
}

/** Name, Ursache und Schwere eines gespeicherten Ereignisses (ohne Restdauer); `null` ohne Namen. */
export function diagnoseAusEreignis(
  gameState: GameState,
  event: Pick<InjuryEventRecord, "diagnose" | "schwere" | "ursache" | "disziplinId">,
): Pick<VerletzungsAngabe, "diagnose" | "schwere" | "schwereName" | "ursache" | "ursacheText"> | null {
  if (!event.diagnose || !event.schwere) return null;
  const ursache = event.ursache ?? "ausdauer";
  const disziplin = disziplinName(gameState, event.disziplinId);
  const wort = ursache === "einsatz" ? "Einsatz" : ursache === "training" ? "Hartes Training" : "Erschöpfung";
  return {
    diagnose: event.diagnose,
    schwere: event.schwere,
    schwereName: SCHWERE_NAME[event.schwere],
    ursache,
    ursacheText: disziplin ? `${wort}: ${disziplin}` : wort,
  };
}

/** Die laufende Verletzung eines Spielers, oder `null` (gesund, genesen oder ohne benannte Verletzung). */
export function verletzungsAngabeFuer(gameState: GameState | null | undefined, playerId: string): VerletzungsAngabe | null {
  if (!gameState) return null;
  const eintraege = gameState.seasonState?.playerAvailabilityState;
  if (!eintraege?.length) return null;
  const stand = eintraege.find((e) => e.playerId === playerId && e.injuryStatus === "injured");
  if (!stand?.injuredAtMatchdayId) return null;
  const seasonId = gameState.season.id;
  if (stand.injuredAtSeasonId && stand.injuredAtSeasonId !== seasonId) return null;
  const event = verletzungsEreignisse(gameState.seasonState.injuryEvents ?? []).get(SCHLUESSEL(seasonId, playerId, stand.injuredAtMatchdayId));
  if (!event) return null;
  const kopf = diagnoseAusEreignis(gameState, event);
  if (!kopf) return null;

  const spieltage = gameState.season.matchdayIds ?? [];
  const von = spieltage.indexOf(stand.injuredAtMatchdayId);
  const bis = stand.injuryUntilMatchday ? spieltage.indexOf(stand.injuryUntilMatchday) : -1;
  const aktuell = spieltage.indexOf(gameState.matchdayState?.matchdayId ?? "");
  const naechster = gameState.matchdayState?.status === "resolved" ? aktuell + 1 : aktuell;
  // Ausfall abgelaufen: der Status steht nur noch als Eintrag da.
  if (bis >= 0 && aktuell >= 0 && naechster > bis) return null;
  const bisSaisonende = event.karriereAus || bis < 0 || (event.ueberhangSpieltage ?? 0) > 0;
  const rest = bisSaisonende || von < 0 ? null : Math.max(1, bis - Math.max(naechster, von + 1) + 1);
  const restText = event.karriereAus ? "Karriereende" : rest == null ? "bis Saisonende" : `noch ${spieltageText(rest)}`;
  return {
    ...kopf,
    restSpieltage: rest,
    restText,
    kurz: `${kopf.diagnose} · ${restText}`,
    satz: `${kopf.diagnose} (${kopf.schwereName}) · ${kopf.ursacheText} · ${restText}`,
  };
}

/** Tooltip/Marken-Text für Stellen, die heute nur „verletzt“ sagen. */
export function verletztHinweis(gameState: GameState | null | undefined, playerId: string, ohneAngabe = "Verletzt: nicht einsetzbar"): string {
  const angabe = verletzungsAngabeFuer(gameState, playerId);
  return angabe ? `${angabe.satz} · nicht einsetzbar` : ohneAngabe;
}
