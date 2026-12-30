/**
 * DAS REKORDBUCH — Superlative, die ab dem ersten Spieltag entstehen.
 *
 * GEMELDET: „der rekorde tab ist noch tot da passiert fast gar nichts, keine interessanten
 * infos."
 *
 * Der Reiter hing komplett an `seasonSnapshots` — und die sind in Saison 1 leer. Der Befund war
 * also nicht „kaputt", sondern „wartet auf ein Archiv, das erst in zehn Spieltagen entsteht".
 *
 * Hier entsteht das Rekordbuch stattdessen aus dem, was jeder Spieltag ohnehin schreibt:
 * `disciplineResults` (Team-Ergebnis je Disziplin) und `playerDisciplinePerformances` (jeder
 * einzelne Auftritt). In Saison 1 stammt jeder Halter zwangsläufig aus Saison 1 — das ist kein
 * Leerzustand, sondern die Geburt des Rekordbuchs. Spätere Saisons müssen die Marken brechen.
 *
 * ÜBERGANG INS ARCHIV: `season-snapshot-service` archiviert genau diese beiden Listen 1:1. Jeder
 * Rekord hier ist später aus denselben Feldern im Snapshot reproduzierbar — ein Resolver, zwei
 * Datenlagen, kein Persistenz-Umbau. Deshalb wird hier auch nichts gespeichert.
 *
 * WORAUF DIESE RECHNUNG ANGEWIESEN IST: dass `disciplineResults` und `matchdayResults` der
 * laufenden Saison VOLLSTÄNDIG vorliegen — auch im Browser. Hier stand einmal, sie blieben „die
 * ganze Saison im State"; zwischenzeitlich stimmte das nicht: der kompakte Payload beschnitt die
 * `disciplineResults` auf den aktiven Spieltag, und darüber fiel auch der Punkte-Ledger auf einen
 * Spieltag zurück (er bucht bewusst keinen Spieltag ohne Disziplin-Ergebnisse). Am Live-Save
 * gemessen war damit JEDER der sieben Einträge falsch — 164,6 Sir Quacksalot wurde zu 112,7
 * Lyraeth Vael —, während die Kartenüberschrift „aus 10 gespielten Spieltagen" ihn beglaubigte,
 * weil `matchdayResults` vollständig mitfuhren. Dagegen gab es eine Zeit lang eine servergerechnete
 * Projektion; seit `8ec6454b` fährt die Quelle selbst wieder vollständig mit, und die Projektion
 * ist entfernt. Wer die Beschneidung erneut einführt, macht diese Karte wieder falsch —
 * `tests/foundation-initial-compact-state.test.ts` hält das fest.
 */
import { mitEhemaligen } from "@/lib/alter/ehemalige";
import { spieltagNummer } from "@/lib/season/spieltag-kennung";
import { kalenderFuer } from "@/lib/season/saison-kalender";
import type { GameState } from "@/lib/data/olyDataTypes";
import { buildSeasonPointsLedger, type SeasonPointsLedger } from "@/lib/foundation/season-points-ledger";

export type RecordBookEntry = {
  id: string;
  /** Kurzer Titel in Alltagssprache. */
  label: string;
  /** Ein Satz: was genau gemessen wird. */
  beschreibung: string;
  /** Fertig formatierter Wert. */
  displayValue: string;
  /** Wer den Rekord hält — Spieler oder Team. */
  halter: string;
  /** Kontext: Disziplin, Spieltag, Team. */
  kontext: string | null;
  /** Für den Sprung ins Profil, wenn der Halter ein Spieler ist. */
  playerId: string | null;
  teamId: string | null;
  /** Läuft die Serie noch? Nur bei Serien-Rekorden gesetzt. */
  laeuftNoch: boolean;
  /**
   * Die besten 25 dieses Rekords, der Halter zuerst (Bestenliste, Reiter „Rekorde“). Nur an den Einträgen selbst, nie an den
   * Zeilen der Liste.
   */
  liste?: RecordBookEntry[];
  /** Ungerundeter Wert an den Zeilen der Liste; fehlt er, ist die Anzeige selbst der Wert (ganze Zahlen). */
  roh?: number;
  /** Wie viele Zeilen (auch jenseits der 25) denselben Wert haben, diese mitgezählt. */
  gleiche?: number;
};

/** So viele Plätze zeigt die Liste hinter einem Rekord. */
export const REKORD_LISTE_LAENGE = 25;

/** Hängt an den Spitzenreiter die Liste der besten 25; ohne Zeile entsteht kein Rekord. */
function mitListe(zeilen: RecordBookEntry[]): RecordBookEntry | null {
  const schluessel = (z: RecordBookEntry) => (z.roh != null ? z.roh.toFixed(4) : z.displayValue);
  const anzahl = new Map<string, number>();
  for (const z of zeilen) anzahl.set(schluessel(z), (anzahl.get(schluessel(z)) ?? 0) + 1);
  const oben = zeilen.slice(0, REKORD_LISTE_LAENGE).map((z) => ({ ...z, gleiche: anzahl.get(schluessel(z)) }));
  return oben[0] ? { ...oben[0], liste: oben } : null;
}

export type LeagueRecordBook = {
  /** Rekorde aus einzelnen Auftritten und Team-Ergebnissen. */
  spieltagsSuperlative: RecordBookEntry[];
  /** Rekorde über mehrere Spieltage hinweg. */
  serien: RecordBookEntry[];
  /** Weitere Bestmarken in Player Points (nur Bestenliste, Reiter „Rekorde“). */
  playerPoints: RecordBookEntry[];
  /** Wie viele Spieltage bereits Grundlage sind. */
  matchdaysPlayed: number;
};

function runde(value: number, stellen = 1) {
  return Number(value.toFixed(stellen));
}

function formatZahl(value: number, stellen = 1) {
  return runde(value, stellen).toLocaleString("de-DE", {
    minimumFractionDigits: stellen,
    maximumFractionDigits: stellen,
  });
}

/** Längste Folge aufeinanderfolgender Spieltage — und ob sie bis zum letzten reicht. */
function serieAus(nummern: number[], letzterSpieltag: number): { laenge: number; von: number; bis: number } | null {
  const sortiert = [...new Set(nummern)].sort((links, rechts) => links - rechts);
  if (sortiert.length === 0) return null;
  let beste = { laenge: 1, von: sortiert[0], bis: sortiert[0] };
  let start = sortiert[0];
  let laenge = 1;
  for (let index = 1; index < sortiert.length; index += 1) {
    if (sortiert[index] === sortiert[index - 1] + 1) {
      laenge += 1;
    } else {
      start = sortiert[index];
      laenge = 1;
    }
    if (laenge > beste.laenge) beste = { laenge, von: start, bis: sortiert[index] };
  }
  void letzterSpieltag;
  return beste;
}

export function buildLeagueRecordBook(gameState: GameState, ledgerInput?: SeasonPointsLedger): LeagueRecordBook {
  gameState = mitEhemaligen(gameState);
  const ledger = ledgerInput ?? buildSeasonPointsLedger(gameState);

  const spieltagVonResult = new Map(
    (gameState.seasonState.matchdayResults ?? [])
      .filter((result) => result.seasonId === gameState.season.id)
      .map((result) => [result.id, result.matchdayId] as const),
  );
  const eigeneDisziplinen = (gameState.seasonState.disciplineResults ?? []).filter((result) =>
    spieltagVonResult.has(result.matchdayResultId),
  );

  const spielerNamen = new Map((gameState.players ?? []).map((player) => [player.id, player.name] as const));
  const teams = new Map((gameState.teams ?? []).map((team) => [team.teamId, team] as const));
  const disziplinNamen = new Map((gameState.disciplines ?? []).map((d) => [d.id, d.name] as const));

  const spieltagNamen = new Map(
    [...spieltagVonResult.values()].map((matchdayId) => [matchdayId, `Spieltag ${spieltagNummer(matchdayId) ?? 0}`] as const),
  );
  const matchdaysPlayed = new Set(spieltagVonResult.values()).size;
  const letzterSpieltag = Math.max(0, ...[...spieltagVonResult.values()].map((id) => spieltagNummer(id) ?? 0));

  const spieltagsSuperlative: RecordBookEntry[] = [];
  const serien: RecordBookEntry[] = [];
  const playerPoints: RecordBookEntry[] = [];

  const uebernimm = (ziel: RecordBookEntry[], zeilen: RecordBookEntry[]) => {
    const eintrag = mitListe(zeilen);
    if (eintrag) ziel.push(eintrag);
  };
  const auftrittsKontext = (entry: (typeof ledger.pointEntries)[number]) =>
    [
      disziplinNamen.get(entry.disciplineId) ?? entry.disciplineId,
      entry.matchdayId ? spieltagNamen.get(entry.matchdayId) ?? null : null,
      teams.get(entry.teamId)?.shortCode ?? null,
    ]
      .filter(Boolean)
      .join(" · ");
  const auftritte = (
    id: string,
    label: string,
    beschreibung: string,
    wert: (entry: (typeof ledger.pointEntries)[number]) => number,
    anzeige: (w: number) => string,
  ) =>
    ledger.pointEntries
      .filter((entry) => Number.isFinite(wert(entry)))
      .sort((links, rechts) => wert(rechts) - wert(links))
      .map((entry) => ({
        id,
        label,
        beschreibung,
        displayValue: anzeige(wert(entry)),
        roh: wert(entry),
        halter: spielerNamen.get(entry.playerId) ?? entry.playerId,
        kontext: auftrittsKontext(entry),
        playerId: entry.playerId,
        teamId: entry.teamId,
        laeuftNoch: false,
      }));

  // --- Bester Einzelauftritt (Wertung) ------------------------------------
  uebernimm(
    spieltagsSuperlative,
    auftritte(
      "best-single-performance",
      "Bester Einzelauftritt",
      "Die höchste Wertung, die ein Spieler je in einer Disziplin erzielt hat.",
      (entry) => entry.finalPlayerScore,
      (w) => formatZahl(w, 1),
    ),
  );

  // --- Meiste PP in einem Einsatz ----------------------------------------
  // Mit Saisonkalender raus (Gesamtkonzept 26.12.): dort stehen am Ende nur Fünfen.
  if (!kalenderFuer(gameState)) uebernimm(
    playerPoints,
    auftritte(
      "best-appearance-points",
      "Meiste PP in einem Einsatz",
      "Die meisten Player Points, die ein Spieler in einer Disziplin an einem Spieltag geholt hat.",
      (entry) => (entry.points > 0 ? entry.points : Number.NaN),
      (w) => `${formatZahl(w, 1)} PP`,
    ),
  );

  // --- Bester Spieltag eines Spielers ------------------------------------
  const punkteJeSpielerUndSpieltag = new Map<string, { playerId: string; matchdayId: string; punkte: number }>();
  for (const entry of ledger.pointEntries) {
    const matchdayId = entry.matchdayId ?? spieltagVonResult.get(entry.matchdayResultId) ?? null;
    if (!matchdayId) continue;
    const schluessel = `${entry.playerId}::${matchdayId}`;
    const bisher = punkteJeSpielerUndSpieltag.get(schluessel) ?? { playerId: entry.playerId, matchdayId, punkte: 0 };
    bisher.punkte = runde(bisher.punkte + entry.points, 2);
    punkteJeSpielerUndSpieltag.set(schluessel, bisher);
  }
  uebernimm(
    spieltagsSuperlative,
    [...punkteJeSpielerUndSpieltag.values()]
      .filter((x) => x.punkte > 0)
      .sort((links, rechts) => rechts.punkte - links.punkte)
      .map((x) => ({
        id: "best-player-matchday",
        label: "Bester Spieltag eines Spielers",
        beschreibung: "Die meisten Punkte, die ein Spieler an einem einzigen Spieltag gesammelt hat.",
        displayValue: `${formatZahl(x.punkte, 1)} PPs`,
        roh: x.punkte,
        halter: spielerNamen.get(x.playerId) ?? x.playerId,
        kontext: spieltagNamen.get(x.matchdayId) ?? null,
        playerId: x.playerId,
        teamId: null,
        laeuftNoch: false,
      })),
  );

  // --- Meiste Team-PP an einem Spieltag ----------------------------------
  const punkteJeTeamUndSpieltag = new Map<string, { teamId: string; matchdayId: string; punkte: number }>();
  for (const entry of ledger.pointEntries) {
    const matchdayId = entry.matchdayId ?? spieltagVonResult.get(entry.matchdayResultId) ?? null;
    if (!matchdayId) continue;
    const schluessel = `${entry.teamId}::${matchdayId}`;
    const bisher = punkteJeTeamUndSpieltag.get(schluessel) ?? { teamId: entry.teamId, matchdayId, punkte: 0 };
    bisher.punkte = runde(bisher.punkte + entry.points, 2);
    punkteJeTeamUndSpieltag.set(schluessel, bisher);
  }
  uebernimm(
    playerPoints,
    [...punkteJeTeamUndSpieltag.values()]
      .filter((x) => x.punkte > 0)
      .sort((links, rechts) => rechts.punkte - links.punkte)
      .map((x) => ({
        id: "best-team-points-matchday",
        label: "Meiste Team-PP an einem Spieltag",
        beschreibung: "Die meisten Player Points aller Spieler eines Teams an einem einzigen Spieltag.",
        displayValue: `${formatZahl(x.punkte, 1)} PP`,
        roh: x.punkte,
        halter: teams.get(x.teamId)?.name ?? x.teamId,
        kontext: spieltagNamen.get(x.matchdayId) ?? null,
        playerId: null,
        teamId: x.teamId,
        laeuftNoch: false,
      })),
  );

  // --- Bestes Team-Ergebnis in einer Disziplin ---------------------------
  uebernimm(
    spieltagsSuperlative,
    [...eigeneDisziplinen]
      .filter((result) => Number.isFinite(result.totalScore))
      .sort((links, rechts) => (rechts.totalScore ?? 0) - (links.totalScore ?? 0))
      .map((result) => {
        const matchdayId = spieltagVonResult.get(result.matchdayResultId) ?? null;
        return {
          id: "best-team-discipline",
          label: "Bestes Team-Ergebnis",
          beschreibung: "Die höchste Punktzahl, die ein Team in einer Disziplin erreicht hat.",
          displayValue: formatZahl(result.totalScore ?? 0, 1),
          roh: result.totalScore ?? 0,
          halter: teams.get(result.teamId)?.name ?? result.teamId,
          kontext: [disziplinNamen.get(result.disciplineId) ?? result.disciplineId, matchdayId ? spieltagNamen.get(matchdayId) ?? null : null]
            .filter(Boolean)
            .join(" · "),
          playerId: null,
          teamId: result.teamId,
          laeuftNoch: false,
        };
      }),
  );

  /**
   * Knappster Disziplinsieg — der Abstand zwischen Rang 1 und Rang 2 derselben Disziplin
   * desselben Spieltags.
   *
   * Gruppiert wird über (Spieltag, Disziplin, Seite): das ist ein Wettbewerb. Ohne die Seite
   * lägen zwei getrennte Wettbewerbe in einem Topf und der „Abstand" wäre erfunden.
   */
  const wettbewerbe = new Map<string, Array<{ teamId: string; totalScore: number; rank: number }>>();
  for (const result of eigeneDisziplinen) {
    if (!Number.isFinite(result.totalScore)) continue;
    const matchdayId = spieltagVonResult.get(result.matchdayResultId) ?? "";
    const schluessel = `${matchdayId}::${result.disciplineId}::${result.disciplineSide}`;
    const gruppe = wettbewerbe.get(schluessel) ?? [];
    gruppe.push({ teamId: result.teamId, totalScore: result.totalScore ?? 0, rank: result.rank ?? Number.POSITIVE_INFINITY });
    wettbewerbe.set(schluessel, gruppe);
  }
  const knappste: Array<{ abstand: number; sieger: string; verfolger: string; kontext: string; teamId: string }> = [];
  for (const [schluessel, gruppe] of wettbewerbe.entries()) {
    if (gruppe.length < 2) continue;
    const sortiert = [...gruppe].sort((links, rechts) => rechts.totalScore - links.totalScore);
    const abstand = runde(sortiert[0].totalScore - sortiert[1].totalScore, 2);
    if (abstand < 0) continue;
    const [matchdayId, disciplineId] = schluessel.split("::");
    knappste.push({
      abstand,
      sieger: teams.get(sortiert[0].teamId)?.name ?? sortiert[0].teamId,
      verfolger: teams.get(sortiert[1].teamId)?.shortCode ?? sortiert[1].teamId,
      kontext: [disziplinNamen.get(disciplineId) ?? disciplineId, spieltagNamen.get(matchdayId) ?? null]
        .filter(Boolean)
        .join(" · "),
      teamId: sortiert[0].teamId,
    });
  }
  uebernimm(
    spieltagsSuperlative,
    knappste
      .sort((links, rechts) => links.abstand - rechts.abstand)
      .map((k) => ({
        id: "closest-discipline-win",
        label: "Knappster Disziplinsieg",
        beschreibung: "Der kleinste Abstand zwischen Sieger und Zweitem in einer Disziplin.",
        displayValue: formatZahl(k.abstand, 2),
        roh: k.abstand,
        halter: k.sieger,
        kontext: `${k.kontext} · vor ${k.verfolger}`,
        playerId: null,
        teamId: k.teamId,
        laeuftNoch: false,
      })),
  );

  // --- Höchster Form-Schub -----------------------------------------------
  // Das Zuhause des Team-Formwerts: `formModifier` gibt es NUR je Team und Disziplin, deshalb
  // steht er hier und nicht bei den Spieler-Awards.
  uebernimm(
    spieltagsSuperlative,
    [...eigeneDisziplinen]
      .filter((result) => Number.isFinite(result.formModifier) && (result.formModifier ?? 0) > 0)
      .sort((links, rechts) => (rechts.formModifier ?? 0) - (links.formModifier ?? 0))
      .map((result) => {
        const matchdayId = spieltagVonResult.get(result.matchdayResultId) ?? null;
        return {
          id: "best-form-boost",
          label: "Höchster Form-Schub",
          beschreibung: "Der größte Formbonus, den ein Team in einer Disziplin mitgenommen hat.",
          displayValue: `+${formatZahl(result.formModifier ?? 0, 1)}`,
          roh: result.formModifier ?? 0,
          halter: teams.get(result.teamId)?.name ?? result.teamId,
          kontext: [disziplinNamen.get(result.disciplineId) ?? result.disciplineId, matchdayId ? spieltagNamen.get(matchdayId) ?? null : null]
            .filter(Boolean)
            .join(" · "),
          playerId: null,
          teamId: result.teamId,
          laeuftNoch: false,
        };
      }),
  );

  // --- Längste Team-Siegesserie ------------------------------------------
  const siegSpieltageJeTeam = new Map<string, number[]>();
  for (const result of eigeneDisziplinen) {
    if (result.rank !== 1) continue;
    const matchdayId = spieltagVonResult.get(result.matchdayResultId) ?? "";
    const bisher = siegSpieltageJeTeam.get(result.teamId) ?? [];
    bisher.push(spieltagNummer(matchdayId) ?? 0);
    siegSpieltageJeTeam.set(result.teamId, bisher);
  }
  const serienEintraege = <K,>(
    jeKennung: Map<K, number[]>,
    zeile: (kennung: K, serie: { laenge: number; von: number; bis: number }, laeuftNoch: boolean) => RecordBookEntry,
  ) =>
    [...jeKennung.entries()]
      .flatMap(([kennung, spieltage]) => {
        const serie = serieAus(spieltage, letzterSpieltag);
        return serie ? [{ kennung, serie }] : [];
      })
      .sort((links, rechts) => rechts.serie.laenge - links.serie.laenge)
      .map(({ kennung, serie }) => zeile(kennung, serie, serie.bis === letzterSpieltag));
  uebernimm(
    serien,
    serienEintraege(siegSpieltageJeTeam, (teamId, serie, laeuftNoch) => ({
      id: "longest-team-win-streak",
      label: "Längste Siegesserie",
      beschreibung: "Die meisten aufeinanderfolgenden Spieltage, an denen ein Team eine Disziplin gewann.",
      displayValue: `${serie.laenge} Spieltage`,
      halter: teams.get(teamId)?.name ?? teamId,
      kontext: laeuftNoch ? `läuft — seit Spieltag ${serie.von}` : `Spieltag ${serie.von}–${serie.bis}`,
      playerId: null,
      teamId,
      laeuftNoch,
    })),
  );

  // --- Längste Top-10-Serie eines Spielers -------------------------------
  const top10SpieltageJeSpieler = new Map<string, number[]>();
  for (const entry of ledger.pointEntries) {
    if (!entry.isTop10) continue;
    const matchdayId = entry.matchdayId ?? spieltagVonResult.get(entry.matchdayResultId) ?? "";
    const bisher = top10SpieltageJeSpieler.get(entry.playerId) ?? [];
    bisher.push(spieltagNummer(matchdayId) ?? 0);
    top10SpieltageJeSpieler.set(entry.playerId, bisher);
  }
  uebernimm(
    serien,
    serienEintraege(top10SpieltageJeSpieler, (playerId, serie, laeuftNoch) => ({
      id: "longest-player-top10-streak",
      label: "Längste Top-10-Serie",
      beschreibung: "Die meisten aufeinanderfolgenden Spieltage mit einem Top-10-Auftritt.",
      displayValue: `${serie.laenge} Spieltage`,
      halter: spielerNamen.get(playerId) ?? playerId,
      kontext: laeuftNoch ? `läuft — seit Spieltag ${serie.von}` : `Spieltag ${serie.von}–${serie.bis}`,
      playerId,
      teamId: null,
      laeuftNoch,
    })),
  );

  // --- Support (Teamhilfe, 13.12.): Hilfen aus Climbing und TDM, nur aus den Auftritten dieser Saison -----------
  // Reine Statistik aus `PlayerDisciplinePerformanceRecord.support`; ohne Hilfe im Spielstand entsteht kein Eintrag (nie eine leere Zeile).
  const supportJeSpieler = new Map<string, { gegeben: number; gezogen: number; geschoben: number; opferSek: number; spiele: number }>();
  const hilfenJeSpiel: Array<{ playerId: string; teamId: string; disciplineId: string; matchdayId: string; gegeben: number }> = [];
  for (const auftritt of gameState.seasonState.playerDisciplinePerformances ?? []) {
    const gegeben = auftritt.support?.gegeben ?? 0;
    if (gegeben <= 0 || !spieltagVonResult.has(auftritt.matchdayResultId)) continue;
    const bisher = supportJeSpieler.get(auftritt.playerId) ?? { gegeben: 0, gezogen: 0, geschoben: 0, opferSek: 0, spiele: 0 };
    bisher.gegeben += gegeben;
    bisher.gezogen += auftritt.support?.gezogen ?? 0;
    bisher.geschoben += auftritt.support?.geschoben ?? 0;
    bisher.opferSek += auftritt.support?.opferSek ?? 0;
    bisher.spiele += 1;
    supportJeSpieler.set(auftritt.playerId, bisher);
    hilfenJeSpiel.push({ playerId: auftritt.playerId, teamId: auftritt.teamId, disciplineId: auftritt.disciplineId, matchdayId: spieltagVonResult.get(auftritt.matchdayResultId) ?? "", gegeben });
  }
  uebernimm(
    spieltagsSuperlative,
    hilfenJeSpiel
      .sort((links, rechts) => rechts.gegeben - links.gegeben)
      .map((m) => ({
        id: "most-support-single-game",
        label: "Meiste Hilfen in einem Spiel",
        beschreibung: "Wie oft ein Spieler in einem Spiel Mitspielern geholfen hat (am Seil hochgezogen oder angeschoben, im TDM geheilt oder einen Treffer abgefangen).",
        displayValue: `${m.gegeben} ${m.gegeben === 1 ? "Hilfe" : "Hilfen"}`,
        halter: spielerNamen.get(m.playerId) ?? m.playerId,
        kontext: [disziplinNamen.get(m.disciplineId) ?? m.disciplineId, spieltagNamen.get(m.matchdayId) ?? m.matchdayId, teams.get(m.teamId)?.name ?? null].filter(Boolean).join(" · ") || null,
        playerId: m.playerId,
        teamId: m.teamId,
        laeuftNoch: false,
      })),
  );
  uebernimm(
    serien,
    [...supportJeSpieler.entries()]
      .sort((links, rechts) => rechts[1].gegeben - links[1].gegeben || rechts[1].opferSek - links[1].opferSek)
      .map(([playerId, h]) => ({
        id: "most-helpful-player-season",
        label: "Hilfsbereitester Spieler der Saison",
        beschreibung: "Die meisten Hilfen für Mitspieler in dieser Saison (Support: am Seil hochgezogen oder angeschoben, im TDM geheilt oder Treffer abgefangen).",
        displayValue: `${h.gegeben} ${h.gegeben === 1 ? "Hilfe" : "Hilfen"}`,
        halter: spielerNamen.get(playerId) ?? playerId,
        kontext: [`in ${h.spiele} ${h.spiele === 1 ? "Spiel" : "Spielen"}`, h.opferSek >= 0.05 ? `${formatZahl(h.opferSek, 1)} s geopfert` : null].filter(Boolean).join(" · "),
        playerId,
        teamId: null,
        laeuftNoch: true,
      })),
  );

  // --- Karten (Schiedsrichter, 16.12.): aus dem Kartenkonto im Spielstand (lib/resolve/schiri-karten.ts); ohne Karten entsteht kein Eintrag. ---------------------
  const kartenKonto = gameState.seasonState.kartenKonto?.spieler ?? {};
  const kartenSaison: Array<{ playerId: string; summe: number; gelb: number; zeit: number; rot: number }> = [];
  const roteKarriere: Array<{ playerId: string; rot: number; summe: number }> = [];
  for (const [playerId, konto] of Object.entries(kartenKonto)) {
    const s = konto.saisons?.[gameState.season.id];
    const summeSaison = s ? s.gelb + s.zeit + s.rot : 0;
    if (s && summeSaison > 0) kartenSaison.push({ playerId, summe: summeSaison, gelb: s.gelb, zeit: s.zeit, rot: s.rot });
    if (konto.karriere.rot > 0) roteKarriere.push({ playerId, rot: konto.karriere.rot, summe: konto.karriere.gelb + konto.karriere.zeit + konto.karriere.rot });
  }
  uebernimm(
    serien,
    kartenSaison
      .sort((links, rechts) => rechts.summe - links.summe)
      .map((k) => ({
        id: "most-cards-player-season",
        label: "Meiste Karten der Saison",
        beschreibung: "Die meisten Karten der Schiedsrichter (Gelb, Zeitstrafe, Rot) für einen Spieler in dieser Saison.",
        displayValue: `${k.summe} ${k.summe === 1 ? "Karte" : "Karten"}`,
        halter: spielerNamen.get(k.playerId) ?? k.playerId,
        kontext: [k.gelb > 0 ? `${k.gelb} Gelb` : null, k.zeit > 0 ? `${k.zeit} Zeitstrafe${k.zeit === 1 ? "" : "n"}` : null, k.rot > 0 ? `${k.rot} Rot` : null].filter(Boolean).join(" · "),
        playerId: k.playerId,
        teamId: null,
        laeuftNoch: true,
      })),
  );
  uebernimm(
    serien,
    roteKarriere
      .sort((links, rechts) => rechts.rot - links.rot)
      .map((r) => ({
        id: "most-red-cards-career",
        label: "Meiste Rote Karten der Karriere",
        beschreibung: "Die meisten Platzverweise (Rot) eines Spielers seit Beginn der Aufzeichnung; jedes Rot sperrt für einen Spieltag.",
        displayValue: `${r.rot} Rot`,
        halter: spielerNamen.get(r.playerId) ?? r.playerId,
        kontext: `${r.summe} Karten insgesamt`,
        playerId: r.playerId,
        teamId: null,
        laeuftNoch: true,
      })),
  );

  return { spieltagsSuperlative, serien, playerPoints, matchdaysPlayed };
}
