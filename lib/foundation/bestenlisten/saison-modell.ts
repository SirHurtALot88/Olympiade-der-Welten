/**
 * BESTENLISTE, LAUFENDE SAISON (Liga-Leaders): je Spieler und je Team die Zahlen aus dem Punkte-Ledger, je Spieltag aufgeschlüsselt.
 * KEINE NEUE WERTUNG (gezeigt = gebucht). Die Medaillen der Teams sind der Stand von heute („wenn heute Schluss wäre“).
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { buildSeasonPointsLedger } from "@/lib/foundation/season-points-ledger";
import { leereTeamPlaetze, teamMedaillenPunkte, zaehleTeamPlatz, type TeamPlaetze } from "@/lib/foundation/medaillen-punkte";
import { bestenlisteDisziplinen, type BlDisziplin, type BlSpieler, type BlSpielerModell } from "@/lib/foundation/bestenlisten/spieler-modell";
import type { BlTeam, BlTeamModell, BlTeamSaison } from "@/lib/foundation/bestenlisten/team-modell";
import { BL_ACHSEN, type BlAchse } from "@/lib/foundation/bestenlisten/saisons";

export type BlEinsatz = { spieltag: number; disziplinId: string; pp: number; platz: number; tagBester: boolean };

export type BlSaisonSpieler = {
  spieler: BlSpieler;
  einsaetze: BlEinsatz[];
  /** Disziplinen je Bereich. */
  achsen: Record<BlAchse, number>;
  /** Rang nach PP heute und Veränderung gegenüber dem Stand vor dem letzten Spieltag (positiv = aufgestiegen, `null` = neu). */
  rang: number;
  rangVorher: number | null;
  /** PP der letzten drei Spieltage. */
  form: number;
  /** Stand am Saisonende, wenn es so weitergeht. */
  hochrechnung: number;
};

export type BlSaisonSpielerModell = {
  zeilen: BlSaisonSpieler[];
  /** Spieltage mit gebuchtem Ergebnis (1-basiert), aufsteigend. */
  spieltage: number[];
  spieltageGesamt: number;
  /** Disziplinen je Spieltag, aus den gebuchten Einsätzen. */
  disziplinenJeSpieltag: Map<number, string[]>;
  disziplinen: BlDisziplin[];
};

const zehntel = (x: number) => Math.round(x * 10) / 10;

export function baueSaisonSpieler(gameState: GameState, modell: BlSpielerModell): BlSaisonSpielerModell {
  const nr = modell.saisons.aktuelleNr;
  const seasonId = gameState.season.id;
  const matchdayIds = gameState.season.matchdayIds ?? [];
  const spieltagVon = new Map(matchdayIds.map((id, i) => [id, i + 1] as const));
  const disziplinen = bestenlisteDisziplinen(gameState);
  const achseVon = new Map(disziplinen.map((d) => [d.id, d.achse] as const));

  const einsaetzeJe = new Map<string, BlEinsatz[]>();
  const disziplinenJeSpieltag = new Map<number, string[]>();
  const tagSumme = new Map<number, Map<string, number>>();
  for (const e of buildSeasonPointsLedger(gameState).pointEntries) {
    if (e.seasonId !== seasonId || !Number.isFinite(e.points) || !e.matchdayId) continue;
    const spieltag = spieltagVon.get(e.matchdayId);
    if (!spieltag) continue;
    const liste = disziplinenJeSpieltag.get(spieltag) ?? [];
    if (!liste.includes(e.disciplineId)) liste.push(e.disciplineId);
    disziplinenJeSpieltag.set(spieltag, liste);
    let l = einsaetzeJe.get(e.playerId);
    if (!l) einsaetzeJe.set(e.playerId, (l = []));
    l.push({ spieltag, disziplinId: e.disciplineId, pp: e.points, platz: e.rankInDiscipline, tagBester: false });
    let tag = tagSumme.get(spieltag);
    if (!tag) tagSumme.set(spieltag, (tag = new Map()));
    tag.set(e.playerId, (tag.get(e.playerId) ?? 0) + e.points);
  }
  const spieltage = [...disziplinenJeSpieltag.keys()].sort((a, b) => a - b);
  for (const [spieltag, tag] of tagSumme) {
    const spitze = Math.max(0, ...[...tag.values()].map((w) => Math.round(w * 100)));
    for (const [playerId, w] of tag) {
      if (spitze > 0 && Math.round(w * 100) === spitze) for (const x of einsaetzeJe.get(playerId) ?? []) if (x.spieltag === spieltag) x.tagBester = true;
    }
  }

  const letzter = spieltage[spieltage.length - 1] ?? 0;
  const letzteDrei = new Set(spieltage.slice(-3));
  const zeilen: BlSaisonSpieler[] = [];
  const vorher: Array<{ key: string; pp: number }> = [];
  for (const spieler of modell.spieler) {
    // Auch nach dem Saisonabschluss (dann liegt dieselbe Saison schon als Schnappschuss vor) zeigt die Ansicht sie weiter.
    const s = spieler.saisons.find((x) => x.nr === nr);
    if (!s) continue;
    const einsaetze = (einsaetzeJe.get(spieler.playerId) ?? []).sort((a, b) => a.spieltag - b.spieltag);
    const achsen: Record<BlAchse, number> = { pow: 0, spe: 0, men: 0, soc: 0 };
    let form = 0;
    let ohneLetzten = 0;
    for (const e of einsaetze) {
      achsen[achseVon.get(e.disziplinId) ?? "soc"] += e.pp;
      if (letzteDrei.has(e.spieltag)) form += e.pp;
      if (e.spieltag !== letzter) ohneLetzten += e.pp;
    }
    for (const a of BL_ACHSEN) achsen[a] = zehntel(achsen[a]);
    if (einsaetze.some((e) => e.spieltag !== letzter)) vorher.push({ key: spieler.key, pp: ohneLetzten });
    // Restliche Spieltage mit dem bisherigen Schnitt und der bisherigen Einsatzquote.
    const hochrechnung = spieltage.length
      ? s.pp + (s.e > 0 ? s.pp / s.e : 0) * Math.max(0, modell.saisons.spieltageJeSaison - spieltage.length) * (s.e / spieltage.length)
      : s.pp;
    zeilen.push({ spieler, einsaetze, achsen, rang: 0, rangVorher: null, form: zehntel(form), hochrechnung: zehntel(hochrechnung) });
  }
  const saisonPp = (z: BlSaisonSpieler) => z.spieler.saisons.find((x) => x.nr === nr)!.pp;
  zeilen.sort((a, b) => saisonPp(b) - saisonPp(a) || a.spieler.name.localeCompare(b.spieler.name, "de"));
  zeilen.forEach((z, i) => (z.rang = i + 1));
  vorher.sort((a, b) => b.pp - a.pp);
  const rangVorher = new Map(vorher.map((v, i) => [v.key, i + 1] as const));
  for (const z of zeilen) z.rangVorher = rangVorher.get(z.spieler.key) ?? null;

  return { zeilen, spieltage, spieltageGesamt: matchdayIds.length || 20, disziplinenJeSpieltag, disziplinen };
}

export type BlSaisonTeam = {
  team: BlTeam;
  saison: BlTeamSaison;
  achsen: Record<BlAchse, number>;
  plaetze: TeamPlaetze;
  medaillenPunkte: number;
  /** PP der letzten drei Spieltage. */
  form: number;
};

/** Die laufende Saison je Team; Medaillen = Platz je Disziplin (PP) über alle Teams, Stand heute. */
export function baueSaisonTeams(gameState: GameState, modell: BlTeamModell): BlSaisonTeam[] {
  const achseVon = new Map(bestenlisteDisziplinen(gameState).map((d) => [d.id, d.achse] as const));
  const spieltagVon = new Map((gameState.season.matchdayIds ?? []).map((id, i) => [id, i + 1] as const));
  const eintraege = buildSeasonPointsLedger(gameState).pointEntries.filter((e) => e.seasonId === gameState.season.id && e.matchdayId && spieltagVon.has(e.matchdayId) && Number.isFinite(e.points));
  const letzteDrei = new Set([...new Set(eintraege.map((e) => spieltagVon.get(e.matchdayId!)!))].sort((a, b) => a - b).slice(-3));
  const form = new Map<string, number>();
  for (const e of eintraege) if (letzteDrei.has(spieltagVon.get(e.matchdayId!)!)) form.set(e.teamId, (form.get(e.teamId) ?? 0) + e.points);
  const zeilen: BlSaisonTeam[] = [];
  for (const team of modell.teams) {
    const saison = team.saisons.find((x) => x.nr === modell.saisons.aktuelleNr);
    if (!saison) continue;
    const achsen: Record<BlAchse, number> = { pow: 0, spe: 0, men: 0, soc: 0 };
    for (const [dId, pp] of saison.ppDisz) achsen[achseVon.get(dId) ?? "soc"] += pp;
    for (const a of BL_ACHSEN) achsen[a] = zehntel(achsen[a]);
    zeilen.push({ team, saison, achsen, plaetze: leereTeamPlaetze(), medaillenPunkte: 0, form: zehntel(form.get(team.teamId) ?? 0) });
  }
  const dIds = new Set(zeilen.flatMap((z) => [...z.saison.ppDisz.keys()]));
  for (const dId of dIds) {
    const feld = zeilen
      .map((z) => ({ z, pp: zehntel(z.saison.ppDisz.get(dId) ?? 0) }))
      .filter((x) => x.pp > 0)
      .sort((a, b) => b.pp - a.pp);
    let rang = 0;
    feld.forEach((x, i) => {
      if (i === 0 || x.pp !== feld[i - 1]!.pp) rang = i + 1;
      zaehleTeamPlatz(x.z.plaetze, rang);
    });
  }
  for (const z of zeilen) z.medaillenPunkte = teamMedaillenPunkte(z.plaetze);
  return zeilen;
}
