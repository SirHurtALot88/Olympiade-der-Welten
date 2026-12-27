/**
 * WO VERLIERT DER KLUB PUNKTE, DIE ER HOLEN KÖNNTE? (27.12., Paket K2, Doku `docs/regeln/klub-plan.md`).
 *
 * Nicht „wo sind wir schwach“, sondern „wie viele Duelle der Restsaison kippen mit einem besseren Spieler, mal 3 oder 2 Punkte“: ein hoffnungsloser
 * Rang 20 zählt wenig, ein knapper Rang 12 viel. Gerechnet wird nur mit dem, was jeder Manager sieht: Disziplinränge der Liga, Spielplan, Ergebnisse.
 */
import type { GameState, KlubPlanSchwaeche } from "@/lib/data/olyDataTypes";
import { computeTeamDisciplineRankTable } from "@/lib/lineups/team-discipline-ranks";
import { siegPunkteFuer } from "@/lib/resolve/drei-punkte";
import { ligaZuordnungDerSaison } from "@/lib/season/liga-raenge";
import { getSpieltagsGegnerFuerTeam } from "@/lib/season/mini-dm-pod-schedule";
import { getSeasonDisciplineSchedule } from "@/lib/season/season-discipline-schedule";
import { isSeasonEndPhase } from "@/lib/season/season-transition-chain";

export const SCHWAECHEN = {
  /** Höchstens so viele Schwächen geht ein Klub an. */
  anzahl: 3,
  /** Siegchance nach Rangabstand (Messung 27.12. am Live-Spielstand: 0 bis 4 Ränge 59 %, 5 bis 9 83 %, ab 10 90 %). */
  siegchance: [
    [0, 0.5],
    [2, 0.59],
    [7, 0.83],
    [12, 0.9],
    [20, 0.92],
  ] as ReadonlyArray<readonly [number, number]>,
  /** So viele Ränge hebt ein besserer Spieler bei einem Platz; je mehr Plätze eine Disziplin hat, desto weniger. */
  rangSchubJeSlots: 16,
  rangSchubMin: 2,
  rangSchubMax: 8,
} as const;

/** Siegchance bei `abstand` = Rang des Gegners minus eigener Rang (positiv = wir sind besser). */
export function siegchance(abstand: number): number {
  const betrag = Math.abs(abstand);
  const punkte = SCHWAECHEN.siegchance;
  let p: number = punkte[punkte.length - 1]![1];
  for (let i = 1; i < punkte.length; i += 1) {
    const [x1, y1] = punkte[i]!;
    if (betrag > x1) continue;
    const [x0, y0] = punkte[i - 1]!;
    p = y0 + ((y1 - y0) * (betrag - x0)) / (x1 - x0);
    break;
  }
  return abstand >= 0 ? p : 1 - p;
}

export function rangSchub(slots: number): number {
  return Math.max(SCHWAECHEN.rangSchubMin, Math.min(SCHWAECHEN.rangSchubMax, Math.round(SCHWAECHEN.rangSchubJeSlots / Math.max(1, slots))));
}

export type SaisonDisziplin = { disciplineId: string; slots: number; matchdayIds: string[] };

export type LigaLage = {
  /** Liga je Team (`"alle"` ohne Liga-Teilung). */
  ligaVon: (teamId: string) => string;
  teamsDerLiga: (teamId: string) => string[];
  /** Die Disziplinen des Spielplans dieser Saison. */
  disziplinen: SaisonDisziplin[];
  /** Disziplinrang in der eigenen Liga (1 = bester). */
  rang: (teamId: string, disciplineId: string) => number;
  /** Schon gewertete Spieltage. */
  gewertet: ReadonlySet<string>;
};

/** Einmal je Rechenlauf gebaut und für alle Klubs benutzt. */
export function baueLigaLage(gameState: GameState): LigaLage {
  const ligen = ligaZuordnungDerSaison(gameState);
  const ligaVon = (teamId: string) => ligen?.[teamId] ?? "alle";
  const jeLiga = new Map<string, string[]>();
  for (const team of gameState.teams) {
    const liga = ligaVon(team.teamId);
    jeLiga.set(liga, [...(jeLiga.get(liga) ?? []), team.teamId]);
  }
  const teamsDerLiga = (teamId: string) => jeLiga.get(ligaVon(teamId)) ?? [];

  const jeDisziplin = new Map<string, SaisonDisziplin>();
  for (const eintrag of getSeasonDisciplineSchedule(gameState)) {
    for (const slot of [eintrag.discipline1, eintrag.discipline2]) {
      if (!slot) continue;
      const d = jeDisziplin.get(slot.disciplineId) ?? { disciplineId: slot.disciplineId, slots: slot.playerCount ?? 4, matchdayIds: [] };
      d.matchdayIds.push(eintrag.matchdayId);
      jeDisziplin.set(slot.disciplineId, d);
    }
  }
  const disziplinen = [...jeDisziplin.values()].sort((a, b) => a.disciplineId.localeCompare(b.disciplineId));
  const disciplineIds = disziplinen.map((d) => d.disciplineId);

  const spieler = new Map(gameState.players.map((p) => [p.id, p] as const));
  const raenge = new Map<string, number>();
  for (const teamIds of jeLiga.values()) {
    const imKader = new Set(teamIds);
    const zuweisungen = gameState.rosters.filter((r) => imKader.has(r.teamId)).map((r) => ({ teamId: r.teamId, playerId: r.playerId }));
    const werte = new Map<string, number>();
    for (const { playerId } of zuweisungen) {
      for (const d of disciplineIds) werte.set(`${playerId}::${d}`, spieler.get(playerId)?.disciplineRatings?.[d] ?? 0);
    }
    for (const zeile of computeTeamDisciplineRankTable({ teamIds, disciplineIds, rosterAssignments: zuweisungen, scoreByPlayerAndDiscipline: werte })) {
      raenge.set(`${zeile.teamId}::${zeile.disciplineId}`, zeile.rank ?? teamIds.length);
    }
  }

  const gewertet = new Set(
    (gameState.seasonState.matchdayResults ?? []).filter((r) => r.seasonId === gameState.season.id).map((r) => r.matchdayId),
  );
  return {
    ligaVon,
    teamsDerLiga,
    disziplinen,
    rang: (teamId, disciplineId) => raenge.get(`${teamId}::${disciplineId}`) ?? teamsDerLiga(teamId).length,
    gewertet,
  };
}

/**
 * Die Schwächen eines Klubs nach erreichbaren Punkten. Nach dem letzten Spieltag (Saisonende) zählt die nächste Saison: dann jede Disziplin so oft wie
 * im Spielplan, gegen den Schnitt aller Gegner der Liga.
 */
export function schwaechenFuer(gameState: GameState, teamId: string, lage: LigaLage): KlubPlanSchwaeche[] {
  const liga = lage.teamsDerLiga(teamId);
  if (liga.length < 2) return [];
  const gegnerAlle = liga.filter((id) => id !== teamId);
  const saisonende = isSeasonEndPhase(gameState.gamePhase ?? "season_active");
  const offeneSpieltage = saisonende ? [] : lage.disziplinen.flatMap((d) => d.matchdayIds).filter((id) => !lage.gewertet.has(id));
  const restsaison = offeneSpieltage.length > 0;
  const gegnerCache = new Map<string, ReturnType<typeof getSpieltagsGegnerFuerTeam>>();
  const gegnerAm = (matchdayId: string) => {
    let eintrag = gegnerCache.get(matchdayId);
    if (!eintrag) gegnerCache.set(matchdayId, (eintrag = getSpieltagsGegnerFuerTeam(gameState, teamId, matchdayId)));
    return eintrag;
  };

  const zeilen: KlubPlanSchwaeche[] = [];
  for (const d of lage.disziplinen) {
    const eigen = lage.rang(teamId, d.disciplineId);
    const besser = Math.max(1, eigen - rangSchub(d.slots));
    if (besser === eigen) continue;
    const spieltage = restsaison ? d.matchdayIds.filter((id) => !lage.gewertet.has(id)) : d.matchdayIds;
    let punkte = 0;
    let duelle = 0;
    for (const matchdayId of spieltage) {
      let gegner = restsaison ? gegnerAm(matchdayId).find((g) => g.disciplineId === d.disciplineId)?.gegnerTeamIds ?? [] : [];
      if (gegner.length === 0) gegner = gegnerAlle;
      const wert = siegPunkteFuer(gameState, matchdayId, d.slots);
      const gewinn =
        gegner.reduce((summe, id) => {
          const rang = lage.rang(id, d.disciplineId);
          return summe + (siegchance(rang - besser) - siegchance(rang - eigen));
        }, 0) / gegner.length;
      punkte += gewinn * wert;
      duelle += 1;
    }
    if (punkte > 0) zeilen.push({ disciplineId: d.disciplineId, punkte: Math.round(punkte * 100) / 100, duelle, rang: eigen });
  }
  // Nur Disziplinen, in denen er nicht schon vorne steht: wer führt, hat dort keine Schwäche.
  const vorne = Math.max(3, Math.round(liga.length * 0.25));
  return zeilen
    .filter((z) => z.rang > vorne)
    .sort((a, b) => b.punkte - a.punkte || b.rang - a.rang || a.disciplineId.localeCompare(b.disciplineId))
    .slice(0, SCHWAECHEN.anzahl);
}
