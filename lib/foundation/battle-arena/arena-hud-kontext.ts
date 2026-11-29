/**
 * DATEN FUER DAS BLATT DES ARENA-HUD (Spieltag, Tabelle) UND DIE GEBUCHTEN PP AM ENDE (28.11.,
 * docs/design/arena-hud-bau-28-11.md). Reine Aufbereitung aus Spielstand und Spieltags-Vorschau, kein React.
 *
 *  - Paarungen der eigenen Liga in DIESER Disziplin, mit dem gebuchten E1-Ergebnis und den Team-Punkten. Das HUD zeigt
 *    fremde Ergebnisse erst ab einem festen Punkt des eigenen Spiels (`andereSpieleFertigBei`), das eigene nie aus der
 *    Vorschau (es kommt live aus dem Motor).
 *  - Tabelle VOR dieser Disziplin (`seasonState.standings`; ist die Disziplin schon gewertet, steckt sie darin -- dann
 *    rechnet das HUD nichts mehr dazu).
 *  - Die gebuchten Spieler-PP beider Teams des eigenen Spiels (`entries[].pointsAwarded`), fuer den Endwert der Karten.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import type { LegacyMatchdayResolvePreview } from "@/lib/resolve/legacy-matchday-resolve-types";

export type ArenaHudPaarung = {
  heimTeamId: string;
  gastTeamId: string;
  eigenes: boolean;
  /** Gebuchtes Ergebnis auf der Skala E1 (bzw. der Seitenstand ohne E1), [heim, gast]; `null` ohne Buchung. */
  ergebnis: [number, number] | null;
  /** Gebuchte Team-Punkte (2/1/0), [heim, gast]. */
  teamPunkte: [number, number] | null;
};

export type ArenaHudTabellenZeile = { teamId: string; name: string; kurz: string; rang: number; punkte: number };

export type ArenaHudKontext = {
  matchdayNummer: number | null;
  disziplinNr: number;
  disziplinAnzahl: number;
  danachName: string | null;
  /** Die schon gespielte andere Disziplin dieses Spieltags (nur bei Disziplin 2): Name und gebuchtes Ergebnis [heim, gast]. */
  davor: { name: string; ergebnis: [number, number] | null } | null;
  ligaName: string | null;
  /** Die Disziplin ist schon gewertet (steckt in der Tabelle): das HUD rechnet keine Live-Punkte mehr dazu. */
  bereitsGewertet: boolean;
  paarungen: ArenaHudPaarung[];
  tabelle: ArenaHudTabellenZeile[];
  /** Gebuchte Spieler-PP (playerId -> PP) beider Teams des eigenen Spiels; leer ohne Buchung. */
  gebuchtePp: Record<string, number>;
};

export function baueArenaHudKontext(input: {
  gameState: Pick<GameState, "teams" | "seasonState" | "season">;
  preview: LegacyMatchdayResolvePreview | null | undefined;
  matchdayId: string | null | undefined;
  disciplineId: string;
  heimTeamId: string;
  gastTeamId: string;
  disziplinNr: number;
  disziplinAnzahl: number;
  danachName: string | null;
  /** Nur bei Disziplin 2: die erste Disziplin des Spieltags (ihr Ergebnis ist gebucht und gezeigt). */
  davorId?: string | null;
  davorName?: string | null;
  bereitsGewertet: boolean;
}): ArenaHudKontext {
  const { gameState, preview, matchdayId, disciplineId } = input;
  const schedule = gameState.seasonState?.schedule ?? [];
  const eigeneFixture = schedule.find(
    (f) => f.matchdayId === matchdayId && ((f.homeTeamId === input.heimTeamId && f.awayTeamId === input.gastTeamId) || (f.homeTeamId === input.gastTeamId && f.awayTeamId === input.heimTeamId)),
  );
  const stufe = eigeneFixture?.leagueTier ?? null;
  const ligaFixtures = schedule.filter((f) => f.matchdayId === matchdayId && (stufe == null || f.leagueTier === stufe));
  const disziplin = preview?.disciplinePreviews.find((d) => d.disciplineId === disciplineId) ?? null;
  const zeileVon = (teamId: string) => disziplin?.teamResults.find((z) => z.teamId === teamId) ?? null;
  const paarungen: ArenaHudPaarung[] = ligaFixtures.map((f) => {
    const h = zeileVon(f.homeTeamId);
    const g = zeileVon(f.awayTeamId);
    const e1 = Array.isArray(h?.ergebnisNormiert) ? h!.ergebnisNormiert : null;
    const seiten = Array.isArray(h?.duellSeiten) ? h!.duellSeiten : null;
    const ergebnis = e1 ? ([e1[0], e1[1]] as [number, number]) : seiten ? ([seiten[0], seiten[1]] as [number, number]) : null;
    const tp = typeof h?.teamPoints === "number" && typeof g?.teamPoints === "number" ? ([h.teamPoints, g.teamPoints] as [number, number]) : null;
    const eigenes = (f.homeTeamId === input.heimTeamId || f.homeTeamId === input.gastTeamId) && (f.awayTeamId === input.heimTeamId || f.awayTeamId === input.gastTeamId);
    return { heimTeamId: f.homeTeamId, gastTeamId: f.awayTeamId, eigenes, ergebnis, teamPunkte: tp };
  });
  const ligaTeamIds = new Set(ligaFixtures.flatMap((f) => [f.homeTeamId, f.awayTeamId]));
  const standings = gameState.seasonState?.standings ?? {};
  const tabelle: ArenaHudTabellenZeile[] = gameState.teams
    .filter((t) => ligaTeamIds.size === 0 || ligaTeamIds.has(t.teamId))
    .map((t) => ({ teamId: t.teamId, name: t.name, kurz: t.shortCode ?? t.name.slice(0, 3).toUpperCase(), rang: 0, punkte: standings[t.teamId]?.points ?? 0, rangVorher: standings[t.teamId]?.rank ?? null }))
    .sort((a, b) => b.punkte - a.punkte || (a.rangVorher ?? 99) - (b.rangVorher ?? 99) || a.name.localeCompare(b.name, "de"))
    .map((z, i) => ({ teamId: z.teamId, name: z.name, kurz: z.kurz, rang: i + 1, punkte: z.punkte }));
  const gebuchtePp: Record<string, number> = {};
  for (const teamId of [input.heimTeamId, input.gastTeamId]) {
    for (const e of zeileVon(teamId)?.entries ?? []) {
      if (typeof e.pointsAwarded === "number" && Number.isFinite(e.pointsAwarded)) gebuchtePp[e.playerId] = e.pointsAwarded;
    }
  }
  const ligaName = stufe === "liga1" ? "Liga 1" : stufe === "liga2" ? "Liga 2" : null;
  let davor: ArenaHudKontext["davor"] = null;
  if (input.davorId && input.davorName) {
    const d1 = preview?.disciplinePreviews.find((d) => d.disciplineId === input.davorId);
    const h = d1?.teamResults.find((z) => z.teamId === input.heimTeamId);
    const e = Array.isArray(h?.ergebnisNormiert) ? h!.ergebnisNormiert : Array.isArray(h?.duellSeiten) ? h!.duellSeiten : null;
    davor = { name: input.davorName, ergebnis: e ? [e[0], e[1]] : null };
  }
  const nummer = gameState.season?.currentMatchday ?? null;
  return {
    matchdayNummer: typeof nummer === "number" ? nummer : null,
    disziplinNr: input.disziplinNr,
    disziplinAnzahl: input.disziplinAnzahl,
    danachName: input.danachName,
    davor,
    ligaName,
    bereitsGewertet: input.bereitsGewertet,
    paarungen,
    tabelle,
    gebuchtePp,
  };
}
