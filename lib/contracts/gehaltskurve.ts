/**
 * GEHALTSKURVE (Scheibe L1, 19.12., Stempel `gehaltskurve`, Doku `docs/regeln/gehaltskurve.md`).
 *
 * EINE Rechenstelle: der Statusfaktor auf die Gehaltsforderung eines NEUEN Vertrags (Kauf, Draft, Verlaengerung).
 * Heute kostet ein Ersatzspieler etwa 33 % seines Marktwerts im Jahr, ein Star nur etwa 26 %. Mit der Kurve steigt das
 * Verhaeltnis Gehalt / Marktwert mit der Staerke (Football-Manager-Vorbild). Bestehende Vertraege behalten ihr Gehalt:
 * nur wer ein Gehalt NEU aushandelt, fragt diese Funktion.
 *
 * Rechnung:
 *  1. Perzentil des Spielers nach Marktwert in der ganzen Spielerliste (stabil, auch im Draft ohne Vertraege).
 *  2. Statusfaktor f(p), stetig (lineare Stuetzstellen in der Mitte der Stufen, keine Spruenge):
 *     unterste 25 % 0,92, Mitte 1,00, 75 bis 90 % 1,08, 90 bis 98 % 1,18, oberste 2 % 1,30.
 *  3. Normierung n = Summe(Gehalt) / Summe(Gehalt x f), damit die Gesamtsumme der Gehaelter gleich bleibt. Gerechnet ueber die
 *     Spieler UNTER VERTRAG, sobald die Kader gefuellt sind (mindestens 10 je Team); davor (Draft, leere Kader) ueber die ganze Liste.
 *  Faktor = f(p) x n. Er steht AUSSERHALB der Klammer 0,5 bis 1,45 der Forderung (wie die Laufzeit-Forderung).
 *
 * Alles hier ist rein; der Stempel (`gehaltskurveAktivFuer`) entscheidet nur in `gehaltskurveFaktorFuer`.
 */
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { resolvePlayerEconomyContract } from "@/lib/foundation/player-economy-contract";
import { gehaltskurveAktivFuer } from "@/lib/resolve/gehaltskurve";

/** Stuetzstellen (Perzentil 0 bis 1, Faktor) in der Mitte jeder Stufe; dazwischen linear, ausserhalb konstant. */
export const GEHALTSKURVE_STUETZEN: ReadonlyArray<readonly [number, number]> = [
  [0.125, 0.92],
  [0.5, 1.0],
  [0.825, 1.08],
  [0.94, 1.18],
  [0.99, 1.3],
];

/** Statusfaktor f(p) vor der Normierung, stetig. */
export function gehaltskurveStatusFaktor(perzentil: number): number {
  const p = Number.isFinite(perzentil) ? Math.min(1, Math.max(0, perzentil)) : 0.5;
  const erste = GEHALTSKURVE_STUETZEN[0]!;
  if (p <= erste[0]) return erste[1];
  for (let i = 1; i < GEHALTSKURVE_STUETZEN.length; i++) {
    const [p1, f1] = GEHALTSKURVE_STUETZEN[i]!;
    if (p <= p1) {
      const [p0, f0] = GEHALTSKURVE_STUETZEN[i - 1]!;
      return f0 + ((f1 - f0) * (p - p0)) / (p1 - p0);
    }
  }
  return GEHALTSKURVE_STUETZEN[GEHALTSKURVE_STUETZEN.length - 1]![1];
}

export type GehaltskurveTabelle = {
  /** Marktwerte aufsteigend sortiert. */
  marktwerte: number[];
  /** Normierung n: Summe(Gehalt) / Summe(Gehalt x f). */
  norm: number;
};

/** Perzentil (0 bis 1) eines Marktwerts in der sortierten Liste; Gleichstaende zaehlen halb. */
export function gehaltskurvePerzentil(marktwerteAufsteigend: number[], marktwert: number): number {
  const n = marktwerteAufsteigend.length;
  if (n === 0 || !Number.isFinite(marktwert)) return 0.5;
  let lo = 0;
  let hi = n;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (marktwerteAufsteigend[mid]! < marktwert) lo = mid + 1;
    else hi = mid;
  }
  const kleiner = lo;
  hi = n;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (marktwerteAufsteigend[mid]! <= marktwert) lo = mid + 1;
    else hi = mid;
  }
  const gleich = lo - kleiner;
  return (kleiner + gleich / 2) / n;
}

/** Baut die Tabelle aus (Marktwert, Gehalt)-Paaren. Ohne brauchbare Paare: Normierung 1. */
export function baueGehaltskurveTabelle(spieler: ReadonlyArray<{ marktwert: number; gehalt: number }>): GehaltskurveTabelle {
  const gueltig = spieler.filter((s) => Number.isFinite(s.marktwert) && s.marktwert > 0);
  const marktwerte = gueltig.map((s) => s.marktwert).sort((a, b) => a - b);
  let summeAlt = 0;
  let summeNeu = 0;
  for (const s of gueltig) {
    if (!Number.isFinite(s.gehalt) || s.gehalt <= 0) continue;
    summeAlt += s.gehalt;
    summeNeu += s.gehalt * gehaltskurveStatusFaktor(gehaltskurvePerzentil(marktwerte, s.marktwert));
  }
  return { marktwerte, norm: summeNeu > 0 ? summeAlt / summeNeu : 1 };
}

/** Faktor (Statusfaktor x Normierung) fuer einen Marktwert; 1 ohne Marktwert. */
export function gehaltskurveFaktorAusTabelle(tabelle: GehaltskurveTabelle, marktwert: number | null | undefined): number {
  if (marktwert == null || !Number.isFinite(marktwert) || marktwert <= 0 || tabelle.marktwerte.length === 0) return 1;
  return gehaltskurveStatusFaktor(gehaltskurvePerzentil(tabelle.marktwerte, marktwert)) * tabelle.norm;
}

// Je Spielerliste gemerkt (die Liste wird bei Aenderungen neu angelegt, also zaehlt die Identitaet): Marktwert, Gehalt, Perzentil-Faktor je Spieler.
type PoolEintrag = { marktwert: number; gehalt: number };
type PoolTabelle = { tabelle: GehaltskurveTabelle; jeId: Map<string, PoolEintrag> };
const poolCache = new WeakMap<Player[], PoolTabelle>();
// Normierung ueber die Kader, je Kaderliste gemerkt.
const kaderNormCache = new WeakMap<object, number>();

function poolFuer(spieler: Player[]): PoolTabelle {
  const gemerkt = poolCache.get(spieler);
  if (gemerkt) return gemerkt;
  const jeId = new Map<string, PoolEintrag>();
  for (const player of spieler) {
    const wirtschaft = resolvePlayerEconomyContract({ player });
    jeId.set(player.id, { marktwert: wirtschaft.marketValue ?? Number.NaN, gehalt: wirtschaft.salary ?? Number.NaN });
  }
  const tabelle = baueGehaltskurveTabelle([...jeId.values()]);
  const neu = { tabelle, jeId };
  poolCache.set(spieler, neu);
  return neu;
}

/** Die Tabelle (Perzentile und Normierung ueber die ganze Liste) fuer die Spielerliste eines Spielstands. */
export function gehaltskurveTabelleFuer(spieler: Player[]): GehaltskurveTabelle {
  return poolFuer(spieler).tabelle;
}

/** Mindestbesetzung je Team, ab der die Normierung ueber die Spieler unter Vertrag gerechnet wird. */
export const GEHALTSKURVE_KADER_MINDEST_JE_TEAM = 10;

/** Normierung n ueber die Spieler unter Vertrag (nur mit gefuellten Kadern), sonst die der ganzen Liste. */
function normFuer(gameState: Pick<GameState, "players" | "rosters" | "teams">, pool: PoolTabelle): number {
  const rosters = gameState.rosters;
  const teams = gameState.teams?.length ?? 0;
  if (!Array.isArray(rosters) || teams === 0 || rosters.length < GEHALTSKURVE_KADER_MINDEST_JE_TEAM * teams) return pool.tabelle.norm;
  const gemerkt = kaderNormCache.get(rosters);
  if (gemerkt != null) return gemerkt;
  let summeAlt = 0;
  let summeNeu = 0;
  for (const eintrag of rosters) {
    const p = pool.jeId.get(eintrag.playerId);
    if (!p || !Number.isFinite(p.marktwert) || p.marktwert <= 0 || !Number.isFinite(p.gehalt) || p.gehalt <= 0) continue;
    summeAlt += p.gehalt;
    summeNeu += p.gehalt * gehaltskurveStatusFaktor(gehaltskurvePerzentil(pool.tabelle.marktwerte, p.marktwert));
  }
  const norm = summeNeu > 0 ? summeAlt / summeNeu : pool.tabelle.norm;
  kaderNormCache.set(rosters, norm);
  return norm;
}

/**
 * DER FAKTOR FUER EINEN NEUEN VERTRAG. 1, solange der Stempel `gehaltskurve` alt ist (Standard) oder die Notbremse greift.
 * Gezeigt = gebucht: Vorschau, KI-Kauf, Draft und Verlaengerung rufen alle diese eine Funktion.
 */
export function gehaltskurveFaktorFuer(
  gameState: Pick<GameState, "players" | "seasonState" | "season"> & Partial<Pick<GameState, "rosters" | "teams">> | null | undefined,
  player: Player | null | undefined,
): number {
  if (!gameState || !player || !gehaltskurveAktivFuer(gameState)) return 1;
  const liste = gameState.players;
  if (!Array.isArray(liste) || liste.length === 0) return 1;
  const pool = poolFuer(liste);
  const marktwert = pool.jeId.get(player.id)?.marktwert ?? resolvePlayerEconomyContract({ player }).marketValue;
  if (marktwert == null || !Number.isFinite(marktwert) || marktwert <= 0) return 1;
  const norm = normFuer(gameState as Pick<GameState, "players" | "rosters" | "teams">, pool);
  return gehaltskurveStatusFaktor(gehaltskurvePerzentil(pool.tabelle.marktwerte, marktwert)) * norm;
}
