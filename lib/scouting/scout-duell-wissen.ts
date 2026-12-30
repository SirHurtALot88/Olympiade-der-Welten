/**
 * KENNENLERNEN IM DUELL (Chris, 21.12.; Regel `lib/resolve/scout-duell.ts`, Zahlen `SCOUT_DUELL_*` in `scout-auftrag-tabelle.ts`, Doku `docs/regeln/scouting-rest-duell.md`).
 *
 * „Man sollte immer automatisch ein bisschen die Teams scouten, gegen die man im Match aufläuft, also die aktiven Spieler lernt man automatisch etwas kennen.“
 * Nach jedem Spieltag lernt jedes Team der Paarung die Spieler des Gegners kennen, die in mindestens einer Disziplin gewertet wurden (nur Eingesetzte, keine Bank).
 * Das Wissen steht je Team in `seasonState.scoutDuellByTeamId` (`[Sicherheit, Saison-Nummer, Spieltag]`), verblasst wie eine Sichtung und fällt bei 0 weg.
 * Gelesen wird es als zusätzliche Sicherheit (das Größere zählt, es stapelt nicht mit Aufträgen): `scoutDuellSicherheit`.
 *
 * Blatt-Modul ohne Pipeline-Importe (liest `scout-wissen.ts`), damit Reveal-Stand, KI-Sicht und Aufträge-Seite es ohne Importkreis nutzen.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import type { PlayerGeneratorAttributeKey } from "@/lib/player-generator/official-discipline-weights";
import { scoutDuellFuer } from "@/lib/resolve/scout-duell";
import { scoutKraftAktivFuer } from "@/lib/resolve/scout-kraft";
import { disziplinAttribute, duellKontakt, oeffneScoutMappe, schreibeScoutEintraege, type ScoutMappe } from "@/lib/scouting/scout-kraft";
import { SCOUT_DUELL_GEWINN, SCOUT_DUELL_JE_TEAM_MAX, SCOUT_DUELL_MAX, SCOUT_WISSENSSTUFE } from "@/lib/scouting/scout-auftrag-tabelle";
import { scoutWissenVerlorenStufen } from "@/lib/scouting/scout-wissen";
import { matrixStandFuer } from "@/lib/player-generator/matrix-stand";

type DuellEintrag = [number, number, number];

/** Gilt das Kennenlernen im Duell? Nur mit Stempel `scoutDuell` „neu“ (ohne Stempel wie vorher). */
export function scoutDuellAktivFuer(gameState: GameState): boolean {
  return Boolean(gameState.seasonState?.scoutDuell) && scoutDuellFuer(gameState) === "neu";
}

function saisonNummerVon(gameState: GameState): number {
  const treffer = gameState.season.id.match(/(\d+)\D*$/);
  return treffer ? Number(treffer[1]) : gameState.season.year;
}

/** Sicherheit eines Eintrags JETZT (verblasst um ganze Stufen wie jede Sichtung). */
function jetzt(gameState: GameState, eintrag: DuellEintrag): number {
  const verloren = scoutWissenVerlorenStufen(gameState, { sichtJahr: eintrag[1], sichtSpieltag: eintrag[2] });
  return Math.max(0, eintrag[0] - verloren * SCOUT_WISSENSSTUFE);
}

/** Was `teamId` über `playerId` aus Duellen noch weiß (0 bis `SCOUT_DUELL_MAX`); 0 ohne Stempel. */
export function scoutDuellSicherheit(gameState: GameState, teamId: string, playerId: string, aktiv: boolean = scoutDuellAktivFuer(gameState)): number {
  if (!aktiv) return 0;
  const eintrag = gameState.seasonState?.scoutDuellByTeamId?.[teamId]?.[playerId];
  return eintrag ? jetzt(gameState, eintrag) : 0;
}

/** Alle Spieler, die `teamId` aus Duellen noch kennt, mit ihrer Sicherheit jetzt (nur über 0). Für die KI-Sicht, die einmal je Plan baut. */
export function scoutDuellSicherheiten(gameState: GameState, teamId: string, aktiv: boolean = scoutDuellAktivFuer(gameState)): Map<string, number> {
  const ergebnis = new Map<string, number>();
  if (!aktiv) return ergebnis;
  const eintraege = gameState.seasonState?.scoutDuellByTeamId?.[teamId];
  if (!eintraege) return ergebnis;
  for (const playerId of Object.keys(eintraege)) {
    const wert = jetzt(gameState, eintraege[playerId]!);
    if (wert > 0) ergebnis.set(playerId, wert);
  }
  return ergebnis;
}

/**
 * Nach dem Spieltag `matchdayId`: jedes Team der Paarungen lernt die eingesetzten Spieler des Gegners kennen. Rein, idempotent je Spieltag (ein Eintrag mit dem Stempel dieses
 * Spieltags wird nicht noch einmal erhöht) und ohne Stempel dieselbe Referenz. Eine Störung hält den Abschluss nie auf (der Aufrufer fängt sie).
 */
export function lerneAusDuellen(gameState: GameState, matchdayId: string): GameState {
  // SCOUT-KRAFT (22.12.) ersetzt die alte Duell-Regel: +15 % je Duell, zuerst die Attribute der gespielten Disziplin.
  const kraft = scoutKraftAktivFuer(gameState);
  if (!kraft && !scoutDuellAktivFuer(gameState)) return gameState;
  const seasonState = gameState.seasonState;
  const saisonId = gameState.season.id;
  const ergebnisIds = new Set((seasonState.matchdayResults ?? []).filter((e) => e.seasonId === saisonId && e.matchdayId === matchdayId).map((e) => e.id));
  if (ergebnisIds.size === 0) return gameState;
  const eingesetzt = new Map<string, Set<string>>();
  for (const leistung of seasonState.playerDisciplinePerformances ?? []) {
    if (!ergebnisIds.has(leistung.matchdayResultId)) continue;
    let menge = eingesetzt.get(leistung.teamId);
    if (!menge) eingesetzt.set(leistung.teamId, (menge = new Set()));
    menge.add(leistung.playerId);
  }
  if (eingesetzt.size === 0) return gameState;
  const paarungen = (seasonState.schedule ?? []).filter((f) => f.matchdayId === matchdayId);
  if (paarungen.length === 0) return gameState;
  if (kraft) return lerneKraftAusDuellen(gameState, matchdayId, paarungen, ergebnisIds);

  const index = (gameState.season.matchdayIds ?? []).indexOf(matchdayId);
  const spieltag = index >= 0 ? index + 1 : gameState.season.currentMatchday;
  const jahr = saisonNummerVon(gameState);
  // Die Rechnung des Verblassens liest den Spielstand-Tag (`season.currentMatchday`); für den Eintrag dieses Spieltags zählt sein eigener Stempel.
  const alle: Record<string, Record<string, DuellEintrag>> = { ...(seasonState.scoutDuellByTeamId ?? {}) };
  let geaendert = false;

  const lerne = (lernerId: string, gegnerId: string) => {
    const gesehen = eingesetzt.get(gegnerId);
    if (!gesehen || gesehen.size === 0) return;
    const bisher = alle[lernerId] ?? {};
    const neu: Record<string, DuellEintrag> = {};
    // Verblasstes fällt weg, Rest bleibt (so wächst die Liste nicht).
    for (const [playerId, eintrag] of Object.entries(bisher)) {
      const rest = jetzt(gameState, eintrag);
      if (rest > 0) neu[playerId] = eintrag;
    }
    for (const playerId of gesehen) {
      const alt = neu[playerId];
      if (alt && alt[1] === jahr && alt[2] === spieltag) continue;
      const basis = alt ? jetzt(gameState, alt) : 0;
      neu[playerId] = [Math.min(SCOUT_DUELL_MAX, basis + SCOUT_DUELL_GEWINN), jahr, spieltag];
    }
    // Obergrenze je Team: die schwächsten und ältesten Einträge fallen zuerst.
    const namen = Object.keys(neu);
    if (namen.length > SCOUT_DUELL_JE_TEAM_MAX) {
      namen.sort((a, b) => neu[b]![0] - neu[a]![0] || neu[b]![1] - neu[a]![1] || neu[b]![2] - neu[a]![2]);
      for (const weg of namen.slice(SCOUT_DUELL_JE_TEAM_MAX)) delete neu[weg];
    }
    alle[lernerId] = neu;
    geaendert = true;
  };

  for (const paarung of paarungen) {
    lerne(paarung.homeTeamId, paarung.awayTeamId);
    lerne(paarung.awayTeamId, paarung.homeTeamId);
  }
  return geaendert ? { ...gameState, seasonState: { ...seasonState, scoutDuellByTeamId: alle } } : gameState;
}

/** Scout-Kraft: jedes Team der Paarungen deckt die eingesetzten Gegner weiter auf. Nie zweimal je Spieltag. */
function lerneKraftAusDuellen(gameState: GameState, matchdayId: string, paarungen: ReadonlyArray<{ homeTeamId: string; awayTeamId: string }>, ergebnisIds: ReadonlySet<string>): GameState {
  const schluessel = `${gameState.season.id}:${matchdayId}`;
  if (gameState.seasonState.scoutWissen?.duelle === schluessel) return gameState;
  // Je Team: eingesetzte Spieler und die Attribute ihrer Disziplinen (stärkstes Gewicht zuerst).
  const einsaetze = new Map<string, Map<string, PlayerGeneratorAttributeKey[]>>();
  for (const leistung of gameState.seasonState.playerDisciplinePerformances ?? []) {
    if (!ergebnisIds.has(leistung.matchdayResultId)) continue;
    let team = einsaetze.get(leistung.teamId);
    if (!team) einsaetze.set(leistung.teamId, (team = new Map()));
    const bisher = team.get(leistung.playerId) ?? [];
    team.set(leistung.playerId, [...bisher, ...disziplinAttribute(leistung.disciplineId, matrixStandFuer(gameState)).filter((a) => !bisher.includes(a))]);
  }
  const mappen = new Map<string, ScoutMappe>();
  const lerne = (lernerId: string, gegnerId: string) => {
    const gesehen = einsaetze.get(gegnerId);
    if (!gesehen) return;
    let mappe = mappen.get(lernerId);
    if (!mappe) mappen.set(lernerId, (mappe = oeffneScoutMappe(gameState, lernerId)));
    for (const [playerId, zuerst] of gesehen) duellKontakt(mappe, playerId, zuerst);
  };
  for (const paarung of paarungen) {
    lerne(paarung.homeTeamId, paarung.awayTeamId);
    lerne(paarung.awayTeamId, paarung.homeTeamId);
  }
  return schreibeScoutEintraege(gameState, new Map([...mappen].map(([teamId, mappe]) => [teamId, mappe.eintraege] as const)), { duelle: schluessel });
}
