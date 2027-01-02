/**
 * ARENA-STAND (22.11.): der Arena-Stand je Team im Spielstand (`seasonState.arena`), die Ereignisse je Heimspiel (g.3) und die
 * Buchung der Tageskasse je Spieltag. Die Rechnung selbst steht in `arena-modell.ts` (rein); hier haengt sie am Spielstand.
 *
 * Lesen darf jeder Rechenweg, SCHREIBEN nur der Server: die Buchung beim Spieltagsabschluss (`bucheSpieltagFinanzen`), der Ausbau und
 * die Dauerkarten-Wahl (`/api/arena`, KI-Lauf). Der Stand wirkt nur auf Geld und Fans, nie auf die Wertung.
 */
import { DERBY_AB_INTENSITAET, DERBY_LEBENDIG, derbyAbnutzung, derbyBezeichnung, derbyMatrix, derbyStimmungFaktor, nachbarschaftsFreunde } from "@/lib/rivalries/derby";
import { computeTeamBeliebtheitFromGameState } from "@/lib/economy/team-beliebtheit";
import { fanSchwundFaktor, getTeamFacilityState } from "@/lib/facilities/facility-effects";
import { sponsorBasisJahr } from "@/lib/sponsor/sponsor-settlement-service";
import { ligaDerSaisonVon, ligaZuordnungDerSaison } from "@/lib/season/liga-raenge";
import { RELEGATION_COUNT, getLeagueOf } from "@/lib/season/league-split";
import { aufAbGrenzen, bewegungsPlaetze } from "@/lib/season/auf-abstieg";
import { aufstiegPlayoffFuer } from "@/lib/resolve/aufstieg-playoff";
import { findLeagueMovementLog } from "@/lib/season/league-movement-service";
import { budgetRangFuer, kaderEinesTeams, marketabilityFuer, perzentilFuer, teamErfolgAusSnapshot, gleicheLigaWie } from "@/lib/marketing/marketing-kontext";
import { kaderJahresgehaltAmSpieltag } from "@/lib/finance/finanzen-je-spieltag";
import { findeSpieltagsFixtures } from "@/lib/resolve/battle-mode-pps-duell";
import { buildTeamControlSettingsMap } from "@/lib/foundation/team-control-settings";
import { isBereichDelegiert } from "@/lib/foundation/team-delegation";
import type { GameState } from "@/lib/data/olyDataTypes";
import { vergleicheTabellenKennzahlen } from "@/lib/standings/standings-tiebreaker-policy";
import { tabellenKennzahlenVon } from "@/lib/standings/tabellen-kennzahlen";
import { arenaAusAltemGebaeude, arenaAktiv, gueltigerArenaStempel } from "@/lib/arena/arena-regel";
import { arenaStartAusTabelle } from "@/lib/arena/arena-start-tabelle";
import { arenaSpreizungFuer } from "@/lib/resolve/arena-spreizung";
import { arenaStartTabelleFuer } from "@/lib/resolve/arena-start";
import { fanEinnahmenFaktorFuer } from "@/lib/resolve/einnahmen-fans";
import { topstarFansAktivFuer } from "@/lib/resolve/topstar-fans";
import {
  DAUERKARTEN_ANTEIL,
  EINS_PLAETZE,
  GRUND_PLAETZE,
  ARENA_MASSSTAB_WEIT,
  malMassstab,
  HEIMSPIELE_REFERENZ,
  auslastungFan,
  dauerkartenBasis,
  dauerkartenGeld,
  dauerkartenPlaetze,
  grundNachfrage,
  kiDauerkartenStufe,
  mapBereiche,
  nachfrageJeBereich,
  rechneHeimspiel,
  runde2,
  serieNachSpieltag,
  stimmungNachSpieltag,
} from "@/lib/arena/arena-modell";
import {
  FAN_KONFIG,
  ankerNachSaison,
  erwartetePunkteJeSpieltag,
  fanBilanzAddiere,
  fanGruendeSaisonende,
  fanGruendeSpieltag,
  fanbasisStart,
  sternFans,
  sternGewicht,
  startStadionPlaetze,
  startStadionSchritte,
  topstarZuschlag,
  wendeFanGruendeAn,
} from "@/lib/arena/fan-modell";
import {
  ARENA_BEREICHE,
  type ArenaFanGrund,
  type ArenaKaderMerk,
  type ArenaEreignisZeile,
  type ArenaHeimspiel,
  type ArenaPlaetze,
  type ArenaTeamStand,
  type ArenaTopstarStand,
  type DauerkartenStufe,
} from "@/lib/arena/arena-typen";

export function seasonIdVon(gameState: Pick<GameState, "season" | "seasonState">): string {
  return gameState.seasonState?.seasonId ?? gameState.season?.id ?? "";
}

/** Tabellen-Anteil 0 (letzter) bis 1 (erster) eines Rangs in einer Liga mit `n` Teams. */
export function anteilVonRang(rang: number, n: number): number {
  if (n <= 1) return 0.5;
  return Math.min(1, Math.max(0, 1 - (rang - 1) / (n - 1)));
}

/** Teams und Ligen: `ligaVon` (1/2/null) je Team, `ligaTeams` je Liga. Ohne Liga-Split bilden alle Teams eine Liga (Faktor Liga 2). */
function ligaTeams(gameState: GameState): Map<string, string[]> {
  const aus = new Map<string, string[]>();
  // Die Liga der laufenden Saison: Tabelle und Punkte gehoeren auch nach dem Auf-/Abstieg noch zur alten Zuordnung.
  const ligen = ligaZuordnungDerSaison(gameState);
  for (const t of gameState.teams) {
    const liga = ligen?.[t.teamId] ?? "alle";
    (aus.get(liga) ?? aus.set(liga, []).get(liga)!).push(t.teamId);
  }
  return aus;
}

export function istLiga1(gameState: GameState, teamId: string): boolean {
  return getLeagueOf(gameState, teamId) === "liga1";
}

/** Spieltagsnummern (1-basiert), an denen das Team Heimrecht hat. */
export function heimSpieltage(gameState: GameState, teamId: string): number[] {
  const ids = gameState.season?.matchdayIds ?? [];
  const aus: number[] = [];
  const schedule = gameState.seasonState?.schedule ?? [];
  const heimTage = new Set<string>();
  for (const f of schedule) if (f.homeTeamId === teamId && f.awayTeamId && f.homeTeamId !== f.awayTeamId) heimTage.add(f.matchdayId);
  ids.forEach((id, i) => {
    if (heimTage.has(id)) aus.push(i + 1);
  });
  return aus;
}

/** Zahl der Heimspiele der Saison (Preisgrundlage der Dauerkarten); ohne Spielplan die Referenz 10. */
export function heimspieleDerSaison(gameState: GameState, teamId: string): number {
  const n = heimSpieltage(gameState, teamId).length;
  return n > 0 ? n : HEIMSPIELE_REFERENZ;
}

export function rundeKI(gameState: GameState, teamId: string): boolean {
  const kontrolle = buildTeamControlSettingsMap(gameState.teams, gameState.seasonState.teamControlSettings);
  const e = kontrolle[teamId];
  const modus = e?.controlMode ?? "manual";
  if (modus === "ai" || modus === "passive") return true;
  return isBereichDelegiert(e, "gebaeude");
}

/** Die Liga-Tabelle nach Punkten (laufender Stand), je Liga: Rang 1..n. */
const RAENGE_MEMO = new WeakMap<object, Map<string, { rang: number; n: number }>>();
const SPONSOR_MEMO = new WeakMap<object, Map<string, number>>();

export function ligaRaenge(gameState: GameState): Map<string, { rang: number; n: number }> {
  const gemerkt = RAENGE_MEMO.get(gameState);
  if (gemerkt) return gemerkt;
  const aus = new Map<string, { rang: number; n: number }>();
  const standings = gameState.seasonState?.standings ?? {};
  for (const ids of ligaTeams(gameState).values()) {
    const reihe = [...ids].sort((a, b) => {
      // Punkte, Diff, erzielte Punkte: die eine Kette (`vergleicheTabellenKennzahlen`), dann Teamkennung.
      return vergleicheTabellenKennzahlen(tabellenKennzahlenVon(gameState, a), tabellenKennzahlenVon(gameState, b)) || a.localeCompare(b);
    });
    reihe.forEach((id, i) => aus.set(id, { rang: i + 1, n: reihe.length }));
  }
  RAENGE_MEMO.set(gameState, aus);
  return aus;
}

/** Sponsor-Stufe je Team: 0 (kleinster Sponsor der Liga) bis 1 (groesster), nach der Saisonbasis des Vertrags. */
export function sponsorStufen(gameState: GameState): Map<string, number> {
  const gemerkt = SPONSOR_MEMO.get(gameState);
  if (gemerkt) return gemerkt;
  const aus = new Map<string, number>();
  for (const ids of ligaTeams(gameState).values()) {
    const basis = ids.map((id) => ({ id, b: sponsorBasisJahr(gameState, id) }));
    basis.sort((a, b) => b.b - a.b || a.id.localeCompare(b.id));
    basis.forEach((e, i) => aus.set(e.id, anteilVonRang(i + 1, basis.length)));
  }
  SPONSOR_MEMO.set(gameState, aus);
  return aus;
}

/** Der Arena-Stand eines Teams, den es heute hat: gespeichert oder (noch nicht geschrieben) die Ausgangslage. */
export function holeArenaStand(gameState: GameState, teamId: string): ArenaTeamStand {
  const seasonId = seasonIdVon(gameState);
  const gespeichert = gameState.seasonState?.arena?.[teamId];
  if (gespeichert) {
    if (gespeichert.seasonId === seasonId) return gespeichert;
    // Eine Saison weiter, aber der Wechsel hat den Stand noch nicht fortgeschrieben (z. B. Ladeweg): Plaetze, Fans und Stimmung bleiben.
    return { ...gespeichert, seasonId, dauerkarten: null, heimspiele: [], letzte: gespeichert.heimspiele.slice(-3), ausbauSaison: { steh: 0, sitz: 0, loge: 0 }, stand: 0, serie: 0 };
  }
  return neuerArenaStand(gameState, teamId);
}

/** Matrix-Beliebtheit (TeamIdentity.popularity 1..10) eines Teams; `null` ohne Eintrag. */
function matrixBeliebtheit(gameState: GameState, teamId: string): number | null {
  const p = gameState.teamIdentities?.find((t) => t.teamId === teamId)?.popularity;
  return typeof p === "number" && Number.isFinite(p) ? p : null;
}

/**
 * START-STADION (Chris, 23.11.): Grundarena 4.000 fuer alle plus ein Bonus von 0 bis 3 Schritten (je 1.000 Plaetze) aus einer gedeckelten Mischung:
 * 60 % Beliebtheit/Tradition aus der Team-Matrix, 25 % Liga (Liga 1 vor Liga 2), nur 15 % Budget. Starke Teams starten etwas groesser, muessen
 * aber weiter investieren; das Budget allein vergroessert das Stadion nicht (sonst werden die Starken noch staerker, weil sie Invest sparen).
 */
export function startStadionFuer(gameState: GameState, teamId: string): { plaetze: ArenaPlaetze; schritte: number } {
  const pop = matrixBeliebtheit(gameState, teamId);
  const popAnteil = pop == null ? 0.5 : (pop - 1) / 8;
  const rang = budgetRangFuer(gameState, teamId);
  const budgetAnteil = rang.anzahl > 1 ? 1 - (rang.rang - 1) / (rang.anzahl - 1) : 0.5;
  const schritte = startStadionSchritte(popAnteil, istLiga1(gameState, teamId), budgetAnteil);
  return { plaetze: startStadionPlaetze(GRUND_PLAETZE, schritte), schritte };
}

export function neuerArenaStand(gameState: GameState, teamId: string): ArenaTeamStand {
  const stempel = gueltigerArenaStempel(gameState);
  let plaetze: ArenaPlaetze = startStadionFuer(gameState, teamId).plaetze;
  let umstieg = false;
  if (stempel?.umstieg) {
    const stufe = getTeamFacilityState(gameState, teamId).facilities.arena_upgrade?.level ?? 0;
    plaetze = arenaAusAltemGebaeude(stufe);
    umstieg = stufe > 0;
    if (!umstieg) plaetze = { ...GRUND_PLAETZE };
  }
  // MASSSTAB (24.12., Stempel arenaSpreizung, nur neue Spiele): mehr Plaetze und Fans, billigere Karten. Der Umstieg vom alten Gebaeude bleibt bei 1.
  const massstab = !umstieg && arenaSpreizungFuer(gameState) === "neu" ? ARENA_MASSSTAB_WEIT : 1;
  if (massstab !== 1) plaetze = malMassstab(plaetze, massstab);
  const bel = computeTeamBeliebtheitFromGameState(gameState, teamId).value;
  // START-TABELLE (18.12., Stempel arenaStart): neue Spiele nehmen Stadion UND Start-Fanbasis je Team aus `data/source/team-arena-start.json`
  // (getrennte Zahlen). Der Umstieg vom alten Gebaeude behaelt seine Rechnung; ein Team ohne Eintrag faellt auf die Formel zurueck.
  const tabelle = !umstieg && arenaStartTabelleFuer(gameState) ? arenaStartAusTabelle(teamId, massstab !== 1 ? "neu" : "alt") : null;
  if (tabelle) plaetze = tabelle.plaetze;
  // Fanbasis unabhaengig vom Stadion (23.11.). Umstieg: die Arena ist schon da, die Fans sollen sie fuellen koennen (halbes Haus x Beliebtheit).
  const start = tabelle ? tabelle.fanbasis : Math.round(fanbasisStart(bel, matrixBeliebtheit(gameState, teamId)) * massstab);
  const fans = umstieg ? Math.max(start, Math.round(0.5 * 1.5 * (plaetze.steh + plaetze.sitz) * bel)) : start;
  return {
    plaetze,
    fanbasis: fans,
    ...(massstab !== 1 ? { massstab } : {}),
    fanAnker: fans,
    fanStart: fans,
    fanVerlauf: [fans],
    stimmung: 50,
    serie: 0,
    punkte: gameState.seasonState?.standings?.[teamId]?.points ?? 0,
    stand: 0,
    seasonId: seasonIdVon(gameState),
    dauerkarten: null,
    heimspiele: [],
    letzte: [],
    ausbau: [],
    ausbauSaison: { steh: 0, sitz: 0, loge: 0 },
  };
}

/** Kaderstaerke je Team als Anteil in der Liga (1 = staerkster Kader, 0 = schwaechster): Mittel der besten sechs Spieler nach Rating. */
const STAERKE_MEMO = new WeakMap<object, Map<string, number>>();
export function kaderStaerken(gameState: GameState): Map<string, number> {
  const gemerkt = STAERKE_MEMO.get(gameState);
  if (gemerkt) return gemerkt;
  const aus = new Map<string, number>();
  for (const ids of ligaTeams(gameState).values()) {
    const wert = ids.map((id) => {
      const top = kaderEinesTeams(gameState, id).map((k) => k.player.rating).sort((a, b) => b - a).slice(0, 6);
      return { id, w: top.length ? top.reduce((x, y) => x + y, 0) / top.length : 0 };
    });
    wert.sort((a, b) => b.w - a.w || a.id.localeCompare(b.id));
    wert.forEach((e, i) => aus.set(e.id, anteilVonRang(i + 1, wert.length)));
  }
  STAERKE_MEMO.set(gameState, aus);
  return aus;
}

/**
 * Kauf und Verkauf von Stars (Chris, 23.11.): vergleicht den Kader von heute mit dem gemerkten. Ein Zugang mit Stern-Gewicht (Marketability
 * und Leistung) bringt Fans, ein Abgang (Verkauf oder Vertragsende) kostet sie. Ohne gemerkten Kader wird er ohne Wirkung angelegt;
 * `auffrischen` rechnet die Gewichte der bleibenden Spieler neu (einmal je Saison).
 */
export function kaderDifferenz(gameState: GameState, teamId: string, alt: Record<string, ArenaKaderMerk> | undefined, auffrischen: boolean, massstab = 1): { kader: Record<string, ArenaKaderMerk>; gruende: ArenaFanGrund[] } {
  const kader: Record<string, ArenaKaderMerk> = {};
  const gruende: ArenaFanGrund[] = [];
  for (const { player } of kaderEinesTeams(gameState, teamId)) {
    const bekannt = alt?.[player.id];
    if (bekannt && !auffrischen) {
      kader[player.id] = bekannt;
      continue;
    }
    const w = sternGewicht(marketabilityFuer(gameState, teamId, player), perzentilFuer(gameState, teamId, player.id));
    kader[player.id] = { w, n: player.name };
    if (!bekannt && alt && w >= FAN_KONFIG.sternMin) gruende.push({ id: `kauf:${player.id}`, label: `Kauf ${player.name}`, delta: sternFans(w, true) * massstab });
  }
  if (alt) {
    for (const [id, m] of Object.entries(alt)) {
      if (!(id in kader) && m.w >= FAN_KONFIG.sternMin) gruende.push({ id: `verkauf:${id}`, label: `Verkauf ${m.n}`, delta: sternFans(m.w, false) * massstab });
    }
  }
  return { kader, gruende };
}

/** Die Stammfans: Fanbasis ohne den Topstar-Zuschlag (ohne Regel gleich der Fanbasis). Grundlage von Saisonstart, Anker, Gruenden und KI-Trend. */
export function ohneTopstar(stand: Pick<ArenaTeamStand, "fanbasis" | "topstar">): number {
  return stand.fanbasis / (1 + (stand.topstar?.bonus ?? 0));
}

/** Wer den Zuschlag bewegt hat, fuer die Zeile des Spieltags. */
function topstarGrundLabel(alt: ArenaTopstarStand | undefined, neu: ArenaTopstarStand | undefined): string {
  const vorher = new Set((alt?.stars ?? []).map((s) => s.id));
  const nachher = new Set((neu?.stars ?? []).map((s) => s.id));
  const dazu = (neu?.stars ?? []).filter((s) => !vorher.has(s.id)).map((s) => s.n);
  const weg = (alt?.stars ?? []).filter((s) => !nachher.has(s.id)).map((s) => s.n);
  const teile = [dazu.length ? `Topstar ${dazu.join(", ")}` : "", weg.length ? `Topstar ${weg.join(", ")} weg` : ""].filter(Boolean);
  return teile.join(", ") || "Topstars im Kader";
}

export type SaisonendeErfolg = { rangAnteil: number | null; titel: boolean; aufgestiegen: boolean; abgestiegen: boolean };

/** Der Stand der Fans fuer die naechste Saison: Plaetze, Fanbasis und Stimmung ruecken nach, die Saison-Listen beginnen neu. */
export function arenaStandFuerSaisonwechsel(
  gameState: GameState,
  teamId: string,
  naechsteSaisonId: string,
  endRang: { rang: number; n: number } | null,
  erfolg?: SaisonendeErfolg,
): ArenaTeamStand | null {
  const alt = gameState.seasonState?.arena?.[teamId];
  if (!alt) return null;
  // Finanzkonzept V2, Abschnitt 4: 50 + 0,5 x (S am Saisonende - 50); Titel/Aufstieg +10, Abstieg -10 (hier: Rang 1 und die Abstiegsplaetze).
  let s = alt.stimmung;
  if (endRang) {
    if (endRang.rang === 1) s += 10;
    // Playoff-Regel: fest ab Vorletztem, dazu wer im Duell abgestiegen ist. Alte Regel: die letzten 3 Plaetze.
    else if (
      aufstiegPlayoffFuer(gameState) === "neu"
        ? (erfolg?.abgestiegen ?? false) || endRang.rang >= aufAbGrenzen(endRang.n, true).abstiegVon
        : endRang.rang > endRang.n - RELEGATION_COUNT
    )
      s -= 10;
  }
  // FAN-MODELL ORGANISCH (23.11.): der grosse Schritt am Saisonende (Platz, Platz gegen Erwartung, Titel, Auf- und Abstieg), in der Saison-Schranke.
  const stammfans = ohneTopstar(alt);
  const fanStart = alt.fanStart ?? stammfans;
  const rangAnteil = erfolg?.rangAnteil ?? (endRang ? anteilVonRang(endRang.rang, endRang.n) : null);
  const gruende = fanGruendeSaisonende({
    fanbasis: stammfans,
    rangAnteil,
    erwartungAnteil: alt.erwartung ?? null,
    titel: erfolg?.titel ?? endRang?.rang === 1,
    aufgestiegen: erfolg?.aufgestiegen ?? false,
    abgestiegen: erfolg?.abgestiegen ?? false,
  });
  const w = wendeFanGruendeAn(stammfans, fanStart, gruende);
  const stamm = Math.round(w.fanbasis);
  // Der Topstar-Zuschlag wandert mit in die neue Saison und steht dort als eigener Posten der Bilanz.
  const bonus = alt.topstar?.bonus ?? 0;
  const fanbasis = Math.round(stamm * (1 + bonus));
  return {
    ...alt,
    seasonId: naechsteSaisonId,
    fanbasis,
    fanStart: stamm,
    fanAnker: Math.round(ankerNachSaison(alt.fanAnker ?? fanStart, stamm)),
    fanBilanzVorsaison: fanBilanzAddiere(alt.fanBilanz, w.gruende),
    fanBilanz: fanbasis === stamm ? [] : [{ id: "topstar", label: "Topstars im Kader", delta: fanbasis - stamm }],
    fanLetzte: { tag: 0, seasonId: naechsteSaisonId, delta: Math.round(fanbasis - alt.fanbasis), gruende: w.gruende.map((g) => ({ ...g, delta: Math.round(g.delta * 10) / 10 })) },
    fanVerlauf: [stamm],
    fanTrendVorsaison: fanStart > 0 ? (stamm - fanStart) / fanStart : 0,
    erwartung: undefined,
    stimmung: Math.min(100, Math.max(0, 50 + 0.5 * (s - 50))),
    serie: 0,
    stand: 0,
    punkte: 0,
    dauerkarten: null,
    heimspiele: [],
    letzte: alt.heimspiele.slice(-3).length > 0 ? alt.heimspiele.slice(-3) : alt.letzte,
    ausbauSaison: { steh: 0, sitz: 0, loge: 0 },
    tabelleVorjahr: endRang ? anteilVonRang(endRang.rang, endRang.n) : alt.tabelleVorjahr,
  };
}

/** Alle Arena-Staende fuer die naechste Saison (Teams ohne Stand bekommen ihn erst beim ersten Zugriff). `null`, wenn es keine gibt. */
export function arenaStaendeFuerSaisonwechsel(gameState: GameState, naechsteSaisonId: string): Record<string, ArenaTeamStand> | null {
  const alt = gameState.seasonState?.arena;
  if (!alt || Object.keys(alt).length === 0) return null;
  const raenge = ligaRaenge(gameState);
  // Erfolg der abgelaufenen Saison aus dem Snapshot (Endtabelle, Farb-Meister) und dem Liga-Log (Auf- und Abstieg).
  const seasonId = seasonIdVon(gameState);
  const snap = (gameState.seasonState?.seasonSnapshots ?? []).find((x) => x.seasonId === seasonId);
  const log = findLeagueMovementLog(gameState, seasonId);
  const aufgestiegen = new Set(log?.promotedTeamIds ?? []);
  const abgestiegen = new Set(log?.relegatedTeamIds ?? []);
  const aus: Record<string, ArenaTeamStand> = {};
  for (const teamId of Object.keys(alt)) {
    const zeile = snap?.finalStandings?.find((z) => z.teamId === teamId);
    const n = Math.max(2, ligaTeams(gameState).get(ligaDerSaisonVon(gameState, teamId) ?? "alle")?.length ?? 16);
    const rangAnteil = zeile?.rank != null ? anteilVonRang(zeile.rank, n) : null;
    const stufe = snap ? teamErfolgAusSnapshot(snap, teamId, gleicheLigaWie(gameState, teamId)).stufe : "keiner";
    const neu = arenaStandFuerSaisonwechsel(gameState, teamId, naechsteSaisonId, raenge.get(teamId) ?? null, {
      rangAnteil,
      titel: stufe === "titel",
      aufgestiegen: aufgestiegen.has(teamId),
      abgestiegen: abgestiegen.has(teamId),
    });
    if (neu) aus[teamId] = neu;
  }
  return aus;
}

/* ------------------------------------------------------------------------------------------------ Ereignisse (g.3) */

function hash01(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 1000003) / 1000003;
}

// Derby-Erkennung liegt seit 26.12. in lib/rivalries/derby.ts (auch Moral und Stimmung lesen sie).
export { derbyIntensitaetZwischen } from "@/lib/rivalries/derby";

export const DERBY_FAKTOR: Record<number, number> = { 2: 1.5, 3: 1.7, 4: 1.8, 5: 2.0 };

const gleich = (f: number): ArenaPlaetze => ({ steh: f, sitz: f, loge: f });

export type EreignisKontext = {
  seasonId: string;
  saat: string;
  /** Spieltag des Heimspiels (1-basiert). */
  index: number;
  spieltage: number;
  heimTage: number[];
  gegnerId: string | null;
  derbyIntensitaet: number;
  /** Lebendige Derbys: Wirkung des naechsten Derbys dieser Saison (1 = voll) und Treffen befreundeter Nachbarn. */
  derbyAbnutzung?: number;
  nachbarschaft?: boolean;
  derbyWort?: string;
  eigenRang: number;
  gegnerRang: number | null;
  ligaGroesse: number;
  serie: number;
  /** Plaetze am Tabellenende, um die gebangt wird (Playoff-Regel: 4). Ohne Angabe: die 3 festen Abstiegsplaetze. */
  abstiegsPlaetze?: number;
};

/** Ligaweite Ereignisse, die zwischen dem vorigen Heimspiel des Teams und diesem gewuerfelt wurden. Deterministisch aus der Saat. */
export function ligaEreignisse(saat: string, seasonId: string, vonExklusiv: number, bisInklusiv: number, spieltage: number): ArenaEreignisZeile[] {
  const aus: ArenaEreignisZeile[] = [];
  const feiertag = 3 + Math.floor(hash01(`${saat}:feiertag`) * Math.max(1, spieltage - 4));
  for (let k = vonExklusiv + 1; k <= bisInklusiv; k += 1) {
    if (k === feiertag) aus.push({ id: "feiertag", label: "Feiertag, Volksfest", faktor: gleich(1.3) });
    if (hash01(`${saat}:${seasonId}:unwetter:${k}`) < 0.06) aus.push({ id: "unwetter", label: "Unwetter", faktor: { steh: 0.6, sitz: 0.8, loge: 1 } });
    if (hash01(`${saat}:${seasonId}:streik:${k}`) < 0.03) aus.push({ id: "streik", label: "Streik im Nahverkehr", faktor: gleich(0.7) });
  }
  return aus;
}

type RangKontext = Pick<EreignisKontext, "index" | "eigenRang" | "gegnerRang">;

/** Gegner-Ereignisse aus dem Tabellenstand: „Tabellenführer zu Gast“ oder „Spitzenspiel“. */
function gegnerRangEreignisse(k: RangKontext): ArenaEreignisZeile[] {
  const fuehrer = k.gegnerRang === 1 && k.index >= 5;
  const spitze = !fuehrer && k.index >= 8 && k.gegnerRang != null && (k.gegnerRang <= 3 || Math.abs(k.gegnerRang - k.eigenRang) === 1);
  if (fuehrer) return [{ id: "fuehrer", label: "Tabellenführer zu Gast", faktor: gleich(1.5) }];
  return spitze ? [{ id: "spitze", label: "Spitzenspiel", faktor: gleich(1.4) }] : [];
}

/** Saisonende-Ereignisse aus dem eigenen Tabellenstand: Finale (letztes Heimspiel) und Abstiegskampf (letzte vier). */
function eigenerRangEreignisse(k: Pick<EreignisKontext, "index" | "heimTage" | "eigenRang" | "ligaGroesse" | "abstiegsPlaetze">): ArenaEreignisZeile[] {
  const aus: ArenaEreignisZeile[] = [];
  const pos = k.heimTage.indexOf(k.index);
  const letzteVier = pos >= 0 && pos >= k.heimTage.length - 4;
  if (pos >= 0 && pos === k.heimTage.length - 1 && k.heimTage.length > 1) {
    const geht = k.eigenRang <= 4 || k.eigenRang > k.ligaGroesse - (k.abstiegsPlaetze ?? RELEGATION_COUNT) - 1;
    aus.push({ id: "finale", label: geht ? "Saisonfinale um Titel, Aufstieg oder Abstieg" : "Saisonfinale", faktor: gleich(geht ? 1.6 : 1.3) });
  }
  if (letzteVier && k.eigenRang > k.ligaGroesse - (k.abstiegsPlaetze ?? RELEGATION_COUNT) - 2) aus.push({ id: "abstieg", label: "Abstiegskampf", faktor: gleich(1.25) });
  return aus;
}

/** Zuschauerfaktor eines Derbys; `abnutzung` unter 1 fuer jedes weitere Derby der Saison (lebendige Derbys). */
function derbyZuschauer(intensitaet: number, abnutzung = 1): number {
  return 1 + ((DERBY_FAKTOR[Math.min(5, intensitaet)] ?? 1.5) - 1) * abnutzung;
}

export function ereignisseFuerHeimspiel(k: EreignisKontext): ArenaEreignisZeile[] {
  const aus: ArenaEreignisZeile[] = [];
  const pos = k.heimTage.indexOf(k.index);
  const vorigHeim = pos > 0 ? k.heimTage[pos - 1]! : 0;
  if (k.derbyIntensitaet >= DERBY_AB_INTENSITAET) aus.push({ id: "derby", label: `${k.derbyWort ?? "Derby"} (Intensität ${k.derbyIntensitaet})`, faktor: gleich(derbyZuschauer(k.derbyIntensitaet, k.derbyAbnutzung)) });
  else if (k.nachbarschaft) aus.push({ id: "derby", label: "Nachbarschaftstreffen", faktor: gleich(DERBY_LEBENDIG.freundFaktor) });
  aus.push(...gegnerRangEreignisse(k));
  if (pos === 0) aus.push({ id: "eroeffnung", label: "Saisoneröffnung", faktor: gleich(1.3) });
  aus.push(...eigenerRangEreignisse(k));
  if (k.serie >= 4) aus.push({ id: "siegesserie", label: "Siegesserie", faktor: gleich(1.15) });
  else if (k.serie <= -4) aus.push({ id: "niederlagenserie", label: "Niederlagenserie", faktor: gleich(0.85) });
  aus.push(...ligaEreignisse(k.saat, k.seasonId, vorigHeim, k.index, k.spieltage));
  return aus;
}

/** Ein moeglicher Ereignis-Mix eines kommenden Heimspiels mit seiner Wahrscheinlichkeit. */
export type EreignisAussicht = { faktor: ArenaPlaetze; p: number };

/** Die Verteilung der Tabellen-Ereignisse haengt nur an Spieltag, Stellung des Heimspiels und Ligagroesse, nicht am Klub. */
const RANG_AUSSICHT_MEMO = new Map<string, { zeilen: ArenaEreignisZeile[]; p: number }[]>();

function rangAussichten(index: number, heimTage: number[], n: number, abstiegsPlaetze: number): { zeilen: ArenaEreignisZeile[]; p: number }[] {
  const pos = heimTage.indexOf(index);
  const schluessel = `${index >= 5}|${index >= 8}|${pos === heimTage.length - 1}|${pos >= heimTage.length - 4}|${heimTage.length > 1}|${n}|${abstiegsPlaetze}`;
  const gemerkt = RANG_AUSSICHT_MEMO.get(schluessel);
  if (gemerkt) return gemerkt;
  const faelle = new Map<string, { zeilen: ArenaEreignisZeile[]; p: number }>();
  const paare = Math.max(1, n * (n - 1));
  for (let eigenRang = 1; eigenRang <= n; eigenRang += 1) {
    for (let gegnerRang = 1; gegnerRang <= n; gegnerRang += 1) {
      if (gegnerRang === eigenRang && n > 1) continue;
      const zeilen = [...gegnerRangEreignisse({ index, eigenRang, gegnerRang }), ...eigenerRangEreignisse({ index, heimTage, eigenRang, ligaGroesse: n, abstiegsPlaetze })];
      const id = zeilen.map((z) => z.label).join("|");
      const fall = faelle.get(id);
      if (fall) fall.p += 1 / paare;
      else faelle.set(id, { zeilen, p: 1 / paare });
    }
  }
  const aus = [...faelle.values()];
  RANG_AUSSICHT_MEMO.set(schluessel, aus);
  return aus;
}

/**
 * Was ein kommendes Heimspiel erwarten laesst (Geldregel-Planung, 24.12.): Derby, Saisoneroeffnung und Ligaereignisse stehen mit dem Spielplan
 * fest; die Tabellen-Ereignisse (Spitzenspiel, Tabellenfuehrer, Finale, Abstiegskampf) zaehlen mit ihrer Wahrscheinlichkeit ueber alle Plaetze,
 * weil der Tabellenstand des Spieltags noch offen ist. Serien heben sich auf und zaehlen nicht.
 */
export function heimEreignisAussichten(gameState: GameState, teamId: string, index: number): EreignisAussicht[] {
  const stempel = gueltigerArenaStempel(gameState);
  if (!stempel) return [{ faktor: EINS_PLAETZE, p: 1 }];
  const heimTage = heimSpieltage(gameState, teamId);
  const pos = heimTage.indexOf(index);
  const spieltage = gameState.season?.matchdayIds?.length ?? 0;
  const matchdayId = gameState.season?.matchdayIds?.[index - 1];
  const gegnerId = (gameState.seasonState?.schedule ?? []).find((f) => f.matchdayId === matchdayId && f.homeTeamId === teamId)?.awayTeamId ?? null;
  const derby = gegnerId ? (derbyMatrix(gameState).get(`${teamId}|${gegnerId}`) ?? 0) : 0;
  const fest: ArenaEreignisZeile[] = [];
  if (derby >= DERBY_AB_INTENSITAET) fest.push({ id: "derby", label: derbyBezeichnung(gameState, teamId, gegnerId!), faktor: gleich(derbyZuschauer(derby, derbyAbnutzung(gameState, teamId, matchdayId))) });
  else if (gegnerId && nachbarschaftsFreunde(gameState, teamId, gegnerId)) fest.push({ id: "derby", label: "Nachbarschaftstreffen", faktor: gleich(DERBY_LEBENDIG.freundFaktor) });
  if (pos === 0) fest.push({ id: "eroeffnung", label: "Saisoneröffnung", faktor: gleich(1.3) });
  fest.push(...ligaEreignisse(stempel.saat, seasonIdVon(gameState), pos > 0 ? heimTage[pos - 1]! : 0, index, spieltage));
  const n = ligaRaenge(gameState).get(teamId)?.n ?? 16;
  return rangAussichten(index, heimTage, n, bewegungsPlaetze(aufstiegPlayoffFuer(gameState) === "neu")).map((fall) => ({
    faktor: ereignisProdukt([...fest, ...fall.zeilen]),
    p: fall.p,
  }));
}

/** Produkt der Ereignisse je Platzart, auf 0,5 bis 2,0 begrenzt. */
export function ereignisProdukt(zeilen: readonly ArenaEreignisZeile[]): ArenaPlaetze {
  const p = { ...EINS_PLAETZE };
  for (const z of zeilen) for (const b of ARENA_BEREICHE) p[b] *= z.faktor[b];
  return mapBereiche((b) => Math.min(2, Math.max(0.5, p[b])));
}

/* ------------------------------------------------------------------------------------------------ Dauerkarten */

export function dauerkartenFuer(gameState: GameState, teamId: string, stufe: DauerkartenStufe, standard = false) {
  const stand = holeArenaStand(gameState, teamId);
  const heim = heimspieleDerSaison(gameState, teamId);
  // LIGA-FAKTOR (07.12.): auch das Dauerkarten-Geld traegt den Faktor der Saison.
  const basis = dauerkartenBasis(stand);
  const geld = runde2(dauerkartenGeld(stand.plaetze, stufe, istLiga1(gameState, teamId), heim, stand.massstab, basis) * fanEinnahmenFaktorFuer(gameState, "arena"));
  return {
    seasonId: seasonIdVon(gameState),
    stufe,
    anteil: DAUERKARTEN_ANTEIL[stufe],
    plaetze: dauerkartenPlaetze(stand.plaetze, stufe, basis),
    geld,
    heimspiele: heim,
    ...(standard ? { standard: true as const } : {}),
  };
}

/** Die erwartete Auslastung eines Teams (Steh + Sitz) bei der Stimmung und Fanbasis von heute, ohne Ereignis. Grundlage der KI-Wahl. */
export function erwarteteAuslastung(gameState: GameState, teamId: string): number {
  const stand = holeArenaStand(gameState, teamId);
  const e = rechneHeimspiel({ plaetze: stand.plaetze, fanbasis: stand.fanbasis, stimmung: stand.stimmung, liga1: false, sponsorStufe: 0.5, tabellenAnteil: 0.5, massstab: stand.massstab });
  return auslastungFan(stand.plaetze, e.auslastung);
}

/**
 * Die Wahl, die der erste Spieltag fuer ein Team ohne eigene Wahl bucht: KI und delegierte Teams nach der KI-Regel, Menschen "wenig" (Standard).
 * Buchung und Vorschau (Geldregel, GuV) lesen DIESE Funktion.
 */
export function standardDauerkarten(gameState: GameState, teamId: string) {
  const ki = rundeKI(gameState, teamId);
  return dauerkartenFuer(gameState, teamId, ki ? dauerkartenRegelStufe(gameState, teamId).stufe : "wenig", !ki);
}

/** Die KI-Regel fuer die Stufe mit ihren zwei Gruenden; der Saisonstart empfiehlt dem Menschen dieselbe. */
export function dauerkartenRegelStufe(gameState: GameState, teamId: string): { stufe: DauerkartenStufe; auslastung: number; kasseKnapp: boolean } {
  const spieltage = gameState.season?.matchdayIds?.length ?? 0;
  // Kasse knapp = weniger als zwei Gehaltsraten (Jahresgehalt / N) auf dem Konto: die KI nimmt dann eine Stufe mehr Dauerkarten.
  const kasse = gameState.teams.find((t) => t.teamId === teamId)?.cash ?? 0;
  const rate = spieltage > 0 ? kaderJahresgehaltAmSpieltag(gameState, teamId, null) / spieltage : 0;
  const auslastung = erwarteteAuslastung(gameState, teamId);
  const kasseKnapp = kasse < 2 * rate;
  return { stufe: kiDauerkartenStufe(auslastung, kasseKnapp), auslastung, kasseKnapp };
}

/** Wahl und Gutschrift der Dauerkarten: setzt den Stand und die Kasse. `immerNeu` ersetzt eine fruehere Wahl der Saison (Delta wird nachgebucht). */
export function setzeDauerkarten(gameState: GameState, teamId: string, stufe: DauerkartenStufe, optionen?: { standard?: boolean; jetzt?: string }): GameState {
  const stand = holeArenaStand(gameState, teamId);
  const neu = { ...dauerkartenFuer(gameState, teamId, stufe, optionen?.standard), sofort: true, zeit: optionen?.jetzt ?? new Date().toISOString() };
  const alt = stand.dauerkarten && stand.dauerkarten.seasonId === neu.seasonId ? stand.dauerkarten : null;
  const delta = runde2(neu.geld - (alt?.geld ?? 0));
  return {
    ...gameState,
    teams: delta === 0 ? gameState.teams : gameState.teams.map((t) => (t.teamId === teamId ? { ...t, cash: Math.round((t.cash + delta) * 10) / 10 } : t)),
    seasonState: {
      ...gameState.seasonState,
      arena: { ...(gameState.seasonState.arena ?? {}), [teamId]: { ...stand, dauerkarten: neu } },
    },
  };
}

/* ------------------------------------------------------------------------------------------------ Buchung je Spieltag */

export type ArenaSpieltagTeil = { tickets: number; heim: boolean; gegnerId: string | null; dauerkarten: number };

/**
 * Bereitet die Arena-Buchung eines Spieltags vor (einmal je Aufruf von `bucheSpieltagFinanzen`): Ligen, Raenge, Sponsor-Stufen und
 * die Derby-Matrix werden einmal gerechnet. `team(teamId)` rechnet Heimspiel und Fortschreibung dieses Teams und merkt den neuen
 * Stand; `ergebnis(gameState)` schreibt alle Staende in den Spielstand. `null`, wenn die Arena in dieser Saison nicht gilt.
 *
 * REIHENFOLGE: die Tageskasse rechnet mit dem Stand VOR diesem Spieltag (Stimmung und Fanbasis vom letzten Heimspiel); danach
 * rueckt der Stand fort (Ergebnis des Spieltags, Serie, Fanbasis nach Auslastung). Ein Team, dessen Spieltag schon gebucht ist
 * (`stand >= index`), bucht nichts mehr.
 */
export function bereiteArenaBuchung(gameState: GameState, matchdayId: string, index: number) {
  if (!arenaAktiv(gameState)) return null;
  const stempel = gueltigerArenaStempel(gameState)!;
  const seasonId = seasonIdVon(gameState);
  const raenge = ligaRaenge(gameState);
  const sponsor = sponsorStufen(gameState);
  const derby = derbyMatrix(gameState);
  const fixtures = findeSpieltagsFixtures(gameState, matchdayId);
  const spieltage = gameState.season?.matchdayIds?.length ?? 0;
  const neueStaende: Record<string, ArenaTeamStand> = {};

  const team = (teamId: string): ArenaSpieltagTeil => {
    const stand = holeArenaStand(gameState, teamId);
    if (stand.stand >= index) return { tickets: 0, heim: false, gegnerId: null, dauerkarten: 0 };
    const fixture = fixtures.find((f) => f.homeTeamId === teamId || f.awayTeamId === teamId) ?? null;
    const heim = fixture?.homeTeamId === teamId;
    const gegnerId = fixture ? (heim ? fixture.awayTeamId : fixture.homeTeamId) : null;
    const rang = raenge.get(teamId) ?? { rang: 1, n: 16 };
    const liga1 = istLiga1(gameState, teamId);
    let dauer = stand.dauerkarten?.seasonId === seasonId ? stand.dauerkarten : null;
    let dauerGeld = 0;
    if (index <= 1 && !dauer) {
      dauer = standardDauerkarten(gameState, teamId);
      dauerGeld = dauer.geld;
    }
    let kasse = 0;
    let heimspiel: ArenaHeimspiel | null = null;
    const heimTage = heimSpieltage(gameState, teamId);
    if (heim) {
      const gegnerRang = gegnerId ? (raenge.get(gegnerId)?.rang ?? null) : null;
      const zeilen = ereignisseFuerHeimspiel({
        seasonId,
        saat: stempel.saat,
        index,
        spieltage,
        heimTage,
        gegnerId,
        derbyIntensitaet: gegnerId ? (derby.get(`${teamId}|${gegnerId}`) ?? 0) : 0,
        derbyAbnutzung: derbyAbnutzung(gameState, teamId, matchdayId),
        nachbarschaft: gegnerId != null && nachbarschaftsFreunde(gameState, teamId, gegnerId),
        derbyWort: gegnerId ? derbyBezeichnung(gameState, teamId, gegnerId) : undefined,
        eigenRang: rang.rang,
        gegnerRang,
        ligaGroesse: rang.n,
        serie: stand.serie,
        abstiegsPlaetze: bewegungsPlaetze(aufstiegPlayoffFuer(gameState) === "neu"),
      });
      // Tabellenplatz-Anteil der Logen: bis Spieltag 5 der Rang der Vorsaison, danach der laufende Rang.
      const tabelle = index >= 5 ? anteilVonRang(rang.rang, rang.n) : (stand.tabelleVorjahr ?? 0.5);
      const r = rechneHeimspiel({
        plaetze: stand.plaetze,
        massstab: stand.massstab,
        fanbasis: stand.fanbasis,
        stimmung: stand.stimmung,
        liga1,
        ereignis: ereignisProdukt(zeilen),
        sponsorStufe: sponsor.get(teamId) ?? 0.5,
        tabellenAnteil: tabelle,
        dauer: dauer?.plaetze,
        faktor: fanEinnahmenFaktorFuer(gameState, "arena"),
      });
      kasse = r.tickets;
      heimspiel = {
        seasonId,
        matchdayId,
        matchdayIndex: index,
        gegnerId,
        stimmung: Math.round(stand.stimmung * 10) / 10,
        fanbasis: Math.round(stand.fanbasis),
        plaetze: { ...stand.plaetze },
        nachfrage: mapBereiche((b) => Math.round(r.nachfrage[b])),
        auslastung: mapBereiche((b) => Math.round(r.auslastung[b] * 1000) / 1000),
        kasse: mapBereiche((b) => runde2(r.kasse[b])),
        zuschlag: mapBereiche((b) => Math.round(r.zuschlag[b] * 1000) / 1000),
        ereignisse: zeilen.map((z) => z.label),
        tickets: runde2(r.tickets),
      };
    }
    // Fortschreibung: Ergebnis des Spieltags (Tabellenpunkte), Serie, Stimmung, Fanbasis.
    const punkteJetzt = gameState.seasonState?.standings?.[teamId]?.points ?? stand.punkte;
    // Wurde der Stand erst jetzt angelegt (erster Spieltag), zaehlen die Punkte dieses Spieltags ab 0.
    const punkteBasis = index <= 1 && stand.stand === 0 ? 0 : stand.punkte;
    const delta = punkteJetzt - punkteBasis;
    const serie = serieNachSpieltag(stand.serie, delta);
    // DERBY (26.12., Spur Menschen M4): gegen einen Rivalen zaehlt der Ergebnis-Anteil der Stimmung staerker; ohne Regel oder Derby 1.
    const stimmung = stimmungNachSpieltag(stand.stimmung, delta, heim, serie, derbyStimmungFaktor(gameState, teamId, matchdayId, delta));
    // FAN-MODELL ORGANISCH (23.11.): die Fanbasis haengt nicht am Stadion. Ergebnis gegen die Erwartung der Kaderstaerke, Serien,
    // Rueckzug zum Anker, Kauf und Verkauf von Stars; je Saison zwischen -15 % und +30 % des Saisonstarts.
    const neueSaison = stand.erwartung === undefined;
    const erwartung = stand.erwartung ?? kaderStaerken(gameState).get(teamId) ?? 0.5;
    const diff = kaderDifferenz(gameState, teamId, stand.kader, neueSaison, stand.massstab);
    // TOPSTAR-ZUSCHLAG (Regel `topstarFans`): Saisonstart, Anker und Fan-Gruende rechnen mit den Stammfans OHNE Zuschlag; der Zuschlag kommt obendrauf
    // und ist ein eigener Posten (Aenderung des Zuschlags in Fans). Beim Abgang eines Stars oder beim Rueckweg verschwindet er so exakt.
    const stammfans = ohneTopstar(stand);
    const topstar = topstarFansAktivFuer(gameState, matchdayId) ? topstarZuschlag(diff.kader) : undefined;
    const fanStart = stand.fanStart ?? stammfans;
    const gruende = [
      ...fanGruendeSpieltag({ fanbasis: stammfans, anker: stand.fanAnker ?? stammfans, deltaPunkte: fixture ? delta : null, erwartetePunkte: erwartetePunkteJeSpieltag(erwartung), serie, schwundFaktor: fanSchwundFaktor(gameState, teamId) }),
      ...diff.gruende,
    ];
    const fan = wendeFanGruendeAn(stammfans, fanStart, gruende);
    const fanbasis = fan.fanbasis * (1 + (topstar?.bonus ?? 0));
    const zuschlagDelta = fanbasis - fan.fanbasis - (stand.fanbasis - stammfans);
    const gebucht = Math.abs(zuschlagDelta) < 1e-9 ? fan.gruende : [{ id: "topstar", label: topstarGrundLabel(stand.topstar, topstar), delta: zuschlagDelta }, ...fan.gruende];
    const verlauf = [...(stand.fanVerlauf ?? [Math.round(stand.fanbasis)])];
    while (verlauf.length < index) verlauf.push(verlauf[verlauf.length - 1] ?? Math.round(stand.fanbasis));
    verlauf[index] = Math.round(fanbasis);
    neueStaende[teamId] = {
      ...stand,
      stimmung,
      serie,
      fanbasis,
      fanStart,
      fanAnker: stand.fanAnker ?? stammfans,
      topstar,
      erwartung,
      kader: diff.kader,
      fanBilanz: fanBilanzAddiere(stand.fanBilanz, gebucht),
      fanLetzte: { tag: index, seasonId, delta: fanbasis - stand.fanbasis, gruende: gebucht.map((g) => ({ ...g, delta: Math.round(g.delta * 10) / 10 })).filter((g) => Math.abs(g.delta) >= 0.5) },
      fanVerlauf: verlauf,
      punkte: punkteJetzt,
      stand: index,
      dauerkarten: dauer,
      heimspiele: heimspiel ? [...stand.heimspiele, heimspiel] : stand.heimspiele,
    };
    return { tickets: runde2(kasse), heim, gegnerId, dauerkarten: dauerGeld };
  };

  return {
    team,
    ergebnis: (zustand: GameState): GameState => ({
      ...zustand,
      seasonState: { ...zustand.seasonState, arena: { ...(zustand.seasonState.arena ?? {}), ...neueStaende } },
    }),
  };
}

/**
 * PLAYOFF-HEIMSPIEL (22.12.): die Tageskasse eines Extra-Spieltags, gerechnet wie jedes Heimspiel mit dem Stand nach dem letzten
 * Spieltag. Fanbasis, Stimmung und Serie bleiben stehen. `null` ohne gueltige Arena-Regel.
 */
export function rechnePlayoffHeimspiel(gameState: GameState, teamId: string, gegnerId: string, matchdayId: string): ArenaHeimspiel | null {
  if (!arenaAktiv(gameState)) return null;
  const spieltage = gameState.season?.matchdayIds?.length ?? 0;
  const stand = holeArenaStand(gameState, teamId);
  const raenge = ligaRaenge(gameState);
  const rang = raenge.get(teamId) ?? { rang: 1, n: 16 };
  const index = spieltage + stand.heimspiele.filter((h) => h.matchdayIndex > spieltage).length + 1;
  const zeilen = ereignisseFuerHeimspiel({
    seasonId: seasonIdVon(gameState),
    saat: gueltigerArenaStempel(gameState)!.saat,
    index,
    spieltage,
    // Wie ein Heimspiel mitten in der Schlussphase: Liga-Ereignisse nur seit gestern, weder Eröffnung noch „Saisonfinale“.
    heimTage: [index - 1, index, index + 1],
    gegnerId,
    derbyIntensitaet: derbyMatrix(gameState).get(`${teamId}|${gegnerId}`) ?? 0,
    derbyAbnutzung: derbyAbnutzung(gameState, teamId, matchdayId),
    nachbarschaft: nachbarschaftsFreunde(gameState, teamId, gegnerId),
    derbyWort: derbyBezeichnung(gameState, teamId, gegnerId),
    eigenRang: rang.rang,
    gegnerRang: raenge.get(gegnerId)?.rang ?? null,
    ligaGroesse: rang.n,
    serie: stand.serie,
    abstiegsPlaetze: bewegungsPlaetze(aufstiegPlayoffFuer(gameState) === "neu"),
  });
  const r = rechneHeimspiel({
    plaetze: stand.plaetze,
    massstab: stand.massstab,
    fanbasis: stand.fanbasis,
    stimmung: stand.stimmung,
    liga1: istLiga1(gameState, teamId),
    ereignis: ereignisProdukt(zeilen),
    sponsorStufe: sponsorStufen(gameState).get(teamId) ?? 0.5,
    tabellenAnteil: anteilVonRang(rang.rang, rang.n),
    dauer: stand.dauerkarten?.seasonId === seasonIdVon(gameState) ? stand.dauerkarten.plaetze : undefined,
    faktor: fanEinnahmenFaktorFuer(gameState, "arena"),
  });
  return {
    seasonId: seasonIdVon(gameState),
    matchdayId,
    matchdayIndex: index,
    gegnerId,
    stimmung: Math.round(stand.stimmung * 10) / 10,
    fanbasis: Math.round(stand.fanbasis),
    plaetze: { ...stand.plaetze },
    nachfrage: mapBereiche((b) => Math.round(r.nachfrage[b])),
    auslastung: mapBereiche((b) => Math.round(r.auslastung[b] * 1000) / 1000),
    kasse: mapBereiche((b) => runde2(r.kasse[b])),
    zuschlag: mapBereiche((b) => Math.round(r.zuschlag[b] * 1000) / 1000),
    ereignisse: zeilen.map((z) => z.label),
    tickets: runde2(r.tickets),
  };
}

/** Der Schnitt der letzten drei Heimspiele (diese Saison, sonst die der Vorsaison): Nachfrage und Auslastung je Platzart. */
export function letzteDreiSchnitt(stand: ArenaTeamStand): { n: number; nachfrage: ArenaPlaetze; auslastung: ArenaPlaetze } | null {
  const liste = [...stand.letzte, ...stand.heimspiele].slice(-3);
  if (liste.length === 0) return null;
  const mittel = (f: (h: ArenaHeimspiel) => ArenaPlaetze) => mapBereiche((b) => liste.reduce((s, h) => s + f(h)[b], 0) / liste.length);
  return { n: liste.length, nachfrage: mittel((h) => h.nachfrage), auslastung: mittel((h) => h.auslastung) };
}

/** Nachfrage bei dem Stand von heute (neutrales Ereignis), fuer die Anzeige vor dem ersten Heimspiel. */
export function nachfrageHeute(gameState: GameState, teamId: string): ArenaPlaetze {
  const stand = holeArenaStand(gameState, teamId);
  return nachfrageJeBereich({ plaetze: stand.plaetze, fanbasis: stand.fanbasis, stimmung: stand.stimmung, sponsorStufe: sponsorStufen(gameState).get(teamId) ?? 0.5, tabellenAnteil: ligaTabellenAnteil(gameState, teamId) });
}

export function ligaTabellenAnteil(gameState: GameState, teamId: string): number {
  const r = ligaRaenge(gameState).get(teamId);
  const stand = holeArenaStand(gameState, teamId);
  const index = gameState.season?.currentMatchday ?? 0;
  if (!r) return 0.5;
  return index >= 5 ? anteilVonRang(r.rang, r.n) : (stand.tabelleVorjahr ?? 0.5);
}

export { grundNachfrage };
