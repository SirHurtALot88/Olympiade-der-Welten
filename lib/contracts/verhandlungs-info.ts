/**
 * WAS DER MANAGER BEIM VERHANDELN WISSEN MUSS (Chris 28.11., docs/design/verhandlungsfenster-laufzeit-28-11.md Abschnitt 2).
 *
 * Chris: „bei verlängerungen muss klar werden, wie die performance der spieler in der season bzw vergangenen seasons war … ABSOLUT keine
 * informationen“. Diese Funktion sammelt fuer das EINE Verhandlungsfenster (Kauf und Verlaengerung) die Leistung der laufenden Saison und
 * der Vorsaisons, den OVR-Verlauf, Form und Moral, Verletzungen, den Rang im Kader (beste 6) und den Marktwert.
 *
 * GEZEIGT = GEBUCHT: nichts wird neu gerechnet. PP der laufenden Saison aus dem Punkte-Ledger (`buildSeasonPointsLedger`, dieselben
 * Punkte wie Bestenliste und Spielerprofil), Vorsaisons aus den Saison-Schnappschuessen (`resolveSnapshotPlayerPerformanceRow`), Form und
 * Moral aus `baueFormMoralAnzeige`, Raenge aus `berechneSpielerRaenge` (Kaderstaerke ueber die besten 6), Marktwert wie im
 * Spielerprofil (`marktwertFuer`, ohne Marktwertmodell `resolvePlayerEconomyContract`).
 *
 * SCOUTING-NEBEL (fremde Spieler beim Kauf, Stufe aus `nebelStufeFuer`, auf dem SERVER vergroebert): PP, Einsaetze, Raenge und Verletzungen
 * sind oeffentlich (Bestenliste, Spielbericht); der OVR steht in festen Stufen (unbekannt 10er, beobachtet 5er, gescoutet exakt), Form und
 * Moral erst gescoutet. Der eigene Kader ist immer gescoutet.
 */
import { verletzungsAngabeFuer, verpasstBisher } from "@/lib/verletzung/verletzungs-anzeige";
import { spieltagNummer } from "@/lib/season/spieltag-kennung";
import { marktwertFuer } from "@/lib/marktwert/marktwert-spielstand";
import { marktwertModellAktivFuer } from "@/lib/resolve/marktwert-modell";
import { gemerktJe } from "@/lib/foundation/rechen-merker";
import type { GameState, Player, RosterEntry } from "@/lib/data/olyDataTypes";
import { resolvePlayerEconomyContract } from "@/lib/foundation/player-economy-contract";
import { buildPlayerRatingContractMap } from "@/lib/foundation/player-rating-contract";
import { buildSharedRankMap, schnappschuesseFuerSpielerhistorie } from "@/lib/foundation/player-discipline-rank-core";
import { buildSeasonPointsLedger } from "@/lib/foundation/season-points-ledger";
import { getSnapshotPlayerPerformances, resolveSnapshotPlayerPerformanceRow } from "@/lib/foundation/snapshot-player-performance";
import { berechneSpielerRaenge, grobBereich, spieltagText } from "@/lib/foundation/spielerprofil-modell";
import { baueFormMoralAnzeige } from "@/lib/lineups/form-moral-anzeige";
import { getLeagueOf, isLeagueSplitActive } from "@/lib/season/league-split";
import { nebelStufeFuer, type NebelStufe } from "@/lib/training/trainings-vorlieben-sicht";

export type VerhandlungsInfoSaison = {
  seasonId: string;
  label: string;
  aktuell: boolean;
  team: string | null;
  ppGesamt: number | null;
  einsaetze: number;
  ppSchnitt: number | null;
  /** Rang nach PP in der Liga (bzw. unter allen, ohne Ligen) und Zahl der Gewerteten. */
  ligaRang: number | null;
  ligaVon: number;
  /** Rang nach PP im Kader seines Teams in dieser Saison. */
  kaderRang: number | null;
  kaderVon: number;
  /** Bis zu drei beste Disziplinen nach PP (Name, PP). */
  besteDisziplinen: Array<{ disziplinId: string; name: string; pp: number }>;
  /** OVR am Saisonende (aktuelle Saison: heute), im Nebel als Stufe. */
  ovr: string | null;
  /** ALLE Disziplinen mit PP (Anzeige „PP je Bereich“ der Verkaufs-Einschätzung; nur gelesen, nie gerechnet). */
  ppJeDisziplin?: Array<{ disziplinId: string; name: string; pp: number }>;
};

export type VerhandlungsInfo = {
  nebelStufe: NebelStufe;
  /** Neueste Saison zuerst, hoechstens vier. */
  saisons: VerhandlungsInfoSaison[];
  /** Veraenderung des OVR von der aeltesten gezeigten Saison bis heute (nur gescoutet). */
  ovrTrend: number | null;
  form: { wort: string; stufe: number } | null;
  moral: { wert: number; wort: string } | null;
  verletzung: { verletzt: boolean; genesend: boolean; text: string | null; dieseSaison: number; gesamt: number };
  kader: {
    /** In wie vielen Disziplinen er zu den besten 6 seines Kaders gehoert (Kaderstaerke) — fuer fremde Spieler: im eigenen Kader. */
    besten6In: number;
    disziplinen: number;
    /** Rang nach OVR im (eigenen bzw. kuenftigen) Kader. */
    ovrRang: number | null;
    kaderGroesse: number;
    /** Rang nach OVR unter allen Spielern der eigenen Liga (bzw. unter allen, ohne Ligen) und deren Zahl; nur für den eigenen Kader, nie im Nebel. */
    ligaOvrRang?: number | null;
    ligaOvrVon?: number;
    /** Gilt fuer den Kader des Betrachters (Kauf) statt fuer den Kader des Spielers. */
    hypothetisch: boolean;
  } | null;
  marktwert: number | null;
  /** PP je Spieltag der laufenden Saison (Anzeige-Verlauf), älteste zuerst. */
  ppVerlauf?: Array<{ matchdayId: string; label: string; pp: number }>;
  /** Alle bisherigen Verletzungen, neueste zuerst (Anzeige-Historie). */
  verletzungsListe?: Array<{ eventId: string; saison: string; spieltag: string; verpasst: number }>;
};

const spieltagSortierung = (id: string) => spieltagNummer(id) ?? 0;
const r1 = (x: number) => Math.round(x * 10) / 10;

function saisonLabel(seasonId: string, name?: string | null): string {
  const nr = /(\d+)\s*$/.exec(seasonId)?.[1];
  return nr ? `Saison ${nr}` : name ?? seasonId;
}

function ovrText(wert: number | null | undefined, stufe: NebelStufe): string | null {
  if (wert == null || !Number.isFinite(wert)) return null;
  return grobBereich(wert, stufe >= 2 ? 0 : stufe === 1 ? 5 : 10);
}

function ligaIdsFuer(gameState: GameState, teamId: string | null): Set<string> | null {
  if (!teamId || !isLeagueSplitActive(gameState)) return null;
  const liga = getLeagueOf(gameState, teamId);
  if (!liga) return null;
  return new Set(gameState.teams.filter((t) => getLeagueOf(gameState, t.teamId) === liga).map((t) => t.teamId));
}

function aktuelleSaison(gameState: GameState, player: Player, teamId: string | null, stufe: NebelStufe, ovrHeute: number | null): { saison: VerhandlungsInfoSaison; jeSpieltag: Map<string, number> } {
  const ledger = buildSeasonPointsLedger(gameState);
  const ppJeSpieler = new Map<string, number>();
  const spieltage = new Set<string>();
  const jeDisziplin = new Map<string, number>();
  const jeSpieltag = new Map<string, number>();
  for (const e of ledger.pointEntries) {
    if (!Number.isFinite(e.points)) continue;
    ppJeSpieler.set(e.playerId, (ppJeSpieler.get(e.playerId) ?? 0) + e.points);
    if (e.playerId === player.id) {
      if (e.matchdayId) {
        spieltage.add(e.matchdayId);
        jeSpieltag.set(e.matchdayId, (jeSpieltag.get(e.matchdayId) ?? 0) + e.points);
      }
      jeDisziplin.set(e.disciplineId, (jeDisziplin.get(e.disciplineId) ?? 0) + e.points);
    }
  }
  const teamVon = new Map(gameState.rosters.map((r) => [r.playerId, r.teamId] as const));
  const liga = ligaIdsFuer(gameState, teamId);
  const ligaSpieler = [...teamVon.entries()].filter(([, t]) => !liga || liga.has(t)).map(([id]) => id);
  const pp = (id: string) => (ppJeSpieler.has(id) ? r1(ppJeSpieler.get(id) ?? 0) : null);
  const ligaRaenge = buildSharedRankMap(ligaSpieler.map((id) => ({ playerId: id, value: pp(id) })));
  const kaderSpieler = teamId ? gameState.rosters.filter((r) => r.teamId === teamId).map((r) => r.playerId) : [];
  const kaderRaenge = buildSharedRankMap(kaderSpieler.map((id) => ({ playerId: id, value: pp(id) })));
  const gesamt = pp(player.id);
  const namen = new Map(gameState.disciplines.map((d) => [d.id, d.name] as const));
  const saison: VerhandlungsInfoSaison = {
    seasonId: gameState.season.id,
    label: saisonLabel(gameState.season.id, gameState.season.name),
    aktuell: true,
    team: teamId ? gameState.teams.find((t) => t.teamId === teamId)?.shortCode ?? null : null,
    ppGesamt: gesamt,
    einsaetze: spieltage.size,
    ppSchnitt: gesamt != null && spieltage.size > 0 ? Math.round((gesamt / spieltage.size) * 100) / 100 : null,
    ligaRang: ligaRaenge.get(player.id) ?? null,
    ligaVon: ligaSpieler.filter((id) => pp(id) != null).length,
    kaderRang: teamId ? kaderRaenge.get(player.id) ?? null : null,
    kaderVon: kaderSpieler.filter((id) => pp(id) != null).length,
    besteDisziplinen: [...jeDisziplin.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([id, punkte]) => ({ disziplinId: id, name: namen.get(id) ?? id, pp: r1(punkte) })),
    ovr: ovrText(ovrHeute, stufe),
    ppJeDisziplin: [...jeDisziplin.entries()].sort((a, b) => b[1] - a[1]).map(([id, punkte]) => ({ disziplinId: id, name: namen.get(id) ?? id, pp: r1(punkte) })),
  };
  return { saison, jeSpieltag };
}

function vorsaisons(gameState: GameState, player: Player, stufe: NebelStufe): VerhandlungsInfoSaison[] {
  const schnappschuesse = schnappschuesseFuerSpielerhistorie(gameState)
    .filter((s) => s.seasonId !== gameState.season.id)
    .sort((a, b) => b.seasonId.localeCompare(a.seasonId, "de", { numeric: true }));
  const aus: VerhandlungsInfoSaison[] = [];
  for (const snap of schnappschuesse) {
    const zeile = resolveSnapshotPlayerPerformanceRow(gameState, snap, player.id);
    if (!zeile) continue;
    const alle = getSnapshotPlayerPerformances(snap);
    const wert = (z: (typeof alle)[number]) => z.pps ?? z.totalPoints ?? z.totalContribution ?? null;
    const ligaTeams = zeile.teamId ? ligaIdsFuer(gameState, zeile.teamId) : null;
    const ligaZeilen = alle.filter((z) => !ligaTeams || (z.teamId != null && ligaTeams.has(z.teamId)));
    const ligaRaenge = buildSharedRankMap(ligaZeilen.map((z) => ({ playerId: z.playerId, value: wert(z) })));
    const kaderZeilen = zeile.teamId ? alle.filter((z) => z.teamId === zeile.teamId) : [];
    const kaderRaenge = buildSharedRankMap(kaderZeilen.map((z) => ({ playerId: z.playerId, value: wert(z) })));
    const gesamt = wert(zeile);
    const einsaetze = zeile.appearances ?? 0;
    aus.push({
      seasonId: snap.seasonId,
      label: saisonLabel(snap.seasonId, snap.seasonName),
      aktuell: false,
      team: zeile.teamCode ?? null,
      ppGesamt: gesamt != null ? r1(gesamt) : null,
      einsaetze,
      ppSchnitt: gesamt != null && einsaetze > 0 ? Math.round((gesamt / einsaetze) * 100) / 100 : null,
      // Derselbe Pool wie `ligaVon` (die Liga des Teams in jener Saison), nicht der gespeicherte Rang ueber alle.
      ligaRang: ligaRaenge.get(player.id) ?? null,
      ligaVon: ligaZeilen.filter((z) => wert(z) != null).length,
      kaderRang: zeile.teamId ? kaderRaenge.get(player.id) ?? null : null,
      kaderVon: kaderZeilen.filter((z) => wert(z) != null).length,
      besteDisziplinen: [...(zeile.disciplineBreakdown ?? [])]
        .filter((d) => d.totalContribution != null)
        .sort((a, b) => (b.totalContribution ?? 0) - (a.totalContribution ?? 0))
        .slice(0, 3)
        .map((d) => ({ disziplinId: d.disciplineId, name: d.disciplineName, pp: r1(d.totalContribution ?? 0) })),
      ovr: ovrText(zeile.ovr ?? null, stufe),
      ppJeDisziplin: [...(zeile.disciplineBreakdown ?? [])]
        .filter((d) => d.totalContribution != null)
        .sort((a, b) => (b.totalContribution ?? 0) - (a.totalContribution ?? 0))
        .map((d) => ({ disziplinId: d.disciplineId, name: d.disciplineName, pp: r1(d.totalContribution ?? 0) })),
    });
    if (aus.length >= 3) break;
  }
  return aus;
}

export function baueVerhandlungsInfo(input: {
  gameState: GameState;
  /** Team des Betrachters (Kaeufer bzw. verlaengerndes Team). */
  viewerTeamId: string;
  player: Player;
  rosterEntry?: RosterEntry | null;
}): VerhandlungsInfo {
  const { gameState, viewerTeamId, player } = input;
  const stufe = nebelStufeFuer(gameState, viewerTeamId, player.id);
  const teamId = input.rosterEntry?.teamId ?? gameState.rosters.find((r) => r.playerId === player.id)?.teamId ?? null;
  // OVR auf DERSELBEN Skala wie die Saison-Schnappschuesse (`ovrNormalized` der Bewertung, wie Spielerprofil und Bestenliste).
  // Vorschau und Buchung einer KI-Verlängerung fragen denselben Spieler auf demselben Stand: die Liga-Bewertung nur einmal rechnen.
  const bewertung = gemerktJe("verhandlung-bewertung", gameState, player.id, () => buildPlayerRatingContractMap(gameState, undefined, { outputOnlyPlayerIds: [player.id] }).get(player.id) ?? null);
  const ovrHeute = typeof bewertung?.ovrNormalized === "number" ? bewertung.ovrNormalized : null;
  const { saison: aktuell, jeSpieltag } = aktuelleSaison(gameState, player, teamId, stufe, ovrHeute);
  const frueher = vorsaisons(gameState, player, stufe);
  const saisons = [aktuell, ...frueher];

  // OVR-Trend nur exakt (gescoutet): aelteste gezeigte Saison mit Wert bis heute.
  let ovrTrend: number | null = null;
  if (stufe >= 2 && ovrHeute != null) {
    const aeltester = [...frueher].reverse().find((s) => s.ovr != null);
    const alt = aeltester ? Number(aeltester.ovr) : null;
    if (alt != null && Number.isFinite(alt)) ovrTrend = r1(ovrHeute - alt);
  }

  const fm = baueFormMoralAnzeige(gameState, player.id);
  const form = stufe >= 2 && fm.formVerfuegbar ? { wort: fm.formWort, stufe: fm.formStufe } : null;
  const moral = stufe >= 2 && fm.moral != null ? { wert: Math.round(fm.moral), wort: fm.moralWort ?? "" } : null;

  const verfuegbar = (gameState.seasonState.playerAvailabilityState ?? []).find((a) => a.playerId === player.id) ?? null;
  const verletzt = verfuegbar?.injuryStatus === "injured";
  const genesend = verfuegbar?.injuryStatus === "recovering";
  const historie = player.injuryHistory ?? [];
  const angabeVerletzt = verletzt ? verletzungsAngabeFuer(gameState, player.id) : null;
  const verletzung = {
    verletzt,
    genesend,
    text: verletzt
      ? `verletzt · nicht einsetzbar${angabeVerletzt ? ` · ${angabeVerletzt.restText}` : verfuegbar?.injuryUntilMatchday ? ` bis ${spieltagText(verfuegbar.injuryUntilMatchday, "Spieltag")}` : ""}`
      : genesend
        ? "genesen, noch im Erholungsfenster"
        : null,
    dieseSaison: historie.filter((h) => h.seasonId === gameState.season.id).length,
    gesamt: historie.length,
  };

  const disziplinIds = gameState.disciplines.map((d) => d.id);
  let kader: VerhandlungsInfo["kader"] = null;
  if (teamId === viewerTeamId) {
    const raenge = berechneSpielerRaenge(gameState, player.id, disziplinIds, viewerTeamId);
    const kaderSpieler = gameState.players.filter((p) => gameState.rosters.some((r) => r.teamId === teamId && r.playerId === p.id));
    const ovrRaenge = buildSharedRankMap(kaderSpieler.map((p) => ({ playerId: p.id, value: typeof p.ovr === "number" ? p.ovr : null })));
    // Liga-Rang nach OVR (Mockup „Liga-Rang OVR“): derselbe Liga-Umfang wie der PP-Rang je Saison (`ligaIdsFuer`).
    const liga = ligaIdsFuer(gameState, teamId);
    const ligaSpieler = gameState.rosters.filter((r) => !liga || liga.has(r.teamId)).map((r) => r.playerId);
    const ovrVon = new Map(gameState.players.map((p) => [p.id, typeof p.ovr === "number" ? p.ovr : null] as const));
    const ligaOvrRaenge = buildSharedRankMap(ligaSpieler.map((id) => ({ playerId: id, value: ovrVon.get(id) ?? null })));
    kader = {
      besten6In: [...raenge.disziplinen.values()].filter((d) => d.inBesten6).length,
      disziplinen: disziplinIds.length,
      ovrRang: ovrRaenge.get(player.id) ?? null,
      kaderGroesse: kaderSpieler.length,
      ligaOvrRang: ligaOvrRaenge.get(player.id) ?? null,
      ligaOvrVon: ligaSpieler.filter((id) => ovrVon.get(id) != null).length,
      hypothetisch: false,
    };
  } else if (stufe >= 1) {
    // Fremder Spieler: wo staende er in MEINEM Kader? Eignung und OVR sind verdeckte Werte — erst ab „beobachtet“.
    const raenge = berechneSpielerRaenge(gameState, player.id, disziplinIds, viewerTeamId);
    const eigene = gameState.players.filter((p) => gameState.rosters.some((r) => r.teamId === viewerTeamId && r.playerId === p.id));
    const mitIhm = [...eigene, player];
    const ovrRaenge = buildSharedRankMap(mitIhm.map((p) => ({ playerId: p.id, value: typeof p.ovr === "number" ? p.ovr : null })));
    const besten6In = raenge.vertragslos
      ? [...raenge.disziplinen.values()].filter((d) => d.beiDirRang != null && d.beiDirRang <= 6).length
      : null;
    kader =
      besten6In != null
        ? { besten6In, disziplinen: disziplinIds.length, ovrRang: stufe >= 2 ? ovrRaenge.get(player.id) ?? null : null, kaderGroesse: mitIhm.length, hypothetisch: true }
        : null;
  }

  // Derselbe Marktwert wie im Spielerprofil: mit Marktwertmodell steht er im Buch, `player.marketValue` ist dann alt.
  const mw = marktwertModellAktivFuer(gameState)
    ? marktwertFuer(gameState, player)
    : resolvePlayerEconomyContract({ player, rosterEntry: input.rosterEntry ?? null }).marketValue;
  return {
    nebelStufe: stufe,
    saisons,
    ovrTrend,
    form,
    moral,
    verletzung,
    kader,
    marktwert: typeof mw === "number" && Number.isFinite(mw) ? Math.round(mw * 100) / 100 : null,
    ppVerlauf: [...jeSpieltag.entries()]
      .map(([matchdayId, pp]) => ({ matchdayId, label: spieltagText(matchdayId), pp: r1(pp) }))
      .sort((a, b) => spieltagSortierung(a.matchdayId) - spieltagSortierung(b.matchdayId)),
    verletzungsListe: [...historie]
      .reverse()
      .map((h) => ({
        eventId: h.eventId,
        saison: saisonLabel(h.seasonId, h.seasonName),
        spieltag: h.matchdayLabel ?? spieltagText(h.matchdayId, "Spieltag"),
        verpasst: verpasstBisher(gameState, { seasonId: h.seasonId, playerId: player.id, matchdayId: h.matchdayId, dauer: h.matchdaysMissed }),
      })),
  };
}
