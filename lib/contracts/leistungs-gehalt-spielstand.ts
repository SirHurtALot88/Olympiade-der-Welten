/**
 * PERSOENLICHE FORDERUNG am Saisonende (Stempel `leistungsGehaltRegel`): Leistung, Bedeutung, Alternativen und Einsaetze je Spieler festhalten und den
 * Ausgleich rechnen. Laeuft vor den neuen Vertraegen der Auslandswelt (`season-end-progression-batch.ts`), einmal je Saison. Ein Durchgang ueber alle Kader,
 * die Alternativen aus sortierten Listen: keine Weltsuche je Spieler.
 */
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { alterVonSpieler } from "@/lib/alter/lebenslauf";
import { gehaltskurveFaktorOhneLeistungFuer } from "@/lib/contracts/gehaltskurve";
import { hatKlaresPotenzial } from "@/lib/contracts/laufzeit-plan-spielstand";
import { LEISTUNGS_GEHALT, lageAus, type LeistungsGehaltBuch, type LeistungsGehaltEintrag } from "@/lib/contracts/leistungs-gehalt";
import { resolvePlayerEconomyContract } from "@/lib/foundation/player-economy-contract";
import { buildSeasonPointsLedger } from "@/lib/foundation/season-points-ledger";
import { leistungsGehaltAktivFuer } from "@/lib/resolve/leistungs-gehalt";
import { wertungDieserSaison } from "@/lib/schatten/schatten-wertung-spielstand";
import { SCHATTEN_STAMM } from "@/lib/schatten/schatten-spielstand";

/** Bis zu diesem Alter waechst ein Spieler noch deutlich. */
export const TALENT_BIS_ALTER = 27;
/** So viele Spieler eines Kaders treten in einer Disziplin an (fuer den Abstand zum Ersatz). */
const PLAETZE = 4;
/** So weit ueber sein bisher hoechstes Gehalt geht ein Klub fuer einen Spieler, der ihn verbessert. */
const ZAHLT_BIS = 1.25;
/** So viele seiner staerksten Luecken zaehlen. */
const LUECKEN = 5;

/** Aufstrebend: klares Potenzial ueber der heutigen Staerke (dieselbe Messung wie die Laufzeit der KI) und noch im Wachstum. */
export function istAufstrebendesTalent(gameState: GameState, player: Player): boolean {
  return (alterVonSpieler(gameState, player.id) ?? TALENT_BIS_ALTER) <= TALENT_BIS_ALTER && hatKlaresPotenzial(gameState, player);
}

type Klub = { id: string; gruppe: number; ids: string[]; hoechstGehalt: number };

/** Anteil der Werte unter `x` (0..1) in einer sortierten Liste. */
function perzentil(sortiert: readonly number[], x: number): number {
  let lo = 0;
  let hi = sortiert.length;
  while (lo < hi) {
    const m = (lo + hi) >> 1;
    if (sortiert[m]! < x) lo = m + 1;
    else hi = m;
  }
  return sortiert.length ? lo / sortiert.length : 0.5;
}

const teil = (x: number, g: { min: number; max: number }) => Math.round(Math.min(g.max, Math.max(g.min, x)) * 100);

/** Unsere Klubs (Gruppe 0) und die Auslandsklubs (je Kontinent eine Gruppe). */
function klubsVon(gameState: GameState): Klub[] {
  const unsere = new Map<string, Klub>();
  for (const r of gameState.rosters) {
    let k = unsere.get(r.teamId);
    if (!k) unsere.set(r.teamId, (k = { id: r.teamId, gruppe: 0, ids: [], hoechstGehalt: 0 }));
    k.ids.push(r.playerId);
    k.hoechstGehalt = Math.max(k.hoechstGehalt, r.salary ?? 0);
  }
  const kontinentVon = new Map(SCHATTEN_STAMM.map((s) => [s.id, s.kontinent] as const));
  const kontinente = [...new Set(kontinentVon.values())].sort();
  const fremde = (gameState.schattenWelt?.teams ?? []).map((t) => ({
    id: t.id,
    gruppe: 1 + Math.max(0, kontinente.indexOf(kontinentVon.get(t.id)!)),
    ids: t.spieler.map((v) => v.p),
    hoechstGehalt: t.spieler.reduce((m, v) => Math.max(m, v.g), 0),
  }));
  return [...unsere.values(), ...fremde];
}

/** Leistung je Wertung (Punkte) und unsere Einsaetze. */
function saisonLeistung(gameState: GameState): { punkte: Array<Map<string, number>>; einsaetze: Map<string, number> } {
  const unsere = new Map<string, number>();
  const einsaetze = new Map<string, number>();
  for (const e of buildSeasonPointsLedger(gameState, gameState.season.id).pointEntries) {
    unsere.set(e.playerId, (unsere.get(e.playerId) ?? 0) + (e.points ?? 0));
    einsaetze.set(e.playerId, (einsaetze.get(e.playerId) ?? 0) + 1);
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
  return { punkte: [unsere, ...[...jeKontinent.keys()].sort().map((k) => jeKontinent.get(k)!)], einsaetze };
}

/** Die persoenlichen Punkte aller Spieler unter Vertrag, noch ohne Ausgleich. */
export function lageEintraege(gameState: GameState): Record<string, LeistungsGehaltEintrag> {
  const spieler = new Map(gameState.players.map((p) => [p.id, p] as const));
  const klubs = klubsVon(gameState);
  const { punkte, einsaetze } = saisonLeistung(gameState);
  const mw = new Map(gameState.players.map((p) => [p.id, resolvePlayerEconomyContract({ player: p }).marketValue ?? 0] as const));

  // LEISTUNG: Rang nach Punkten gegen Rang nach Marktwert, je Wertung.
  const leistung = new Map<string, number>();
  for (const wertung of punkte) {
    const pp = [...wertung.values()].sort((a, b) => a - b);
    const werte = [...wertung.keys()].map((id) => mw.get(id) ?? 0).sort((a, b) => a - b);
    const l = LEISTUNGS_GEHALT.leistung;
    for (const [id, p] of wertung) {
      const rangPunkte = perzentil(pp, p);
      leistung.set(id, (rangPunkte - perzentil(werte, mw.get(id) ?? 0)) * l.je + Math.max(0, rangPunkte - l.spitzeAb) * l.spitzeJe);
    }
  }

  // BEDEUTUNG: wie weit er in seinen staerksten Disziplinen vor dem ersten Ersatzmann seines Klubs liegt.
  const disziplinen = gameState.disciplines.map((d) => d.id);
  const luecke = new Map<string, number>();
  // ALTERNATIVEN: je Disziplin die Werte, die ein Klub ueberbieten muesste (sein schwaechster Stammplatz), mit seinem hoechsten Gehalt.
  const schwellen = disziplinen.map(() => [] as Array<{ wert: number; gehalt: number; klub: string }>);
  for (const klub of klubs) {
    const kader = klub.ids.map((id) => spieler.get(id)).filter((p): p is Player => Boolean(p));
    const gaps = new Map<string, number[]>();
    disziplinen.forEach((d, i) => {
      const reihe = kader.map((p) => [p.id, p.disciplineRatings?.[d] ?? 0] as const).sort((a, b) => b[1] - a[1]);
      const ersatz = reihe[PLAETZE]?.[1] ?? 0;
      for (const [id, wert] of reihe.slice(0, PLAETZE)) {
        const l = gaps.get(id) ?? [];
        l.push(Math.max(0, wert - ersatz));
        gaps.set(id, l);
      }
      schwellen[i]!.push({ wert: reihe[Math.min(PLAETZE, reihe.length) - 1]?.[1] ?? 0, gehalt: klub.hoechstGehalt, klub: klub.id });
    });
    for (const p of kader) {
      const l = (gaps.get(p.id) ?? []).sort((a, b) => b - a).slice(0, LUECKEN);
      luecke.set(p.id, l.reduce((s, x) => s + x, 0) / LUECKEN);
    }
  }
  const luecken = [...luecke.values()].sort((a, b) => a - b);

  // Klubs, die ihn in seiner staerksten Disziplin brauchen UND bezahlen koennten (ein Klub streckt sich fuer einen Besseren).
  const reichweite = new Map<string, number>();
  const sortiert = schwellen.map((s) => s.sort((a, b) => a.wert - b.wert));
  const klubVon = new Map(klubs.flatMap((k) => k.ids.map((id) => [id, k] as const)));
  for (const id of luecke.keys()) {
    const p = spieler.get(id)!;
    let beste = 0;
    let wert = -1;
    disziplinen.forEach((d, i) => {
      const w = p.disciplineRatings?.[d] ?? 0;
      if (w > wert) [wert, beste] = [w, i];
    });
    const gehalt = resolvePlayerEconomyContract({ player: p }).expectedSalary ?? 0;
    const eigener = klubVon.get(id);
    let n = 0;
    for (const s of sortiert[beste] ?? []) {
      if (s.wert >= wert) break;
      if (s.gehalt * ZAHLT_BIS >= gehalt && s.klub !== eigener?.id) n += 1;
    }
    reichweite.set(id, n);
  }
  // Verglichen wird nur innerhalb der Preisklasse (Fuenftel nach Marktwert): bei teuren Spielern sind es naturgemaess wenige.
  const mwAlle = [...luecke.keys()].map((id) => mw.get(id) ?? 0).sort((a, b) => a - b);
  const klasseVon = (id: string) => Math.min(4, Math.floor(perzentil(mwAlle, mw.get(id) ?? 0) * 5));
  const jeKlasse = [0, 1, 2, 3, 4].map(() => [] as number[]);
  for (const [id, n] of reichweite) jeKlasse[klasseVon(id)]!.push(n);
  for (const l of jeKlasse) l.sort((a, b) => a - b);
  const alternativenVon = (id: string) => {
    const a = LEISTUNGS_GEHALT.alternativen;
    const n = reichweite.get(id) ?? 0;
    if (n === 0) return a.keiner;
    return n < a.genug ? n * a.jeKlub : a.grund + a.jeRang * perzentil(jeKlasse[klasseVon(id)]!, n);
  };

  // EINSAETZE (nur unsere Ligen, dort sind sie gebucht): gemessen am ueblichen Stammspieler.
  const gespielt = [...einsaetze.values()].sort((a, b) => a - b);
  const stamm = gespielt[Math.floor(gespielt.length * 0.75)] ?? 0;

  const je: Record<string, LeistungsGehaltEintrag> = {};
  for (const klub of klubs) {
    for (const id of klub.ids) {
      const p = spieler.get(id);
      if (!p) continue;
      const kaum = klub.gruppe === 0 && stamm > 0 && (einsaetze.get(id) ?? 0) < LEISTUNGS_GEHALT.kaumGespielt.quote * stamm;
      je[id] = [
        klub.id,
        teil(leistung.get(id) ?? 0, LEISTUNGS_GEHALT.leistung),
        teil((perzentil(luecken, luecke.get(id) ?? 0) - 0.5) * LEISTUNGS_GEHALT.bedeutung.je, LEISTUNGS_GEHALT.bedeutung),
        teil(alternativenVon(id), LEISTUNGS_GEHALT.alternativen),
        kaum ? Math.round(LEISTUNGS_GEHALT.kaumGespielt.abschlag * 100) : 0,
        istAufstrebendesTalent(gameState, p) ? 1 : 0,
      ];
    }
  }
  return je;
}

/** Die eine Korrektur fuer alle: die mit der normalen Forderung gewogene Summe bleibt gleich. */
export function lageAusgleich(gameState: GameState, je: Record<string, LeistungsGehaltEintrag>): number {
  const spieler = new Map(gameState.players.map((p) => [p.id, p] as const));
  let vorher = 0;
  let nachher = 0;
  for (const [id, eintrag] of Object.entries(je)) {
    const p = spieler.get(id);
    if (!p) continue;
    const forderung = (resolvePlayerEconomyContract({ player: p }).expectedSalary ?? 0) * gehaltskurveFaktorOhneLeistungFuer(gameState, p);
    vorher += forderung;
    // Die Restlaufzeit zaehlt hier wie "laeuft noch": der Zuschlag am Vertragsende ist ein echter Aufschlag.
    nachher += forderung * lageAus(eintrag, 1, eintrag[0], 2).faktor;
  }
  return nachher > 0 ? Math.round((vorher / nachher) * 10000) / 10000 : 1;
}

/** SAISONENDE: neues Buch fuer die Forderungen ab jetzt. Ohne Regel oder ohne Punkte dieselbe Referenz. Eine Stoerung haelt den Abschluss nie auf. */
export function aktualisiereLeistungsGehalt(gameState: GameState): GameState {
  if (!leistungsGehaltAktivFuer(gameState) || !gameState.season?.id) return gameState;
  if (gameState.seasonState.leistungsGehalt?.saison === gameState.season.id) return gameState;
  try {
    if (buildSeasonPointsLedger(gameState, gameState.season.id).pointEntries.length === 0) return gameState;
    const je = lageEintraege(gameState);
    const buch: LeistungsGehaltBuch = { saison: gameState.season.id, ausgleich: lageAusgleich(gameState, je), je };
    return { ...gameState, seasonState: { ...gameState.seasonState, leistungsGehalt: buch } };
  } catch (error) {
    console.warn("[leistungs-gehalt] Nachziehen am Saisonende uebersprungen:", error);
    return gameState;
  }
}
