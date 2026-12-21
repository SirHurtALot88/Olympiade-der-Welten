/**
 * LIGAGELD: LESEN AUS DEM SPIELSTAND (20.12., Doku `docs/regeln/ligageld.md`). Die Rechnung steht in `ligageld-modell.ts` (rein); hier kommen nur Liga, Klubzahl,
 * Weltfaktor und der Stempel `ligageld` dazu. Jeder Rechenweg (Buchung je Spieltag, Saisonende, Planung, Anzeige) fragt diese Datei: gezeigt = gebucht.
 * Ohne Stempel `neu` (oder ohne Sponsor-Topf) ist alles 0 bzw. 1 und das Verhalten bit-identisch zu vorher.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { ligageldFuer, ligageldGilt } from "@/lib/resolve/ligageld";
import { einnahmenFaktorFuer, sponsorTopfAktiv } from "@/lib/resolve/sponsor-regel";
import { getLeagueLevel } from "@/lib/season/league-history";
import { getLeagueOf } from "@/lib/season/league-split";
import { parseSeasonNumber } from "@/lib/season/season-economy-factors";
import {
  LIGAGELD,
  LIGAGELD_WERTUNG_GEWICHTE,
  ligageldGesamt,
  ligageldGesamtPlatz,
  ligageldMitte,
  ligageldPreisgeld,
  ligageldSockel,
  ligageldWertungsRaenge,
  ligageldWertungsZahl,
  type LigageldLiga,
} from "@/lib/sponsors/ligageld-modell";

/** Gilt das Ligageld in dieser Saison (Stempel `neu` oder `wertung` und Sponsor-Topf)? */
export function ligageldAktiv(gameState: GameState): boolean {
  return sponsorTopfAktiv(gameState) && ligageldGilt(ligageldFuer(gameState));
}

/** Zahlt das Ligageld nach der Mehrjahreswertung je Spieltag (Stempel `wertung`, Bundesliga pur) statt als Preisgeld am Saisonende? */
export function ligageldWertungAktiv(gameState: GameState): boolean {
  return sponsorTopfAktiv(gameState) && ligageldFuer(gameState) === "wertung";
}

/** Der Anteil des alten Sponsor-Topfs, der als "eigener" Topf bleibt: 1 ohne Ligageld, sonst ein Drittel (Faktor des Topfs, wirkt auf alles, was am Faktor haengt). */
export function ligageldEigenAnteil(gameState: GameState): number {
  return ligageldAktiv(gameState) ? LIGAGELD.eigenAnteil : 1;
}

function ligaVon(gameState: GameState, teamId: string): LigageldLiga {
  return getLeagueOf(gameState, teamId) === "liga2" ? 2 : 1;
}

export type LigageldTeam = {
  liga: LigageldLiga;
  /** Klubs der eigenen Liga (Rangraum des Preisgelds). */
  ligaGroesse: number;
  /** Ligageld-Mitte je Klub und Saison (Weltfaktor und Geldkraft eingerechnet). */
  mitte: number;
  /** Sockel je Klub und Saison, je Spieltag zu 1/N gezahlt. */
  sockel: number;
};

/** Ligageld eines Teams (Liga, Mitte, Sockel); `null`, wenn das Ligageld nicht gilt. */
export function ligageldTeam(gameState: GameState, teamId: string): LigageldTeam | null {
  if (!ligageldAktiv(gameState)) return null;
  const liga = ligaVon(gameState, teamId);
  let n1 = 0;
  let n2 = 0;
  for (const t of gameState.teams) (ligaVon(gameState, t.teamId) === 2 ? (n2 += 1) : (n1 += 1));
  const mitte = ligageldMitte({ liga, n1, n2, faktor: einnahmenFaktorFuer(gameState) });
  return { liga, ligaGroesse: liga === 2 ? n2 : n1, mitte, sockel: ligageldSockel(mitte) };
}

/** Der Sockel des Teams fuer die ganze Saison (C), 0 ohne Ligageld. */
export function ligageldSockelJahr(gameState: GameState, teamId: string): number {
  return ligageldTeam(gameState, teamId)?.sockel ?? 0;
}

/** Das Preisgeld des Teams bei `platz` (Platz in der eigenen Liga; `null` = Ligamitte), 0 ohne Ligageld. */
export function ligageldPreisgeldFuer(gameState: GameState, teamId: string, platz: number | null): number {
  const t = ligageldTeam(gameState, teamId);
  if (!t) return 0;
  return ligageldPreisgeld(t.mitte, platz ?? (t.ligaGroesse + 1) / 2, t.ligaGroesse);
}

// ── Mehrjahreswertung (Stempelwert `wertung`) ─────────────────────────────────────────────────────────────────────────────

type HistorienTeam = { teamId: string; rank?: number | null; leagueTier?: string | null };
type HistorienSaison = { saison: number; teams: readonly HistorienTeam[] };

/**
 * Die abgeschlossenen Saisons VOR der laufenden, juengste zuerst, hoechstens so viele wie die Wertung Gewichte hat. EINE Quelle: die vorhandene Saison-Historie des Spielstands
 * (volle Schnappschuesse auf dem Server, sonst die mitgefahrene Kurzfassung `foundationSeasonHistory`; keine zweite Ablage). Je Team `rank` (Platz in der eigenen Liga) und die
 * damals eingefrorene `leagueTier`.
 */
function abgeschlosseneSaisons(gameState: GameState): HistorienSaison[] {
  const jetzt = parseSeasonNumber(gameState.seasonState?.seasonId ?? gameState.season?.id ?? "");
  const nachSaison = new Map<number, HistorienTeam[]>();
  for (const snap of gameState.seasonState?.seasonSnapshots ?? []) {
    const nr = parseSeasonNumber(snap.seasonId);
    const teams = (snap.teamSnapshots?.length ? snap.teamSnapshots : snap.finalStandings) ?? [];
    if (nr > 0 && teams.length > 0) nachSaison.set(nr, teams as HistorienTeam[]);
  }
  for (const eintrag of gameState.seasonState?.foundationSeasonHistory ?? []) {
    const nr = parseSeasonNumber(eintrag.seasonId);
    if (nr > 0 && !nachSaison.has(nr) && eintrag.teams?.length) nachSaison.set(nr, eintrag.teams as HistorienTeam[]);
  }
  return [...nachSaison.entries()]
    .filter(([nr]) => !(jetzt > 0) || nr < jetzt)
    .sort((a, b) => b[0] - a[0])
    .slice(0, LIGAGELD_WERTUNG_GEWICHTE.length)
    .map(([saison, teams]) => ({ saison, teams }));
}

/** Gesamtplatz eines Teams in einer abgeschlossenen Saison (Liga 1 = Platz, Liga 2 = Groesse der Liga 1 plus Platz); `null` ohne Platz. */
function gesamtplatzIn(saison: HistorienSaison): Map<string, number> {
  const n1 = saison.teams.filter((t) => (getLeagueLevel(t.leagueTier) ?? 1) === 1).length;
  const aus = new Map<string, number>();
  for (const t of saison.teams) {
    const platz = ligageldGesamtPlatz(getLeagueLevel(t.leagueTier) ?? 1, t.rank, n1);
    if (platz != null) aus.set(t.teamId, platz);
  }
  return aus;
}

const wertungsRangCache = new WeakMap<object, Map<string, number>>();

/**
 * Der Rang eines Teams in der Mehrjahreswertung INNERHALB DER LIGA, in der es die laufende Saison spielt (1 = bester; Bruchzahl bei Gleichstand). Ohne eine einzige
 * abgeschlossene Saison (erste Saison eines neuen Spiels) steht jeder auf der Ligamitte. Hoechstens fuenf Saisons, juengste zuerst mit 5:4:3:2:1; ein Team, das in einer Saison
 * nicht vorkam, laesst diese Saison aus. Keine Sonderregel fuer Auf- und Absteiger: wer aus Liga 2 kommt, steht mit 20 plus Platz ganz unten.
 */
export function ligageldWertungsRang(gameState: GameState, teamId: string): number | null {
  let raenge = wertungsRangCache.get(gameState);
  if (!raenge) {
    raenge = new Map();
    const saisons = abgeschlosseneSaisons(gameState).map((s) => gesamtplatzIn(s));
    const jeLiga = new Map<LigageldLiga, Map<string, number | null>>();
    for (const t of gameState.teams) {
      const liga = ligaVon(gameState, t.teamId);
      const zahlen = jeLiga.get(liga) ?? new Map<string, number | null>();
      zahlen.set(t.teamId, ligageldWertungsZahl(saisons.map((s) => s.get(t.teamId) ?? null)));
      jeLiga.set(liga, zahlen);
    }
    for (const zahlen of jeLiga.values()) for (const [id, rang] of ligageldWertungsRaenge(zahlen)) raenge.set(id, rang);
    wertungsRangCache.set(gameState, raenge);
  }
  return raenge.get(teamId) ?? null;
}

/**
 * Was das Ligageld des Teams JE SPIELTAG zu 1/N fliesst (Jahresbetrag, C): mit Stempel `neu` der Sockel, mit Stempel `wertung` Sockel plus das Platzgeld nach der
 * Mehrjahreswertung (kein Preisgeld am Saisonende). 0 ohne Ligageld.
 */
export function ligageldLaufendJahr(gameState: GameState, teamId: string): number {
  const t = ligageldTeam(gameState, teamId);
  if (!t) return 0;
  if (ligageldFuer(gameState) !== "wertung") return t.sockel;
  const rang = ligageldWertungsRang(gameState, teamId) ?? (t.ligaGroesse + 1) / 2;
  return ligageldGesamt(t.mitte, rang, t.ligaGroesse);
}
