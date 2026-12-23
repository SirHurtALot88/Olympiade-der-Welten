/**
 * TRANSFER-BILANZ DES VORSTANDS (Chris 07.12., Freigabe „bau das, 1 ja 2 ja schon buchen 3 ja 4 ja 5 ja“).
 * Doku: docs/design/transfer-bilanz-bau-07-12.md, Entwurf docs/design/transfer-bilanz-vorstand-07-12.md.
 *
 * Zweimal je Saison (nach Spieltag 10 und 20) bewertet der Vorstand jeden Neuzugang eines Teams gegen das, was man beim Kauf
 * erwarten durfte: Leistung (PP je Einsatz gegen das Soll im Marktwert-Band), Preis-Leistung (PP je C Gehalt gegen den Liga-Median),
 * Wertentwicklung (Marktwert jetzt gegen Abloese) und Einsatz (gegen den Kaderschnitt). Gewichte je Vorstandscharakter.
 *
 * GEZEIGT = GEBUCHT: die PP kommen aus dem Punkte-Ledger (`buildSeasonPointsLedger`), genau wie die PP-Anzeige der Spielerlisten;
 * das Ergebnis liegt als `TransferBilanzRecord` im Spielstand (`seasonState.transferBilanzen`), Seite, Meldung, Karte und die
 * Vertrauens-Buchung (`transfer-bilanz-ziel.ts`) lesen nur diesen Datensatz.
 *
 * Reine Funktionen, kein React, kein `process.env` (Regel: `lib/resolve/transfer-bilanz-regel.ts`). Beruehrt die Wertung der Disziplinen nicht.
 */
import { marktwertUeberschreibung } from "@/lib/marktwert/marktwert-spielstand";
import type {
  GameState,
  Player,
  RosterEntry,
  TransferBilanzAnlass,
  TransferBilanzCharakter,
  TransferBilanzFeld,
  TransferBilanzRecord,
  TransferBilanzStufe,
  TransferBilanzZeile,
  TransferErwartungRecord,
  TransferHistoryEntry,
} from "@/lib/data/olyDataTypes";
import { gespraechCharakter } from "@/lib/finance/vorstand-gespraech";
import { getCachedPlayerRatingContractMap } from "@/lib/foundation/player-rating-contract";
import { buildSeasonPointsLedger, type SeasonPlayerPointLedgerEntry } from "@/lib/foundation/season-points-ledger";
import { getMatchdayScoringProgress } from "@/lib/season/season-discipline-schedule";
import { getLeagueOf } from "@/lib/season/league-split";
import { assessPlayerMorale } from "@/lib/morale/player-morale-service";
import { restlaufzeit } from "@/lib/contracts/vertragslaufzeit";
import { vertragsEndSaison } from "@/lib/contracts/vertragsende";
import { transferBilanzLaeuft, transferBilanzWirktFuer } from "@/lib/resolve/transfer-bilanz-regel";
import {
  transferBilanzFuerAnlass,
  TRANSFER_BILANZ_HALBZEIT_SUMME,
  TRANSFER_BILANZ_SAISON_SUMME,
} from "@/lib/board/transfer-bilanz-ziel";

/** Unter so vielen Einsaetzen gibt es kein Urteil (dieselbe Mindestprobe wie `player-board-trust-service.ts`). */
export const TRANSFER_BILANZ_MINDEST_EINSAETZE = 3;
/** Marktwert-Band um den Marktwert am Kauftag, in dem das Soll gesucht wird. */
export const TRANSFER_BILANZ_BAND = 0.2;
/** Mindestzahl Vergleichsspieler im Band; sonst wird das Band verdoppelt, dann gilt die ganze Liga. */
export const TRANSFER_BILANZ_MINDEST_VERGLEICH = 5;
/** Beim Draft in Saison 1 (alle sind neu) tragen nur die besten und schwaechsten diese Zahl an Rasterfeldern. */
const DRAFT_FELDER_JE_SEITE = 3;

export const TRANSFER_BILANZ_GEWICHTE: Record<TransferBilanzCharakter, { leistung: number; preis: number; wert: number; einsatz: number }> = {
  antreiber: { leistung: 55, preis: 15, wert: 10, einsatz: 20 },
  kaufmann: { leistung: 40, preis: 25, wert: 20, einsatz: 15 },
  kassenwart: { leistung: 30, preis: 30, wert: 30, einsatz: 10 },
};

export const TRANSFER_BILANZ_STUFEN: Array<{ stufe: TransferBilanzStufe; wort: string; ab: number | null; text: string }> = [
  { stufe: 5, wort: "Volltreffer", ab: 70, text: "ab 70" },
  { stufe: 4, wort: "Gut angelegt", ab: 58, text: "58 bis 69" },
  { stufe: 3, wort: "Solide", ab: 45, text: "45 bis 57" },
  { stufe: 2, wort: "Enttäuschend", ab: 30, text: "30 bis 44" },
  { stufe: 1, wort: "Fehlgriff", ab: 0, text: "unter 30" },
  { stufe: 0, wort: "Noch kein Urteil", ab: null, text: "unter 3 Einsätzen" },
];

export const TRANSFER_BILANZ_STUFEN_WORT: Record<TransferBilanzStufe, string> = { 0: "Noch kein Urteil", 1: "Fehlgriff", 2: "Enttäuschend", 3: "Solide", 4: "Gut angelegt", 5: "Volltreffer" };

export function stufeFuerBilanzwert(wert: number | null | undefined): TransferBilanzStufe {
  if (wert == null || !Number.isFinite(wert)) return 0;
  return wert >= 70 ? 5 : wert >= 58 ? 4 : wert >= 45 ? 3 : wert >= 30 ? 2 : 1;
}

const r1 = (x: number) => Math.round(x * 10) / 10;
const r2 = (x: number) => Math.round(x * 100) / 100;
const klemme = (x: number, a = 0, b = 100) => Math.max(a, Math.min(b, x));
const endlich = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);

function median(werte: readonly number[]): number | null {
  const s = werte.filter(endlich).sort((a, b) => a - b);
  if (s.length === 0) return null;
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
}

function marktwertVon(spieler: Player | null | undefined, gameState?: GameState | null): number | null {
  // MARKTWERT-MODELL (21.12.): die Bilanz vergleicht Kauf- und heutigen Wert in Marktwerten (nur Stempel `neu`).
  const neu = marktwertUeberschreibung(gameState, spieler);
  if (neu != null) return neu;
  const v = spieler?.displayMarketValue ?? spieler?.marketValue;
  if (!endlich(v)) return null;
  return v > 1000 ? v / 100 : v;
}

/* ============================================================ Erwartung beim Kauf einfrieren */

const erwartungsSchluessel = (seasonId: string, teamId: string, playerId: string) => `${seasonId}|${teamId}|${playerId}`;

function ovrRangImKader(gameState: GameState, teamId: string, playerId: string): { rang: number | null; groesse: number; ovr: number | null } {
  const spieler = new Map(gameState.players.map((p) => [p.id, p] as const));
  const eigen = spieler.get(playerId)?.rating;
  const kader = gameState.rosters.filter((r) => r.teamId === teamId);
  const ovr = endlich(eigen) ? eigen : null;
  if (ovr == null) return { rang: null, groesse: kader.length, ovr: null };
  const besser = kader.filter((r) => r.playerId !== playerId && (spieler.get(r.playerId)?.rating ?? -Infinity) > ovr).length;
  return { rang: 1 + besser, groesse: kader.length, ovr };
}

function kaufEintrag(gameState: GameState, teamId: string, playerId: string): TransferHistoryEntry | null {
  const seasonId = gameState.season.id;
  return (
    gameState.transferHistory.find((h) => h.transferType === "buy" && h.toTeamId === teamId && h.playerId === playerId && h.seasonId === seasonId) ?? null
  );
}

function moralImTeam(gameState: GameState, teamId: string, playerId: string): number | null {
  try {
    const m = assessPlayerMorale({ gameState, playerId, teamId })?.morale;
    return endlich(m) ? Math.round(m) : null;
  } catch {
    return null;
  }
}

function baueErwartung(
  gameState: GameState,
  teamId: string,
  playerId: string,
  quelle: TransferErwartungRecord["quelle"],
  matchdayId: string | null,
  mitMoral: boolean,
): TransferErwartungRecord {
  const { rang, groesse, ovr } = ovrRangImKader(gameState, teamId, playerId);
  const kauf = kaufEintrag(gameState, teamId, playerId);
  const spieler = gameState.players.find((p) => p.id === playerId);
  // Marktwert am Kauftag: der gespeicherte Marktwert des Transfereintrags (exakt), sonst der heutige.
  const mw = endlich(kauf?.marketValue) ? kauf!.marketValue : marktwertVon(spieler, gameState);
  return {
    seasonId: gameState.season.id,
    teamId,
    playerId,
    ovr,
    kaderRang: rang,
    kaderGroesse: groesse,
    marktwert: mw ?? null,
    moral: mitMoral ? moralImTeam(gameState, teamId, playerId) : null,
    quelle,
    matchdayId,
  };
}

function schreibeErwartungen(gameState: GameState, neue: TransferErwartungRecord[]): GameState {
  if (neue.length === 0) return gameState;
  const seasonId = gameState.season.id;
  // Eintraege anderer Saisons fallen beim Schreiben weg (Speicher).
  const behalten = Object.fromEntries(Object.entries(gameState.seasonState.transferErwartungen ?? {}).filter(([k]) => k.startsWith(`${seasonId}|`)));
  for (const e of neue) behalten[erwartungsSchluessel(e.seasonId, e.teamId, e.playerId)] = e;
  return { ...gameState, seasonState: { ...gameState.seasonState, transferErwartungen: behalten } };
}

/**
 * RUECKFALLREGEL: jeder Neuzugang der laufenden Saison ohne eingefrorene Erwartung (KI-Kaeufe, Draft, Kaeufe vor dem Bau) bekommt
 * sie beim naechsten Spieltag, VOR dessen Buchung: OVR-Rang im Kader, Marktwert (vom Transfereintrag, exakt) und Moral dieses Moments.
 * Hoechstens ein Spieltag Training liegt zwischen Kauf und Einfrieren; die Bilanz kennzeichnet das nicht, rechnet aber nie mit
 * einem spaeteren Stand. Rein und idempotent; ohne Neuzugang ohne Erwartung dieselbe Referenz.
 */
export function friereTransferErwartungenEin(gameState: GameState, matchdayId: string | null = null): GameState {
  if (!transferBilanzLaeuft(gameState)) return gameState;
  const seasonId = gameState.season.id;
  const vorhanden = gameState.seasonState.transferErwartungen ?? {};
  const fehlend = gameState.rosters.filter((r) => r.joinedSeasonId === seasonId && !vorhanden[erwartungsSchluessel(seasonId, r.teamId, r.playerId)]);
  if (fehlend.length === 0) return gameState;
  const jeTeam = new Map<string, number>();
  for (const r of fehlend) jeTeam.set(r.teamId, (jeTeam.get(r.teamId) ?? 0) + 1);
  const neue = fehlend.map((r) =>
    // Moral nur, wenn es wenige sind (kein Draft-Massenlauf in Saison 1).
    baueErwartung(gameState, r.teamId, r.playerId, "naechster-spieltag", matchdayId, (jeTeam.get(r.teamId) ?? 0) <= 8),
  );
  return schreibeErwartungen(gameState, neue);
}

/** Beim Kauf selbst (Transfermarkt): friert die Erwartung auf dem Stand NACH dem Kauf ein. `gameState` ist der Stand nach dem Kauf. */
export function friereKaufErwartungEin(gameState: GameState, teamId: string, playerId: string): GameState {
  if (!transferBilanzLaeuft(gameState)) return gameState;
  const seasonId = gameState.season.id;
  if (gameState.seasonState.transferErwartungen?.[erwartungsSchluessel(seasonId, teamId, playerId)]) return gameState;
  const e = baueErwartung(gameState, teamId, playerId, "kauf", gameState.matchdayState?.matchdayId ?? null, true);
  return schreibeErwartungen(gameState, [e]);
}

/* ============================================================ Rechnung */

type Neuzugang = {
  playerId: string;
  roster: RosterEntry | null;
  kauf: TransferHistoryEntry | null;
  quelle: "kauf" | "draft" | "liga";
};

export function neuzugaengeVon(gameState: GameState, teamId: string): Neuzugang[] {
  const seasonId = gameState.season.id;
  const aus = new Map<string, Neuzugang>();
  for (const r of gameState.rosters) {
    if (r.teamId !== teamId || r.joinedSeasonId !== seasonId) continue;
    const kauf = kaufEintrag(gameState, teamId, r.playerId);
    const draft = r.draftPickS1 === true || /draft/i.test(`${kauf?.phase ?? ""} ${kauf?.source ?? ""}`);
    aus.set(r.playerId, { playerId: r.playerId, roster: r, kauf, quelle: draft ? "draft" : kauf?.fromTeamId ? "liga" : "kauf" });
  }
  // Wer in dieser Saison gekauft und schon wieder verkauft wurde, bleibt mit dem Stand bis zum Verkauf in der Liste.
  for (const h of gameState.transferHistory) {
    if (h.transferType !== "buy" || h.toTeamId !== teamId || h.seasonId !== seasonId || aus.has(h.playerId)) continue;
    const imKader = gameState.rosters.some((r) => r.teamId === teamId && r.playerId === h.playerId);
    if (imKader) continue;
    aus.set(h.playerId, { playerId: h.playerId, roster: null, kauf: h, quelle: h.fromTeamId ? "liga" : "kauf" });
  }
  return [...aus.values()];
}

export type TransferBilanzEingang = {
  anlass: TransferBilanzAnlass;
  matchdayId: string;
  now: string;
};

function spieltagsIndizes(gameState: GameState) {
  const ids = gameState.season.matchdayIds ?? [];
  return { ids, gesamt: ids.length, halbzeitIdx: ids.length >= 4 ? Math.floor(ids.length / 2) - 1 : -1, endeIdx: ids.length - 1 };
}

/** Welcher Anlass liegt nach diesem Spieltag? (Halbzeit nach Spieltag 10, Ende nach Spieltag 20; bei 20 Spieltagen.) */
export function transferBilanzAnlassFuer(gameState: GameState, matchdayId: string): TransferBilanzAnlass | null {
  const { ids, halbzeitIdx, endeIdx } = spieltagsIndizes(gameState);
  const idx = ids.indexOf(matchdayId);
  if (idx < 0) return null;
  if (idx === endeIdx) return "ende";
  if (idx === halbzeitIdx) return "halbzeit";
  return null;
}

function ausfallSpieltage(gameState: GameState, teamId: string, playerId: string, gespielt: number): number[] {
  const { ids } = spieltagsIndizes(gameState);
  const tage = new Set<number>();
  for (const e of gameState.seasonState.injuryEvents ?? []) {
    if (e.seasonId !== gameState.season.id || e.playerId !== playerId || e.teamId !== teamId || e.result !== "injured") continue;
    const von = ids.indexOf(e.matchdayId);
    if (von < 0) continue;
    const bisIdx = e.unavailableUntil ? ids.indexOf(e.unavailableUntil) : von + 1;
    const bis = bisIdx > von ? bisIdx : von + 1;
    for (let i = von + 1; i <= bis && i < gespielt; i += 1) tage.add(i);
  }
  // 1-basierte Spieltags-Nummern, aufsteigend.
  return [...tage].map((i) => i + 1).sort((a, b) => a - b);
}

type Einsatzstand = { n: number; pp: number; teambeste: number; top10: number; eintraege: SeasonPlayerPointLedgerEntry[] };

/**
 * Rechnet die Bilanz ALLER Teams zu diesem Anlass. Rein: schreibt nichts. `nurTeamIds` begrenzt die Ausgabe (Rechnung bleibt liga-weit).
 */
export function rechneTransferBilanzen(gameState: GameState, eingang: TransferBilanzEingang, nurTeamIds?: ReadonlySet<string>): TransferBilanzRecord[] {
  const seasonId = gameState.season.id;
  const { ids, gesamt } = spieltagsIndizes(gameState);
  const spieltagIdx = ids.indexOf(eingang.matchdayId);
  const gespielt = spieltagIdx >= 0 ? spieltagIdx + 1 : gesamt;
  const ledger = buildSeasonPointsLedger(gameState, seasonId);
  const eintraege = ledger.pointEntries.filter((e) => e.seasonId === seasonId && (e.matchdayId == null || ids.indexOf(e.matchdayId) < gespielt));
  const spieler = new Map(gameState.players.map((p) => [p.id, p] as const));

  // Liga-weit je Spieler (alle Teams zusammen): Einsaetze und PP fuer das Soll im Marktwert-Band.
  const jeSpieler = new Map<string, { n: number; pp: number }>();
  const jeTeamSpieler = new Map<string, Einsatzstand>();
  const feldGroesse = new Map<string, number>();
  for (const e of eintraege) {
    const a = jeSpieler.get(e.playerId) ?? { n: 0, pp: 0 };
    a.n += 1;
    a.pp += e.points;
    jeSpieler.set(e.playerId, a);
    const k = `${e.teamId}|${e.playerId}`;
    const t = jeTeamSpieler.get(k) ?? { n: 0, pp: 0, teambeste: 0, top10: 0, eintraege: [] };
    t.n += 1;
    t.pp += e.points;
    if (e.rankInTeam === 1) t.teambeste += 1;
    if (e.isTop10) t.top10 += 1;
    t.eintraege.push(e);
    jeTeamSpieler.set(k, t);
    const fk = `${e.matchdayId ?? ""}|${e.disciplineId}`;
    feldGroesse.set(fk, (feldGroesse.get(fk) ?? 0) + 1);
  }
  const vergleich: Array<{ mw: number; ppJe: number; playerId: string }> = [];
  for (const [playerId, a] of jeSpieler) {
    if (a.n < TRANSFER_BILANZ_MINDEST_EINSAETZE) continue;
    const mw = marktwertVon(spieler.get(playerId), gameState);
    if (mw == null) continue;
    vergleich.push({ mw, ppJe: a.pp / a.n, playerId });
  }
  const sollFuer = (playerId: string, mwKauf: number | null): number | null => {
    const andere = vergleich.filter((v) => v.playerId !== playerId);
    if (mwKauf != null && mwKauf > 0) {
      for (const band of [TRANSFER_BILANZ_BAND, TRANSFER_BILANZ_BAND * 2]) {
        const im = andere.filter((v) => Math.abs(v.mw - mwKauf) <= band * mwKauf);
        if (im.length >= TRANSFER_BILANZ_MINDEST_VERGLEICH) return median(im.map((v) => v.ppJe));
      }
    }
    return median(andere.map((v) => v.ppJe));
  };

  // Kaderschnitt je Team: alle Einsaetze des Teams durch die Kadergroesse.
  const kaderGroesse = new Map<string, number>();
  for (const r of gameState.rosters) kaderGroesse.set(r.teamId, (kaderGroesse.get(r.teamId) ?? 0) + 1);
  const teamEinsaetze = new Map<string, number>();
  for (const e of eintraege) teamEinsaetze.set(e.teamId, (teamEinsaetze.get(e.teamId) ?? 0) + 1);
  const kaderschnitt = (teamId: string) => {
    const g = kaderGroesse.get(teamId) ?? 0;
    return g > 0 ? (teamEinsaetze.get(teamId) ?? 0) / g : null;
  };

  const ersteAlle = gameState.teams;
  // Neuzugaenge und PP je C aller Teams (Liga-Median).
  type Roh = { team: string; nz: Neuzugang; stand: Einsatzstand; gehalt: number; imTeam: number; ppJeC: number | null };
  const rohe: Roh[] = [];
  for (const team of ersteAlle) {
    for (const nz of neuzugaengeVon(gameState, team.teamId)) {
      const stand = jeTeamSpieler.get(`${team.teamId}|${nz.playerId}`) ?? { n: 0, pp: 0, teambeste: 0, top10: 0, eintraege: [] };
      const gehalt = nz.roster?.salary ?? nz.kauf?.salary ?? 0;
      const joinIdx = nz.kauf?.matchdayId ? ids.indexOf(nz.kauf.matchdayId) : -1;
      const imTeam = Math.max(0, gespielt - Math.max(0, joinIdx));
      const anteil = gesamt > 0 ? imTeam / gesamt : 0;
      const ppJeC = stand.n > 0 && gehalt > 0 && anteil > 0 ? stand.pp / (gehalt * anteil) : null;
      rohe.push({ team: team.teamId, nz, stand, gehalt, imTeam, ppJeC });
    }
  }
  const medianPpJeC = median(rohe.map((r) => r.ppJeC).filter(endlich));
  const ligaPunkte: Array<[number, number]> = rohe
    .filter((r) => r.stand.n >= TRANSFER_BILANZ_MINDEST_EINSAETZE && r.gehalt > 0)
    .map((r) => [r2(r.gehalt), r2(r.stand.pp / r.stand.n)]);

  // Je Team der Datensatz.
  const ergebnisse: TransferBilanzRecord[] = [];
  const ovrBewertungen = getCachedPlayerRatingContractMap(gameState);
  // Mensch = hat einen menschlichen Besitzer (`ownerId` ungleich "ai"), unabhaengig vom Steuermodus (auch Voll KI delegiert bleibt ein Menschen-Team).
  const istMensch = (teamId: string) => {
    const besitzer = gameState.seasonState.teamControlSettings?.[teamId]?.ownerId;
    return Boolean(gameState.teams.find((t) => t.teamId === teamId)?.humanControlled) || (typeof besitzer === "string" && besitzer !== "" && besitzer !== "ai");
  };
  for (const team of ersteAlle) {
    const { charakter } = gespraechCharakter(gameState, team.teamId);
    const gewichte = TRANSFER_BILANZ_GEWICHTE[charakter];
    const mensch = istMensch(team.teamId);
    const schnitt = kaderschnitt(team.teamId);
    const ppImTeam = [...jeTeamSpieler.entries()].filter(([k]) => k.startsWith(`${team.teamId}|`)).map(([k, v]) => ({ playerId: k.slice(team.teamId.length + 1), pp: v.pp }));
    ppImTeam.sort((a, b) => b.pp - a.pp);

    const zeilen: TransferBilanzZeile[] = rohe
      .filter((r) => r.team === team.teamId)
      .map((r): TransferBilanzZeile => {
        const p = spieler.get(r.nz.playerId);
        const erw = gameState.seasonState.transferErwartungen?.[erwartungsSchluessel(seasonId, team.teamId, r.nz.playerId)] ?? null;
        const abloese = endlich(r.nz.roster?.purchasePrice) ? r.nz.roster!.purchasePrice! : endlich(r.nz.kauf?.fee) ? r.nz.kauf!.fee : 0;
        const mwKauf = erw?.marktwert ?? (endlich(r.nz.kauf?.marketValue) ? r.nz.kauf!.marketValue : null);
        const mwJetzt = marktwertVon(p, gameState);
        const n = r.stand.n;
        const ppJe = n > 0 ? r.stand.pp / n : null;
        const soll = n >= TRANSFER_BILANZ_MINDEST_EINSAETZE ? sollFuer(r.nz.playerId, mwKauf) : null;
        const ausfallTage = ausfallSpieltage(gameState, team.teamId, r.nz.playerId, gespielt);
        const ausfall = ausfallTage.length;
        const einsatzSoll = schnitt != null && r.imTeam > 0 ? schnitt * Math.max(0.1, 1 - ausfall / r.imTeam) * (r.imTeam / Math.max(1, gespielt)) : null;

        const leistung = ppJe != null && soll != null && soll > 0 ? klemme(50 + (100 * (ppJe - soll)) / soll) : null;
        const preis = r.ppJeC != null && medianPpJeC != null && medianPpJeC > 0 ? klemme((50 * r.ppJeC) / medianPpJeC) : null;
        const wert = abloese > 0 && mwJetzt != null ? klemme(50 + 4 * (((mwJetzt - abloese) / abloese) * 100)) : null;
        const einsatz = einsatzSoll != null && einsatzSoll > 0 ? klemme((50 * n) / einsatzSoll) : null;

        let bilanzwert: number | null = null;
        if (n >= TRANSFER_BILANZ_MINDEST_EINSAETZE && leistung != null) {
          const teile: Array<[number | null, number]> = [
            [leistung, gewichte.leistung],
            [preis, gewichte.preis],
            [wert, gewichte.wert],
            [einsatz, gewichte.einsatz],
          ];
          const da = teile.filter((t): t is [number, number] => t[0] != null);
          const summeG = da.reduce((s, t) => s + t[1], 0);
          bilanzwert = summeG > 0 ? r1(da.reduce((s, t) => s + t[0] * t[1], 0) / summeG) : null;
        }
        const felder: TransferBilanzFeld[] = r.stand.eintraege
          .map((e): TransferBilanzFeld => [ids.indexOf(e.matchdayId ?? "") + 1, e.disciplineId, r2(e.points), e.rankInTeam, e.rankInDiscipline, feldGroesse.get(`${e.matchdayId ?? ""}|${e.disciplineId}`) ?? 0])
          .sort((a, b) => a[0] - b[0]);
        const rangPp = ppImTeam.findIndex((x) => x.playerId === r.nz.playerId);
        return {
          playerId: r.nz.playerId,
          playerName: p?.name ?? r.nz.playerId,
          className: p?.className ?? null,
          race: p?.race ?? null,
          // Anzeige-OVR aus der einen Rechenstelle (Liga-Gesamtwert wie in Kader und Profil); fließt in keine Bewertung.
          ovr: endlich(ovrBewertungen.get(r.nz.playerId)?.ovrNormalized) ? r1(ovrBewertungen.get(r.nz.playerId)!.ovrNormalized!) : endlich(p?.rating) ? r1(p!.rating) : null,
          quelle: r.nz.quelle,
          verkauft: !r.nz.roster,
          abloese: r2(abloese),
          gehaltSaison: r2(r.gehalt),
          vertragBisSaison: r.nz.roster ? vertragsEndSaison(gameState, r.nz.roster) : null,
          einsaetze: n,
          teambeste: r.stand.teambeste,
          top10: r.stand.top10,
          pp: r2(r.stand.pp),
          ppJeEinsatz: ppJe != null ? r2(ppJe) : null,
          sollPpJeEinsatz: soll != null ? r2(soll) : null,
          ppJeC: r.ppJeC != null ? r2(r.ppJeC) : null,
          ausfallSpieltage: ausfall,
          ...(ausfall > 0 ? { ausfallTage } : {}),
          kaderRangPp: rangPp >= 0 ? rangPp + 1 : null,
          kaderRangOvrKauf: erw?.kaderRang ?? null,
          kaderGroesse: erw?.kaderGroesse ?? (kaderGroesse.get(team.teamId) ?? 0),
          marktwertKauf: mwKauf != null ? r2(mwKauf) : null,
          marktwertJetzt: mwJetzt != null ? r2(mwJetzt) : null,
          moralKauf: erw?.moral ?? null,
          moralJetzt: mensch && r.nz.roster ? moralImTeam(gameState, team.teamId, r.nz.playerId) : null,
          leistung: leistung != null ? r1(leistung) : null,
          preis: preis != null ? r1(preis) : null,
          wert: wert != null ? r1(wert) : null,
          einsatz: einsatz != null ? r1(einsatz) : null,
          bilanzwert,
          stufe: stufeFuerBilanzwert(bilanzwert),
          lieblinge: (p?.preferredDisciplineIds ?? []).slice(0, 3).map((d) => ({ disciplineId: d, einsaetze: r.stand.eintraege.filter((e) => e.disciplineId === d).length })),
          ...(mensch ? { felder } : {}),
        };
      });

    // Draft in Saison 1 (alle sind neu): Raster nur fuer die drei besten und drei schwaechsten Picks.
    if (mensch && zeilen.length > 8) {
      const bewertet = zeilen.filter((z) => z.bilanzwert != null).sort((a, b) => (b.bilanzwert ?? 0) - (a.bilanzwert ?? 0));
      const behalten = new Set([...bewertet.slice(0, DRAFT_FELDER_JE_SEITE), ...bewertet.slice(-DRAFT_FELDER_JE_SEITE)].map((z) => z.playerId));
      for (const z of zeilen) if (!behalten.has(z.playerId)) delete z.felder;
    }
    zeilen.sort((a, b) => (b.bilanzwert ?? -1) - (a.bilanzwert ?? -1) || b.abloese - a.abloese);

    const bewertet = zeilen.filter((z) => z.bilanzwert != null);
    const abloeseSumme = bewertet.reduce((s, z) => s + z.abloese, 0);
    const gesamtWert =
      bewertet.length === 0
        ? null
        : r1(abloeseSumme > 0 ? bewertet.reduce((s, z) => s + (z.bilanzwert ?? 0) * z.abloese, 0) / abloeseSumme : bewertet.reduce((s, z) => s + (z.bilanzwert ?? 0), 0) / bewertet.length);
    const stufe = stufeFuerBilanzwert(gesamtWert);
    const wirkt = transferBilanzWirktFuer(gameState, eingang.matchdayId);
    const saisonSumme = wirkt ? TRANSFER_BILANZ_SAISON_SUMME[stufe]! : 0;
    const halbzeitSumme = wirkt ? TRANSFER_BILANZ_HALBZEIT_SUMME[stufe]! : 0;
    const bisher = eingang.anlass === "ende" ? transferBilanzFuerAnlass(gameState, team.teamId, "halbzeit") : null;
    const bisherGebucht = bisher?.vertrauen.wirkt ? bisher.vertrauen.gebuchtGesamt : 0;
    const gebuchtGesamt = eingang.anlass === "halbzeit" ? halbzeitSumme : saisonSumme;
    const vorher = gameState.seasonState.boardConfidence?.[team.teamId]?.value ?? null;
    const gebuchtNeu = r2(gebuchtGesamt - bisherGebucht);

    ergebnisse.push({
      seasonId,
      teamId: team.teamId,
      anlass: eingang.anlass,
      matchdayId: eingang.matchdayId,
      spieltag: gespielt,
      spieltageGesamt: gesamt,
      gebuchtAm: eingang.now,
      charakter,
      gewichte,
      zeilen,
      liga: { medianPpJeC: medianPpJeC != null ? r2(medianPpJeC) : null, kaderschnittEinsaetze: schnitt != null ? r1(schnitt) : null, neuzugaenge: rohe.length },
      gesamt: {
        bilanzwert: gesamtWert,
        stufe,
        abloese: r2(zeilen.reduce((s, z) => s + z.abloese, 0)),
        einsaetze: zeilen.reduce((s, z) => s + z.einsaetze, 0),
        pp: r2(zeilen.reduce((s, z) => s + z.pp, 0)),
        wertzuwachs: r2(zeilen.reduce((s, z) => s + (z.marktwertJetzt != null && z.abloese > 0 ? z.marktwertJetzt - z.abloese : 0), 0)),
        bewertet: bewertet.length,
      },
      rang: { liga: null, ligaVon: 0, alle: null, alleVon: 0 },
      vertrauen: { wirkt, saisonSumme, gebuchtGesamt: r2(gebuchtGesamt), gebuchtNeu, vorher, nachher: vorher != null ? r1(klemme(vorher + gebuchtNeu, 1, 10)) : null },
      ...(mensch
        ? {
            kader: ppImTeam.slice(0, 20).map((x) => ({ playerId: x.playerId, name: spieler.get(x.playerId)?.name ?? x.playerId, pp: r2(x.pp), neu: zeilen.some((z) => z.playerId === x.playerId) })),
            ligaPunkte,
          }
        : {}),
    });
  }

  // Rang der Transferphase (1 = beste): in der eigenen Liga und unter allen Teams; nur Teams mit Urteil zaehlen.
  const mitUrteil = ergebnisse.filter((e) => e.gesamt.bilanzwert != null);
  for (const e of ergebnisse) {
    if (e.gesamt.bilanzwert == null) {
      e.rang = { liga: null, ligaVon: 0, alle: null, alleVon: mitUrteil.length };
      continue;
    }
    const tier = getLeagueOf(gameState, e.teamId);
    const gleicheLiga = mitUrteil.filter((x) => (tier ? getLeagueOf(gameState, x.teamId) === tier : true));
    e.rang = {
      liga: 1 + gleicheLiga.filter((x) => (x.gesamt.bilanzwert ?? 0) > (e.gesamt.bilanzwert ?? 0)).length,
      ligaVon: gleicheLiga.length,
      alle: 1 + mitUrteil.filter((x) => (x.gesamt.bilanzwert ?? 0) > (e.gesamt.bilanzwert ?? 0)).length,
      alleVon: mitUrteil.length,
    };
  }
  // Der Rang gilt ueber ALLE Teams; ausgegeben wird nur, was verlangt ist (`nurTeamIds`).
  return nurTeamIds ? ergebnisse.filter((e) => nurTeamIds.has(e.teamId)) : ergebnisse;
}

/* ============================================================ Buchung im Spieltagsweg */

/**
 * NACH DEM BUCHEN EINES SPIELTAGS: ist es Spieltag 10 bzw. 20 und der Spieltag komplett gewertet, wird die Bilanz fuer alle 32 Teams
 * gerechnet und im Spielstand abgelegt (`seasonState.transferBilanzen`). Idempotent: ein schon abgelegter Anlass wird nie neu
 * geschrieben (gebuchte Bilanzen bleiben, auch bei erneutem Buchen des Spieltags). Notbremse und Stempel: siehe Regel-Modul.
 * Das Vertrauen laeuft danach ueber `transferBilanzZielEntwurf` (Vorstandsziel `vorstand-transfer-bilanz`).
 */
export function bucheTransferBilanzNachSpieltag(gameState: GameState, matchdayId: string, now: string = new Date().toISOString()): GameState {
  if (!transferBilanzLaeuft(gameState)) return gameState;
  const anlass = transferBilanzAnlassFuer(gameState, matchdayId);
  if (!anlass) return gameState;
  if (getMatchdayScoringProgress(gameState, matchdayId).completion !== "complete") return gameState;
  const vorhanden = gameState.seasonState.transferBilanzen ?? [];
  const seasonId = gameState.season.id;
  const fehlt = new Set(gameState.teams.map((t) => t.teamId).filter((id) => !vorhanden.some((b) => b.seasonId === seasonId && b.teamId === id && b.anlass === anlass)));
  if (fehlt.size === 0) return gameState;
  const neue = rechneTransferBilanzen(gameState, { anlass, matchdayId, now }, fehlt);
  if (neue.length === 0) return gameState;
  // Aufbewahrt werden die laufende und die vorige Saison; aeltere fallen beim Schreiben weg.
  const nr = Number(/season-(\d+)/i.exec(seasonId)?.[1]);
  const behalten = vorhanden.filter((b) => {
    if (b.seasonId === seasonId) return true;
    const bn = Number(/season-(\d+)/i.exec(b.seasonId)?.[1]);
    return Number.isFinite(nr) && Number.isFinite(bn) ? bn >= nr - 1 : false;
  });
  return { ...gameState, seasonState: { ...gameState.seasonState, transferBilanzen: [...behalten, ...neue] } };
}
