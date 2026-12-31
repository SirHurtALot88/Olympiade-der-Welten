/**
 * BESTENLISTE, TEAMS: je Team die Zahlen jeder Saison. Die ewige Tabelle gibt es GETRENNT JE LIGA (Chris, 22.12.): eine Saison zählt
 * in der Tabelle der Liga, in der das Team sie gespielt hat. Player Points und Disziplin-Medaillen gelten über beide Ligen.
 *
 * KEINE NEUE WERTUNG: Punkte und Platz aus `finalStandings`, Bilanz aus `teamDisziplinBilanz`, PP aus den Spielerzeilen. Medaillen
 * sind die Saisonwertung je Disziplin über alle Teams (PP), vergeben erst mit dem Saisonende.
 */
import type { GameState, SeasonSnapshotRecord } from "@/lib/data/olyDataTypes";
import { getTeamLogoModel } from "@/lib/data/mediaAssets";
import { leereTeamPlaetze, teamMedaillenPunkte, zaehleTeamPlatz, type TeamPlaetze } from "@/lib/foundation/medaillen-punkte";
import { buildSeasonPointsLedger } from "@/lib/foundation/season-points-ledger";
import { getSnapshotPlayerPerformances } from "@/lib/foundation/snapshot-player-performance";
import { getLeagueOf } from "@/lib/season/league-split";
import { bilanzArtDerZeile } from "@/lib/standings/standings-bilanz";
import { sammleSaisons, type BlSaisons } from "@/lib/foundation/bestenlisten/saisons";

export type BlLiga = 1 | 2;
export type BlBilanz = [number, number, number, number];
export type BlPlatz = { nr: number; rang: number; punkte: number };

export type BlTeamSaison = {
  nr: number;
  laufend: boolean;
  /** `null` = Spielstand ohne Ligen. */
  liga: BlLiga | null;
  /** Platz in der eigenen Liga. */
  rang: number | null;
  punkte: number;
  /** [Siege 3 Punkte, Siege 2 Punkte, Unentschieden, Niederlagen]; `null`, wenn die Saison das nicht gespeichert hat. */
  bilanz: BlBilanz | null;
  pp: number;
  ppDisz: Map<string, number>;
  /** Platz in der Saisonwertung der Disziplin über alle Teams; leer, solange die Saison läuft. */
  platzDisz: Map<string, number>;
  meister: boolean;
  aufstieg: boolean;
  abstieg: boolean;
};

export type BlTeam = {
  teamId: string;
  name: string;
  kuerzel: string;
  logoSrc: string | null;
  initials: string;
  ligaHeute: BlLiga | null;
  saisons: BlTeamSaison[];
};

export type BlTeamModell = {
  saisons: BlSaisons;
  teams: BlTeam[];
  /** Es gibt zwei Ligen (dann getrennte Tabellen). */
  zweiLigen: boolean;
};

/** Summen eines Teams über eine Auswahl von Saisons. */
export type BlTeamSumme = {
  saisons: number;
  punkte: number;
  /** Punkte je Saison, die laufende anteilig. */
  schnitt: number | null;
  bilanz: BlBilanz | null;
  titel: number;
  aufstiege: number;
  abstiege: number;
  beste: BlPlatz | null;
  pp: number;
  plaetze: TeamPlaetze;
  medaillenPunkte: number;
};

const zehntel = (x: number) => Math.round(x * 10) / 10;
const ligaVon = (tier: string | null | undefined): BlLiga | null => (tier === "liga1" ? 1 : tier === "liga2" ? 2 : null);

/** PP je Team und Disziplin aus den Spielerzeilen; bei Wechsel in der Saison nach den Teamzeilen aufgeteilt. */
function ppAusSpielerzeilen(schnappschuss: SeasonSnapshotRecord): Map<string, Map<string, number>> {
  const jeTeam = new Map<string, Map<string, number>>();
  const buche = (teamId: string, disziplinId: string, pp: number) => {
    let d = jeTeam.get(teamId);
    if (!d) jeTeam.set(teamId, (d = new Map()));
    d.set(disziplinId, (d.get(disziplinId) ?? 0) + pp);
  };
  for (const zeile of getSnapshotPlayerPerformances(schnappschuss)) {
    const geteilt = (zeile.teamBreakdown ?? []).filter((t) => t.teamId && t.disciplineBreakdown?.length);
    if (geteilt.length > 0) {
      for (const t of geteilt) for (const d of t.disciplineBreakdown!) buche(t.teamId!, d.disciplineId, d.totalContribution ?? 0);
    } else if (zeile.teamId) {
      for (const d of zeile.disciplineBreakdown ?? []) buche(zeile.teamId, d.disciplineId, d.totalContribution ?? 0);
    }
  }
  return jeTeam;
}

/** Platz je Disziplin über alle Teams (Wettkampf-Rang, Gleiche teilen), nur Teams mit PP. */
function platzJeDisziplin(ppJeTeam: ReadonlyMap<string, ReadonlyMap<string, number>>): Map<string, Map<string, number>> {
  const jeDisziplin = new Map<string, Array<{ teamId: string; pp: number }>>();
  for (const [teamId, d] of ppJeTeam) {
    for (const [dId, pp] of d) {
      if (pp <= 0) continue;
      let l = jeDisziplin.get(dId);
      if (!l) jeDisziplin.set(dId, (l = []));
      l.push({ teamId, pp: zehntel(pp) });
    }
  }
  const platz = new Map<string, Map<string, number>>();
  for (const [dId, liste] of jeDisziplin) {
    liste.sort((a, b) => b.pp - a.pp);
    let rang = 0;
    liste.forEach((x, i) => {
      if (i === 0 || x.pp !== liste[i - 1]!.pp) rang = i + 1;
      let m = platz.get(x.teamId);
      if (!m) platz.set(x.teamId, (m = new Map()));
      m.set(dId, rang);
    });
  }
  return platz;
}

/**
 * PP je Team: die Summe der Teamzeilen der Spieler. Die gibt es in jeder Saison, auch wo die Aufteilung je Disziplin fehlt
 * (Saisons vor dem 31.12. mit Wechsel innerhalb der Liga) und dort der letzte Klub alles bekäme.
 */
function ppGesamtAusSpielerzeilen(schnappschuss: SeasonSnapshotRecord): Map<string, number> {
  const jeTeam = new Map<string, number>();
  const buche = (teamId: string, pp: number) => jeTeam.set(teamId, (jeTeam.get(teamId) ?? 0) + pp);
  for (const zeile of getSnapshotPlayerPerformances(schnappschuss)) {
    if (zeile.teamBreakdown?.length) {
      for (const t of zeile.teamBreakdown) if (t.teamId) buche(t.teamId, t.totalPoints ?? 0);
    } else if (zeile.teamId) {
      buche(zeile.teamId, zeile.totalContribution ?? 0);
    }
  }
  return jeTeam;
}

const summePp = (m: ReadonlyMap<string, number> | undefined) => zehntel([...(m?.values() ?? [])].reduce((s, x) => s + x, 0));

function abgeschlossene(nr: number, schnappschuss: SeasonSnapshotRecord): Map<string, BlTeamSaison> {
  const pp = ppAusSpielerzeilen(schnappschuss);
  const platz = platzJeDisziplin(pp);
  const gesamt = ppGesamtAusSpielerzeilen(schnappschuss);
  const aus = new Map<string, BlTeamSaison>();
  for (const s of schnappschuss.finalStandings ?? []) {
    const bilanzJeDisziplin = schnappschuss.teamDisziplinBilanz?.[s.teamId];
    let bilanz: BlBilanz | null = null;
    if (bilanzJeDisziplin) {
      bilanz = [0, 0, 0, 0];
      for (const b of Object.values(bilanzJeDisziplin)) for (let i = 0; i < 4; i += 1) bilanz[i] += b[i] ?? 0;
    }
    aus.set(s.teamId, {
      nr,
      laufend: false,
      liga: ligaVon(s.leagueTier),
      rang: s.rank,
      punkte: s.points ?? 0,
      bilanz,
      pp: zehntel(gesamt.get(s.teamId) ?? 0),
      ppDisz: pp.get(s.teamId) ?? new Map(),
      platzDisz: platz.get(s.teamId) ?? new Map(),
      meister: s.rank === 1,
      aufstieg: false,
      abstieg: false,
    });
  }
  return aus;
}

function laufende(gameState: GameState, nr: number): Map<string, BlTeamSaison> {
  const seasonId = gameState.season.id;
  const pp = new Map<string, Map<string, number>>();
  for (const e of buildSeasonPointsLedger(gameState).pointEntries) {
    if (e.seasonId !== seasonId || !Number.isFinite(e.points)) continue;
    let d = pp.get(e.teamId);
    if (!d) pp.set(e.teamId, (d = new Map()));
    d.set(e.disciplineId, (d.get(e.disciplineId) ?? 0) + e.points);
  }
  const bilanz = new Map<string, BlBilanz>();
  // Nur die gebuchten Ergebnisse dieser Saison, wie die Punktetabelle.
  const gebucht = new Set(
    (gameState.seasonState.matchdayResults ?? []).filter((r) => r.seasonId === seasonId && r.status === "preview_applied").map((r) => r.id),
  );
  for (const zeile of gameState.seasonState.disciplineResults ?? []) {
    if (!gebucht.has(zeile.matchdayResultId)) continue;
    const art = bilanzArtDerZeile(zeile);
    if (!art) continue;
    let b = bilanz.get(zeile.teamId);
    if (!b) bilanz.set(zeile.teamId, (b = [0, 0, 0, 0]));
    b[art === "3P" ? 0 : art === "2P" ? 1 : art === "U" ? 2 : 3] += 1;
  }

  const stand = gameState.teams.map((t) => ({
    teamId: t.teamId,
    liga: ligaVon(getLeagueOf(gameState, t.teamId)),
    punkte: gameState.seasonState.standings?.[t.teamId]?.points ?? 0,
    gesamtRang: gameState.seasonState.standings?.[t.teamId]?.rank ?? Number.MAX_SAFE_INTEGER,
  }));
  const aus = new Map<string, BlTeamSaison>();
  for (const liga of [null, 1, 2] as const) {
    const felder = stand.filter((s) => s.liga === liga).sort((a, b) => b.punkte - a.punkte || a.gesamtRang - b.gesamtRang);
    felder.forEach((s, i) => {
      aus.set(s.teamId, {
        nr,
        laufend: true,
        liga,
        rang: i + 1,
        punkte: s.punkte,
        bilanz: bilanz.get(s.teamId) ?? null,
        pp: summePp(pp.get(s.teamId)),
        ppDisz: pp.get(s.teamId) ?? new Map(),
        platzDisz: new Map(),
        meister: false,
        aufstieg: false,
        abstieg: false,
      });
    });
  }
  return aus;
}

export function baueTeamBestenliste(gameState: GameState): BlTeamModell {
  const saisons = sammleSaisons(gameState);
  const jeSaison = saisons.liste.map((kopf) => (kopf.schnappschuss ? abgeschlossene(kopf.nr, kopf.schnappschuss) : laufende(gameState, kopf.nr)));

  const teams: BlTeam[] = gameState.teams.map((t) => {
    const liste = jeSaison.map((s) => s.get(t.teamId)).filter((x): x is BlTeamSaison => Boolean(x));
    const ligaHeute = ligaVon(getLeagueOf(gameState, t.teamId));
    // Auf- und Abstieg: Liga der Folgesaison, nach der letzten abgeschlossenen die heutige.
    liste.forEach((s, i) => {
      if (s.laufend || s.liga == null) return;
      const danach = liste[i + 1]?.liga ?? (saisons.aktuelleNr > s.nr ? ligaHeute : null);
      if (danach == null) return;
      s.aufstieg = s.liga === 2 && danach === 1;
      s.abstieg = s.liga === 1 && danach === 2;
    });
    const logo = getTeamLogoModel(t, { variant: "thumb" });
    return { teamId: t.teamId, name: t.name, kuerzel: t.shortCode, logoSrc: logo.src, initials: logo.initials, ligaHeute, saisons: liste };
  });

  return { saisons, teams, zweiLigen: teams.some((t) => t.ligaHeute === 2) };
}

/**
 * Die Summen über die Saisons EINER Liga (`liga`) bzw. über alle. Titel, Auf-/Abstiege, Punkte und bestes Jahr gehören zur Liga-Auswahl;
 * PP und Medaillen zählen immer beide Ligen (dafür `liga: null`).
 */
export function summiereTeam(team: BlTeam, liga: BlLiga | null, anteilLaufend: number): BlTeamSumme {
  const s = team.saisons.filter((x) => liga == null || x.liga === liga);
  const plaetze = leereTeamPlaetze();
  // Medaillen und PP: alle Saisons, beide Ligen.
  for (const x of team.saisons) for (const platz of x.platzDisz.values()) zaehleTeamPlatz(plaetze, platz);
  const mitBilanz = s.filter((x) => x.bilanz);
  const bilanz = mitBilanz.length
    ? mitBilanz.reduce<BlBilanz>((a, x) => [a[0] + x.bilanz![0], a[1] + x.bilanz![1], a[2] + x.bilanz![2], a[3] + x.bilanz![3]], [0, 0, 0, 0])
    : null;
  const punkte = zehntel(s.reduce((a, x) => a + x.punkte, 0));
  const anteile = s.reduce((a, x) => a + (x.laufend ? anteilLaufend : 1), 0);
  const beste = s.reduce<BlPlatz | null>((b, x) => {
    if (x.laufend || x.rang == null) return b;
    return !b || x.rang < b.rang || (x.rang === b.rang && x.punkte > b.punkte) ? { nr: x.nr, rang: x.rang, punkte: x.punkte } : b;
  }, null);
  return {
    saisons: s.length,
    punkte,
    schnitt: anteile > 0 ? punkte / anteile : null,
    bilanz,
    titel: s.filter((x) => x.meister).length,
    aufstiege: s.filter((x) => x.aufstieg).length,
    abstiege: s.filter((x) => x.abstieg).length,
    beste,
    pp: zehntel(team.saisons.reduce((a, x) => a + x.pp, 0)),
    plaetze,
    medaillenPunkte: teamMedaillenPunkte(plaetze),
  };
}

