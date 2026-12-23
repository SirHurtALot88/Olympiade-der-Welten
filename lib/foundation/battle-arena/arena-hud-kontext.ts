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
import { tagesErwartungsGrundlage } from "@/lib/foundation/battle-arena/arena-hud-erlebnis";
import type { PpTagesKurve } from "@/lib/resolve/pp-tages-kurve";
import type { GameState } from "@/lib/data/olyDataTypes";
import { grundRohAusEintrag, type GrundRoh } from "@/lib/foundation/battle-arena/arena-spielende-gruende";
import { buildStandingsMatchdayRankPair } from "@/lib/foundation/season-standings-matchday-rank-delta";
import { baueWarumDaten, type WarumTeamDaten } from "@/lib/foundation/battle-arena/arena-warum-daten";
import { siegPunkteFuer } from "@/lib/resolve/drei-punkte";
import { getSeasonDisciplineScheduleEntry } from "@/lib/season/season-discipline-schedule";
import { vergleicheTabellenKennzahlen } from "@/lib/standings/standings-tiebreaker-policy";
import { tabellenKennzahlenVon } from "@/lib/standings/tabellen-kennzahlen";
import type { LegacyMatchdayResolvePreview } from "@/lib/resolve/legacy-matchday-resolve-types";

export type ArenaHudPaarung = {
  heimTeamId: string;
  gastTeamId: string;
  eigenes: boolean;
  /** Gebuchtes Ergebnis auf der Skala E1 (bzw. der Seitenstand ohne E1), [heim, gast]; `null` ohne Buchung. */
  ergebnis: [number, number] | null;
  /** Gebuchte Team-Punkte (2/1/0), [heim, gast]. */
  teamPunkte: [number, number] | null;
  /**
   * WERTUNGSMODUS IM SCORE (07.12., Chris: „bei team passt 85:57 bei 1v1 müsste es dann 5:0 direkt da stehen“): der gebuchte
   * Seitenstand in der Einheit des Modus (`duellSeiten`, [heim, gast]: Team-Score = Summe, Solo = Duellbilanz), nur bei
   * Arena-Duellen (`resolutionSource: "arena"`); sonst `null` (PPS-Score ist keine Spielzahl).
   */
  seiten?: [number, number] | null;
  /** Gebuchtes Punkteverhaeltnis (Tabellen-Differenz) aus Sicht des Heimteams. */
  verhaeltnis?: number | null;
  /** Wertungsmodus, nach dem diese Begegnung gebucht ist. */
  wertungsModus?: "team" | "solo" | null;
};

export type ArenaHudTabellenZeile = {
  teamId: string;
  name: string;
  kurz: string;
  rang: number;
  punkte: number;
  /** Punkteverhaeltnis der Saison vor dieser Disziplin (erster Tiebreaker nach den Punkten, wie die Saisontabelle). */
  verhaeltnis?: number | null;
  /** Erzielte Punkte der Saison vor dieser Disziplin (zweiter Tiebreaker, wie die Saisontabelle). */
  erzielt?: number | null;
  /** Platz und Punkte VOR dem Spieltag (dieselbe Rechnung wie die Spieltagswertung), sobald von diesem Spieltag etwas gebucht ist; sonst `null` (= Stand jetzt). */
  vorSpieltag?: { rang: number; punkte: number } | null;
};

/**
 * VIERERGRUPPE (Pod) dieser Disziplin in der eigenen Liga (07.12., docs/design/arena-overlays-live-07-12.md): Staffel, Takeshi,
 * Mini-DM und Battlefield laufen als Gruppe zu viert, nicht als Zweier-Paarung des Spielplans. Das Ergebnis je Team kommt aus der
 * Spieltags-Vorschau (`miniDmPod`, vom Vorlauf VOR dem Spiel gerechnet); das HUD zeigt es fuer fremde Gruppen im Takt des eigenen
 * Spiels und fuer die eigene Gruppe erst am Ende (kein Spoiler).
 */
export type ArenaHudGruppe = {
  podId: string;
  teamIds: string[];
  eigenes: boolean;
  /** Gebuchtes Ergebnis je Team (Reihenfolge wie `teamIds`); `null` ohne Buchung. */
  teams: Array<{ teamId: string; platz: number | null; wert: number | null; teamWert: number | null; teamPunkte: number | null }> | null;
};

export type ArenaHudKontext = {
  matchdayNummer: number | null;
  disziplinNr: number;
  disziplinAnzahl: number;
  danachName: string | null;
  /** Wiederholung von Disziplin 1, nachdem auch die zweite schon gebucht ist: dann steht nichts mehr offen. */
  spieltagKomplett?: boolean;
  /** Die schon gespielte andere Disziplin dieses Spieltags (nur bei Disziplin 2): Name und gebuchtes Ergebnis [heim, gast]. */
  davor: {
    name: string;
    ergebnis: [number, number] | null;
    /** Seitenstand in der Einheit des Modus [heim, gast] (nur Arena-Duell), Tabellen-Differenz (heim) und Modus, s. `ArenaHudPaarung`. */
    seiten?: [number, number] | null;
    verhaeltnis?: number | null;
    wertungsModus?: "team" | "solo" | null;
    disciplineId?: string | null;
  } | null;
  ligaName: string | null;
  /** Die Disziplin ist schon gewertet (steckt in der Tabelle): das HUD rechnet keine Live-Punkte mehr dazu. */
  bereitsGewertet: boolean;
  /** Siegpunkte dieser Disziplin heute (`siegPunkteFuer`: 3 bei 5 oder 6 Slots und aktiver Regel, sonst 2); das HUD rechnet Live-Punkte damit. */
  siegPunkte: number;
  paarungen: ArenaHudPaarung[];
  /** Vierergruppen dieser Disziplin in der eigenen Liga; `null`, wenn die Disziplin als Paarung laeuft. */
  gruppen: ArenaHudGruppe[] | null;
  tabelle: ArenaHudTabellenZeile[];
  /** Gebuchte Spieler-PP (playerId -> PP) beider Teams des eigenen Spiels; leer ohne Buchung. */
  gebuchtePp: Record<string, number>;
  /** Gruende je Spieler (Verletzung, Kapitaen, Form, Rolle) aus der Einsatzliste der Vorschau; nur Spieler mit mindestens einem Grund (Ergebnisseite, reine Anzeige). */
  gruende?: Record<string, GrundRoh>;
  /**
   * Alle Spieler, die diese Disziplin an diesem Spieltag in beiden Ligen bestreiten (Einsatzliste der Vorschau). Das ist die Gruppe,
   * in der der Tagesanker die PP verteilt; die Erwartung misst die Lage einer Eignung genau darin (13.12.). Leer, wenn die
   * Vorschau keine Einsatzliste traegt.
   */
  eingesetzteIds?: string[];
  /**
   * Gebuchte Motor-PP aller Eingesetzten dieser Disziplin (beide Ligen). Darin liest das HUD die Erwartung ab (22.12.,
   * `tagesPpQuantile`); nur Zeilen mit Boxscore-PP aus dem Motor, sonst leer.
   */
  tagesPp?: number[];
  /** Rohdaten des Reiters „Warum“ der Ergebnisseite, je Team. */
  warum?: Record<string, WarumTeamDaten>;
  /** Rohwert -> gebuchte PP des Spieltags (ohne Spieler): damit rechnet das HUD den laufenden Wert um. `null` ohne Arena-Buchung. */
  ppKurve?: PpTagesKurve | null;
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
  /** Wiederholung von Disziplin 1, nachdem auch die zweite schon gebucht ist: dann steht nichts mehr offen. */
  spieltagKomplett?: boolean;
  /** Nur bei Disziplin 2: die erste Disziplin des Spieltags (ihr Ergebnis ist gebucht und gezeigt). */
  davorId?: string | null;
  davorName?: string | null;
  bereitsGewertet: boolean;
  /** Wer schaut (Scouting-Nebel im Reiter „Warum“). */
  ownTeamId?: string | null;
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
    const arena = h?.resolutionSource === "arena" && seiten && !h?.miniDmPod;
    // Breaking: angezeigt werden die besiegten Gegner (wie Wertung und Spieltagswertung), nicht die noch Stehenden aus `duellSeiten`.
    const besiegt = h?.ergebnisAnzeige?.art === "besiegt" ? h.ergebnisAnzeige.werte : null;
    return {
      heimTeamId: f.homeTeamId,
      gastTeamId: f.awayTeamId,
      eigenes,
      ergebnis,
      teamPunkte: tp,
      seiten: arena ? ([(besiegt ?? seiten!)[0], (besiegt ?? seiten!)[1]] as [number, number]) : null,
      verhaeltnis: typeof h?.verhaeltnis === "number" ? h.verhaeltnis : null,
      wertungsModus: h?.wertungsModus ?? null,
    };
  });
  const ligaTeamIds = new Set(ligaFixtures.flatMap((f) => [f.homeTeamId, f.awayTeamId]));
  const standings = gameState.seasonState?.standings ?? {};
  // VOR DEM SPIELTAG (22.12.): ± und „Heute“ vergleichen mit dem Stand vor dem Spieltag, nicht vor der Disziplin (sonst „▲3“ gegen den Platz nach Disziplin 1).
  const ligaTeams = gameState.teams.filter((t) => ligaTeamIds.size === 0 || ligaTeamIds.has(t.teamId));
  const spieltagGebucht = ligaTeams.some((t) => standings[t.teamId]?.matchdayBaselineId === matchdayId);
  const vorPaar = spieltagGebucht ? buildStandingsMatchdayRankPair(ligaTeams.map((t) => ({ teamId: t.teamId, teamName: t.name })), standings, gameState) : null;
  const vorSpieltag = (teamId: string) => {
    const rang = vorPaar?.get(teamId)?.previousRank;
    if (rang == null) return null;
    const s = standings[teamId];
    const punkte = s?.matchdayBaselineId === matchdayId ? s.matchdayBaselinePoints : s?.points;
    return { rang, punkte: punkte ?? 0 };
  };
  const tabelle: ArenaHudTabellenZeile[] = gameState.teams
    .filter((t) => ligaTeamIds.size === 0 || ligaTeamIds.has(t.teamId))
    .map((t) => ({
      teamId: t.teamId,
      name: t.name,
      kurz: t.shortCode ?? t.name.slice(0, 3).toUpperCase(),
      rang: 0,
      punkte: standings[t.teamId]?.points ?? 0,
      rangVorher: standings[t.teamId]?.rank ?? null,
      verhaeltnis: typeof standings[t.teamId]?.verhaeltnis === "number" ? standings[t.teamId]!.verhaeltnis! : null,
      kennzahlen: tabellenKennzahlenVon(gameState, t.teamId),
    }))
    // Punkte, Diff, erzielte Punkte (die eine Kette), dann der gebuchte Rang, dann der Name.
    .sort((a, b) => vergleicheTabellenKennzahlen(a.kennzahlen, b.kennzahlen) || (a.rangVorher ?? 99) - (b.rangVorher ?? 99) || a.name.localeCompare(b.name, "de"))
    .map((z, i) => ({ teamId: z.teamId, name: z.name, kurz: z.kurz, rang: i + 1, punkte: z.punkte, verhaeltnis: z.verhaeltnis, erzielt: z.kennzahlen.erzielt ?? null, vorSpieltag: vorSpieltag(z.teamId) }));
  // VIERERGRUPPEN (07.12.): aus den Pod-Zeilen der Vorschau, nur Gruppen der eigenen Liga.
  const podZeilen = (disziplin?.teamResults ?? []).filter((z) => z.miniDmPod && Array.isArray(z.miniDmPod.teamIds));
  let gruppen: ArenaHudGruppe[] | null = null;
  if (podZeilen.length) {
    const jePod = new Map<string, ArenaHudGruppe>();
    for (const z of podZeilen) {
      const pod = z.miniDmPod!;
      const teamIds = [...pod.teamIds];
      if (ligaTeamIds.size && !teamIds.some((id) => ligaTeamIds.has(id))) continue;
      let g = jePod.get(pod.podId);
      if (!g) {
        g = { podId: pod.podId, teamIds, eigenes: teamIds.includes(input.heimTeamId), teams: [] };
        jePod.set(pod.podId, g);
      }
      g.teams!.push({
        teamId: z.teamId,
        platz: typeof pod.platz === "number" ? pod.platz : null,
        wert: typeof pod.wert === "number" ? pod.wert : null,
        teamWert: typeof pod.teamWert === "number" ? pod.teamWert : null,
        teamPunkte: typeof z.teamPoints === "number" ? z.teamPoints : null,
      });
    }
    gruppen = [...jePod.values()]
      .map((g) => ({ ...g, teams: g.teams!.length === g.teamIds.length ? g.teamIds.map((id) => g.teams!.find((t) => t.teamId === id)!) : null }))
      .sort((a, b) => Number(b.eigenes) - Number(a.eigenes) || a.podId.localeCompare(b.podId));
  }
  const gebuchtePp: Record<string, number> = {};
  const eigeneGruppe = gruppen?.find((g) => g.eigenes) ?? null;
  for (const teamId of eigeneGruppe ? eigeneGruppe.teamIds : [input.heimTeamId, input.gastTeamId]) {
    for (const e of zeileVon(teamId)?.entries ?? []) {
      if (typeof e.pointsAwarded === "number" && Number.isFinite(e.pointsAwarded)) gebuchtePp[e.playerId] = e.pointsAwarded;
    }
  }
  const gruende: Record<string, GrundRoh> = {};
  for (const teamId of eigeneGruppe ? eigeneGruppe.teamIds : [input.heimTeamId, input.gastTeamId]) {
    for (const e of zeileVon(teamId)?.entries ?? []) {
      const g = grundRohAusEintrag(e);
      if (g) gruende[e.playerId] = g;
    }
  }
  const ligaName = stufe === "liga1" ? "Liga 1" : stufe === "liga2" ? "Liga 2" : null;
  let davor: ArenaHudKontext["davor"] = null;
  if (input.davorId && input.davorName) {
    const d1 = preview?.disciplinePreviews.find((d) => d.disciplineId === input.davorId);
    const h = d1?.teamResults.find((z) => z.teamId === input.heimTeamId);
    const e = Array.isArray(h?.ergebnisNormiert) ? h!.ergebnisNormiert : Array.isArray(h?.duellSeiten) ? h!.duellSeiten : null;
    const s = h?.resolutionSource === "arena" && Array.isArray(h?.duellSeiten) && !h?.miniDmPod ? h!.duellSeiten : null;
    davor = {
      name: input.davorName,
      ergebnis: e ? [e[0], e[1]] : null,
      seiten: s ? [s[0], s[1]] : null,
      verhaeltnis: typeof h?.verhaeltnis === "number" ? h.verhaeltnis : null,
      wertungsModus: h?.wertungsModus ?? null,
      disciplineId: input.davorId,
    };
  }
  const nummer = gameState.season?.currentMatchday ?? null;
  // DREI PUNKTE: dieselbe Funktion wie die Buchung (`lib/resolve/drei-punkte.ts`); Slot-Zahl aus dem Spielplan dieses Spieltags.
  let slotsHeute: number | null = null;
  if (matchdayId) {
    try {
      const eintrag = getSeasonDisciplineScheduleEntry(gameState as GameState, matchdayId);
      for (const slot of [eintrag?.discipline1, eintrag?.discipline2]) {
        if (slot?.disciplineId === disciplineId && typeof slot.playerCount === "number") slotsHeute = slot.playerCount;
      }
    } catch {
      // unvollstaendiger Spielstand: 2 Punkte wie bisher
    }
  }
  return {
    siegPunkte: siegPunkteFuer(gameState, matchdayId, slotsHeute),
    matchdayNummer: typeof nummer === "number" ? nummer : null,
    disziplinNr: input.disziplinNr,
    disziplinAnzahl: input.disziplinAnzahl,
    danachName: input.danachName,
    spieltagKomplett: !!input.spieltagKomplett,
    davor,
    ligaName,
    bereitsGewertet: input.bereitsGewertet,
    paarungen,
    gruppen,
    tabelle,
    gebuchtePp,
    gruende,
    warum: baueWarumDaten({
      gameState: gameState as GameState,
      preview,
      matchdayId,
      disciplineId,
      teamIds: eigeneGruppe ? eigeneGruppe.teamIds : [input.heimTeamId, input.gastTeamId],
      ownTeamId: input.ownTeamId ?? null,
    }),
    ...tagesErwartungsGrundlage(disziplin?.teamResults),
    ppKurve: disziplin?.ppTagesKurve ?? null,
  };
}
