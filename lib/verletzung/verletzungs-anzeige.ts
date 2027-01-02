/**
 * VERLETZUNG ANZEIGEN (V3, 22.12.): EINE Quelle für Name, Ursache und Restdauer einer laufenden Verletzung. Postfach, Profil, Depth Chart, Listen und Einsatzliste lesen hier,
 * gebucht und gezeigt ist damit dasselbe (Ereignis im Spielstand, kein neuer Wurf in der Anzeige).
 *
 * Ohne benannte Verletzung (Spielstand ohne Stempel `verletzungsFolgen`, ältere Ereignisse) liefern die Funktionen `null`, und jede Stelle behält ihren bisherigen Text.
 */
import type { GameState, InjuryEventRecord } from "@/lib/data/olyDataTypes";
import { SCHWERE_NAME, type VerletzungsSchwere } from "@/lib/verletzung/verletzungs-tabelle";
import { restSpanne, spanneText, type Spanne } from "@/lib/verletzung/verletzungs-spanne";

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
  /**
   * Wie lange er noch fehlt, als Spanne (min = max, wenn die Zahl genau ist). NIE die gebuchte Dauer zeigen.
   * `null`, wenn er sicher bis zum Saisonende (oder für immer) ausfällt.
   */
  spanne: Spanne | null;
  /** Die Rückkehr kann auch erst in der nächsten Saison liegen. */
  vielleichtSaisonende: boolean;
  /** „noch 12 bis 20 Spieltage“ bzw. „bis Saisonende“. */
  restText: string;
  /** Rückkehr: „Spieltag 9“, „Spieltag 9 bis 14“, „Spieltag 9 oder später“; `null`, wenn erst nächste Saison. */
  zurueckText: string | null;
  /** „Kreuzbandriss · noch 8 bis 14 Spieltage“ */
  kurz: string;
  /** „Kreuzbandriss (sehr schwer) · Einsatz: Football · noch 8 bis 14 Spieltage“ */
  satz: string;
};

export function spieltageText(anzahl: number): string {
  return anzahl === 1 ? "1 Spieltag" : `${anzahl} Spieltage`;
}

const SCHLUESSEL = (seasonId: string, playerId: string, matchdayId: string) => `${seasonId}::${playerId}::${matchdayId}`;
type Verfuegbarkeit = NonNullable<GameState["seasonState"]["playerAvailabilityState"]>[number];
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

  const ausfall = ausfallStand(gameState, stand, event);
  if (!ausfall) return null;
  const { spanne, saisonRest, zurueckNr, spieltageJeSaison } = ausfall;
  const bisSaisonende = event.karriereAus === true || spanne == null || (saisonRest != null && spanne.max > saisonRest && spanne.min >= saisonRest);
  const vielleichtSaisonende = !bisSaisonende && saisonRest != null && spanne!.max > saisonRest;
  const restText = event.karriereAus
    ? "Karriereende"
    : bisSaisonende
      ? "bis Saisonende"
      : vielleichtSaisonende
        ? `noch ${spieltageText(spanne!.min)} oder länger`
        : `noch ${spanneText(spanne!)}`;
  let zurueckText: string | null = null;
  if (!bisSaisonende && zurueckNr != null && zurueckNr + spanne!.min <= spieltageJeSaison) {
    const von = zurueckNr + spanne!.min;
    const bis = zurueckNr + spanne!.max;
    zurueckText = bis > spieltageJeSaison ? `Spieltag ${von} oder später` : von === bis ? `Spieltag ${von}` : `Spieltag ${von} bis ${bis}`;
  }
  return {
    ...kopf,
    spanne: bisSaisonende ? null : spanne,
    vielleichtSaisonende,
    restText,
    zurueckText,
    kurz: `${kopf.diagnose} · ${restText}`,
    satz: `${kopf.diagnose} (${kopf.schwereName}) · ${kopf.ursacheText} · ${restText}`,
  };
}

/** Die Rechengrundlage einer laufenden Verletzung; die gebuchte Restdauer verlässt diese Funktion nur als Spanne. */
function ausfallStand(gameState: GameState, stand: Verfuegbarkeit, event: InjuryEventRecord) {
  const spieltage = gameState.season.matchdayIds ?? [];
  const von = spieltage.indexOf(stand.injuredAtMatchdayId ?? "");
  const bis = stand.injuryUntilMatchday ? spieltage.indexOf(stand.injuryUntilMatchday) : -1;
  const aktuell = spieltage.indexOf(gameState.matchdayState?.matchdayId ?? "");
  const naechster = gameState.matchdayState?.status === "resolved" ? aktuell + 1 : aktuell;
  // Ausfall abgelaufen: der Status steht nur noch als Eintrag da.
  if (bis >= 0 && aktuell >= 0 && naechster > bis) return null;
  if (bis < 0 || von < 0) return { spanne: null, saisonRest: null, zurueckNr: null, spieltageJeSaison: spieltage.length, vergangen: 0 };
  const ab = Math.max(naechster, von + 1);
  const vergangen = ab - (von + 1);
  const dauer = vergangen + Math.max(1, bis - ab + 1) + (event.ueberhangSpieltage ?? 0);
  return {
    spanne: restSpanne({ dauer, vergangen, schluessel: SCHLUESSEL(event.seasonId, event.playerId, event.matchdayId), rehaStufe: event.rehaStufe }),
    saisonRest: spieltage.length - ab,
    // 0-basierter Spieltag `ab` + Rest = erster Einsatz; 1-basiert also `ab + Rest + 1`.
    zurueckNr: ab + 1,
    spieltageJeSaison: spieltage.length,
    vergangen,
  };
}

/** Ausfalldauer eines gebuchten Ereignisses für die Anzeige: Spanne, solange die Verletzung läuft, danach die genaue Zahl. */
export function ausfallDauerFuer(
  gameState: GameState | null | undefined,
  eintrag: { seasonId: string; playerId: string; matchdayId: string; dauer: number },
): Spanne {
  const genau = { min: eintrag.dauer, max: eintrag.dauer };
  if (!gameState || eintrag.seasonId !== gameState.season.id) return genau;
  const stand = gameState.seasonState.playerAvailabilityState?.find(
    (e) => e.playerId === eintrag.playerId && e.injuryStatus === "injured" && e.injuredAtMatchdayId === eintrag.matchdayId,
  );
  if (!stand) return genau;
  const event = verletzungsEreignisse(gameState.seasonState.injuryEvents ?? []).get(SCHLUESSEL(eintrag.seasonId, eintrag.playerId, eintrag.matchdayId));
  const ausfall = event ? ausfallStand(gameState, stand, event) : null;
  if (!ausfall?.spanne) return genau;
  return { min: ausfall.vergangen + ausfall.spanne.min, max: ausfall.vergangen + ausfall.spanne.max };
}

/**
 * Restdauer NACH dem Spieltag `nr` (1-basiert), für Rückschauen wie den Arenaboten: dieselbe Spanne wie Postfach und Profil
 * (`ausfallStand`, gleicher Schlüssel), nur für einen festen Spieltag statt für heute. `restSpieltage` ist die gebuchte Restdauer.
 */
export function restNachSpieltag(gameState: GameState, event: InjuryEventRecord, nr: number, restSpieltage: number): { spanne: Spanne; text: string } {
  const vergangen = Math.max(0, nr - ((gameState.season.matchdayIds ?? []).indexOf(event.matchdayId) + 1));
  const spanne = restSpanne({
    dauer: vergangen + restSpieltage + (event.ueberhangSpieltage ?? 0),
    vergangen,
    schluessel: SCHLUESSEL(event.seasonId, event.playerId, event.matchdayId),
    rehaStufe: event.rehaStufe,
  });
  const saisonRest = (gameState.season.matchdayIds ?? []).length - nr;
  const text = spanne.max <= saisonRest ? spanneText(spanne) : spanne.min >= saisonRest ? "bis Saisonende" : `${spieltageText(spanne.min)} oder länger`;
  return { spanne, text };
}

/** Bisher wirklich verpasste Spieltage (eine laufende Verletzung zählt nicht im Voraus, sonst verrät die Summe ihr Ende). */
export function verpasstBisher(
  gameState: GameState | null | undefined,
  eintrag: { seasonId: string; playerId: string; matchdayId: string; dauer: number },
): number {
  if (!gameState || eintrag.seasonId !== gameState.season.id) return eintrag.dauer;
  const spieltage = gameState.season.matchdayIds ?? [];
  const von = spieltage.indexOf(eintrag.matchdayId);
  const aktuell = spieltage.indexOf(gameState.matchdayState?.matchdayId ?? "");
  if (von < 0 || aktuell < 0) return eintrag.dauer;
  const gewertet = gameState.matchdayState?.status === "resolved" ? aktuell : aktuell - 1;
  return Math.max(0, Math.min(eintrag.dauer, gewertet - von));
}

/** `ausfall` aus der Buchung, ergänzt um alle, die laut angezeigter Spanne an diesem Spieltag noch fehlen könnten. Nur für Vorschauen. */
export function ausfallFuerVorschau(gameState: GameState, matchdayId: string, ausfall: Set<string>): Set<string> {
  const aus = new Set(ausfall);
  for (const e of gameState.seasonState?.playerAvailabilityState ?? []) {
    if (e.injuryStatus === "injured" && ausfallLautAnzeige(gameState, e.playerId, matchdayId)) aus.add(e.playerId);
  }
  return aus;
}

/**
 * Fällt der Spieler NACH DEM, WAS ANGEZEIGT WIRD, an diesem Spieltag noch aus? Bis zum oberen Ende der Spanne. Für Vorschauen,
 * die Spieltag für Spieltag zeigen; die Buchung fragt weiter `bestimmeAusfallSpielerFuerSpieltag`.
 */
export function ausfallLautAnzeige(gameState: GameState, playerId: string, matchdayId: string): boolean {
  const angabe = verletzungsAngabeFuer(gameState, playerId);
  if (!angabe) return false;
  if (!angabe.spanne) return true;
  const spieltage = gameState.season.matchdayIds ?? [];
  const aktuell = spieltage.indexOf(gameState.matchdayState?.matchdayId ?? "");
  const naechster = gameState.matchdayState?.status === "resolved" ? aktuell + 1 : aktuell;
  const ziel = spieltage.indexOf(matchdayId);
  return ziel >= naechster && ziel < naechster + angabe.spanne.max;
}

/** Tooltip/Marken-Text für Stellen, die heute nur „verletzt“ sagen. */
export function verletztHinweis(gameState: GameState | null | undefined, playerId: string, ohneAngabe = "Verletzt: nicht einsetzbar"): string {
  const angabe = verletzungsAngabeFuer(gameState, playerId);
  return angabe ? `${angabe.satz} · nicht einsetzbar` : ohneAngabe;
}
