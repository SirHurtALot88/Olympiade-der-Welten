/**
 * SPIELERPROFIL, STARTSEITE (Scheibe P2, 20.12.): die reine Datenseite der Tafeln Leistung, Rolle im Kader und Karriere.
 * Vorlage: `public/mockups/spielerprofil-start-19-12.html`, Doku `docs/design/spielerprofil-start-19-12.md` (Abschnitt 4 und 7).
 *
 * Nur Anzeige: nichts hier schreibt in den Spielstand oder verändert eine Wertung. Alles wird aus gebuchten Zeilen gelesen
 * (Punkte-Ledger, Laufbahn-Zähler der Schnappschüsse, Saison-Awards, Verletzungen, Karten): gezeigt = gebucht, nichts wird neu gerechnet
 * und nichts erfunden. Fehlt eine Quelle, kommt `null` oder eine leere Liste und die Tafel blendet aus.
 * React-frei, damit die Rechnung ohne Rendern prüfbar ist (`tests/spielerprofil-leistung-modell.test.ts`).
 */
import { spanneText } from "@/lib/verletzung/verletzungs-spanne";
import { ehemaligerVon } from "@/lib/alter/ehemalige";
import type { GameState } from "@/lib/data/olyDataTypes";
import { buildSharedRankMap } from "@/lib/foundation/player-discipline-rank-core";
import type { PlayerDetailDrawerData } from "@/lib/foundation/player-detail-drawer";
import type { PlayerSeasonAward } from "@/lib/foundation/player-season-awards";
import { buildSeasonPointsLedger, type SeasonPlayerPointLedgerEntry } from "@/lib/foundation/season-points-ledger";
import { spieltagNummer, type AchseId } from "@/lib/foundation/spielerprofil-modell";
import { getLeagueOf, isLeagueSplitActive } from "@/lib/season/league-split";
import type { PlayerDisciplineLaufbahn } from "@/lib/season/player-discipline-laufbahn";
import { buildSeasonDisciplinePlayerCountMap, getSeasonDisciplineSchedule } from "@/lib/season/season-discipline-schedule";
import { erwartetePp } from "@/lib/market/transfermarkt-sicht";
import { klubName, saisonStationen, wechselZeit } from "@/lib/foundation/wechsel-wege";

const AUF_ZEHNTEL = (x: number) => Math.round(x * 10) / 10;
const nummerAusId = (id: string | null | undefined): number | null => {
  const treffer = id ? /(\d+)\s*$/.exec(id) : null;
  return treffer ? Number(treffer[1]) : null;
};

/* ------------------------------------------------------------------ Medaillen */

/** Ein Satz für alle Platz-Zähler (Hover). */
export const PLATZ_ERKLAERUNG =
  "Spieltage mit Platz 1 bis 10, 25 oder 50 in der Disziplin, über beide Ligen. Die Zähler bauen aufeinander auf: Top 25 enthält Top 10, Top 50 enthält Top 25; Medaillenplätze zählen überall mit.";

export type Medaillen = {
  gold: number;
  silber: number;
  bronze: number;
  /** Platz 2 oder 3, wo die Schnappschüsse beides nicht trennen (frühere Saisons zählen nur Siege und Podien). */
  podium: number;
};

export const leereMedaillen = (): Medaillen => ({ gold: 0, silber: 0, bronze: 0, podium: 0 });
export const summeMedaillen = (m: Medaillen): number => m.gold + m.silber + m.bronze + m.podium;

/** Medaille für einen Platz in der Disziplin an einem Spieltag: 1 Gold, 2 Silber, 3 Bronze, sonst keine. */
export function medailleFuerPlatz(rang: number | null | undefined): "gold" | "silber" | "bronze" | null {
  return rang === 1 ? "gold" : rang === 2 ? "silber" : rang === 3 ? "bronze" : null;
}

/* ------------------------------------------------------------------ Liga des Spielers */

/** Spieler mit Vertrag in der Liga des Spielers (oder alle Aktiven ohne Liga-Trennung): das Feld für Plätze und Stufen der Punkte. */
function ligaSpielerIds(gameState: GameState, playerId: string): Set<string> {
  const teamVon = new Map(gameState.rosters.map((eintrag) => [eintrag.playerId, eintrag.teamId] as const));
  const eigenesTeam = teamVon.get(playerId) ?? null;
  const eigeneLiga = eigenesTeam && isLeagueSplitActive(gameState) ? getLeagueOf(gameState, eigenesTeam) : null;
  const ids = new Set<string>();
  for (const [id, team] of teamVon) {
    if (!eigeneLiga || getLeagueOf(gameState, team) === eigeneLiga) ids.add(id);
  }
  return ids;
}

/* ------------------------------------------------------------------ Leistung */

export type LeistungBereich = {
  achse: AchseId;
  pp: number;
  /** Platz unter den Spielern der Liga mit Punkten in diesem Bereich (1 = bester). */
  platz: number | null;
  von: number;
  /** PP aller Liga-Spieler in diesem Bereich: Vergleichsfeld für die Stufenfarbe des Balkens. */
  feld: number[];
};

export type LeistungEinsatz = {
  spieltag: number | null;
  disziplinId: string;
  seite: "d1" | "d2";
  /** Eignungswert beim Einsatz (gebuchter Basiswert, ohne Form und Karten). */
  eignung: number | null;
  pp: number;
  /** Platz in der Disziplin an diesem Spieltag und wie viele Spieler dort gewertet wurden. */
  platz: number | null;
  feld: number;
};

export type LeistungStart = {
  einsaetze: number;
  pp: number;
  /** Platz im eigenen Kader nach PP der Saison (1 = bester), `null` ohne Team. */
  kaderPlatz: { platz: number; von: number } | null;
  schnitt: number | null;
  mvp: number;
  medaillen: Medaillen;
  top10: number;
  top25: number;
  top50: number;
  bereiche: LeistungBereich[];
  /** Einsätze der Saison nach Spieltag, ältester zuerst (für die Säulen und die Tabelle). */
  einsatzListe: LeistungEinsatz[];
  /** Vergleichsfelder für die Stufenfarben (Liga): PP der Saison je Spieler und PP je Einzeleinsatz. */
  feldPpSaison: number[];
  feldPpEinsatz: number[];
};

const ACHSEN_REIHE: readonly AchseId[] = ["pow", "spe", "men", "soc"];

/**
 * Leistung der laufenden Saison aus dem Punkte-Ledger. `achseVon` ordnet eine Disziplin ihrem Bereich zu (Aufrufer: Disziplinwerte
 * des Profils). `null`, wenn der Spieler in dieser Saison noch keinen Einsatz hatte.
 */
export function baueLeistungStart(gameState: GameState, playerId: string, achseVon: (disziplinId: string) => AchseId): LeistungStart | null {
  const eintraege = buildSeasonPointsLedger(gameState).pointEntries.filter((eintrag) => Number.isFinite(eintrag.points));
  const eigene = eintraege.filter((eintrag) => eintrag.playerId === playerId);
  if (eigene.length === 0) return null;
  const liga = ligaSpielerIds(gameState, playerId);

  // Wie viele Spieler in einer Disziplin an einem Spieltag gewertet wurden (Nenner zum Platz).
  const feldGroesse = new Map<string, number>();
  for (const eintrag of eintraege) {
    const schluessel = `${eintrag.matchdayId}|${eintrag.disciplineId}`;
    feldGroesse.set(schluessel, (feldGroesse.get(schluessel) ?? 0) + 1);
  }

  const ppJeSpieler = new Map<string, number>();
  const ppJeBereich = new Map<AchseId, Map<string, number>>(ACHSEN_REIHE.map((achse) => [achse, new Map<string, number>()] as const));
  const feldPpEinsatz: number[] = [];
  for (const eintrag of eintraege) {
    if (!liga.has(eintrag.playerId)) continue;
    feldPpEinsatz.push(AUF_ZEHNTEL(eintrag.points));
    ppJeSpieler.set(eintrag.playerId, (ppJeSpieler.get(eintrag.playerId) ?? 0) + eintrag.points);
    const bereich = ppJeBereich.get(achseVon(eintrag.disciplineId))!;
    bereich.set(eintrag.playerId, (bereich.get(eintrag.playerId) ?? 0) + eintrag.points);
  }

  const medaillen = leereMedaillen();
  let mvp = 0;
  let top10 = 0;
  let top25 = 0;
  let top50 = 0;
  let pp = 0;
  for (const eintrag of eigene) {
    pp += eintrag.points;
    const art = medailleFuerPlatz(eintrag.rankInDiscipline);
    if (art) medaillen[art] += 1;
    if (eintrag.isMvpCandidate) mvp += 1;
    if (eintrag.rankInDiscipline >= 1 && eintrag.rankInDiscipline <= 10) top10 += 1;
    if (eintrag.rankInDiscipline >= 1 && eintrag.rankInDiscipline <= 25) top25 += 1;
    if (eintrag.rankInDiscipline >= 1 && eintrag.rankInDiscipline <= 50) top50 += 1;
  }

  const bereiche: LeistungBereich[] = ACHSEN_REIHE.map((achse) => {
    const summen = ppJeBereich.get(achse)!;
    const eigenePunkte = AUF_ZEHNTEL(summen.get(playerId) ?? 0);
    const mitPunkten = [...summen.keys()];
    const raenge = buildSharedRankMap(mitPunkten.map((id) => ({ playerId: id, value: AUF_ZEHNTEL(summen.get(id) ?? 0) })));
    return {
      achse,
      pp: eigenePunkte,
      platz: summen.has(playerId) ? raenge.get(playerId) ?? null : null,
      von: mitPunkten.length,
      feld: mitPunkten.map((id) => AUF_ZEHNTEL(summen.get(id) ?? 0)),
    };
  });

  const einsatzListe: LeistungEinsatz[] = eigene
    .map((eintrag: SeasonPlayerPointLedgerEntry) => ({
      spieltag: spieltagNummer(eintrag.matchdayId),
      disziplinId: eintrag.disciplineId,
      seite: eintrag.disciplineSide,
      eignung: Number.isFinite(eintrag.baseValue) ? AUF_ZEHNTEL(eintrag.baseValue) : null,
      pp: AUF_ZEHNTEL(eintrag.points),
      platz: Number.isFinite(eintrag.rankInDiscipline) && eintrag.rankInDiscipline > 0 ? eintrag.rankInDiscipline : null,
      feld: feldGroesse.get(`${eintrag.matchdayId}|${eintrag.disciplineId}`) ?? 0,
    }))
    .sort((a, b) => (a.spieltag ?? 0) - (b.spieltag ?? 0) || a.seite.localeCompare(b.seite));

  // Platz im eigenen Kader: alle Spieler desselben Teams, auch ohne Punkte (zählen mit 0).
  const eigenesTeam = gameState.rosters.find((eintrag) => eintrag.playerId === playerId)?.teamId ?? null;
  const kaderIds = eigenesTeam ? gameState.rosters.filter((eintrag) => eintrag.teamId === eigenesTeam).map((eintrag) => eintrag.playerId) : [];
  const ppGesamtJeSpieler = new Map<string, number>();
  for (const eintrag of eintraege) ppGesamtJeSpieler.set(eintrag.playerId, (ppGesamtJeSpieler.get(eintrag.playerId) ?? 0) + eintrag.points);
  const kaderPlatz = kaderIds.length
    ? { platz: kaderIds.filter((id) => id !== playerId && AUF_ZEHNTEL(ppGesamtJeSpieler.get(id) ?? 0) > AUF_ZEHNTEL(pp)).length + 1, von: kaderIds.length }
    : null;

  return {
    einsaetze: eigene.length,
    pp: AUF_ZEHNTEL(pp),
    kaderPlatz,
    schnitt: eigene.length > 0 ? pp / eigene.length : null,
    mvp,
    medaillen,
    top10,
    top25,
    top50,
    bereiche,
    einsatzListe,
    feldPpSaison: [...ppJeSpieler.values()].map(AUF_ZEHNTEL),
    feldPpEinsatz,
  };
}

/* ------------------------------------------------------------------ Erwartung je Spieltag */

export type ErwarteterSpieltag = {
  spieltag: number;
  /** Die stärkere der beiden Disziplinen des Tages (höhere Eignung). */
  disziplinId: string;
  pp: number;
  /** Beide Disziplinen des Tages mit ihrer Erwartung, für den Hover. */
  alle: Array<{ disziplinId: string; pp: number }>;
};

/**
 * Richtwert für die noch offenen Spieltage: was er holen dürfte, wenn er antritt (dieselbe Näherung Eignung → PP wie auf dem
 * Transfermarkt, `erwartetePp`). Nur Anzeige. `verletztTage` = so viele der nächsten Spieltage fällt er aus.
 */
export function baueErwartungJeSpieltag(
  gameState: GameState,
  playerId: string,
  eignungVon: (disziplinId: string) => number | null | undefined,
  verletztTage = 0,
): ErwarteterSpieltag[] {
  const aktuell = gameState.season.currentMatchday ?? 1;
  const gespielt = new Set(
    buildSeasonPointsLedger(gameState)
      .pointEntries.filter((eintrag) => eintrag.playerId === playerId)
      .map((eintrag) => spieltagNummer(eintrag.matchdayId)),
  );
  const offen: ErwarteterSpieltag[] = [];
  for (const eintrag of getSeasonDisciplineSchedule(gameState)) {
    const tag = eintrag.matchdayIndex;
    if (tag < aktuell + verletztTage || gespielt.has(tag)) continue;
    const alle = [eintrag.discipline1, eintrag.discipline2].flatMap((slot) => {
      const pp = slot?.disciplineId ? erwartetePp(eignungVon(slot.disciplineId)) : null;
      return slot?.disciplineId && pp != null ? [{ disziplinId: slot.disciplineId, pp }] : [];
    });
    if (alle.length === 0) continue;
    const beste = alle.reduce((a, b) => (b.pp > a.pp ? b : a));
    offen.push({ spieltag: tag, disziplinId: beste.disziplinId, pp: beste.pp, alle });
  }
  return offen;
}

/* ------------------------------------------------------------------ Rolle im Kader */

export type RolleDisziplin = {
  disziplinId: string;
  /** Platz im eigenen Kader nach Eignung (1 = bester), `null` ohne Wert. */
  kaderRang: number | null;
  /** Wie viele Spieler diese Disziplin in dieser Saison stellt (Plätze laut Spielplan). */
  plaetze: number | null;
  stamm: boolean;
  nummerEins: boolean;
};

export type RolleNaechste = { spieltag: number; heute: boolean; disziplinId: string };

export type RolleStart = {
  disziplinen: RolleDisziplin[];
  stamm: number;
  nummerEins: number;
  /** In wie vielen Disziplinen er schon eingesetzt war und wie viele Disziplinen bisher gespielt wurden. */
  eingesetzt: number;
  gespielt: number;
  naechste: RolleNaechste[];
};

/**
 * Rolle im Kader: in wie vielen Disziplinen der Spieler einen Stammplatz hat (sein Platz im Kader liegt innerhalb der Plätze der
 * Disziplin), wo er die Nummer 1 ist, wie oft er schon eingesetzt war und welche Disziplinen als Nächstes kommen.
 * `kaderRangVon` liefert den Platz im Kader nach Eignung (Aufrufer: `berechneSpielerRaenge`).
 */
export function baueRolleStart(
  gameState: GameState,
  playerId: string,
  disziplinIds: readonly string[],
  kaderRangVon: (disziplinId: string) => number | null | undefined,
  anzahlNaechste = 3,
): RolleStart {
  const plaetze = buildSeasonDisciplinePlayerCountMap(gameState);
  const disziplinen: RolleDisziplin[] = disziplinIds.map((disziplinId) => {
    const kaderRang = kaderRangVon(disziplinId) ?? null;
    const anzahl = plaetze.get(disziplinId) ?? null;
    return { disziplinId, kaderRang, plaetze: anzahl, stamm: kaderRang != null && anzahl != null && kaderRang <= anzahl, nummerEins: kaderRang === 1 };
  });

  const ledger = buildSeasonPointsLedger(gameState).pointEntries;
  const gespielteTage = new Set(ledger.map((eintrag) => eintrag.matchdayId).filter((id): id is string => Boolean(id)));
  const gespielt = new Set(ledger.map((eintrag) => eintrag.disciplineId));
  const eingesetzt = new Set(ledger.filter((eintrag) => eintrag.playerId === playerId).map((eintrag) => eintrag.disciplineId));

  const aktuell = gameState.season.currentMatchday ?? 1;
  const naechste: RolleNaechste[] = [];
  const plan = [...getSeasonDisciplineSchedule(gameState)].sort((a, b) => a.matchdayIndex - b.matchdayIndex);
  for (const eintrag of plan) {
    if (eintrag.matchdayIndex < aktuell || gespielteTage.has(eintrag.matchdayId)) continue;
    for (const slot of [eintrag.discipline1, eintrag.discipline2]) {
      if (slot?.disciplineId && naechste.length < anzahlNaechste) {
        naechste.push({ spieltag: eintrag.matchdayIndex, heute: eintrag.matchdayIndex === aktuell, disziplinId: slot.disciplineId });
      }
    }
    if (naechste.length >= anzahlNaechste) break;
  }

  return {
    disziplinen,
    stamm: disziplinen.filter((eintrag) => eintrag.stamm).length,
    nummerEins: disziplinen.filter((eintrag) => eintrag.nummerEins).length,
    eingesetzt: eingesetzt.size,
    gespielt: gespielt.size,
    naechste,
  };
}

/* ------------------------------------------------------------------ Karriere */

/** Verschachtelte Zähler: Top 25 enthält Top 10, Top 50 enthält Top 25; die Medaillenplätze zählen überall mit. */
export type PlatzZaehler = { top10: number | null; top25: number | null; top50: number | null };

export type KarriereSaison = {
  seasonId: string | null;
  seasonName: string;
  laeuft: boolean;
  teamName: string | null;
  /** Bei einem Wechsel in der Saison: „bis Saisonmitte“ bzw. „ab Saisonmitte“. Dann steht je Verein eine Zeile (Chris 26.12.). */
  zeitraum?: string | null;
  einsaetze: number | null;
  pp: number | null;
  /** Platz dieser Saison unter allen Spielern mit PP (`ppsRank` der Saisonzeile). */
  platz: number | null;
  medaillen: Medaillen;
  /** Spieltage in den besten 10/25/50 einer Disziplin; `null` = in dieser Saison noch nicht gezählt. */
  plaetze: PlatzZaehler;
  awards: number;
  marktwert: number | null;
  /** OVR auf der Skala unserer Liga am Saisonende (ungekappt, über 100 und unter 0 möglich); `null` = für diese Saison nicht gespeichert (Strich). */
  ovrLiga: number | null;
};

export type StationArt = "medaille" | "award" | "verletzung" | "wechsel" | "draft";

export type KarriereStation = {
  art: StationArt;
  /** Stufe der Medaille; bei `podium` weiß der Schnappschuss nur „Platz 2 oder 3“. */
  stufe?: "gold" | "silber" | "bronze" | "podium";
  titel: string;
  /** Zweite Zeile der Plakette (Disziplin, Spieltage, Betrag). */
  zusatz: string | null;
  /** Wann: „S2“ oder „S2 · ST 14“. */
  wann: string;
  /** Wie oft (bei zusammengefassten Medaillen früherer Saisons). */
  anzahl: number;
  /** Sortierschlüssel: neueste zuerst. */
  sortierung: number;
};

export type KarriereStart = {
  saisons: KarriereSaison[];
  gesamt: {
    einsaetze: number;
    pp: number;
    medaillen: Medaillen;
    awards: number;
    top10: number;
    top25: number;
    top50: number;
    /** Mindestens eine frühere Saison stammt von vor der Zählung: Top 25 und Top 50 sind dann Teilsummen. */
    plaetzeUnvollstaendig: boolean;
    verletzungen: number;
    karten: { gelb: number; zeit: number; rot: number };
  };
  stationen: KarriereStation[];
  /** Verlauf des OVR in unserer Liga: nur Saisons mit gespeichertem Wert, alte zuerst (für die Verlaufslinie). */
  ovrVerlauf: Array<{ seasonId: string; name: string; wert: number }>;
};

const sortierSchluessel = (saisonNr: number | null, spieltag: number): number => (saisonNr ?? 0) * 1000 + spieltag;

type KarriereEingabe = Pick<PlayerDetailDrawerData, "historyRows" | "ovrLigaVerlauf" | "seasonAwards" | "injuryHistoryRows" | "transferHistory" | "karten" | "seasonHistory"> & {
  playerId: string;
  /**
   * Laufbahn-Zähler je Disziplin (`disciplineValues[].laufbahn` der Profildaten): sie kommen aus den vollen Schnappschüssen früherer
   * Saisons, die der Browser nicht hat, darum werden sie nicht im Browser neu gebaut.
   */
  disziplinLaufbahn: ReadonlyArray<PlayerDisciplineLaufbahn | null | undefined>;
};

/**
 * Karriere: eine Zeile je Saison (mit Medaillen und Awards), Laufbahn gesamt und die Stationen als Plaketten, neueste zuerst.
 * Medaillen der laufenden Saison kommen exakt aus dem Ledger (Gold, Silber, Bronze), die früherer Saisons aus den Laufbahn-Zählern
 * der Schnappschüsse (Siege und Podien; Silber und Bronze sind dort nicht getrennt und stehen als „Podium“).
 */
export function baueKarriereStart(
  gameState: GameState,
  eingabe: KarriereEingabe,
  disziplinLabel: (disziplinId: string) => string,
  saisonLabel: (seasonName: string) => string = (name) => name,
): KarriereStart {
  const { playerId } = eingabe;
  const aktuelleSaison = gameState.season.id;
  const stationen: KarriereStation[] = [];
  const medaillenJeSaison = new Map<string, Medaillen>();
  const medaillenVon = (seasonId: string) => {
    const vorhanden = medaillenJeSaison.get(seasonId) ?? leereMedaillen();
    medaillenJeSaison.set(seasonId, vorhanden);
    return vorhanden;
  };
  const kurz = (seasonId: string | null, spieltag?: number | null) => {
    const nr = nummerAusId(seasonId);
    const saison = nr != null ? `S${nr}` : "";
    return spieltag != null ? `${saison} · ST ${spieltag}` : saison;
  };

  // Laufende Saison: jede Medaille einzeln mit Spieltag, aus den gebuchten Zeilen.
  const ledger = buildSeasonPointsLedger(gameState).pointEntries.filter((eintrag) => eintrag.playerId === playerId && Number.isFinite(eintrag.points));
  for (const eintrag of ledger) {
    const art = medailleFuerPlatz(eintrag.rankInDiscipline);
    if (!art) continue;
    medaillenVon(aktuelleSaison)[art] += 1;
    const tag = spieltagNummer(eintrag.matchdayId);
    stationen.push({
      art: "medaille",
      stufe: art,
      titel: art === "gold" ? "Gold" : art === "silber" ? "Silber" : "Bronze",
      zusatz: disziplinLabel(eintrag.disciplineId),
      wann: kurz(aktuelleSaison, tag),
      anzahl: 1,
      sortierung: sortierSchluessel(nummerAusId(aktuelleSaison), tag ?? 0),
    });
  }

  // Platz-Zähler je Saison. `top50` in den Laufbahn-Zählern heißt: diese Saison hat alle Zähler erfasst.
  const plaetzeJeSaison = new Map<string, { top10: number; top25: number; top50: number }>();
  const zaehlePlaetze = (seasonId: string, top10: number, top25: number, top50: number) => {
    const bisher = plaetzeJeSaison.get(seasonId) ?? { top10: 0, top25: 0, top50: 0 };
    plaetzeJeSaison.set(seasonId, { top10: bisher.top10 + top10, top25: bisher.top25 + top25, top50: bisher.top50 + top50 });
  };
  for (const eintrag of ledger) {
    const rang = eintrag.rankInDiscipline;
    if (rang >= 1) zaehlePlaetze(aktuelleSaison, rang <= 10 ? 1 : 0, rang <= 25 ? 1 : 0, rang <= 50 ? 1 : 0);
  }

  // Frühere Saisons: Plätze je Disziplin aus den Laufbahn-Zählern der Schnappschüsse (vor dem 22.12. nur Siege und Podien).
  for (const laufbahn of eingabe.disziplinLaufbahn) {
    if (!laufbahn) continue;
    for (const saison of laufbahn.seasons) {
      if (saison.isActiveSeason || saison.seasonId === aktuelleSaison) continue;
      const siege = saison.counters.siege ?? 0;
      const erfasst = saison.counters.top50 != null;
      const silber = erfasst ? saison.counters.silber ?? 0 : 0;
      const bronze = erfasst ? saison.counters.bronze ?? 0 : 0;
      const podium = erfasst ? 0 : Math.max(0, (saison.counters.podien ?? 0) - siege);
      const nr = nummerAusId(saison.seasonId);
      const medaillen = medaillenVon(saison.seasonId);
      medaillen.gold += siege;
      medaillen.silber += silber;
      medaillen.bronze += bronze;
      medaillen.podium += podium;
      if (erfasst) zaehlePlaetze(saison.seasonId, saison.counters.top10 ?? 0, saison.counters.top25 ?? 0, saison.counters.top50 ?? 0);
      for (const [stufe, titel, anzahl] of [["silber", "Silber", silber], ["bronze", "Bronze", bronze]] as const) {
        if (anzahl > 0) {
          stationen.push({ art: "medaille", stufe, titel, zusatz: disziplinLabel(laufbahn.disciplineId), wann: kurz(saison.seasonId), anzahl, sortierung: sortierSchluessel(nr, stufe === "silber" ? 450 : 430) });
        }
      }
      if (siege > 0) {
        stationen.push({ art: "medaille", stufe: "gold", titel: "Gold", zusatz: disziplinLabel(laufbahn.disciplineId), wann: kurz(saison.seasonId), anzahl: siege, sortierung: sortierSchluessel(nr, 500) });
      }
      if (podium > 0) {
        stationen.push({ art: "medaille", stufe: "podium", titel: "Podium", zusatz: disziplinLabel(laufbahn.disciplineId), wann: kurz(saison.seasonId), anzahl: podium, sortierung: sortierSchluessel(nr, 400) });
      }
    }
  }

  // Saison-Awards (Spieler der Saison, Sprung der Saison, Neuzugang der Saison …): fallen am Saisonende, also ganz oben in ihrer Saison.
  const awardsJeSaison = new Map<string, number>();
  for (const award of eingabe.seasonAwards ?? ([] as PlayerSeasonAward[])) {
    awardsJeSaison.set(award.seasonId, (awardsJeSaison.get(award.seasonId) ?? 0) + 1);
    stationen.push({ art: "award", titel: award.label, zusatz: null, wann: kurz(award.seasonId), anzahl: 1, sortierung: sortierSchluessel(nummerAusId(award.seasonId), 999) });
  }

  // Verletzungen aus der Verletzungs-Historie.
  for (const verletzung of eingabe.injuryHistoryRows ?? []) {
    const tag = spieltagNummer(verletzung.matchdayId);
    const dauer = verletzung.matchdaysMissed;
    stationen.push({
      art: "verletzung",
      titel: verletzung.diagnose ?? "Verletzung",
      zusatz: verletzung.karriereAus ? "Karriereende" : verletzung.ausfallSpanne ? `insgesamt ${spanneText(verletzung.ausfallSpanne)}` : dauer > 0 ? `${dauer} ${dauer === 1 ? "Spieltag" : "Spieltage"}` : null,
      wann: kurz(verletzung.seasonId, tag),
      anzahl: 1,
      sortierung: sortierSchluessel(nummerAusId(verletzung.seasonId), tag ?? 0),
    });
  }

  // Wechsel und Draft aus der Transfer-Historie. Ein Klubwechsel steht dort oft als zwei Haelften (Verkauf und Kauf): eine Plakette.
  const historie = eingabe.transferHistory ?? [];
  const wechselSchluessel = (w: (typeof historie)[number]) => `${w.matchdayId ?? ""}|${w.fromTeamId}|${w.toTeamId}`;
  const gekauft = new Set(historie.filter((w) => w.transferType === "buy" && w.fromTeamId).map(wechselSchluessel));
  for (const wechsel of historie) {
    if (wechsel.transferType === "sell" && wechsel.toTeamId && gekauft.has(wechselSchluessel(wechsel))) continue;
    const nr = nummerAusId(wechsel.matchdayId ? wechsel.matchdayId : null) ?? 0;
    const draft = /draft/i.test(wechsel.phase ?? "");
    const betrag = wechsel.fee != null ? `${wechsel.fee.toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} C` : null;
    const zwischenKlubs = wechsel.transferType === "buy" && Boolean(wechsel.fromTeamId);
    const titel = draft ? "Draft" : zwischenKlubs ? "Wechsel" : wechsel.transferType === "buy" ? "Verpflichtet" : wechsel.transferType === "sell" ? "Verkauf" : "Vertragsende";
    const wohin = zwischenKlubs ? `${wechsel.fromTeamName} → ${wechsel.toTeamName}` : wechsel.toTeamName ?? wechsel.fromTeamName;
    const saison = saisonLabelKurz(wechsel.seasonLabel);
    stationen.push({
      art: draft ? "draft" : "wechsel",
      titel,
      zusatz: [wohin, betrag].filter(Boolean).join(" · ") || null,
      wann: nr > 0 ? `${saison} · ${wechselZeit(gameState, wechsel)}` : saison,
      anzahl: 1,
      sortierung: sortierSchluessel(nummerAusId(wechsel.seasonLabel), nr),
    });
  }
  stationen.sort((a, b) => b.sortierung - a.sortierung);

  const archivTop10 = new Map((eingabe.seasonHistory ?? []).map((zeile) => [zeile.seasonId, zeile.top10Count] as const));
  const plaetzeVon = (zeile: { seasonId: string | null; isActiveSeason: boolean }): PlatzZaehler => {
    const gezaehlt = zeile.seasonId ? plaetzeJeSaison.get(zeile.seasonId) : undefined;
    if (gezaehlt) return gezaehlt;
    if (zeile.isActiveSeason) return { top10: 0, top25: 0, top50: 0 };
    return { top10: zeile.seasonId ? archivTop10.get(zeile.seasonId) ?? null : null, top25: null, top50: null };
  };

  const vonNr = gameState.players?.find((p) => p.id === playerId)?.nachfolge?.saison ?? 0;
  const bisNr = ehemaligerVon(gameState, playerId)?.saison ?? Number.MAX_SAFE_INTEGER;
  const ovrJeSaison = new Map((eingabe.ovrLigaVerlauf ?? []).map((e) => [e.seasonId, e.wert] as const));
  const teileJeSaison = new Map((eingabe.historyRows ?? []).map((zeile) => [zeile.seasonId, zeile.teamTeile ?? null] as const));
  const saisons: KarriereSaison[] = [...(eingabe.historyRows ?? [])]
    .reverse()
    .map((zeile) => ({
      seasonId: zeile.seasonId,
      seasonName: saisonLabel(zeile.seasonName),
      laeuft: zeile.isActiveSeason,
      teamName: zeile.teamName ?? zeile.teamCode ?? null,
      einsaetze: zeile.appearances,
      pp: zeile.pps ?? zeile.totalPoints,
      platz: zeile.ppsRank,
      medaillen: zeile.seasonId ? medaillenJeSaison.get(zeile.seasonId) ?? leereMedaillen() : leereMedaillen(),
      plaetze: plaetzeVon(zeile),
      awards: zeile.seasonId ? awardsJeSaison.get(zeile.seasonId) ?? 0 : 0,
      marktwert: zeile.marketValue,
      ovrLiga: zeile.seasonId && !zeile.isActiveSeason ? ovrJeSaison.get(zeile.seasonId) ?? null : null,
    }))
    .flatMap((zeile): KarriereSaison[] => (zeile.laeuft ? zeilenJeVerein(gameState, playerId, ledger, zeile) : abgeschlosseneJeVerein(zeile, teileJeSaison.get(zeile.seasonId))))
    // Nachfolger statt Wiedergeburt: keine Zeilen vor dem Einstieg bzw. nach dem Karriereende.
    .filter((zeile) => {
      const nr = nummerAusId(zeile.seasonId);
      return nr == null || (nr >= vonNr && nr <= bisNr);
    });
  const ovrVerlauf = (eingabe.ovrLigaVerlauf ?? [])
    .map((e) => ({ seasonId: e.seasonId, name: kurz(e.seasonId), wert: e.wert }));

  const gesamtMedaillen = leereMedaillen();
  for (const medaillen of medaillenJeSaison.values()) {
    gesamtMedaillen.gold += medaillen.gold;
    gesamtMedaillen.silber += medaillen.silber;
    gesamtMedaillen.bronze += medaillen.bronze;
    gesamtMedaillen.podium += medaillen.podium;
  }
  const karten = eingabe.karten?.karriere ?? { gelb: 0, zeit: 0, rot: 0 };

  return {
    saisons,
    gesamt: {
      einsaetze: saisons.reduce((summe, zeile) => summe + (zeile.einsaetze ?? 0), 0),
      pp: AUF_ZEHNTEL(saisons.reduce((summe, zeile) => summe + (zeile.pp ?? 0), 0)),
      medaillen: gesamtMedaillen,
      awards: [...awardsJeSaison.values()].reduce((summe, n) => summe + n, 0),
      // Wie Top 25 und 50 aus den gezeigten Zeilen: die Summe kann nie von den Saisonzeilen abweichen.
      top10: saisons.reduce((summe, zeile) => summe + (zeile.plaetze.top10 ?? 0), 0),
      top25: saisons.reduce((summe, zeile) => summe + (zeile.plaetze.top25 ?? 0), 0),
      top50: saisons.reduce((summe, zeile) => summe + (zeile.plaetze.top50 ?? 0), 0),
      plaetzeUnvollstaendig: saisons.some((zeile) => zeile.plaetze.top50 == null),
      verletzungen: (eingabe.injuryHistoryRows ?? []).length,
      karten: { gelb: karten.gelb, zeit: karten.zeit, rot: karten.rot },
    },
    stationen,
    ovrVerlauf,
  };
}

function saisonLabelKurz(seasonLabel: string): string {
  const nr = nummerAusId(seasonLabel);
  return nr != null ? `S${nr}` : seasonLabel;
}

/**
 * Wechsel in der laufenden Saison: je Verein eine Zeile, Einsaetze, PP, Medaillen und Plaetze dort, wo sie geholt wurden
 * (Chris 26.12.). Platz, Awards und Marktwert gehoeren zur ganzen Saison und stehen in der letzten Zeile.
 */
function zeilenJeVerein(
  gameState: GameState,
  playerId: string,
  ledger: ReadonlyArray<{ teamId: string; points: number; rankInDiscipline: number }>,
  saison: KarriereSaison,
): KarriereSaison[] {
  const kaderTeam = gameState.rosters?.find((r) => r.playerId === playerId)?.teamId ?? null;
  const weltKlub = gameState.schattenWelt?.teams.find((t) => t.spieler.some((v) => v.p === playerId))?.id ?? null;
  // Ohne Auslandswelt im Stand weiss niemand, ob er dort ist: dann keine „ohne Verein“-Zeile erfinden.
  const aktuell = kaderTeam ?? weltKlub ?? (gameState.schattenWelt ? null : undefined);
  const stationen = saisonStationen(gameState, playerId, gameState.season.id, [...new Set(ledger.map((e) => e.teamId))], aktuell);
  if (stationen.length < 2) return [saison];
  const eigeneKlubs = new Set(gameState.teams.map((t) => t.teamId));
  // Zurueck beim selben Klub: eine Zeile (die Buchungen trennen die beiden Aufenthalte nicht).
  const jeKlub = stationen.filter((s, i) => !stationen.slice(i + 1).some((spaeter) => spaeter.klubId === s.klubId));
  return jeKlub.map((station, i): KarriereSaison => {
    const letzte = i === jeKlub.length - 1;
    const hier = station.klubId && eigeneKlubs.has(station.klubId) ? ledger.filter((e) => e.teamId === station.klubId) : null;
    const medaillen = leereMedaillen();
    for (const e of hier ?? []) {
      const art = medailleFuerPlatz(e.rankInDiscipline);
      if (art) medaillen[art] += 1;
    }
    const top = (grenze: number) => (hier ? hier.filter((e) => e.rankInDiscipline >= 1 && e.rankInDiscipline <= grenze).length : null);
    return {
      ...saison,
      teamName: klubName(gameState, station.klubId) ?? "ohne Verein",
      zeitraum: [station.ab, station.bis].filter(Boolean).join(", ") || null,
      einsaetze: hier ? hier.length : null,
      pp: hier ? AUF_ZEHNTEL(hier.reduce((summe, e) => summe + e.points, 0)) : null,
      medaillen,
      plaetze: { top10: top(10), top25: top(25), top50: top(50) },
      platz: letzte ? saison.platz : null,
      awards: letzte ? saison.awards : 0,
      marktwert: letzte ? saison.marktwert : null,
    };
  });
}

/** Abgeschlossene Saison mit Wechsel: je Verein eine Zeile mit seinen Einsaetzen und PP; alles Saisonweite steht beim letzten Verein. */
function abgeschlosseneJeVerein(saison: KarriereSaison, teile: ReadonlyArray<{ teamName: string; einsaetze: number; pp: number }> | null | undefined): KarriereSaison[] {
  if (!teile || teile.length < 2) return [saison];
  const sortiert = [...teile].sort((a, b) => Number(a.teamName === saison.teamName) - Number(b.teamName === saison.teamName));
  return sortiert.map((teil, i) => {
    const zahlen = { teamName: teil.teamName, einsaetze: teil.einsaetze, pp: AUF_ZEHNTEL(teil.pp) };
    return i === sortiert.length - 1
      ? { ...saison, ...zahlen }
      : { ...saison, ...zahlen, platz: null, medaillen: leereMedaillen(), plaetze: { top10: null, top25: null, top50: null }, awards: 0, marktwert: null, ovrLiga: null };
  });
}
