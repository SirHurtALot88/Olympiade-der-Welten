/**
 * DISZIPLIN-BESTE des Saisonstands (Bestenliste): je Disziplin der Spieler mit dem höchsten Beitrag (PP).
 *
 * Zwei Quellen, ein Ergebnisformat:
 * - laufende Saison: aus den PP je Disziplin der Punkte-Kontenführung (`playerSummariesByPlayerId[].pointsByDiscipline`)
 *   und den gewerteten Einsatz-Zeilen (Team, Anzahl Einsätze), bisher gab es sie nur aus archivierten Saisons;
 * - archivierte Saison: die vorberechneten Bestenlisten des Saison-Abbilds.
 *
 * LIGA-FILTER: Die Liste kennt je Disziplin den Besten insgesamt UND den Besten jeder Liga. Die Ansicht wählt
 * dann je Liga aus (`besteFuerTeams`), statt einen Spieler der anderen Liga zu zeigen. Reine Anzeige, keine Wertung.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import type { LigaVon } from "@/lib/season/liga-raenge";

export type DisziplinBesterEintrag = {
  disciplineId: string;
  disciplineName: string;
  playerId: string;
  playerName: string;
  teamId?: string | null;
  teamCode: string | null;
  appearances: number;
  totalContribution: number | null;
};

const MIN = Number.NEGATIVE_INFINITY;

function sortiere(a: DisziplinBesterEintrag, b: DisziplinBesterEintrag): number {
  return (b.totalContribution ?? MIN) - (a.totalContribution ?? MIN) || b.appearances - a.appearances || a.playerName.localeCompare(b.playerName, "de");
}

/** Je Disziplin: der Beste insgesamt und der Beste je Liga (ohne Doppelte), nach Disziplinname sortiert. */
export function besteJeDisziplinUndLiga(kandidaten: readonly DisziplinBesterEintrag[], ligaVon: LigaVon | null): DisziplinBesterEintrag[] {
  const jeDisziplin = new Map<string, DisziplinBesterEintrag[]>();
  for (const k of kandidaten) {
    const liste = jeDisziplin.get(k.disciplineId);
    if (liste) liste.push(k);
    else jeDisziplin.set(k.disciplineId, [k]);
  }
  const ergebnis: DisziplinBesterEintrag[] = [];
  for (const liste of jeDisziplin.values()) {
    liste.sort(sortiere);
    const gewaehlt = new Map<string, DisziplinBesterEintrag>();
    gewaehlt.set(liste[0].playerId, liste[0]);
    if (ligaVon) {
      const gesehen = new Set<string>();
      for (const k of liste) {
        const liga = k.teamId ? ligaVon(k.teamId) ?? "-" : "-";
        if (gesehen.has(liga)) continue;
        gesehen.add(liga);
        gewaehlt.set(k.playerId, k);
      }
    }
    ergebnis.push(...gewaehlt.values());
  }
  return ergebnis.sort((a, b) => a.disciplineName.localeCompare(b.disciplineName, "de") || sortiere(a, b));
}

/** Aus der Liste je Disziplin und Liga die Besten der gewählten Teams (Liga) — einer je Disziplin. */
export function besteFuerTeams(liste: readonly DisziplinBesterEintrag[], teamIds: ReadonlySet<string> | null): DisziplinBesterEintrag[] {
  const beste = new Map<string, DisziplinBesterEintrag>();
  for (const e of liste) {
    if (teamIds && (!e.teamId || !teamIds.has(e.teamId))) continue;
    const bisher = beste.get(e.disciplineId);
    if (!bisher || sortiere(e, bisher) < 0) beste.set(e.disciplineId, e);
  }
  return [...beste.values()].sort((a, b) => a.disciplineName.localeCompare(b.disciplineName, "de"));
}

/**
 * Kandidaten der LAUFENDEN Saison. `ppJeSpielerUndDisziplin`: playerId -> disciplineId -> PP (Punkte-Kontenführung).
 * Gezählt werden nur gewertete Spieltage (`preview_applied`) der Saison; das Team ist das des letzten Einsatzes.
 */
export function kandidatenLaufendeSaison(
  gameState: Pick<GameState, "seasonState" | "players" | "teams" | "disciplines">,
  seasonId: string,
  ppJeSpielerUndDisziplin: ReadonlyMap<string, Readonly<Record<string, number>>>,
): DisziplinBesterEintrag[] {
  const gewertet = new Set(
    (gameState.seasonState.matchdayResults ?? [])
      .filter((r) => r.seasonId === seasonId && r.status === "preview_applied")
      .map((r) => r.id),
  );
  if (gewertet.size === 0) return [];
  const einsaetze = new Map<string, { teamId: string; anzahl: number }>();
  for (const p of gameState.seasonState.playerDisciplinePerformances ?? []) {
    if (!gewertet.has(p.matchdayResultId)) continue;
    const schluessel = `${p.playerId}|${p.disciplineId}`;
    const eintrag = einsaetze.get(schluessel) ?? { teamId: p.teamId, anzahl: 0 };
    eintrag.anzahl += 1;
    eintrag.teamId = p.teamId;
    einsaetze.set(schluessel, eintrag);
  }
  const spielerName = new Map(gameState.players.map((p) => [p.id, p.name] as const));
  const teamCode = new Map(gameState.teams.map((t) => [t.teamId, t.shortCode] as const));
  const disziplinName = new Map(gameState.disciplines.map((d) => [d.id, d.name] as const));
  const ergebnis: DisziplinBesterEintrag[] = [];
  for (const [schluessel, e] of einsaetze) {
    const [playerId, disciplineId] = schluessel.split("|");
    const pp = ppJeSpielerUndDisziplin.get(playerId)?.[disciplineId];
    ergebnis.push({
      disciplineId,
      disciplineName: disziplinName.get(disciplineId) ?? disciplineId,
      playerId,
      playerName: spielerName.get(playerId) ?? playerId,
      teamId: e.teamId,
      teamCode: teamCode.get(e.teamId) ?? null,
      appearances: e.anzahl,
      totalContribution: typeof pp === "number" && Number.isFinite(pp) ? pp : null,
    });
  }
  return ergebnis;
}
