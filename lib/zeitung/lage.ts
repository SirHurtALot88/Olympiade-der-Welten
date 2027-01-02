/**
 * Was die Zeitung aus dem Spielstand liest, einmal je Ausgabe zusammengesucht. Nur oeffentliche Zahlen: Tabelle, Ergebnisse,
 * Einsaetze, Verletzungen, Kaderstaerke-Rang, Weltfaktor. Kassen, Vertraege, Scouting und Trainingsdaten fremder Klubs nie.
 */
import { ausfallDauerFuer } from "@/lib/verletzung/verletzungs-anzeige";
import { mitEhemaligen } from "@/lib/alter/ehemalige";
import { getPlayerPortraitMediaModel, getTeamLogoModel } from "@/lib/data/mediaAssets";
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { duellErgebnisAnzeige } from "@/lib/foundation/ergebnis-anzeige";
import { buildSeasonPointsLedger } from "@/lib/foundation/season-points-ledger";
import { buildTeamControlSettingsMap } from "@/lib/foundation/team-control-settings";
import type { ErgebnisTeile } from "@/lib/resolve/ergebnis-teile";
import { kalenderFuer } from "@/lib/season/saison-kalender";
import { getMatchdayScoringProgress } from "@/lib/season/season-discipline-schedule";
import { getLeagueOf } from "@/lib/season/league-split";
import { baueTabellenVerlauf } from "@/lib/standings/tabellen-verlauf";
import { disziplin, klubSatz, spielerSatz, type KlubSatz, type SpielerSatz } from "@/lib/zeitung/sprache";
import type { Bild } from "@/lib/zeitung/typen";

export type Klub = KlubSatz & { id: string; name: string; mensch: boolean; fans: number; staerkeRang: number | null; bild: Bild };
export type Spieler = SpielerSatz & { id: string; name: string; klubId: string; klasse: string; bild: Bild; roh: Player };

/** Ein Disziplin-Duell einer Paarung, aus Sicht von `a`. */
export type DuellZeile = {
  disziplinId: string;
  punkteA: number;
  punkteB: number;
  /** Skala 0–10 je Seite: nur zum Vergleichen über Disziplinen hinweg, gedruckt wird `zahlen`. */
  a: number;
  b: number;
  /** Das Ergebnis, wie es die Spieltagswertung zeigt (82 und 70, Zeiten, besiegte Gegner), [a, b]; `null` ohne gebuchte Zahl. */
  zahlen: [string, string] | null;
  /** Gespeicherte Anteile beider Seiten [a, b] (`lib/resolve/ergebnis-teile.ts`); fehlt bei älteren Spielen. */
  teile?: [ErgebnisTeile | null, ErgebnisTeile | null];
};
export type Paarung = { a: string; b: string; duelle: DuellZeile[]; punkteA: number; punkteB: number };
export type Auftritt = {
  klubId: string;
  spielerId: string;
  disziplinId: string;
  wert: number;
  pp: number;
  support: number;
  /** Gebuchter Platz im Starterfeld der Disziplin (wie Spieltagswertung und Profil), 0 ohne Platz. */
  platz: number;
};
export type Tag = {
  nr: number;
  matchdayId: string;
  disziplinen: string[];
  paarungen: Paarung[];
  /** Einsaetze der Klubs dieser Liga. */
  auftritte: Auftritt[];
  /** Einsaetze aller Klubs beider Ligen (Einordnung eines Spielers, Kasten „Aus Liga 2“). */
  alleAuftritte: Auftritt[];
  /** Teampunkte je Klub an diesem Spieltag. */
  punkte: Map<string, number>;
  /** `spieltage` ist die gebuchte Dauer (nur zum Gewichten); im Text steht `dauer`. */
  verletzte: Array<{ klubId: string; spielerId: string; spieltage: number; dauer: { min: number; max: number }; diagnose: string | null }>;
  /** Zuschauer je Heimspiel dieses Spieltags (nur Klubs dieser Liga). */
  zuschauer: Array<{ klubId: string; personen: number; ausverkauft: boolean }>;
};

/** Ein vollzogener Wechsel dieser Saison. `tag` = Nummer des Spieltags, vor dem er gebucht wurde. */
export type Wechsel = { spielerId: string; vonId: string | null; zuId: string | null; abloese: number; tag: number };

export type Saison = {
  saveId: string;
  nummer: number;
  liga: number | null;
  klubs: Map<string, Klub>;
  /** Klubs der anderen Liga (nur Tabelle). */
  andere: Map<string, Klub>;
  spieler: (id: string) => Spieler | null;
  tage: Tag[];
  wechsel: Wechsel[];
  /** Nach diesem Spieltag ist Halbzeit (Halbzeit-Sonderausgabe, Fenster zur Saisonmitte). */
  halbzeit: number;
  /** Letzter Spieltag der Saison (Schlussausgabe). */
  letzterSpieltag: number;
  /** Spiel mit Saisonkalender: die Zeitung bringt nur Aussergewoehnliches und Folgenreiches (Gesamtkonzept P9). */
  auswahlNeu: boolean;
  disziplinName: (id: string) => ReturnType<typeof disziplin>;
  gameState: GameState;
};

export type Rangzeile = { klub: Klub; rang: number; punkte: number };

export type LigaNummer = 1 | 2;

/**
 * Wo die Zeitung spielt, unabhaengig davon, wer sie liest: die gespielte Liga ist jede Liga mit mindestens einem Klub eines
 * Menschen. `haupt` = die mit den meisten (bei Gleichstand Liga 1), `beide` = Menschen in beiden Ligen. Ohne Ligateilung `null`.
 */
export function zeitungsLigen(gameState: GameState): { haupt: LigaNummer | null; beide: boolean } {
  const kontrolle = buildTeamControlSettingsMap(gameState.teams, gameState.seasonState.teamControlSettings);
  const menschen = [0, 0];
  let geteilt = false;
  for (const team of gameState.teams) {
    const liga = getLeagueOf(gameState, team.teamId);
    if (liga == null) continue;
    geteilt = true;
    if (kontrolle[team.teamId]?.controlMode === "manual" && kontrolle[team.teamId]?.ownerId) menschen[liga === "liga1" ? 0 : 1]! += 1;
  }
  if (!geteilt) return { haupt: null, beide: false };
  return { haupt: menschen[1]! > menschen[0]! ? 2 : 1, beide: menschen[0]! > 0 && menschen[1]! > 0 };
}

/** Nur Spieltage, an denen beide Disziplinen gebucht sind: die Zeitung erscheint NACH dem Spieltag. */
export function fertigeSpieltage(gameState: GameState): number[] {
  return gameState.season.matchdayIds
    .map((id, i) => ({ id, nr: i + 1 }))
    .filter(({ id }) => getMatchdayScoringProgress(gameState, id).completion === "complete")
    .map(({ nr }) => nr);
}

function paarschluessel(a: string, b: string) {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

export function ladeSaison(gameState: GameState, input: { saveId: string; liga: LigaNummer | null }): Saison {
  gameState = mitEhemaligen(gameState);
  const seasonId = gameState.season.id;
  const nummer = Number(seasonId.replace(/\D+/g, "")) || 1;
  const liga = input.liga;
  const tier = liga === 1 ? "liga1" : liga === 2 ? "liga2" : null;
  const kontrolle = buildTeamControlSettingsMap(gameState.teams, gameState.seasonState.teamControlSettings);
  const identitaet = new Map((gameState.teamIdentities ?? []).map((t) => [t.teamId, t]));
  const staerke = (gameState.seasonState.teamStrengthRankCaptures ?? []).find((c) => c.seasonId === seasonId);
  const staerkeRang = new Map((staerke?.records ?? []).map((r) => [r.teamId, r.totalRank]));

  const klubs = new Map<string, Klub>();
  const andere = new Map<string, Klub>();
  for (const team of gameState.teams) {
    const logo = getTeamLogoModel(team);
    const k: Klub = {
      ...klubSatz(team.teamId, team.name),
      id: team.teamId,
      name: team.name,
      mensch: kontrolle[team.teamId]?.controlMode === "manual" && Boolean(kontrolle[team.teamId]?.ownerId),
      fans: identitaet.get(team.teamId)?.popularity ?? 0,
      staerkeRang: staerkeRang.get(team.teamId) ?? null,
      bild: { art: "klub", id: team.teamId, src: logo.src, initialen: logo.initials },
    };
    const t = getLeagueOf(gameState, team.teamId);
    (tier == null || t === tier ? klubs : andere).set(team.teamId, k);
  }

  const spielerById = new Map(gameState.players.map((p) => [p.id, p]));
  const kaderKlub = new Map(gameState.rosters.map((r) => [r.playerId, r.teamId]));
  const spielerCache = new Map<string, Spieler | null>();
  const spieler = (id: string): Spieler | null => {
    if (spielerCache.has(id)) return spielerCache.get(id)!;
    const p = spielerById.get(id);
    let s: Spieler | null = null;
    if (p) {
      const bild = getPlayerPortraitMediaModel(p);
      s = {
        ...spielerSatz(p.id, p.name, p.gender),
        id: p.id,
        name: p.name,
        klubId: kaderKlub.get(p.id) ?? "",
        klasse: p.className ?? "",
        bild: { art: "spieler", id: p.id, src: bild.previewSrc ?? bild.src, initialen: bild.initials },
        roh: p,
      };
    }
    spielerCache.set(id, s);
    return s;
  };

  const ledger = buildSeasonPointsLedger(gameState, seasonId);
  const ergebnisse = (gameState.seasonState.matchdayResults ?? []).filter((r) => r.seasonId === seasonId && r.status === "preview_applied");
  const tage: Tag[] = [];
  for (const nr of fertigeSpieltage(gameState)) {
    const matchdayId = gameState.season.matchdayIds[nr - 1]!;
    const resultIds = new Set(ergebnisse.filter((r) => r.matchdayId === matchdayId).map((r) => r.id));
    const zeilen = (gameState.seasonState.disciplineResults ?? []).filter((z) => resultIds.has(z.matchdayResultId));
    const punkteJeKlub = new Map<string, number>();
    const paarungen = new Map<string, Paarung>();
    for (const z of zeilen) {
      punkteJeKlub.set(z.teamId, (punkteJeKlub.get(z.teamId) ?? 0) + (z.teamPoints ?? 0));
    }
    for (const z of zeilen) {
      if (!klubs.has(z.teamId) || !z.opponentTeamId || z.teamId > z.opponentTeamId) continue;
      const gegen = zeilen.find((x) => x.teamId === z.opponentTeamId && x.disciplineId === z.disciplineId);
      if (!gegen) continue;
      const key = paarschluessel(z.teamId, z.opponentTeamId);
      const paarung = paarungen.get(key) ?? { a: z.teamId, b: z.opponentTeamId, duelle: [], punkteA: 0, punkteB: 0 };
      const e1 = z.ergebnisNormiert;
      const anzeige = duellErgebnisAnzeige({
        disciplineId: z.disciplineId,
        seiten: z.duellSeiten,
        anzeige: z.ergebnisAnzeige,
        wertungsModus: z.wertungsModus,
        gewichthebenFormat: z.gewichthebenFormat,
      });
      paarung.duelle.push({
        disziplinId: z.disciplineId,
        punkteA: z.teamPoints ?? 0,
        punkteB: gegen.teamPoints ?? 0,
        a: e1?.[0] ?? 0,
        b: e1?.[1] ?? 0,
        zahlen: anzeige.eigen != null && anzeige.gegner != null ? [anzeige.eigen, anzeige.gegner] : null,
        teile: [z.teile ?? null, gegen.teile ?? null],
      });
      paarungen.set(key, paarung);
    }
    // „3 zu 1“ sind die Tagespunkte beider Klubs wie in der Spieltagswertung, auch die aus einer Vierergruppe.
    for (const p of paarungen.values()) {
      p.punkteA = punkteJeKlub.get(p.a) ?? 0;
      p.punkteB = punkteJeKlub.get(p.b) ?? 0;
    }
    const alleAuftritte: Auftritt[] = (gameState.seasonState.playerDisciplinePerformances ?? [])
      .filter((p) => resultIds.has(p.matchdayResultId))
      .map((p) => ({
        klubId: p.teamId,
        spielerId: p.playerId,
        disziplinId: p.disciplineId,
        wert: p.finalPlayerScore,
        pp: ledger.pointEntriesByPerformanceId.get(p.id)?.points ?? 0,
        support: p.support?.gegeben ?? 0,
        platz: p.rankInDiscipline ?? 0,
      }));
    const auftritte = alleAuftritte.filter((a) => klubs.has(a.klubId));
    const disziplinen = [...new Set(zeilen.sort((x, y) => x.disciplineSide.localeCompare(y.disciplineSide)).map((z) => z.disciplineId))];
    const verletzte = (gameState.seasonState.injuryEvents ?? [])
      .filter((e) => e.seasonId === seasonId && e.matchdayId === matchdayId && e.result === "injured" && klubs.has(e.teamId))
      .map((e) => ({ klubId: e.teamId, spielerId: e.playerId, spieltage: e.unavailableForMatchdays ?? 1, dauer: ausfallDauerFuer(gameState, { seasonId, playerId: e.playerId, matchdayId, dauer: e.unavailableForMatchdays ?? 1 }), diagnose: e.diagnose ?? null }));
    const zuschauer = [...klubs.keys()].flatMap((id) => {
      const heim = gameState.seasonState.arena?.[id]?.heimspiele.find((h) => h.seasonId === seasonId && h.matchdayId === matchdayId);
      if (!heim) return [];
      const arten = ["steh", "sitz", "loge"] as const;
      const personen = Math.round(arten.reduce((s, a) => s + heim.plaetze[a] * heim.auslastung[a], 0));
      const ausverkauft = arten.every((a) => heim.plaetze[a] === 0 || heim.auslastung[a] >= 0.995);
      return [{ klubId: id, personen, ausverkauft }];
    });
    tage.push({ nr, matchdayId, disziplinen, paarungen: [...paarungen.values()], auftritte, alleAuftritte, punkte: punkteJeKlub, verletzte, zuschauer });
  }

  // Wechsel der Saison, ohne die Auffuellung beim Draft. Kauf und Verkauf desselben Wechsels zaehlen einmal.
  const gesehen = new Set<string>();
  const wechsel: Wechsel[] = [];
  for (const t of gameState.transferHistory ?? []) {
    if (t.seasonId !== seasonId || t.source === "ai_roster_fill" || t.transferType === "contract_exit" || t.aufloesung) continue;
    const i = gameState.season.matchdayIds.indexOf(t.matchdayId ?? "");
    const schluessel = `${t.playerId}|${t.fromTeamId}|${t.toTeamId}|${t.matchdayId}`;
    if (i < 0 || gesehen.has(schluessel)) continue;
    gesehen.add(schluessel);
    wechsel.push({ spielerId: t.playerId, vonId: t.fromTeamId, zuId: t.toTeamId, abloese: t.fee, tag: i + 1 });
  }

  const namen = new Map(gameState.disciplines.map((d) => [d.id, d.name]));
  return { saveId: input.saveId, nummer, liga, klubs, andere, spieler, tage, wechsel, halbzeit: Math.floor(gameState.season.matchdayIds.length / 2), letzterSpieltag: gameState.season.matchdayIds.length, auswahlNeu: kalenderFuer(gameState) !== null, disziplinName: (id) => disziplin(id, namen.get(id) ?? id), gameState };
}

/**
 * Tabelle nach Spieltag `nr`: Plaetze und Punkte aus derselben Quelle wie Saisonstand und Spieltagswertung
 * (`lib/standings/tabellen-verlauf.ts`). Traegt die Tabelle den Spieltag nicht, ordnet die Summe der Teampunkte.
 */
export function tabelle(saison: Saison, klubs: Map<string, Klub>, nr: number): Rangzeile[] {
  const matchdayId = saison.tage.find((t) => t.nr === nr)?.matchdayId;
  const verlauf = baueTabellenVerlauf(saison.gameState);
  const stand = matchdayId ? verlauf.nach[verlauf.matchdayIds.indexOf(matchdayId)] : undefined;
  const zeilen = [...klubs.values()].map((klub) => ({
    klub,
    punkte: stand?.get(klub.id)?.punkte ?? saison.tage.filter((t) => t.nr <= nr).reduce((s, t) => s + (t.punkte.get(klub.id) ?? 0), 0),
    platz: stand?.get(klub.id)?.rang ?? null,
  }));
  zeilen.sort((x, y) => (x.platz ?? 99) - (y.platz ?? 99) || y.punkte - x.punkte || x.klub.name.localeCompare(y.klub.name, "de"));
  return zeilen.map((z, i) => ({ klub: z.klub, punkte: z.punkte, rang: i + 1 }));
}
