/**
 * LEISTUNGS-GEHALT am Saisonende (Stempel `leistungsGehaltRegel`): Rangliste nach Saisonpunkten festhalten und den Ausgleich `rest` rechnen.
 * Laeuft vor den neuen Vertraegen der Auslandswelt (`season-end-progression-batch.ts`), einmal je Saison.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { gehaltskurveFaktorOhneLeistungFuer } from "@/lib/contracts/gehaltskurve";
import { LEISTUNGS_GEHALT, leistungsZuschlaege, type LeistungsGehaltBuch } from "@/lib/contracts/leistungs-gehalt";
import { resolvePlayerEconomyContract } from "@/lib/foundation/player-economy-contract";
import { buildSeasonPointsLedger } from "@/lib/foundation/season-points-ledger";
import { leistungsGehaltAktivFuer } from "@/lib/resolve/leistungs-gehalt";
import { wertungDieserSaison } from "@/lib/schatten/schatten-wertung-spielstand";
import { SCHATTEN_STAMM } from "@/lib/schatten/schatten-spielstand";

type Gruppe = LeistungsGehaltBuch["gruppen"][number];

/** Rangliste einer Wertung: nur wer Punkte hat; Gleichstand nach Kennung, damit es stabil bleibt. */
export function leistungsGruppe(punkte: ReadonlyMap<string, number>): Gruppe | null {
  const rang = [...punkte].filter(([, pp]) => pp > 0).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
  if (rang.length === 0) return null;
  return { n: rang.length, ids: rang.slice(0, Math.ceil(rang.length * LEISTUNGS_GEHALT.ende)).map(([id]) => id) };
}

/** Saisonpunkte je Wertung: unsere Ligen zusammen, jeder Kontinent fuer sich. */
export function leistungsPunkte(gameState: GameState): Array<Map<string, number>> {
  const unsere = new Map<string, number>();
  for (const eintrag of buildSeasonPointsLedger(gameState, gameState.season.id).pointEntries) {
    unsere.set(eintrag.playerId, (unsere.get(eintrag.playerId) ?? 0) + (eintrag.points ?? 0));
  }
  const jeKontinent = new Map<string, Map<string, number>>();
  const wertung = wertungDieserSaison(gameState);
  if (wertung && gameState.schattenWelt) {
    const kontinentVon = new Map(SCHATTEN_STAMM.map((s) => [s.id, s.kontinent] as const));
    const wo = new Map<string, string>();
    for (const team of gameState.schattenWelt.teams) for (const v of team.spieler) wo.set(v.p, kontinentVon.get(team.id) ?? "");
    for (const [id, pp] of wertung.spieler) {
      const k = wo.get(id);
      if (!k) continue;
      if (!jeKontinent.has(k)) jeKontinent.set(k, new Map());
      jeKontinent.get(k)!.set(id, pp);
    }
  }
  return [unsere, ...[...jeKontinent.keys()].sort().map((k) => jeKontinent.get(k)!)];
}

/**
 * Der Ausgleich: was die Leistungstraeger mehr verlangen, verlangen die anderen weniger. Gewogen mit der normalen Forderung
 * (Grundforderung mal Gehaltskurve) aller Spieler unter Vertrag, bei uns und im Ausland.
 */
export function leistungsRest(gameState: GameState, buch: Omit<LeistungsGehaltBuch, "rest">): number {
  const zuschlaege = leistungsZuschlaege({ ...buch, rest: 1 });
  const spieler = new Map(gameState.players.map((p) => [p.id, p] as const));
  const unterVertrag = new Set<string>(gameState.rosters.map((r) => r.playerId));
  for (const team of gameState.schattenWelt?.teams ?? []) for (const v of team.spieler) unterVertrag.add(v.p);
  let mehr = 0;
  let uebrige = 0;
  for (const id of unterVertrag) {
    const p = spieler.get(id);
    if (!p) continue;
    const forderung = (resolvePlayerEconomyContract({ player: p }).expectedSalary ?? 0) * gehaltskurveFaktorOhneLeistungFuer(gameState, p);
    const z = zuschlaege.get(id);
    if (z) mehr += forderung * z;
    else uebrige += forderung;
  }
  return uebrige > 0 ? Math.round((1 - mehr / uebrige) * 10000) / 10000 : 1;
}

/** SAISONENDE: neues Buch fuer die Forderungen ab jetzt. Ohne Regel oder ohne Punkte dieselbe Referenz. Eine Stoerung haelt den Abschluss nie auf. */
export function aktualisiereLeistungsGehalt(gameState: GameState): GameState {
  if (!leistungsGehaltAktivFuer(gameState) || !gameState.season?.id) return gameState;
  if (gameState.seasonState.leistungsGehalt?.saison === gameState.season.id) return gameState;
  try {
    const gruppen = leistungsPunkte(gameState).map(leistungsGruppe).filter((g): g is Gruppe => g !== null);
    if (gruppen.length === 0) return gameState;
    const ohneRest = { saison: gameState.season.id, gruppen };
    return { ...gameState, seasonState: { ...gameState.seasonState, leistungsGehalt: { ...ohneRest, rest: leistungsRest(gameState, ohneRest) } } };
  } catch (error) {
    console.warn("[leistungs-gehalt] Nachziehen am Saisonende uebersprungen:", error);
    return gameState;
  }
}
