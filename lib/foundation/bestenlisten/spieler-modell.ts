/**
 * BESTENLISTE, SPIELER: je Spieler und Leben eine Zeile, mit den Zahlen jeder Saison und den Summen.
 *
 * KEINE NEUE WERTUNG: abgeschlossene Saisons aus den Schnappschüssen (`playerPerformances`, `awardsVergabe`), die laufende aus dem
 * Punkte-Ledger (gebuchte PP, gezeigt = gebucht). Was eine alte Saison nicht gespeichert hat, ist `null`, nie 0.
 * Ein Leben (Wiedergeburt, `playerLifecycle`) ist ein eigener Eintrag.
 */
import { ehemaligerVon, mitEhemaligen } from "@/lib/alter/ehemalige";
import type { GameState, SeasonSnapshotPlayerPerformanceRecord, SeasonSnapshotRecord } from "@/lib/data/olyDataTypes";
import { awardDef } from "@/lib/awards/awards-katalog";
import { getPlayerPortraitInitials, getPlayerPortraitMediaModel } from "@/lib/data/mediaAssets";
import { buildSeasonPointsLedger } from "@/lib/foundation/season-points-ledger";
import { getSnapshotPlayerPerformances } from "@/lib/foundation/snapshot-player-performance";
import {
  addierePlaetze,
  awardGewonnen,
  awardPunkte,
  spielerMedaillenPunkte,
  unbekanntePlaetze,
  leerePlaetze,
  zaehleSpielerPlatz,
  type SpielerPlaetze,
} from "@/lib/foundation/medaillen-punkte";
import { BL_ACHSE_VON_KATEGORIE, sammleSaisons, type BlAchse, type BlSaisons } from "@/lib/foundation/bestenlisten/saisons";

const KLASSE_ACHSE: Record<string, BlAchse> = {
  Berserker: "pow", Warlord: "pow", Tank: "pow",
  Sprinter: "spe", Rogue: "spe", Charger: "spe",
  Mage: "men", Overseer: "men", Templar: "men",
  Bard: "soc", Hero: "soc", Badass: "soc", Tactician: "soc",
};

export type BlStatus = "aktiv" | "ausland" | "vereinslos" | "beendet";

/** Zahlen eines Spielers in einer Disziplin (einer Saison oder über alle). */
export type BlZelle = { e: number; pp: number; plaetze: SpielerPlaetze; mp: number };

export type BlAward = { awardId: string; name: string; nr: number; punkte: number };

export type BlSpielerSaison = {
  nr: number;
  laufend: boolean;
  /** Teams in dieser Saison, das mit den meisten Einsätzen vorn. */
  teams: Array<{ teamId: string; e: number; pp: number }>;
  teamId: string | null;
  e: number;
  pp: number;
  /** Ergebnis je Disziplin. */
  disz: Map<string, BlZelle>;
  plaetze: SpielerPlaetze;
  /** Medaillenpunkte der Saison. */
  mp: number;
  awards: BlAward[];
  /** Spieltage als Bester beider Ligen; `null`, wenn die Saison das nicht gespeichert hat. */
  sds: number | null;
  meister: boolean;
};

export type BlSpieler = {
  key: string;
  playerId: string;
  leben: number;
  /** Zahl der Leben dieses Spielers insgesamt (für das Schild). */
  lebenGesamt: number;
  name: string;
  klasse: string;
  volk: string;
  achse: BlAchse | null;
  portraitSrc: string | null;
  initials: string;
  status: BlStatus;
  /** Heutiges bzw. letztes Team. */
  teamId: string | null;
  saisons: BlSpielerSaison[];
  von: number;
  bis: number;
  e: number;
  pp: number;
  schnitt: number;
  plaetze: SpielerPlaetze;
  mp: number;
  awardPunkte: number;
  /** Medaillen- plus Award-Punkte. */
  punkte: number;
  awards: BlAward[];
  /** `null`, wenn keine Saison den Wert kennt. */
  sds: number | null;
  meisterschalen: Array<{ nr: number; teamId: string }>;
  beste: { nr: number; pp: number } | null;
  disz: Map<string, BlZelle>;
};

export type BlDisziplin = { id: string; name: string; achse: BlAchse; spielerJeTeam: number | null };

export type BlSpielerModell = {
  saisons: BlSaisons;
  spieler: BlSpieler[];
  disziplinen: BlDisziplin[];
};

const zehntel = (x: number) => Math.round(x * 10) / 10;

export function bestenlisteDisziplinen(gameState: GameState): BlDisziplin[] {
  const reihenfolge = ["pow", "spe", "men", "soc"];
  return [...gameState.disciplines]
    .map((d, i) => ({ d, i, achse: BL_ACHSE_VON_KATEGORIE[d.category] ?? ("soc" as BlAchse) }))
    .sort((a, b) => reihenfolge.indexOf(a.achse) - reihenfolge.indexOf(b.achse) || (a.d.displayOrder ?? a.i) - (b.d.displayOrder ?? b.i))
    .map(({ d, achse }) => ({ id: d.id, name: d.name, achse, spielerJeTeam: d.playerCount ?? null }));
}

/** Welches Leben gehört zu dieser Saison? Ohne Eintrag das erste. */
function lebenIn(gameState: GameState): { je: (playerId: string, nr: number) => number; gesamt: (playerId: string) => number } {
  const jeSpieler = new Map((gameState.playerLifecycle ?? []).map((r) => [r.playerId, r] as const));
  return {
    je: (playerId, nr) => {
      const r = jeSpieler.get(playerId);
      if (!r) return 1;
      const frueher = (r.fruehere ?? []).find((f) => nr <= f.saison);
      return frueher ? frueher.leben : r.leben;
    },
    gesamt: (playerId) => jeSpieler.get(playerId)?.leben ?? 1,
  };
}

const leereZelle = (): BlZelle => ({ e: 0, pp: 0, plaetze: unbekanntePlaetze(), mp: 0 });

function addiereZelle(ziel: BlZelle, q: BlZelle): void {
  ziel.e += q.e;
  ziel.pp += q.pp;
  ziel.plaetze = addierePlaetze(ziel.plaetze, q.plaetze);
  ziel.mp += q.mp;
}

/** Platz-Zähler einer Saisonzeile: die feinen Zähler gibt es erst, seit `top50` mitgeschrieben wird. */
function plaetzeAusLaufbahn(laufbahn: Record<string, number> | undefined): SpielerPlaetze {
  if (!laufbahn) return unbekanntePlaetze();
  const fein = laufbahn.top50 != null;
  return {
    gold: laufbahn.siege ?? 0,
    silber: fein ? (laufbahn.silber ?? 0) : null,
    bronze: fein ? (laufbahn.bronze ?? 0) : null,
    top10: fein ? (laufbahn.top10 ?? 0) : null,
    top25: fein ? (laufbahn.top25 ?? 0) : null,
    top50: fein ? (laufbahn.top50 ?? 0) : null,
  };
}

type Roh = { saison: BlSpielerSaison; name: string };

function saisonAusZeile(nr: number, zeile: SeasonSnapshotPlayerPerformanceRecord): Roh {
  const disz = new Map<string, BlZelle>();
  let e = 0;
  let pp = 0;
  for (const d of zeile.disciplineBreakdown ?? []) {
    const plaetze = plaetzeAusLaufbahn(d.laufbahn as Record<string, number> | undefined);
    const zelle: BlZelle = { e: d.appearances, pp: d.totalContribution ?? 0, plaetze, mp: spielerMedaillenPunkte(plaetze) };
    disz.set(d.disciplineId, zelle);
    e += zelle.e;
    pp += zelle.pp;
  }
  const jeTeam = (zeile.teamBreakdown ?? [])
    .filter((t): t is typeof t & { teamId: string } => Boolean(t.teamId))
    .map((t) => ({ teamId: t.teamId, e: t.appearances, pp: t.totalPoints ?? 0 }))
    .sort((a, b) => b.e - a.e || b.pp - a.pp);
  if (jeTeam.length === 0 && zeile.teamId) jeTeam.push({ teamId: zeile.teamId, e: zeile.appearances, pp: zeile.totalContribution ?? 0 });
  // Ohne Aufschlüsselung je Disziplin zählen Einsätze der Zeile selbst.
  if (disz.size === 0) e = zeile.appearances;
  // Die Saisonsumme ist die gebuchte Zahl der Zeile: die Summe der gerundeten Disziplinen kann um 0,1 abweichen.
  pp = zeile.totalContribution ?? pp;
  const plaetze = [...disz.values()].reduce((s, z) => addierePlaetze(s, z.plaetze), unbekanntePlaetze());
  return {
    name: zeile.playerName,
    saison: {
      nr,
      laufend: false,
      teams: jeTeam,
      teamId: zeile.teamId ?? jeTeam.at(0)?.teamId ?? null,
      e,
      pp,
      disz,
      plaetze,
      mp: [...disz.values()].reduce((s, z) => s + z.mp, 0),
      awards: [],
      sds: null,
      meister: false,
    },
  };
}

function abgeschlossene(nr: number, schnappschuss: SeasonSnapshotRecord): Map<string, Roh> {
  const jeSpieler = new Map<string, Roh>();
  for (const zeile of getSnapshotPlayerPerformances(schnappschuss)) {
    if (!zeile.appearances) continue;
    jeSpieler.set(zeile.playerId, saisonAusZeile(nr, zeile));
  }
  const vergabe = schnappschuss.awardsVergabe;
  if (vergabe) {
    for (const [playerId, roh] of jeSpieler) roh.saison.sds = vergabe.tage?.[playerId]?.tag ?? 0;
    for (const a of vergabe.spieler ?? []) {
      if (!awardGewonnen(a.awardId, a.stufe)) continue;
      const roh = jeSpieler.get(a.playerId);
      roh?.saison.awards.push({ awardId: a.awardId, name: awardDef(a.awardId)?.label ?? a.awardId, nr, punkte: awardPunkte(a.awardId, a.stufe) });
    }
  }
  const meister = new Set((schnappschuss.finalStandings ?? []).filter((t) => t.isGold).map((t) => t.teamId));
  for (const roh of jeSpieler.values()) roh.saison.meister = roh.saison.teamId != null && meister.has(roh.saison.teamId);
  return jeSpieler;
}

function laufende(gameState: GameState, nr: number): Map<string, Roh> {
  const jeSpieler = new Map<string, Roh>();
  const spielerById = new Map(gameState.players.map((p) => [p.id, p] as const));
  const jeTag = new Map<string, Map<string, number>>();
  for (const e of buildSeasonPointsLedger(gameState).pointEntries) {
    if (e.seasonId !== gameState.season.id || !Number.isFinite(e.points)) continue;
    let roh = jeSpieler.get(e.playerId);
    if (!roh) {
      roh = {
        name: spielerById.get(e.playerId)?.name ?? e.playerId,
        saison: { nr, laufend: true, teams: [], teamId: e.teamId, e: 0, pp: 0, disz: new Map(), plaetze: leerePlaetze(), mp: 0, awards: [], sds: 0, meister: false },
      };
      jeSpieler.set(e.playerId, roh);
    }
    const s = roh.saison;
    s.e += 1;
    s.pp += e.points;
    s.teamId = e.teamId;
    let team = s.teams.find((t) => t.teamId === e.teamId);
    if (!team) s.teams.push((team = { teamId: e.teamId, e: 0, pp: 0 }));
    team.e += 1;
    team.pp += e.points;
    let zelle = s.disz.get(e.disciplineId);
    if (!zelle) s.disz.set(e.disciplineId, (zelle = { e: 0, pp: 0, plaetze: leerePlaetze(), mp: 0 }));
    zelle.e += 1;
    zelle.pp += e.points;
    zaehleSpielerPlatz(zelle.plaetze, e.rankInDiscipline);
    zaehleSpielerPlatz(s.plaetze, e.rankInDiscipline);
    if (e.matchdayId) {
      let tag = jeTag.get(e.matchdayId);
      if (!tag) jeTag.set(e.matchdayId, (tag = new Map()));
      tag.set(e.playerId, (tag.get(e.playerId) ?? 0) + e.points);
    }
  }
  for (const roh of jeSpieler.values()) {
    for (const z of roh.saison.disz.values()) z.mp = spielerMedaillenPunkte(z.plaetze);
    roh.saison.mp = [...roh.saison.disz.values()].reduce((sum, z) => sum + z.mp, 0);
    roh.saison.teams.sort((a, b) => b.e - a.e || b.pp - a.pp);
  }
  // Spieler des Spieltags wie in der Award-Vergabe: höchste Tagessumme beider Ligen (Gleichstand teilt).
  for (const tag of jeTag.values()) {
    const spitze = Math.max(0, ...[...tag.values()].map((w) => Math.round(w * 100)));
    if (spitze <= 0) continue;
    for (const [playerId, w] of tag) if (Math.round(w * 100) === spitze) jeSpieler.get(playerId)!.saison.sds! += 1;
  }
  return jeSpieler;
}

export function baueSpielerBestenliste(gameState: GameState): BlSpielerModell {
  gameState = mitEhemaligen(gameState);
  const saisons = sammleSaisons(gameState);
  const leben = lebenIn(gameState);
  const zeilen = new Map<string, { playerId: string; leben: number; name: string; saisons: BlSpielerSaison[] }>();

  for (const kopf of saisons.liste) {
    const jeSpieler = kopf.schnappschuss ? abgeschlossene(kopf.nr, kopf.schnappschuss) : laufende(gameState, kopf.nr);
    for (const [playerId, roh] of jeSpieler) {
      const l = leben.je(playerId, kopf.nr);
      const key = `${playerId}:${l}`;
      let z = zeilen.get(key);
      if (!z) zeilen.set(key, (z = { playerId, leben: l, name: roh.name, saisons: [] }));
      z.name = roh.name;
      z.saisons.push(roh.saison);
    }
  }

  const spielerById = new Map(gameState.players.map((p) => [p.id, p] as const));
  const kaderTeam = new Map(gameState.rosters.map((r) => [r.playerId, r.teamId] as const));
  const imAusland = new Set((gameState.schattenWelt?.teams ?? []).flatMap((t) => t.spieler.map((s) => s.p)));

  const spieler: BlSpieler[] = [];
  for (const [key, z] of zeilen) {
    const p = spielerById.get(z.playerId);
    const gesamtLeben = leben.gesamt(z.playerId);
    const letzte = z.saisons[z.saisons.length - 1]!;
    const status: BlStatus = z.leben < gesamtLeben || ehemaligerVon(gameState, z.playerId) ? "beendet" : kaderTeam.has(z.playerId) ? "aktiv" : imAusland.has(z.playerId) ? "ausland" : "vereinslos";

    const disz = new Map<string, BlZelle>();
    for (const s of z.saisons) {
      for (const [id, zelle] of s.disz) {
        let ziel = disz.get(id);
        if (!ziel) disz.set(id, (ziel = leereZelle()));
        addiereZelle(ziel, zelle);
      }
    }
    for (const zelle of disz.values()) {
      zelle.pp = zehntel(zelle.pp);
      zelle.mp = zehntel(zelle.mp);
    }

    const e = z.saisons.reduce((s, x) => s + x.e, 0);
    const pp = zehntel(z.saisons.reduce((s, x) => s + x.pp, 0));
    const mp = zehntel(z.saisons.reduce((s, x) => s + x.mp, 0));
    const awards = z.saisons.flatMap((x) => x.awards);
    const ap = awards.reduce((s, a) => s + a.punkte, 0);
    const bekannteSds = z.saisons.filter((x) => x.sds != null);
    const beste = z.saisons.filter((x) => !x.laufend).reduce<{ nr: number; pp: number } | null>((b, x) => (!b || x.pp > b.pp ? { nr: x.nr, pp: x.pp } : b), null)
      ?? { nr: letzte.nr, pp: letzte.pp };
    const klasse = p?.className ?? "";

    spieler.push({
      key,
      playerId: z.playerId,
      leben: z.leben,
      lebenGesamt: gesamtLeben,
      name: z.name,
      klasse,
      volk: p?.race ?? "",
      achse: KLASSE_ACHSE[klasse] ?? null,
      portraitSrc: p ? getPlayerPortraitMediaModel(p).thumbSrc : null,
      initials: getPlayerPortraitInitials(z.name),
      status,
      teamId: (status === "aktiv" ? kaderTeam.get(z.playerId) : null) ?? letzte.teamId,
      saisons: z.saisons,
      von: z.saisons[0]!.nr,
      bis: letzte.nr,
      e,
      pp,
      schnitt: e > 0 ? pp / e : 0,
      plaetze: z.saisons.reduce((s, x) => addierePlaetze(s, x.plaetze), unbekanntePlaetze()),
      mp,
      awardPunkte: ap,
      punkte: zehntel(mp + ap),
      awards,
      sds: bekannteSds.length ? bekannteSds.reduce((s, x) => s + x.sds!, 0) : null,
      meisterschalen: z.saisons.filter((x) => x.meister && x.teamId).map((x) => ({ nr: x.nr, teamId: x.teamId! })),
      beste,
      disz,
    });
  }

  return { saisons, spieler, disziplinen: bestenlisteDisziplinen(gameState) };
}
