/**
 * TEAM-SEITE, Depth Chart, Tabelle „Tragende Spieler“ (Chris 18.12.): Einsätze und PP je Spieler der laufenden Saison.
 * Gezeigt = gebucht: alles kommt aus dem Punkte-Ledger (`buildSeasonPointsLedger`), derselben Quelle wie der Spielerprofil-Reiter
 * „Leistung“; hier wird nichts neu gerechnet. Ein Einsatz ist ein gebuchter Eintrag (ein Spieler in einer Disziplin an einem Spieltag).
 * Die Stufenfarbe folgt der Liga-Regel 10/20/40/20/10 (`stufen-farbe.ts`) gegen alle Spieler der Liga mit mindestens einem Einsatz;
 * wer noch keinen Einsatz hat, bekommt keine Farbe (kein Rot für „noch nicht gespielt“).
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { buildSeasonPointsLedger } from "@/lib/foundation/season-points-ledger";
import { stufenFarbe, stufenSchwellenAusPool, type StufenFarbe } from "@/lib/foundation/stufen-farbe";
import { achseDerDisziplin, type TeamAchse } from "@/lib/foundation/team-seite-modell";
import { getLeagueOf, getLeagueTeamIds, isLeagueSplitActive } from "@/lib/season/league-split";

export type PpJeDisziplin = { disziplinId: string; name: string; achse: TeamAchse; pp: number; einsaetze: number };

export type SpielerPpEinsaetze = {
  playerId: string;
  pp: number;
  einsaetze: number;
  /** PP je Achse (POW/SPE/MEN/SOC), Summe = `pp`. */
  achsen: Record<TeamAchse, number>;
  /** Je Disziplin mit Einsatz, absteigend nach PP. */
  jeDisziplin: PpJeDisziplin[];
  ppFarbe: StufenFarbe | null;
  einsatzFarbe: StufenFarbe | null;
};

const runde1 = (x: number) => Math.round(x * 10) / 10;

export function baueTeamPpEinsaetze(gameState: GameState, teamId: string): Map<string, SpielerPpEinsaetze> {
  const ledger = buildSeasonPointsLedger(gameState);
  const disziplinVon = new Map(gameState.disciplines.map((d) => [d.id, d] as const));

  // Alle Einträge je Spieler zusammenfassen (die ganze Liga, für die Vergleichsschwellen).
  const jeSpieler = new Map<string, { pp: number; einsaetze: number; achsen: Record<TeamAchse, number>; jeD: Map<string, PpJeDisziplin> }>();
  for (const e of ledger.pointEntries) {
    const d = disziplinVon.get(e.disciplineId);
    if (!d) continue;
    const achse = achseDerDisziplin(d);
    const z = jeSpieler.get(e.playerId) ?? { pp: 0, einsaetze: 0, achsen: { pow: 0, spe: 0, men: 0, soc: 0 }, jeD: new Map<string, PpJeDisziplin>() };
    z.pp += e.points;
    z.einsaetze += 1;
    z.achsen[achse] += e.points;
    const dd = z.jeD.get(e.disciplineId) ?? { disziplinId: e.disciplineId, name: d.name, achse, pp: 0, einsaetze: 0 };
    dd.pp += e.points;
    dd.einsaetze += 1;
    z.jeD.set(e.disciplineId, dd);
    jeSpieler.set(e.playerId, z);
  }

  // Vergleichsfeld: Spieler der eigenen Liga (ohne Ligatrennung alle) mit mindestens einem Einsatz.
  const tier = isLeagueSplitActive(gameState) ? getLeagueOf(gameState, teamId) : null;
  const erlaubt = tier ? new Set(getLeagueTeamIds(gameState, tier)) : null;
  const ligaSpieler = new Set(gameState.rosters.filter((r) => !erlaubt || erlaubt.has(r.teamId)).map((r) => r.playerId));
  const ppPool: number[] = [];
  const einPool: number[] = [];
  for (const [id, z] of jeSpieler) {
    if (!ligaSpieler.has(id) || z.einsaetze <= 0) continue;
    ppPool.push(z.pp);
    einPool.push(z.einsaetze);
  }
  const ppSchwellen = stufenSchwellenAusPool(ppPool);
  const einSchwellen = stufenSchwellenAusPool(einPool);

  const ergebnis = new Map<string, SpielerPpEinsaetze>();
  for (const r of gameState.rosters) {
    if (r.teamId !== teamId) continue;
    const z = jeSpieler.get(r.playerId);
    if (!z) {
      ergebnis.set(r.playerId, { playerId: r.playerId, pp: 0, einsaetze: 0, achsen: { pow: 0, spe: 0, men: 0, soc: 0 }, jeDisziplin: [], ppFarbe: null, einsatzFarbe: null });
      continue;
    }
    ergebnis.set(r.playerId, {
      playerId: r.playerId,
      pp: runde1(z.pp),
      einsaetze: z.einsaetze,
      achsen: { pow: runde1(z.achsen.pow), spe: runde1(z.achsen.spe), men: runde1(z.achsen.men), soc: runde1(z.achsen.soc) },
      jeDisziplin: [...z.jeD.values()].map((d) => ({ ...d, pp: runde1(d.pp) })).sort((a, b) => b.pp - a.pp || a.name.localeCompare(b.name, "de")),
      ppFarbe: z.einsaetze > 0 ? stufenFarbe(z.pp, ppSchwellen) : null,
      einsatzFarbe: z.einsaetze > 0 ? stufenFarbe(z.einsaetze, einSchwellen) : null,
    });
  }
  return ergebnis;
}
