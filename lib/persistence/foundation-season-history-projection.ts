/**
 * GEMELDET: „S1 steht hier noch nicht welchen rank sie hatten, und da könnte man gut noch die
 * punkte ergänzen" — zur Saison-Verlauf-Karte im Teamprofil, die fuer Saison 1 nur „—" zeigte.
 *
 * BEFUND: es fehlten keine Daten. Der Saison-1-Schnappschuss im Spielstand ist vollstaendig, alle
 * 32 Teams mit Rang und Punkten (am Live-Spielstand nachgesehen: S-C Rang 19, 86.3 Punkte). Nur
 * kommt er nie im Browser an — `compactFoundationInitialGameState` streicht `seasonSnapshots` aus
 * der Anfangsladung. Ohne Schnappschuesse baut die Historie fuer jede vergangene Saison eine
 * Platzhalterzeile mit `rank: null`, und genau die zeigt die Karte als „—".
 *
 * DAS STREICHEN BLEIBT RICHTIG. Ein Schnappschuss schleppt Spielerleistungen, Spieltags- und
 * Disziplinergebnisse mit; das sind pro Saison Megabytes, die keine Ansicht am Stueck braucht.
 * Deshalb faehrt statt der vollen Schnappschuesse diese Projektion mit: pro Saison und Team die
 * gut zehn Zahlen, aus denen die Historienzeile besteht.
 *
 * WARUM EIN EIGENES FELD UND NICHT `seasonSnapshots` SELBST:
 *
 * Sie ist eine KURZFASSUNG. Die schweren Anhaenge (Spieltags-, Disziplin- und
 * Spielerleistungs-Zeilen) fehlen ihr, und jede Ansicht, die sie braucht, muss das merken
 * koennen. Stuende sie unter dem Namen `seasonSnapshots`, waere sie ab dem naechsten Laden
 * ununterscheidbar „das Archiv" — und jede Rechnung darauf haette still Luecken statt einer
 * ehrlichen Leerstelle. Zurueckgeschrieben wird sie nirgends: reine Anzeigefracht, keine Quelle.
 *
 * (Der Archivschutz `preserveAppendOnlyArchive` haelt inzwischen jeden vorhandenen Eintrag
 * Zeichen fuer Zeichen fest und liesse eine gleich lange Kurzfassung nicht mehr durch — das war
 * frueher das zweite Argument an dieser Stelle. Das erste bleibt und traegt allein.)
 *
 * WER SIE ERWEITERT, DENKT AN DIE LESER: was `leseSaisonSchnappschuesse` nicht mitgibt, fehlt im
 * Browser ersatzlos. Genau daran fielen `archivedAt`, `startplatz`, `rankDiff` und `transferNet`
 * auf — siehe die Begruendungen an den Feldern.
 */
import type { ErinnerungsFoto } from "@/lib/feier/feier-typen";
import type { AwardsVergabe } from "@/lib/awards/awards-typen";
import type { MedaillenZeile } from "@/lib/medaillen/medaillen-typen";
import type {
  LeagueMovementPlayoffRecord,
  GameState,
  SeasonSnapshotPlayerPerformanceRecord,
  SeasonSnapshotRecord,
  TransferHistoryEntry,
} from "@/lib/data/olyDataTypes";

import { getSnapshotPlayerPerformances } from "@/lib/foundation/snapshot-player-performance";
import { getLeagueLevel } from "@/lib/season/league-history";
import { resolveSeasonSnapshotTeamRecords } from "@/lib/season/season-snapshot-helpers";
import {
  berechneTransferbuchungJeTeam,
  historieKenntSaison,
  rechneTransferbilanzImDatensatzUm,
} from "@/lib/season/transferbilanz-buchung";

/**
 * Eine Team-Zeile einer abgeschlossenen Saison.
 *
 * ROHWERTE, NICHT VORAB AUSGEWAEHLT. Die Felder heissen wie im Schnappschuss und tragen dessen
 * Werte unveraendert. Der Grund ist, dass die Ansichten sich bei Cash und Marktwert bewusst
 * UNTERSCHEIDEN: die Historienzeile zeigt den Saisonabschluss, die Ewige Tabelle den
 * Eintrittsstand der Folgesaison (Chris' Vorgabe: „die snapshots für Cash und Marktwert sollen ja
 * auch erst am anfang der Saison nach den Käufen stattfinden"). Am Live-Spielstand liegen die zwei
 * Regeln bei 30 von 32 Teams auseinander — S-C etwa 56.8 gegen 91.32. Eine hier schon
 * zusammengefasste Zahl koennte also immer nur eine der beiden Ansichten richtig bedienen.
 */
export type FoundationSeasonHistoryTeamEntry = {
  teamId: string;
  teamCode: string | null;
  teamName: string | null;
  rank: number | null;
  points: number | null;
  disciplinePoints: number | null;
  disciplinePointsByArea: { pow: number | null; spe: number | null; men: number | null; soc: number | null };
  cashEnd: number | null;
  cashTotal: number | null;
  cashEntry: number | null;
  /** Kontostand an der Saisongrenze — nach der Vertragsalterung, vor den Kaeufen der Folgesaison. */
  cashCarryOver: number | null;
  salaryEnd: number | null;
  salaryTotalEnd: number | null;
  marketValueEnd: number | null;
  marketValueSeasonEnd: number | null;
  cashSeasonEnd: number | null;
  salarySeasonEnd: number | null;
  rosterSeasonEnd: number | null;
  marketValueTotalEnd: number | null;
  guv: number | null;
  /**
   * DIE DREI ZAHLEN DES SAISON-RUECKBLICKS — nachgetragen, weil ohne sie zwei Karten fehlten.
   *
   * `buildSeasonRecap` bildet das persoenliche Zeugnis („Start als Nummer 25, Ende auf Platz 19 —
   * 6 Plaetze gutgemacht. … Transferbilanz -149,7.") aus `startplatz`, `rankDiff` und
   * `transferNet`, und die Liga-Karte „Kletterer & Absturz" ausschliesslich aus `rankDiff`. Die
   * Kurzfassung trug keins der drei; am Live-Abbild gemessen blieb im Browser „Endplatz 19. Kasse
   * 91,3 · Transferbilanz —." uebrig und die Kletterer-Karte fiel ganz aus.
   */
  startplatz: number | null;
  rankDiff: number | null;
  /** Transferbilanz nach „Fenster vor Saison N gehoert zu Saison N" (Chris 18.11.); `null` in Saison 1. */
  transferNet: number | null;
  /** Nur Saison 1: Kaderaufbau aus dem Startbudget (negativ = ausgegeben). Optional: aeltere Kurzfassungen. */
  kaderaufbauNet?: number | null;
  /**
   * LIGA DIESES TEAMS IN DIESER SAISON — eingefroren im Schnappschuss (`season-snapshot-service`,
   * vor `league_movement`). Ohne dieses Feld wuesste der Browser nach einem Auf-/Abstieg nicht mehr,
   * in welcher Liga Rang und Punkte der alten Saison entstanden sind (Chris, 02.11.: „in Season 1,
   * in welcher Liga haben sie denn gespielt zu dem Zeitpunkt"), und Liga-2-Erster und Liga-1-Erster
   * waeren in der Ewigen Tabelle beide „Gold". Optional: Kurzfassungen von vor dieser Aenderung
   * tragen es nicht. `null` = keine Liga-Trennung (Manager Mode / Legacy).
   */
  leagueTier?: string | null;
};

/**
 * Eine Spielerzeile einer abgeschlossenen Saison — die Fracht, aus der der Spieler-Drawer seine
 * „Sportliche Historie" und die Verlaufs-Deltas der OVR/PPS/MVS-Kacheln baut.
 *
 * GEMELDET: „bitte prüfe dass die S1 snapshots mit den punkten usw in den historien verfügbar ist"
 * und „in den kacheln steht kein verlauf obwohl jasper in season 1 auch dabei war".
 *
 * BEFUND: auch hier fehlten keine Daten — der Saison-1-Schnappschuss traegt 333 vollstaendige
 * Leistungszeilen. Am Live-Spielstand nachgemessen (Vega, S-C): auf dem vollen Save zeigt die
 * Historie pps 10,7 / ovr 70,8 / mvs 13, nach `compactFoundationInitialGameState` steht in jeder
 * Spalte „—". Die Team-Projektion oben half nicht, weil sie `playerPerformances` ausdruecklich leer
 * liess. Ohne Vorsaison-Zeile ist auch jedes Delta null, und die Kachel schreibt „Kein Verlauf".
 *
 * OHNE `disciplineBreakdown`, BEWUSST: der Aufschluesselung je Disziplin verdankt die volle Zeile
 * den Grossteil ihrer Groesse (gemessen 647 KiB gegen 88 KiB fuer diese Fassung, je Saison). Die
 * Achsen kommen ueber `powPoints`…`socPoints` mit, und genau die zeigt die Historie. Wer die
 * Aufschluesselung braucht, muss den vollen Schnappschuss lesen — also serverseitig.
 */
export type FoundationSeasonHistoryPlayerEntry = {
  playerId: string;
  playerName: string | null;
  teamId: string | null;
  teamCode: string | null;
  teamName: string | null;
  appearances: number | null;
  totalContribution: number | null;
  totalPoints: number | null;
  averageContribution: number | null;
  averageFinalScore: number | null;
  powPoints: number | null;
  spePoints: number | null;
  menPoints: number | null;
  socPoints: number | null;
  ovr: number | null;
  /** OVR auf der Skala unserer Liga am Saisonende (20.12.); fehlt in älteren Saisons (dann gibt es nichts zu zeigen, nichts wird erfunden). */
  ovrLiga?: number;
  ovrRank: number | null;
  pps: number | null;
  ppsRank: number | null;
  mvs: number | null;
  mvsRank: number | null;
  marketValue: number | null;
  marktwertGezeigt?: number;
  purchasePrice: number | null;
  salary: number | null;
  contractLength: number | null;
  bestDisciplineLabel: string | null;
};

export type FoundationSeasonHistoryEntry = {
  seasonId: string;
  seasonName: string | null;
  status: string | null;
  /**
   * WANN DIE SAISON ARCHIVIERT WURDE — und warum das mitfahren MUSS.
   *
   * Stand hier bis zu diesem Audit nicht drin, und `alsSchnappschussErsatz` stempelte deshalb
   * `archivedAt: ""` in jeden nachgebauten Schnappschuss. Das ist kein harmloser Platzhalter:
   * `buildSeasonRecap` steigt bei `!snapshot.archivedAt` sofort aus (`""` ist falsy), und
   * `game-inbox-service` datiert die Champion-Karte damit (`archivedAt ?? createdAt` — `""` ist
   * nicht nullish, die Karte bekaeme also ein unparsbares Datum und rutschte in der Sortierung
   * ans Ende). Beide Ansichten blieben im Browser leer, obwohl die Kurzfassung mitfuhr.
   */
  archivedAt: string | null;
  /**
   * Steuert die Marktwert-Auswahl der Ewigen Tabelle (gepatchter Eintrittsstand vs. Saisonende) —
   * ohne dieses Feld muesste sie raten, welcher der drei Marktwerte gemeint ist.
   */
  entryRosterPatchedAt: string | null;
  teams: FoundationSeasonHistoryTeamEntry[];
  /**
   * DIE TEAMSTAERKE-RAENGE, SCHLANK — nur die fuenf Rangzahlen je Team.
   *
   * `buildSeasonRecap` baut daraus die Karte „Kraefteverschiebung" (Vergleich der Staerke-Raenge
   * zweier aufeinanderfolgender Saisons). Ohne sie fiel die Karte im Browser stumm aus; am
   * Live-Abbild in Saison 3 gemessen: Server 6 Archiv-Karten in der Inbox, Browser 5.
   *
   * OHNE `disciplineRanks` UND `scorePack`, bewusst: die beiden tragen den Grossteil des Gewichts
   * (voll 27,9 KB je Saison, so 4,3 KB). Wer sie braucht, ist der Ranks-Reiter im Archivmodus —
   * und der laedt ohnehin das volle Archiv nach (`use-season-archive-load`).
   */
  teamDisciplineRanks: Array<{
    teamId: string;
    teamCode: string | null;
    teamName: string;
    totalRank: number;
    powRank: number;
    speRank: number;
    menRank: number;
    socRank: number;
  }>;
  /** Siehe FoundationSeasonHistoryPlayerEntry — ohne sie bleibt die Spielerhistorie im Browser leer. */
  players: FoundationSeasonHistoryPlayerEntry[];
  /**
   * ERINNERUNGSFOTOS der Saison (29.11., lib/feier/): kleine Datensaetze, keine Bilder (rund 5 kB je Saison). Sie reisen in der Kurzfassung mit,
   * weil das Album in der Historie und die Feier sie im Browser brauchen; der volle Schnappschuss kommt nie dorthin. Fehlt das Feld: keine Feier.
   */
  erinnerungsfotos?: ErinnerungsFoto[];
  /** AUFSTIEG_PLAYOFF (22.12.): die Duelle der Saison; vorhanden heißt, die Saison lief mit der Playoff-Regel. */
  playoff?: LeagueMovementPlayoffRecord[];
  /**
   * AWARDS UND MEDAILLEN DER SAISON (29.11.), schlank: nur die Zeilen, die Profil, Teamansicht und Historie zeigen (ohne Moral, Geld, Wirkung).
   * Optional: Saisons vor dem 29.11. und Saisons mit ausgeschalteter Regel tragen sie nicht (fehlt = keine Vergabe, nie „null Awards").
   */
  awards?: { spieler: AwardsVergabe["spieler"]; tage: AwardsVergabe["tage"] } | null;
  medaillen?: MedaillenZeile[] | null;
  /** Nur Top-Zu- und -Abgang je Team; die Historienzeile zeigt nicht mehr. */
  transfers: Array<{
    type: string;
    playerId: string | null;
    playerName: string | null;
    fromTeamId: string | null;
    toTeamId: string | null;
    amount: number | null;
  }>;
};

function zahlOderNull(wert: unknown): number | null {
  return typeof wert === "number" && Number.isFinite(wert) ? wert : null;
}

function textOderNull(wert: unknown): string | null {
  return typeof wert === "string" && wert.length > 0 ? wert : null;
}

function projiziereTeam(record: {
  teamId: string;
  teamCode?: string | null;
  teamName?: string | null;
  rank?: number | null;
  points?: number | null;
  disciplinePoints?: number | null;
  disciplinePointsByArea?: { pow?: number | null; spe?: number | null; men?: number | null; soc?: number | null };
  cashEnd?: number | null;
  cashTotal?: number | null;
  cashEntry?: number | null;
  cashCarryOver?: number | null;
  salaryTotalEnd?: number | null;
  salaryEnd?: number | null;
  marketValueSeasonEnd?: number | null;
  cashSeasonEnd?: number | null;
  salarySeasonEnd?: number | null;
  rosterSeasonEnd?: number | null;
  marketValueTotalEnd?: number | null;
  marketValueEnd?: number | null;
  guv?: number | null;
  startplatz?: number | null;
  rankDiff?: number | null;
  transferNet?: number | null;
  kaderaufbauNet?: number | null;
  leagueTier?: string | null;
}): FoundationSeasonHistoryTeamEntry {
  const bereich = record.disciplinePointsByArea ?? {};
  return {
    teamId: record.teamId,
    teamCode: textOderNull(record.teamCode),
    teamName: textOderNull(record.teamName),
    rank: zahlOderNull(record.rank),
    points: zahlOderNull(record.points),
    disciplinePoints: zahlOderNull(record.disciplinePoints),
    disciplinePointsByArea: {
      pow: zahlOderNull(bereich.pow),
      spe: zahlOderNull(bereich.spe),
      men: zahlOderNull(bereich.men),
      soc: zahlOderNull(bereich.soc),
    },
    cashEnd: zahlOderNull(record.cashEnd),
    cashTotal: zahlOderNull(record.cashTotal),
    cashEntry: zahlOderNull(record.cashEntry),
    // Ohne diese Zeile kaeme der Grenzstand nie im Browser an und die Historie fiele im Fenster
    // zwischen Saisonwechsel und Kauffenster auf `cashEnd` zurueck — den Stand VOR den
    // auslaufenden Vertraegen.
    cashCarryOver: zahlOderNull(record.cashCarryOver),
    salaryEnd: zahlOderNull(record.salaryEnd),
    salaryTotalEnd: zahlOderNull(record.salaryTotalEnd),
    marketValueEnd: zahlOderNull(record.marketValueEnd),
    marketValueSeasonEnd: zahlOderNull(record.marketValueSeasonEnd),
    // Gemeinsam mit dem MW eingefroren — ohne diese drei Zeilen kaeme der
    // Saisonstand nie im Browser an und die Historie fiele weiter auf die
    // spaeter ueberschriebenen Felder zurueck.
    cashSeasonEnd: zahlOderNull(record.cashSeasonEnd),
    salarySeasonEnd: zahlOderNull(record.salarySeasonEnd),
    rosterSeasonEnd: zahlOderNull(record.rosterSeasonEnd),
    marketValueTotalEnd: zahlOderNull(record.marketValueTotalEnd),
    guv: zahlOderNull(record.guv),
    startplatz: zahlOderNull(record.startplatz),
    rankDiff: zahlOderNull(record.rankDiff),
    transferNet: zahlOderNull(record.transferNet),
    ...(record.kaderaufbauNet !== undefined ? { kaderaufbauNet: zahlOderNull(record.kaderaufbauNet) } : {}),
    // Nur mitnehmen, wenn der Schnappschuss das Feld kennt — ein fehlendes Feld bleibt fehlend
    // (dann rechnet `buildHistoricalLeagueTierLookup` zurueck), ein `null` bleibt „keine Liga".
    ...(record.leagueTier !== undefined ? { leagueTier: textOderNull(record.leagueTier) } : {}),
  };
}

function projiziereSpieler(record: SeasonSnapshotPlayerPerformanceRecord, marktwerte?: Record<string, number>): FoundationSeasonHistoryPlayerEntry {
  const gezeigt = marktwerte?.[record.playerId] ?? record.marktwertGezeigt;
  const alsUnbekannt = record as unknown as Record<string, unknown>;
  return {
    playerId: record.playerId,
    playerName: textOderNull(record.playerName),
    teamId: textOderNull(record.teamId),
    teamCode: textOderNull(record.teamCode),
    teamName: textOderNull(record.teamName),
    appearances: zahlOderNull(record.appearances),
    totalContribution: zahlOderNull(record.totalContribution),
    totalPoints: zahlOderNull(record.totalPoints),
    averageContribution: zahlOderNull(record.averageContribution),
    averageFinalScore: zahlOderNull(record.averageFinalScore),
    powPoints: zahlOderNull(record.powPoints),
    spePoints: zahlOderNull(record.spePoints),
    menPoints: zahlOderNull(record.menPoints),
    socPoints: zahlOderNull(record.socPoints),
    ovr: zahlOderNull(alsUnbekannt.ovr),
    ...(typeof record.ovrLiga === "number" && Number.isFinite(record.ovrLiga) ? { ovrLiga: record.ovrLiga } : {}),
    ovrRank: zahlOderNull(alsUnbekannt.ovrRank),
    pps: zahlOderNull(alsUnbekannt.pps),
    ppsRank: zahlOderNull(alsUnbekannt.ppsRank),
    mvs: zahlOderNull(alsUnbekannt.mvs),
    mvsRank: zahlOderNull(alsUnbekannt.mvsRank),
    marketValue: zahlOderNull(alsUnbekannt.marketValue),
    ...(typeof gezeigt === "number" && Number.isFinite(gezeigt) ? { marktwertGezeigt: gezeigt } : {}),
    purchasePrice: zahlOderNull(alsUnbekannt.purchasePrice),
    salary: zahlOderNull(alsUnbekannt.salary),
    contractLength: zahlOderNull(alsUnbekannt.contractLength),
    bestDisciplineLabel: textOderNull(record.bestDisciplineLabel),
  };
}

export function projiziereSaisonHistorie(
  rohSnapshots: readonly SeasonSnapshotRecord[] | undefined,
  /**
   * Mit der Transferhistorie werden die Transferzahlen alter Schnappschuesse nach der Buchungsregel vom 18.11.
   * umgerechnet (`rechneTransferbilanzInSchnappschuessenUm`). Ohne sie bleibt es bei den Archivwerten.
   */
  buchungsQuelle?: TransferbilanzBuchungsQuelle,
): FoundationSeasonHistoryEntry[] {
  const snapshots = buchungsQuelle
    ? rechneTransferbilanzInSchnappschuessenUm(rohSnapshots ?? [], buchungsQuelle)
    : rohSnapshots;
  return (snapshots ?? []).map((snapshot) => ({
    seasonId: snapshot.seasonId,
    seasonName: snapshot.seasonName ?? null,
    status: snapshot.status ?? null,
    archivedAt: textOderNull(snapshot.archivedAt),
    entryRosterPatchedAt: snapshot.entryRosterPatchedAt ?? null,
    teams: resolveSeasonSnapshotTeamRecords(snapshot).map((record) => projiziereTeam(record as never)),
    teamDisciplineRanks: (snapshot.teamDisciplineRankSnapshots ?? []).map((record) => ({
      teamId: record.teamId,
      teamCode: textOderNull(record.teamCode),
      teamName: record.teamName,
      totalRank: record.totalRank,
      powRank: record.powRank,
      speRank: record.speRank,
      menRank: record.menRank,
      socRank: record.socRank,
    })),
    players: getSnapshotPlayerPerformances(snapshot).map((record) => projiziereSpieler(record, snapshot.karriereArchiv?.marktwerte)),
    ...(snapshot.erinnerungsfotos && snapshot.erinnerungsfotos.length > 0 ? { erinnerungsfotos: snapshot.erinnerungsfotos } : {}),
    ...(snapshot.playoff ? { playoff: snapshot.playoff } : {}),
    ...(snapshot.awardsVergabe ? { awards: { spieler: snapshot.awardsVergabe.spieler, tage: snapshot.awardsVergabe.tage } } : {}),
    ...(snapshot.medaillenVergabe ? { medaillen: snapshot.medaillenVergabe.medaillen } : {}),
    transfers: (snapshot.transferSnapshots ?? []).map((entry) => ({
      type: String(entry.type),
      playerId: entry.playerId ?? null,
      playerName: entry.playerName ?? null,
      fromTeamId: entry.fromTeamId ?? null,
      toTeamId: entry.toTeamId ?? null,
      amount: zahlOderNull(entry.amount),
    })),
  }));
}

/**
 * Die Projektion einer bereits geladenen Ansicht — nimmt die vollen Schnappschuesse, wenn sie da
 * sind (Server), sonst die mitgefahrene Kurzfassung (Browser). Damit muss keine Ansicht wissen,
 * auf welcher Seite sie laeuft.
 */
export function leseSaisonHistorie(gameState: GameState): FoundationSeasonHistoryEntry[] {
  const voll = gameState.seasonState.seasonSnapshots;
  if (voll != null && voll.length > 0) {
    return projiziereSaisonHistorie(voll, buchungsQuelleAus(gameState));
  }
  return gameState.seasonState.foundationSeasonHistory ?? [];
}

/** Was die Umrechnung der Transferbilanz braucht — aus dem Spielstand. */
export type TransferbilanzBuchungsQuelle = {
  transferHistory: readonly TransferHistoryEntry[] | null | undefined;
  spieltageProSaison: number | null;
};

export function buchungsQuelleAus(gameState: Pick<GameState, "transferHistory" | "season">): TransferbilanzBuchungsQuelle {
  return {
    transferHistory: gameState.transferHistory,
    spieltageProSaison: gameState.season?.matchdayIds?.length ?? null,
  };
}

const umrechnungsCache = new WeakMap<
  readonly SeasonSnapshotRecord[],
  { historie: unknown; laenge: number; ergebnis: SeasonSnapshotRecord[] }
>();

/**
 * ALTSTAENDE: DIE TRANSFERBILANZ NACHTRAEGLICH RICHTIG ZUORDNEN (Chris 18.11.).
 *
 * Archivierte Saisonen tragen ihre Transferzahlen nach der alten Rechnung — in Saison 1 also den Draft als Kauf
 * gegen die Saisonende-Verkaeufe. Hier werden sie aus der Transferhistorie nach der einen Buchungsregel neu
 * gesetzt (`lib/season/transferbilanz-buchung.ts`): Saison 1 → Transferbilanz `null` und Kaderaufbau; ab Saison 2
 * die Bewegungen des Fensters vor dieser Saison. Am gespeicherten Archiv und am Geld aendert sich nichts.
 */
export function rechneTransferbilanzInSchnappschuessenUm(
  snapshots: readonly SeasonSnapshotRecord[],
  quelle: TransferbilanzBuchungsQuelle,
): SeasonSnapshotRecord[] {
  const historie = quelle.transferHistory ?? [];
  const gemerkt = umrechnungsCache.get(snapshots);
  if (gemerkt && gemerkt.historie === historie && gemerkt.laenge === historie.length) return gemerkt.ergebnis;
  const ergebnis = snapshots.map((snapshot) => {
    const records = resolveSeasonSnapshotTeamRecords(snapshot);
    const teamIds = [...new Set(records.map((record) => record.teamId))];
    const buchung = historieKenntSaison(historie, snapshot.seasonId)
      ? berechneTransferbuchungJeTeam({
          transferHistory: historie,
          seasonId: snapshot.seasonId,
          teamIds,
          spieltageProSaison: quelle.spieltageProSaison,
        })
      : null;
    const rechne = <T extends SeasonSnapshotRecord["finalStandings"][number]>(record: T): T =>
      rechneTransferbilanzImDatensatzUm(record, snapshot.seasonId, buchung?.get(record.teamId) ?? null);
    return {
      ...snapshot,
      finalStandings: (snapshot.finalStandings ?? []).map(rechne),
      ...(snapshot.teamSnapshots != null ? { teamSnapshots: snapshot.teamSnapshots.map(rechne) } : {}),
    };
  });
  umrechnungsCache.set(snapshots, { historie, laenge: historie.length, ergebnis });
  return ergebnis;
}

/**
 * GEMELDET: „1 Season ist rum aber kein team hat seine medallien bekommen" — die Ewige Tabelle
 * zeigte nach der abgeschlossenen Saison 1 bei jedem Team 🥇/🥈/🥉 auf null.
 *
 * BEFUND: auch hier fehlten keine Daten. Der Saison-1-Schnappschuss traegt 32 saubere Raenge, genau
 * einen je Platz (Gold Z-H, Silber M-M, Bronze L-R). Nur liest `buildAllTimeTableModel` die Medaillen
 * aus `gameState.seasonState.seasonSnapshots` — und die streicht die Anfangsladung. Ohne Archiv
 * zaehlt `buildAllTimeTableFromSnapshots` ueber eine leere Liste, und leer heisst null Medaillen.
 *
 * Diese Funktion ist die Rueckrichtung der Projektion: sie baut aus der mitgefahrenen Kurzfassung
 * wieder schnappschussfoermige Saetze, damit die bestehende Auszaehlung unveraendert darauf laufen
 * kann. Bewusst KEINE zweite Medaillen-Implementierung — Gold bleibt „Rang 1 in einer archivierten
 * Saison", gezaehlt an genau einer Stelle.
 *
 * WAS DIESE SAETZE NICHT SIND: ein Ersatz fuer das Archiv. Die schweren Anhaenge (Spieltags- und
 * Disziplinergebnisse) fehlen und bleiben leer. Sie taugen fuer die Ewige Tabelle, nicht als
 * Quelle — und sie werden nirgends zurueckgeschrieben.
 *
 * NACHTRAG: `playerPerformances` stand hier bis 2026-08-10 fest auf `[]`, und genau daran blieb die
 * Spielerhistorie haengen — die Sportliche Historie zeigte fuer jede abgeschlossene Saison „—" und
 * die OVR/PPS/MVS-Kacheln „Kein Verlauf", obwohl der Schnappschuss vollstaendig war. Die Zeilen
 * kommen jetzt aus der Projektion; sie tragen alles ausser `disciplineBreakdown` (Begruendung am
 * Typ oben). Der Vorbehalt bleibt: keine Quelle, nur Anzeige.
 */
export function alsSchnappschussErsatz(
  historie: readonly FoundationSeasonHistoryEntry[] | undefined,
  teams: readonly { teamId: string; shortCode: string; name: string }[] = [],
): SeasonSnapshotRecord[] {
  const nachTeamId = new Map(teams.map((team) => [team.teamId, team] as const));

  return (historie ?? []).map((eintrag) => ({
    snapshotId: `projektion-${eintrag.seasonId}`,
    seasonId: eintrag.seasonId,
    seasonName: eintrag.seasonName ?? eintrag.seasonId,
    // Hier stand `""` — siehe die Begruendung am Feld `archivedAt` des Historien-Eintrags: der
    // Saison-Rueckblick stieg daran aus, die Champion-Karte bekam ein unparsbares Datum.
    archivedAt: eintrag.archivedAt ?? "",
    status: (eintrag.status as SeasonSnapshotRecord["status"]) ?? undefined,
    entryRosterPatchedAt: eintrag.entryRosterPatchedAt,
    ...(eintrag.erinnerungsfotos && eintrag.erinnerungsfotos.length > 0 ? { erinnerungsfotos: eintrag.erinnerungsfotos } : {}),
    ...(eintrag.playoff ? { playoff: eintrag.playoff } : {}),
    finalStandings: eintrag.teams.map((team) => {
      const liga = nachTeamId.get(team.teamId) ?? null;
      return {
        teamId: team.teamId,
        // Die Kurzfassung traegt Kuerzel und Namen selbst, damit ein inzwischen aus der Liga
        // genommenes Team in der Ewigen Tabelle nicht als nackte ID steht.
        teamCode: team.teamCode ?? liga?.shortCode ?? team.teamId,
        teamName: team.teamName ?? liga?.name ?? team.teamId,
        rank: team.rank,
        points: team.points,
        disciplinePoints: team.disciplinePoints,
        disciplinePointsByArea: team.disciplinePointsByArea,
        cashEnd: team.cashEnd,
        cashTotal: team.cashTotal,
        cashEntry: team.cashEntry,
        cashCarryOver: team.cashCarryOver,
        salaryEnd: team.salaryEnd,
        salaryTotalEnd: team.salaryTotalEnd,
        marketValueEnd: team.marketValueEnd,
        marketValueSeasonEnd: team.marketValueSeasonEnd,
        cashSeasonEnd: team.cashSeasonEnd,
        salarySeasonEnd: team.salarySeasonEnd,
        rosterSeasonEnd: team.rosterSeasonEnd,
        marketValueTotalEnd: team.marketValueTotalEnd,
        guv: team.guv,
        startplatz: team.startplatz,
        rankDiff: team.rankDiff,
        transferNet: team.transferNet,
        ...(team.kaderaufbauNet !== undefined ? { kaderaufbauNet: team.kaderaufbauNet } : {}),
        ...(team.leagueTier !== undefined ? { leagueTier: team.leagueTier } : {}),
        // Aus dem Rang abgeleitet, nicht mitgefahren: dieselbe Regel wie im echten
        // Schnappschuss (`season-snapshot-service`). Bei Liga-Split zaehlt `rank` je Liga — der
        // Liga-2-Erste ist dort Zweitliga-Meister, nicht Gold (liga-split-plan.md 10.8).
        isGold: team.rank === 1 && (getLeagueLevel(team.leagueTier) ?? 1) === 1,
        isLiga2Champion: team.rank === 1 && getLeagueLevel(team.leagueTier) === 2,
        isSilver: team.rank === 2,
        isBronze: team.rank === 3,
        isTop5: team.rank != null ? team.rank <= 5 : false,
        isTop10: team.rank != null ? team.rank <= 10 : false,
      } as unknown as SeasonSnapshotRecord["finalStandings"][number];
    }),
    ...(eintrag.awards
      ? { awardsVergabe: { seasonId: eintrag.seasonId, spieler: eintrag.awards.spieler, tage: eintrag.awards.tage, wirkung: {}, gebuchtAm: "" } }
      : {}),
    ...(eintrag.medaillen
      ? { medaillenVergabe: { seasonId: eintrag.seasonId, medaillen: eintrag.medaillen, farbMeister: [], geldJeTeam: {}, moral: {}, gebuchtAm: "" } }
      : {}),
    teamDisciplineRankSnapshots: (eintrag.teamDisciplineRanks ?? []).map(
      (record) => ({ ...record }) as unknown as NonNullable<SeasonSnapshotRecord["teamDisciplineRankSnapshots"]>[number],
    ),
    playerPerformances: (eintrag.players ?? []).map(
      (spieler) =>
        ({
          ...spieler,
          seasonId: eintrag.seasonId,
          // Die Aufschluesselung je Disziplin faehrt bewusst nicht mit. Leer statt fehlend, damit
          // `resolveSnapshotPlayerPerformanceRow` die Zeile ueber ihre Achsenpunkte als vollwertig
          // erkennt und nicht in die Neuherleitung faellt (die hier mangels Rohdaten scheitern wuerde).
          disciplineBreakdown: [],
          warnings: [],
        }) as unknown as NonNullable<SeasonSnapshotRecord["playerPerformances"]>[number],
    ),
  }));
}

/**
 * Die Saison-Schnappschuesse einer bereits geladenen Ansicht: die vollen, wenn sie da sind
 * (Server), sonst die aus der Kurzfassung wiederaufgebauten (Browser).
 *
 * Geschwister von `leseSaisonHistorie`, nur eine Ebene tiefer — Letztere liefert die
 * Historien-Eintraege, diese die schnappschussfoermigen Saetze, auf denen die bestehenden
 * Spieler-Auswertungen unveraendert laufen. Damit muss keine Ansicht wissen, auf welcher Seite
 * sie ausgefuehrt wird.
 */
export function leseSaisonSchnappschuesse(gameState: GameState): SeasonSnapshotRecord[] {
  const voll = gameState.seasonState.seasonSnapshots;
  if (voll != null && voll.length > 0) {
    // Transferbilanz nach der Buchungsregel vom 18.11. (Altstaende umgerechnet, Archiv unveraendert).
    return [...rechneTransferbilanzInSchnappschuessenUm(voll, buchungsQuelleAus(gameState))];
  }
  return [
    ...rechneTransferbilanzInSchnappschuessenUm(
      alsSchnappschussErsatz(gameState.seasonState.foundationSeasonHistory, gameState.teams),
      buchungsQuelleAus(gameState),
    ),
  ];
}
