/**
 * DERBY (26.12., Spur Menschen M4). Chris: Derby wirkt auf Moral und Fans, fuer alle Klubs gleich, ohne Extrapunkte.
 *
 * EINE Quelle fuer "wer ist mein Rivale" (Zuschauer, Planung, Marketing, Moral, Stimmung): `derbyMatrix` aus dem
 * Rivalitaeten-Ledger. EINE Quelle fuer den Ausgang: die Tagespunkte beider Klubs, wie die Spieltagswertung sie zeigt.
 * Moral und Stimmung wirken nur in Spielen mit dem Teil "derby" der Regel `menschenRegel`.
 */
import type { DerbyEintrag, GameState } from "@/lib/data/olyDataTypes";
import { aktuelleSaisonId, aktuellerSpieltag } from "@/lib/ereignisse/buch";
import { menschenTeilAktiv } from "@/lib/resolve/menschen-regel";
import { buildTeamRivalryLedger } from "@/lib/rivalries/team-rivalries";

/** Ab dieser Intensitaet ist eine Paarung ein Derby (Zuschauer, Fest vor dem Derby, Moral und Stimmung). */
export const DERBY_AB_INTENSITAET = 2;
/** Moral des Kaders nach Sieg bzw. Niederlage (Vorschlag aus dem Bauplan, ungemessen). */
export const DERBY_MORAL_PUNKTE = 2;
/** Nach so vielen Spieltagen ist der Derby-Nachhall verblasst (linear). */
export const DERBY_MORAL_DAUER = 4;
/** So viel staerker zaehlt der Ergebnis-Anteil der Fan-Stimmung. */
export const DERBY_STIMMUNG_FAKTOR = 1.5;

const DERBY_MEMO = new WeakMap<object, Map<string, number>>();
export function derbyMatrix(gameState: GameState): Map<string, number> {
  const gemerkt = DERBY_MEMO.get(gameState.teams);
  if (gemerkt) return gemerkt;
  const aus = new Map<string, number>();
  DERBY_MEMO.set(gameState.teams, aus);
  for (const e of buildTeamRivalryLedger(gameState)) {
    aus.set(`${e.teamAId}|${e.teamBId}`, e.intensity);
    aus.set(`${e.teamBId}|${e.teamAId}`, e.intensity);
  }
  return aus;
}

/** Derby-Intensitaet zweier Teams, dieselbe Erkennung wie beim Heimspiel (auch fuer das Fest vor dem Derby, Marketing-Aktionen). */
export function derbyIntensitaetZwischen(gameState: GameState, teamId: string, gegnerId: string): number {
  return derbyMatrix(gameState).get(`${teamId}|${gegnerId}`) ?? 0;
}

/** Alle Teams, gegen die ein Derby zaehlt, die schaerfsten zuerst. */
export function derbyGegner(gameState: GameState, teamId: string): string[] {
  return gameState.teams
    .map((t) => ({ teamId: t.teamId, name: t.name, intensitaet: derbyIntensitaetZwischen(gameState, teamId, t.teamId) }))
    .filter((t) => t.teamId !== teamId && t.intensitaet >= DERBY_AB_INTENSITAET)
    .sort((a, b) => b.intensitaet - a.intensitaet || a.name.localeCompare(b.name, "de"))
    .map((t) => t.teamId);
}

/** Der Derby-Gegner aus dem Spielplan dieses Spieltags, sonst `null` (Ankuendigung vor dem Spiel und Buchung lesen dieselbe Funktion). */
export function derbyGegnerAm(gameState: GameState, teamId: string, matchdayId: string): string | null {
  const paarung = (gameState.seasonState.schedule ?? []).find(
    (f) => f.matchdayId === matchdayId && (f.homeTeamId === teamId || f.awayTeamId === teamId),
  );
  if (!paarung) return null;
  const gegnerId = paarung.homeTeamId === teamId ? paarung.awayTeamId : paarung.homeTeamId;
  if (!gegnerId || gegnerId === teamId || derbyIntensitaetZwischen(gameState, teamId, gegnerId) < DERBY_AB_INTENSITAET) return null;
  return gegnerId;
}

/** Hover am Derby-Schild: was auf dem Spiel steht. */
export const DERBY_ANSAGE = `Derby. Sieg: Kader +${DERBY_MORAL_PUNKTE} Moral, Niederlage: −${DERBY_MORAL_PUNKTE}.`;

export type DerbyErgebnis = { rivaleTeamId: string; ausgang: DerbyEintrag["ausgang"] };

/** Das gewertete Derby eines Teams an diesem Spieltag; `null` ohne Rivalen als Gegner oder ohne Wertung. */
export function derbyAm(gameState: GameState, teamId: string, matchdayId: string): DerbyErgebnis | null {
  const rivaleTeamId = derbyGegnerAm(gameState, teamId, matchdayId);
  if (!rivaleTeamId) return null;
  const saison = aktuelleSaisonId(gameState);
  const wertungen = new Set(
    (gameState.seasonState.matchdayResults ?? [])
      .filter((r) => r.seasonId === saison && r.matchdayId === matchdayId && r.status === "preview_applied")
      .map((r) => r.id),
  );
  let eigene: number | null = null;
  let fremde: number | null = null;
  for (const z of gameState.seasonState.disciplineResults ?? []) {
    if (!wertungen.has(z.matchdayResultId)) continue;
    if (z.teamId === teamId) eigene = (eigene ?? 0) + (z.teamPoints ?? 0);
    else if (z.teamId === rivaleTeamId) fremde = (fremde ?? 0) + (z.teamPoints ?? 0);
  }
  if (eigene == null || fremde == null) return null;
  return { rivaleTeamId, ausgang: eigene > fremde ? "sieg" : eigene < fremde ? "niederlage" : "remis" };
}

/**
 * Faktor auf den Ergebnis-Anteil der Fan-Stimmung (`stimmungNachSpieltag`). 1 ohne Regel, ohne Derby, beim Remis und wenn die
 * eigenen Tagespunkte in die andere Richtung zeigen als das Derby (Vierergruppen): ein verlorenes Derby hebt nie mehr.
 */
export function derbyStimmungFaktor(gameState: GameState, teamId: string, matchdayId: string, deltaPunkte: number | null): number {
  if (deltaPunkte == null || !menschenTeilAktiv(gameState, "derby", matchdayId)) return 1;
  const ausgang = derbyAm(gameState, teamId, matchdayId)?.ausgang;
  if ((ausgang === "sieg" && deltaPunkte > 2) || (ausgang === "niederlage" && deltaPunkte < 2)) return DERBY_STIMMUNG_FAKTOR;
  return 1;
}

/** Aktueller Moral-Nachhall der Derbys eines Teams in dieser Saison (linear verblassend). */
export function derbyMoralPunkte(gameState: GameState, teamId: string): number {
  const buch = gameState.seasonState.derbyBuch;
  if (!buch?.length || !menschenTeilAktiv(gameState, "derby")) return 0;
  const saison = aktuelleSaisonId(gameState);
  const heute = aktuellerSpieltag(gameState);
  let summe = 0;
  for (const e of buch) {
    if (e.teamId !== teamId || e.seasonId !== saison) continue;
    // Gebucht am Ende seines Spieltags, voll wirksam am naechsten (Index ab 0, Spieltage ab 1).
    const alter = Math.max(0, heute - ((gameState.season?.matchdayIds?.indexOf(e.matchdayId) ?? -1) + 2));
    if (alter < DERBY_MORAL_DAUER) summe += e.moral * (1 - alter / DERBY_MORAL_DAUER);
  }
  return Math.round(summe * 10) / 10;
}
