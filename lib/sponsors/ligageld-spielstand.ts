/**
 * LIGAGELD: LESEN AUS DEM SPIELSTAND (20.12., Doku `docs/regeln/ligageld.md`). Die Rechnung steht in `ligageld-modell.ts` (rein); hier kommen nur Liga, Klubzahl,
 * Weltfaktor und der Stempel `ligageld` dazu. Jeder Rechenweg (Buchung je Spieltag, Saisonende, Planung, Anzeige) fragt diese Datei: gezeigt = gebucht.
 * Ohne Stempel `neu` (oder ohne Sponsor-Topf) ist alles 0 bzw. 1 und das Verhalten bit-identisch zu vorher.
 */
import { tvLeistungAktivFuer } from "@/lib/resolve/tv-leistung";
import type { GameState } from "@/lib/data/olyDataTypes";
import { tvGeldBuchungsStand } from "@/lib/finance/finanzen-je-spieltag";
import { GELD_VERTEILUNG, geldVerteilungAktivFuer } from "@/lib/resolve/geld-verteilung";
import { EINNAHMEN_FANS, einnahmenFansAktivFuer } from "@/lib/resolve/einnahmen-fans";
import { ligageldFuer, ligageldGilt } from "@/lib/resolve/ligageld";
import { einnahmenFaktorFuer, sponsorTopfAktiv } from "@/lib/resolve/sponsor-regel";
import { ligaZuordnungDerSaison } from "@/lib/season/liga-raenge";
import { getLeagueLevel } from "@/lib/season/league-history";
import { getLeagueOf } from "@/lib/season/league-split";
import { geldRestStandVon } from "@/lib/sponsors/geld-rest-stand";
import { parseSeasonNumber } from "@/lib/season/season-economy-factors";
import {
  LIGAGELD,
  LIGAGELD_WERTUNG_GEWICHTE,
  LIGAGELD_WERTUNG_GEWICHTE_LEISTUNG,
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

/** Zahlt das Ligageld nach der Mehrjahreswertung je Spieltag (Stempel `wertung` oder `laufend`, Bundesliga pur) statt als Preisgeld am Saisonende? */
export function ligageldWertungAktiv(gameState: GameState): boolean {
  if (!sponsorTopfAktiv(gameState)) return false;
  const f = ligageldFuer(gameState);
  return f === "wertung" || f === "laufend";
}

/** Zaehlt die LAUFENDE Saison in der Wertung mit (Stempel `laufend`, Chris 21.12.: die aktuelle plus die vier letzten)? */
export function ligageldLaufendAktiv(gameState: GameState): boolean {
  return sponsorTopfAktiv(gameState) && ligageldFuer(gameState) === "laufend";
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
  // GELD_REST (24.12.): das TV-Geld zahlt den Rest der Liga (Weltfaktor steckt schon drin), sonst der feste Betrag je Klub mal Faktor.
  const rest = geldRestStandVon(gameState);
  // GELD_VERTEILUNG (22.12.): Liga 2 bekommt mehr vom selben Topf.
  const liga2Anteil = geldVerteilungAktivFuer(gameState) ? GELD_VERTEILUNG.liga2Anteil.OLY : undefined;
  const mitte = rest
    ? rest.tvJeLiga[liga] / Math.max(1, liga === 2 ? n2 : n1)
    : ligageldMitte({ liga, n1, n2, faktor: einnahmenFaktorFuer(gameState), liga2Anteil });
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
function abgeschlosseneSaisons(gameState: GameState, hoechstens: number): HistorienSaison[] {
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
    .slice(0, hoechstens)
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

/**
 * Gesamtplatz je Team in der LAUFENDEN Saison nach der Tabelle von heute (Stempel `laufend`): Platz in der eigenen Liga aus `seasonState.standings` (Punkte, dann Verhaeltnis; Gleichstand
 * teilt sich den Mittelwert der Plaetze), Liga 2 zaehlt Groesse der Liga 1 plus Platz. Leer, solange in dieser Saison noch kein Spieltag gewertet ist (dann gibt es keine Tabelle).
 */
function aktuelleGesamtplaetze(gameState: GameState): Map<string, number> {
  const aus = new Map<string, number>();
  const saisonId = gameState.seasonState?.seasonId ?? gameState.season?.id ?? "";
  if (!(gameState.seasonState?.matchdayResults ?? []).some((r) => r.seasonId === saisonId)) return aus;
  const stand = gameState.seasonState?.standings ?? {};
  const jeLiga = new Map<LigageldLiga, Array<{ id: string; punkte: number; verhaeltnis: number }>>();
  const ligen = ligaZuordnungDerSaison(gameState);
  for (const t of gameState.teams) {
    const s = stand[t.teamId];
    // Die Tabelle gehoert zur gespielten Saison, also auch die Liga (nach dem Auf-/Abstieg steht in `leagueByTeamId` schon die naechste).
    const liga: LigageldLiga = ligen?.[t.teamId] === "liga2" ? 2 : 1;
    const liste = jeLiga.get(liga) ?? [];
    liste.push({ id: t.teamId, punkte: Number(s?.points) || 0, verhaeltnis: Number(s?.verhaeltnis) || 0 });
    jeLiga.set(liga, liste);
  }
  const n1 = jeLiga.get(1)?.length ?? 0;
  for (const [liga, liste] of jeLiga) {
    const geordnet = [...liste].sort((a, b) => b.punkte - a.punkte || b.verhaeltnis - a.verhaeltnis || (a.id < b.id ? -1 : 1));
    let i = 0;
    while (i < geordnet.length) {
      let j = i;
      while (j + 1 < geordnet.length && geordnet[j + 1]!.punkte === geordnet[i]!.punkte && geordnet[j + 1]!.verhaeltnis === geordnet[i]!.verhaeltnis) j += 1;
      const mittelPlatz = (i + 1 + (j + 1)) / 2;
      for (let k = i; k <= j; k += 1) {
        const platz = ligageldGesamtPlatz(liga, mittelPlatz, n1);
        if (platz != null) aus.set(geordnet[k]!.id, platz);
      }
      i = j + 1;
    }
  }
  return aus;
}

/** Gibt es schon eine Wertung (mindestens eine abgeschlossene Saison, bei `laufend` auch ein gewerteter Spieltag der laufenden)? Sonst steht jeder auf der Ligamitte. */
export function ligageldHatWertung(gameState: GameState): boolean {
  if ((gameState.seasonState?.foundationSeasonHistory?.length ?? 0) + (gameState.seasonState?.seasonSnapshots?.length ?? 0) > 0) return true;
  return ligageldLaufendAktiv(gameState) && aktuelleGesamtplaetze(gameState).size > 0;
}

/** Die Gewichte der TV-Wertung dieses Spielstands, juengste Saison zuerst (Buchung und Anzeige lesen dieselbe Funktion). */
export function ligageldGewichte(gameState: GameState): readonly number[] {
  return ligageldLaufendAktiv(gameState) && tvLeistungAktivFuer(gameState) ? LIGAGELD_WERTUNG_GEWICHTE_LEISTUNG : LIGAGELD_WERTUNG_GEWICHTE;
}

const wertungsRangCache = new WeakMap<object, Map<string, number>>();
const vorjahreRangCache = new WeakMap<object, Map<string, number>>();

function wertungsRaenge(gameState: GameState, mitLaufender: boolean): Map<string, number> {
  const cache = mitLaufender ? wertungsRangCache : vorjahreRangCache;
  const hit = cache.get(gameState);
  if (hit) return hit;
  const raenge = new Map<string, number>();
  const laufend = ligageldLaufendAktiv(gameState);
  // `laufend`: Gewicht 5 (mit `tvLeistung` 10) hat die laufende Saison, die Vorjahre rutschen auf 4:3:2:1 (immer fuenf Saisons, die aktuelle plus die vier letzten); `wertung`: fuenf Vorjahre.
  const vorjahre = abgeschlosseneSaisons(gameState, laufend ? LIGAGELD_WERTUNG_GEWICHTE.length - 1 : LIGAGELD_WERTUNG_GEWICHTE.length).map((s) => gesamtplatzIn(s));
  const jetzt = laufend && mitLaufender ? aktuelleGesamtplaetze(gameState) : null;
  const jeLiga = new Map<LigageldLiga, Map<string, number | null>>();
  for (const t of gameState.teams) {
    const liga = ligaVon(gameState, t.teamId);
    const zahlen = jeLiga.get(liga) ?? new Map<string, number | null>();
    const plaetze = vorjahre.map((s) => s.get(t.teamId) ?? null);
    zahlen.set(t.teamId, ligageldWertungsZahl(laufend ? [jetzt?.get(t.teamId) ?? null, ...plaetze] : plaetze, ligageldGewichte(gameState)));
    jeLiga.set(liga, zahlen);
  }
  for (const zahlen of jeLiga.values()) for (const [id, rang] of ligageldWertungsRaenge(zahlen)) raenge.set(id, rang);
  cache.set(gameState, raenge);
  return raenge;
}

/**
 * Der Rang eines Teams in der Mehrjahreswertung INNERHALB DER LIGA, in der es die laufende Saison spielt (1 = bester; Bruchzahl bei Gleichstand). Hoechstens fuenf Saisons mit 5:4:3:2:1;
 * ein Team, das in einer Saison nicht vorkam, laesst diese Saison aus. Keine Sonderregel fuer Auf- und Absteiger: wer aus Liga 2 kommt, steht mit 20 plus Platz ganz unten.
 *  - Stempel `wertung`: fuenf abgeschlossene Vorjahre, juengste zuerst; ohne eine einzige (erste Saison eines neuen Spiels) steht jeder auf der Ligamitte.
 *  - Stempel `laufend` (Chris 21.12.): die laufende Saison nach der Tabelle von HEUTE zaehlt mit Gewicht 5, dazu die vier letzten Vorjahre mit 4:3:2:1. Vor dem ersten gewerteten Spieltag
 *    fehlt die laufende Saison (nur Vorjahre, in Saison 1 Ligamitte).
 */
export function ligageldWertungsRang(gameState: GameState, teamId: string): number | null {
  return wertungsRaenge(gameState, true).get(teamId) ?? null;
}

/** Wie `ligageldWertungsRang`, aber OHNE die laufende Saison (nur die Vorjahre, ueber die ganze Saison stabil): die Grundlage der Planung (Vorstand, Kredit, KI). */
export function ligageldVorjahreRang(gameState: GameState, teamId: string): number | null {
  return wertungsRaenge(gameState, false).get(teamId) ?? null;
}

/** Die Aufsteiger dieser Saison: heute Liga 1, in der letzten abgeschlossenen Saison Liga 2. */
export function ligageldAufsteiger(gameState: GameState): Set<string> {
  const vorher = abgeschlosseneSaisons(gameState, 1)[0];
  const aus = new Set<string>();
  for (const t of vorher?.teams ?? []) if ((getLeagueLevel(t.leagueTier) ?? 1) === 2 && ligaVon(gameState, t.teamId) === 1) aus.add(t.teamId);
  return aus;
}

/**
 * TV-Geld aus dem Rang in der Wertung. Mit der Regel `einnahmenFans` bekommt ein Aufsteiger im ersten Jahr mindestens den Betrag von Rang `aufsteigerRangAnteil` (14 von 20).
 * Der Aufschlag kommt aus dem Platzgeld der uebrigen Klubs der Liga 1 (anteilig), die Summe der Liga bleibt gleich.
 */
function mitAufsteigerBoden(gameState: GameState, teamId: string, t: LigageldTeam, rangVon: (id: string) => number | null): number {
  const roh = (id: string) => ligageldGesamt(t.mitte, rangVon(id) ?? (t.ligaGroesse + 1) / 2, t.ligaGroesse);
  const eigen = roh(teamId);
  if (t.liga !== 1 || !einnahmenFansAktivFuer(gameState)) return eigen;
  const aufsteiger = ligageldAufsteiger(gameState);
  if (aufsteiger.size === 0) return eigen;
  const boden = ligageldGesamt(t.mitte, t.ligaGroesse * EINNAHMEN_FANS.aufsteigerRangAnteil, t.ligaGroesse);
  if (aufsteiger.has(teamId)) return Math.max(eigen, boden);
  let fehlt = 0;
  let platzgeld = 0;
  for (const team of gameState.teams) {
    if (ligaVon(gameState, team.teamId) !== 1) continue;
    const wert = roh(team.teamId);
    if (aufsteiger.has(team.teamId)) fehlt += Math.max(0, boden - wert);
    else platzgeld += Math.max(0, wert - t.sockel);
  }
  if (!(platzgeld > 0)) return eigen;
  return eigen - (fehlt * Math.max(0, eigen - t.sockel)) / platzgeld;
}

/**
 * Was das Ligageld des Teams JE SPIELTAG zu 1/N fliesst (Jahresbetrag, C): mit Stempel `neu` der Sockel, mit Stempel `wertung` oder `laufend` Sockel plus das Platzgeld nach der
 * Mehrjahreswertung (kein Preisgeld am Saisonende); mit `laufend` richtet sich der Betrag je Spieltag nach der aktuellen Tabelle. 0 ohne Ligageld.
 */
export function ligageldLaufendJahr(gameState: GameState, teamId: string): number {
  const t = ligageldTeam(gameState, teamId);
  if (!t) return 0;
  // TV-KORREKTUR (Stempel `tvGeldSpieltag`): ist die Korrektur des letzten Spieltags gebucht, steht das TV-Geld der Saison fest (gezeigt = gebucht, die Saisonabrechnung rechnet es nicht neu).
  const stand = tvGeldBuchungsStand(gameState, teamId);
  if (stand.korrektur != null) return Math.round((stand.summe + stand.korrektur) * 10) / 10;
  if (!ligageldWertungAktiv(gameState)) return t.sockel;
  return mitAufsteigerBoden(gameState, teamId, t, (id) => ligageldWertungsRang(gameState, id));
}

/**
 * Der Betrag, mit dem Vorstand, Kredit und KI-Kauf PLANEN (Jahresbetrag, C): Sockel plus eine vorsichtige Schaetzung des Platzgelds. Mit `laufend` ist das der Betrag nach den
 * VORJAHREN allein (ohne die laufende Tabelle): er steht vor dem ersten Spieltag fest und springt in der Saison nicht mit dem Tabellenplatz. Mit `wertung` ist er der feste Betrag
 * der Saison (`ligageldLaufendJahr`). 0 ohne Ligageld, der Sockel allein ohne Wertungsstempel.
 */
export function ligageldPlanungsJahr(gameState: GameState, teamId: string): number {
  const t = ligageldTeam(gameState, teamId);
  if (!t) return 0;
  if (!ligageldWertungAktiv(gameState)) return t.sockel;
  return mitAufsteigerBoden(gameState, teamId, t, (id) => (ligageldLaufendAktiv(gameState) ? ligageldVorjahreRang(gameState, id) : ligageldWertungsRang(gameState, id)));
}
