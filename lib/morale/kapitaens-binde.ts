/**
 * KAPITAENS-BINDE JE TEAM (07.12., docs/design/kapitaen-bau-07-12.md): wer traegt heute die Binde, mit welchem Profil, und was bucht das
 * an den Wirkorten Moral, Vorstand, Marketing und Erschoepfung. Die Form-Wirkungen (Spielplan, Nervenstaerke) stehen in
 * `kapitaens-form.ts`, weil sie die Aufstellung brauchen.
 *
 * GILT NUR MIT REGEL "profil" (`kapitaensProfilFuer(gameState)`, Stempel `seasonState.kapitaensProfil`). Mit "alt" gibt jede Funktion hier
 * `null` bzw. die neutrale Wirkung zurueck und die alten Wege (Moral-Puffer, Vorstands-Daempfung aus dem Fuehrungswert) rechnen wie bisher.
 *
 * MENSCH UND KI GLEICH: ist kein Kapitaen ernannt, traegt der Vorschlag aus `kapitaensVorschlag` (dieselbe Funktion, mit der die KI waehlt)
 * die Binde, und die Spieltagsbuchung ernennt ihn fest (`ernenneFehlendeKapitaene`). Ein Spieltag wartet nie. Nichts haengt an einem Team
 * oder Benutzer; jedes Team rechnet fuer sich.
 */
import { gemerkt, merkerAktiv } from "@/lib/foundation/rechen-merker";
import type { GameState, Player, TeamCaptainRecord } from "@/lib/data/olyDataTypes";
import { istEinsetzbar } from "@/lib/fatigue/fatigue-injury-service";
import { getCachedPlayerRatingContractMap, mvsBetrag } from "@/lib/foundation/player-rating-contract";
import { getPlayerClassColor } from "@/lib/lineups/legacy-lineup-modifiers";
import {
  alteKapitaensEffekte,
  berechneKapitaensProfil,
  fuehrungswertAlt,
  gewichteteKapitaensSumme,
  halbiereProfil,
  kapitaensGewichte,
  kapitaensRolleVon,
  kapitaensTraits,
  kapitaensWirkungsWert,
  kombiniereMitVize,
  profilAusStufen,
  stufenOhneGesamtdeckel,
  teamFarbeAusIdentitaet,
  type KapitaensFarbe,
  type KapitaensLage,
  type KapitaensProfil,
} from "@/lib/morale/kapitaens-profil-rechner";
import { getActiveTeamRivalTeamIds } from "@/lib/rivalries/team-rivalries";
import { kapitaensProfilAktiv } from "@/lib/resolve/kapitaens-profil";
import { istPflegeKiKlub } from "@/lib/ai/ki-klub-pflege";
import { kiKlubPflegeAktivFuer } from "@/lib/resolve/ki-klub-pflege";
import { persoenlichkeitsRegelFuer } from "@/lib/resolve/persoenlichkeits-regel";
import { kapitaensFuehrungsZuschlag } from "@/lib/persoenlichkeit/persoenlichkeit-kern";

const runde1 = (x: number) => Math.round(x * 10) / 10;

function kaderVon(gameState: GameState, teamId: string): Player[] {
  if (merkerAktiv()) return alleKader(gameState).get(teamId) ?? [];
  const ids = new Set(gameState.rosters.filter((r) => r.teamId === teamId).map((r) => r.playerId));
  return gameState.players.filter((p) => ids.has(p.id));
}

/** Alle Kader auf einmal (Reihenfolge wie in `players`), statt je Team die ganze Spielerliste zu durchsuchen. */
function alleKader(gameState: GameState): Map<string, Player[]> {
  return gemerkt("kapitaens-kader", gameState, () => {
    const teamsJeSpieler = new Map<string, Set<string>>();
    for (const r of gameState.rosters) {
      const teams = teamsJeSpieler.get(r.playerId);
      if (teams) teams.add(r.teamId);
      else teamsJeSpieler.set(r.playerId, new Set([r.teamId]));
    }
    const kader = new Map<string, Player[]>();
    for (const p of gameState.players) {
      for (const teamId of teamsJeSpieler.get(p.id) ?? []) {
        const liste = kader.get(teamId);
        if (liste) liste.push(p);
        else kader.set(teamId, [p]);
      }
    }
    return kader;
  });
}

export function teamFarbeVon(gameState: Pick<GameState, "teamIdentities">, teamId: string): KapitaensFarbe | null {
  return teamFarbeAusIdentitaet((gameState.teamIdentities ?? []).find((t) => t.teamId === teamId) ?? null);
}

/** Das Profil eines Spielers als Kapitaen dieses Teams (Teamfarbe aus der Identitaet, Klassenfarbe aus `CLASS_COLOR_MAP`). */
export function kapitaensProfilVon(gameState: Pick<GameState, "teamIdentities">, teamId: string, player: Player): KapitaensProfil {
  return berechneKapitaensProfil(player, { teamFarbe: teamFarbeVon(gameState, teamId), klassenFarbe: getPlayerClassColor(player) as KapitaensFarbe | null });
}

/** Der gespeicherte Kapitaens-Datensatz der laufenden Saison (ernannt), sonst null. */
export function gespeicherterKapitaen(gameState: Pick<GameState, "teamCaptains" | "season">, teamId: string): TeamCaptainRecord | null {
  return (gameState.teamCaptains ?? []).find((e) => e.seasonId === gameState.season.id && e.teamId === teamId) ?? null;
}

/** Der naechste nicht gebuchte Spieltag der Saison (der „heutige“). */
export function naechsterSpieltag(gameState: Pick<GameState, "season" | "seasonState">): string | null {
  const gebucht = new Set(
    (gameState.seasonState.matchdayResults ?? [])
      .filter((r) => r.seasonId === gameState.season.id && r.status === "preview_applied")
      .map((r) => r.matchdayId),
  );
  return (gameState.season.matchdayIds ?? []).find((id) => !gebucht.has(id)) ?? null;
}

export function anzahlGebuchterSpieltage(gameState: Pick<GameState, "season" | "seasonState">): number {
  return new Set(
    (gameState.seasonState.matchdayResults ?? [])
      .filter((r) => r.seasonId === gameState.season.id && r.status === "preview_applied")
      .map((r) => r.matchdayId),
  ).size;
}

/** Lage des Teams fuer die KI-Gewichte (Konzept Abschnitt 5). */
export function kapitaensLageVon(gameState: GameState, teamId: string): KapitaensLage {
  const druck = gameState.seasonState.boardConfidence?.[teamId]?.perceivedPressure ?? null;
  const team = gameState.teams.find((t) => t.teamId === teamId);
  const kasse = typeof team?.cash === "number" ? team.cash : null;
  return {
    vorstandsDruckHoch: typeof druck === "number" && druck >= 7,
    rivalImSpielplan: getActiveTeamRivalTeamIds(gameState, teamId).size > 0,
    kasseKnapp: kasse != null && kasse < 10,
  };
}

export type KapitaensVorschlag = { kapitaen: Player; vize: Player | null; kapitaenProfil: KapitaensProfil; kombiniert: KapitaensProfil };

/**
 * FIT FUER DIE BINDE: der Stand VOR dem Spieltag. Wer sich AN diesem Spieltag verletzt, ist in D1 gelaufen und behaelt die Binde fuer den
 * ganzen Spieltag -- so hat der Arena-Vorlauf beide Disziplinen gerechnet. Ohne das wechselte die Binde nach der Buchung von D1 zum Vize,
 * und D2 passte nicht mehr zum Vorlauf (`arena_eingabe_divergenz`). Verletzungen aus Vorspieltagen und Kartensperren zaehlen wie bisher.
 */
function istFuerBindeFit(gameState: GameState, playerId: string, teamId: string, matchdayId: string): boolean {
  if (istEinsetzbar(gameState, playerId, teamId, matchdayId)) return true;
  const eintraege = gameState.seasonState.playerAvailabilityState ?? [];
  const ohneHeute = eintraege.filter((e) => !(e.playerId === playerId && e.injuredAtMatchdayId === matchdayId));
  if (ohneHeute.length === eintraege.length) return false;
  return istEinsetzbar({ ...gameState, seasonState: { ...gameState.seasonState, playerAvailabilityState: ohneHeute } }, playerId, teamId, matchdayId);
}

type VizeKandidat = { p: Player; profil: KapitaensProfil; fit: boolean };

/** Vize = der Spieler, mit dem die gewichtete Summe des kombinierten Profils am hoechsten ist (Gleichstand: Name). */
function besterVize(kapitaenProfil: KapitaensProfil, andere: VizeKandidat[], gewichte: ReturnType<typeof kapitaensGewichte>): { p: Player; kombiniert: KapitaensProfil; wert: number } | null {
  let vize: { p: Player; kombiniert: KapitaensProfil; wert: number } | null = null;
  for (const x of andere) {
    const kombiniert = kombiniereMitVize(kapitaenProfil, x.profil, x.p.name);
    const wert = gewichteteKapitaensSumme(kombiniert, gewichte) + (x.fit ? 0 : -0.01);
    if (!vize || wert > vize.wert + 1e-9 || (Math.abs(wert - vize.wert) < 1e-9 && x.p.name.localeCompare(vize.p.name, "de") < 0)) {
      vize = { p: x.p, kombiniert, wert };
    }
  }
  return vize;
}

/** Vorschlag fuer den Vize zu einem schon gewaehlten Kapitaen (Frage direkt nach dem Ernennen). */
export function kapitaensVizeVorschlag(gameState: GameState, teamId: string, kapitaenId: string): Player | null {
  const kader = kaderVon(gameState, teamId);
  const kap = kader.find((p) => p.id === kapitaenId);
  if (!kap) return null;
  const md = naechsterSpieltag(gameState);
  const andere = kader
    .filter((p) => p.id !== kapitaenId)
    .map((p) => ({ p, profil: kapitaensProfilVon(gameState, teamId, p), fit: md ? istFuerBindeFit(gameState, p.id, teamId, md) : true }));
  return besterVize(kapitaensProfilVon(gameState, teamId, kap), andere, kapitaensGewichte(kapitaensLageVon(gameState, teamId)))?.p ?? null;
}

const vorschlagCache = new WeakMap<object, Map<string, KapitaensVorschlag | null>>();

/**
 * DIE WAHL DER KI (und der Vorschlag fuer Menschen): Kapitaen = hoechste gewichtete Summe; Vize = der Spieler, mit dem die gewichtete Summe
 * des kombinierten Profils am hoechsten ist. Einsatzfaehige zuerst (ein heute Verletzter bekommt die Binde nicht vorgeschlagen).
 * Deterministisch: bei Gleichstand entscheidet der Name.
 */
export function kapitaensVorschlag(gameState: GameState, teamId: string, opts: { ohneSpielerId?: string | null } = {}): KapitaensVorschlag | null {
  const cacheKey = `${teamId}|${opts.ohneSpielerId ?? ""}`;
  let jeState = vorschlagCache.get(gameState);
  if (!jeState) {
    jeState = new Map();
    vorschlagCache.set(gameState, jeState);
  }
  if (jeState.has(cacheKey)) return jeState.get(cacheKey) ?? null;
  const kader = kaderVon(gameState, teamId).filter((p) => p.id !== opts.ohneSpielerId);
  if (kader.length === 0) {
    jeState.set(cacheKey, null);
    return null;
  }
  const md = naechsterSpieltag(gameState);
  const fit = (p: Player) => (md ? istFuerBindeFit(gameState, p.id, teamId, md) : true);
  const gewichte = kapitaensGewichte(kapitaensLageVon(gameState, teamId));
  const profile = kader.map((p) => ({ p, profil: kapitaensProfilVon(gameState, teamId, p), fit: fit(p) }));
  // PERSOENLICHKEIT (16.12., Chris: Fuehrung fliesst in die Kapitaenswahl): mit Regel "neu" zaehlt der Zuschlag aus Fuehrung (und halb Teamgeist)
  // in der Wahl des KAPITAENS. Der Vize-Vergleich unten bleibt bei den Wirkungsstufen. Mit "alt" rechnet die Wahl wie bisher.
  const mitFuehrung = persoenlichkeitsRegelFuer(gameState) === "neu";
  const sortiert = profile
    .map((x) => ({ ...x, wert: gewichteteKapitaensSumme(x.profil, gewichte) + (mitFuehrung ? kapitaensFuehrungsZuschlag(x.p) : 0) }))
    .sort((a, b) => Number(b.fit) - Number(a.fit) || b.wert - a.wert || a.p.name.localeCompare(b.p.name, "de"));
  const kap = sortiert[0];
  const vize = besterVize(kap.profil, sortiert.slice(1), gewichte);
  const ergebnis: KapitaensVorschlag = { kapitaen: kap.p, vize: vize?.p ?? null, kapitaenProfil: kap.profil, kombiniert: vize?.kombiniert ?? kap.profil };
  jeState.set(cacheKey, ergebnis);
  return ergebnis;
}

/**
 * ANZEIGE IM ALTEN MODUS (16.12.): Wer ist der Saison-Kapitaen, wenn das Profil noch nicht gilt?
 * Liest nur den gespeicherten Datensatz (sonst den Vorschlag), rechnet nichts und veraendert nichts.
 * Rein fuer den Reiter: die Wertung kennt diesen Weg nicht.
 */
export function kapitaenAltFormel(gameState: GameState, teamId: string): { kapitaen: Player; vize: Player | null; vorschlag: boolean } | null {
  const kader = kaderVon(gameState, teamId);
  const record = gespeicherterKapitaen(gameState, teamId);
  const gespeichert = record ? kader.find((p) => p.id === record.playerId) ?? null : null;
  if (gespeichert) {
    const vize = record?.vizePlayerId ? kader.find((p) => p.id === record.vizePlayerId) ?? null : null;
    return { kapitaen: gespeichert, vize, vorschlag: false };
  }
  const v = kapitaensVorschlag(gameState, teamId);
  return v ? { kapitaen: v.kapitaen, vize: v.vize, vorschlag: true } : null;
}

export type KapitaensBinde = {
  teamId: string;
  seasonId: string;
  matchdayId: string | null;
  /** Der ernannte (oder vorgeschlagene) Kapitaen. */
  kapitaen: Player;
  vize: Player | null;
  /** Wer heute die Binde traegt (Kapitaen, oder der Vize, solange der Kapitaen verletzt ist oder das Team verlassen hat). */
  traeger: Player;
  /** Ist der Traeger heute einsatzfaehig? `false` nur, wenn der Kapitaen ausfaellt und kein fitter Vize da ist. */
  traegerFit: boolean;
  vertretung: boolean;
  /** Nicht ernannt: der Vorschlag traegt die Binde, die Spieltagsbuchung ernennt ihn fest. */
  vorschlag: boolean;
  /** Erster Spieltag nach einem Wechsel mitten in der Saison: alle Wirkungen halb. */
  halb: boolean;
  /** Profil des Traegers allein (ohne Vize-Zuschlag, ungehalbt). */
  traegerProfil: KapitaensProfil;
  /** Wirksames Profil: Traeger plus halbe beste Wirkung des Vize (nur ohne Vertretung), am Wechsel-Spieltag halbiert. */
  profil: KapitaensProfil;
  record: TeamCaptainRecord | null;
};

const bindeCache = new WeakMap<object, Map<string, KapitaensBinde | null>>();

/**
 * WER TRAEGT DIE BINDE, MIT WELCHEM PROFIL. `matchdayId` = der Spieltag, fuer den gefragt wird (Standard: der naechste nicht gebuchte).
 * Mit Regel "alt" immer null.
 */
export function kapitaensBindeFuer(gameState: GameState, teamId: string, matchdayId?: string | null): KapitaensBinde | null {
  if (!gameState?.seasonState || !kapitaensProfilAktiv(gameState)) return null;
  const md = matchdayId === undefined ? naechsterSpieltag(gameState) : matchdayId;
  const key = `${teamId}|${md ?? ""}`;
  let jeState = bindeCache.get(gameState);
  if (!jeState) {
    jeState = new Map();
    bindeCache.set(gameState, jeState);
  }
  if (jeState.has(key)) return jeState.get(key) ?? null;
  const ergebnis = rechneBinde(gameState, teamId, md);
  jeState.set(key, ergebnis);
  return ergebnis;
}

function rechneBinde(gameState: GameState, teamId: string, md: string | null): KapitaensBinde | null {
  const kader = kaderVon(gameState, teamId);
  if (kader.length === 0) return null;
  const imKader = new Map(kader.map((p) => [p.id, p] as const));
  const record = gespeicherterKapitaen(gameState, teamId);
  let kapitaen = record ? imKader.get(record.playerId) ?? null : null;
  let vize = record?.vizePlayerId ? imKader.get(record.vizePlayerId) ?? null : null;
  let vorschlag = false;
  if (!record) {
    const v = kapitaensVorschlag(gameState, teamId);
    if (!v) return null;
    kapitaen = v.kapitaen;
    vize = v.vize;
    vorschlag = true;
  }
  const fit = (p: Player | null) => Boolean(p) && (md ? istFuerBindeFit(gameState, p!.id, teamId, md) : true);
  let traeger: Player | null = kapitaen && fit(kapitaen) ? kapitaen : null;
  let vertretung = false;
  if (!traeger && vize && (fit(vize) || !kapitaen)) {
    traeger = vize;
    vertretung = true;
  }
  if (!traeger && kapitaen) traeger = kapitaen; // verletzt, kein Vize: die Binde bleibt bei ihm; Form-Wirkungen siehe Regel `kapitaenVerletzt` (kapitaens-form.ts)
  if (!traeger) {
    // Kapitaen hat das Team verlassen und kein Vize: der Vorschlag ohne ihn traegt die Binde (wird bei der Buchung ernannt).
    const v = kapitaensVorschlag(gameState, teamId, { ohneSpielerId: record?.playerId ?? null });
    if (!v) return null;
    kapitaen = v.kapitaen;
    vize = v.vize;
    traeger = v.kapitaen;
    vorschlag = true;
  }
  const traegerProfil = profilFuerSpieler(gameState, teamId, traeger, record);
  const mitVize = !vertretung && vize && vize.id !== traeger.id ? kombiniereMitVize(traegerProfil, profilFuerSpieler(gameState, teamId, vize, record), vize.name) : traegerProfil;
  const halb = Boolean(record?.wechsel && record.wechsel.matchdayId && md && record.wechsel.matchdayId === md && traeger.id === record.playerId);
  return {
    teamId,
    seasonId: gameState.season.id,
    matchdayId: md,
    kapitaen: kapitaen ?? traeger,
    vize: vize && vize.id !== (kapitaen ?? traeger).id ? vize : null,
    traeger,
    traegerFit: fit(traeger),
    vertretung,
    vorschlag,
    halb,
    traegerProfil,
    profil: halb ? halbiereProfil(mitVize) : mitVize,
    record,
  };
}

/**
 * Profil eines Spielers fuer die Binde: aus dem Schnappschuss des Datensatzes, wenn er fuer diesen Spieler einen traegt (gleiche Zahl in
 * Browser und Server), sonst frisch aus den Attributen.
 */
export function profilFuerSpieler(gameState: GameState, teamId: string, player: Player, record: TeamCaptainRecord | null): KapitaensProfil {
  const stand = record?.profilStand;
  if (stand && record) {
    if (record.playerId === player.id && stand.kapitaen) return profilAusStufen(player.id, stand.kapitaenRolle, stand.kapitaen);
    if (record.vizePlayerId === player.id && stand.vize) return profilAusStufen(player.id, stand.vizeRolle ?? kapitaensRolleVon(player), stand.vize);
  }
  return kapitaensProfilVon(gameState, teamId, player);
}

/** Schnappschuss der Profile von Kapitaen und Vize, frisch aus den Attributen (nur auf vollen Daten rufen: Server, eigenes Team). */
export function profilStandVon(gameState: GameState, teamId: string, record: Pick<TeamCaptainRecord, "playerId" | "vizePlayerId">): TeamCaptainRecord["profilStand"] {
  const finde = (id: string | null | undefined) => (id ? gameState.players.find((p) => p.id === id) ?? null : null);
  const kap = finde(record.playerId);
  if (!kap) return null;
  const vize = finde(record.vizePlayerId);
  const kp = kapitaensProfilVon(gameState, teamId, kap);
  const vp = vize ? kapitaensProfilVon(gameState, teamId, vize) : null;
  return { kapitaen: stufenOhneGesamtdeckel(kp), kapitaenRolle: kp.rolle, vize: vp ? stufenOhneGesamtdeckel(vp) : null, vizeRolle: vp?.rolle ?? null };
}

/** Quelle fuer einen automatisch ernannten Vorschlag (vor dem ersten Spieltag frei aenderbar, im Postfach gemeldet). */
export const KAPITAEN_AUTO_QUELLE = "auto_vorschlag";

function besetzeKiBinde(gameState: GameState, teamId: string, record: TeamCaptainRecord, kader: Set<string>): TeamCaptainRecord {
  let neu = record;
  if (!kader.has(neu.playerId)) {
    const nachfolger =
      (neu.vizePlayerId ? gameState.players.find((p) => p.id === neu.vizePlayerId) ?? null : null) ?? kapitaensVorschlag(gameState, teamId)?.kapitaen ?? null;
    if (!nachfolger) return record;
    neu = { ...baueKapitaensDatensatz(gameState, teamId, nachfolger, KAPITAEN_AUTO_QUELLE), vizePlayerId: null, vizePlayerName: null };
  }
  if (!neu.vizePlayerId || neu.vizePlayerId === neu.playerId) {
    const vize = kapitaensVizeVorschlag(gameState, teamId, neu.playerId);
    if (vize) neu = { ...neu, vizePlayerId: vize.id, vizePlayerName: vize.name };
  }
  return neu;
}

/**
 * SERVER: jedes Team hat in einer "profil"-Saison einen Datensatz (fehlt er, wird der Vorschlag mit Vize eingetragen, Quelle
 * `auto_vorschlag`), und jeder Datensatz traegt einen frischen Schnappschuss (Training zaehlt). Gerufen beim Laden und nach jedem Spieltag.
 * Rein und idempotent; gibt dasselbe Objekt zurueck, wenn sich nichts aendert. Mit Regel "alt" unveraendert.
 */
export function aktualisiereKapitaensDatensaetze(gameState: GameState): GameState {
  if (!gameState?.seasonState || !gameState.season?.id || !kapitaensProfilAktiv(gameState)) return gameState;
  const seasonId = gameState.season.id;
  const alle = gameState.teamCaptains ?? [];
  let geaendert = false;
  const neu: TeamCaptainRecord[] = alle.filter((r) => r.seasonId !== seasonId);
  for (const team of gameState.teams ?? []) {
    const kader = new Set(gameState.rosters.filter((r) => r.teamId === team.teamId).map((r) => r.playerId));
    if (kader.size === 0) continue;
    let record = alle.find((r) => r.seasonId === seasonId && r.teamId === team.teamId) ?? null;
    if (!record) {
      const v = kapitaensVorschlag(gameState, team.teamId);
      if (!v) continue;
      record = {
        ...baueKapitaensDatensatz(gameState, team.teamId, v.kapitaen, KAPITAEN_AUTO_QUELLE),
        vizePlayerId: v.vize?.id ?? null,
        vizePlayerName: v.vize?.name ?? null,
      };
      geaendert = true;
    }
    // Vize, der das Team verlassen hat, faellt weg.
    if (record.vizePlayerId && !kader.has(record.vizePlayerId)) {
      record = { ...record, vizePlayerId: null, vizePlayerName: null };
      geaendert = true;
    }
    // KI_KLUB_PFLEGE: ein KI-Klub hat Kapitaen und Vize immer besetzt; nach einem Abgang rueckt jemand nach (Menschen entscheiden selbst).
    if (kiKlubPflegeAktivFuer(gameState) && istPflegeKiKlub(gameState, team.teamId)) {
      const gefuellt = besetzeKiBinde(gameState, team.teamId, record, kader);
      if (gefuellt !== record) {
        record = gefuellt;
        geaendert = true;
      }
    }
    const stand = kader.has(record.playerId) ? profilStandVon(gameState, team.teamId, record) : record.profilStand ?? null;
    if (JSON.stringify(stand ?? null) !== JSON.stringify(record.profilStand ?? null)) {
      record = { ...record, profilStand: stand };
      geaendert = true;
    }
    neu.push(record);
  }
  // Datensaetze von Teams ohne Kader (oder unbekannten Teams) dieser Saison bleiben stehen.
  for (const r of alle) if (r.seasonId === seasonId && !neu.includes(r) && !neu.some((x) => x.teamId === r.teamId)) neu.push(r);
  return geaendert ? { ...gameState, teamCaptains: neu } : gameState;
}

/* ------------------------------------------------------------------------------------------------------------------------------ */
/* Wirkorte (je eine Funktion; Anzeige und Buchung lesen dieselbe).                                                               */
/* ------------------------------------------------------------------------------------------------------------------------------ */

/** RUECKHALT: Moralpunkte weniger Verlust je negativem Ereignis eines Mitspielers (negativ = mehr Verlust). 0 fuer den Traeger selbst. */
export function kapitaensRueckhaltJeEreignis(gameState: GameState, teamId: string, playerId: string): { wert: number; binde: KapitaensBinde } | null {
  const binde = kapitaensBindeFuer(gameState, teamId);
  if (!binde || binde.traeger.id === playerId) return null;
  const wert = kapitaensWirkungsWert("rueckhalt", binde.profil.stufen.rueckhalt);
  return wert === 0 ? null : { wert, binde };
}

/** KABINENFRIEDEN: Anteil (0..1), um den der Aerger aus Forderungen und Bank kleiner wird (negativ = groesser). */
export function kapitaensKabinenfrieden(gameState: GameState, teamId: string): { anteil: number; binde: KapitaensBinde } | null {
  const binde = kapitaensBindeFuer(gameState, teamId);
  if (!binde) return null;
  const anteil = kapitaensWirkungsWert("kabine", binde.profil.stufen.kabine) / 100;
  return anteil === 0 ? null : { anteil, binde };
}

/** Der zuletzt gebuchte Spieltag des Teams in dieser Saison, mit seinen Tagespunkten (Battle: 2/1/0 je Disziplin). */
export function letzterGebuchterSpieltag(gameState: GameState, teamId: string): { matchdayId: string; punkte: number; verloren: boolean } | null {
  const ids = gameState.season.matchdayIds ?? [];
  const ergebnisse = (gameState.seasonState.matchdayResults ?? []).filter((r) => r.seasonId === gameState.season.id && r.status === "preview_applied");
  if (ergebnisse.length === 0) return null;
  const letztes = ergebnisse.reduce((best, r) => (ids.indexOf(r.matchdayId) > ids.indexOf(best.matchdayId) ? r : best), ergebnisse[0]);
  const zeilen = (gameState.seasonState.disciplineResults ?? []).filter((d) => d.matchdayResultId === letztes.id && d.teamId === teamId);
  const mitPunkten = zeilen.filter((d) => typeof d.teamPoints === "number");
  if (mitPunkten.length === 0) return null;
  const punkte = mitPunkten.reduce((s, d) => s + (d.teamPoints ?? 0), 0);
  // Verloren: weniger als die Haelfte der moeglichen Punkte (2 je Disziplin), also weniger als der Gegner.
  return { matchdayId: letztes.matchdayId, punkte, verloren: punkte < mitPunkten.length };
}

/** AUFRICHTEN: Moral fuer den ganzen Kader nach einem verlorenen Spieltag (bis zum naechsten Spieltag). */
export function kapitaensAufrichten(gameState: GameState, teamId: string): { wert: number; matchdayId: string; binde: KapitaensBinde } | null {
  const binde = kapitaensBindeFuer(gameState, teamId);
  if (!binde) return null;
  const letzter = letzterGebuchterSpieltag(gameState, teamId);
  if (!letzter?.verloren) return null;
  const wert = runde1(kapitaensWirkungsWert("aufrichten", binde.profil.stufen.aufrichten));
  return wert === 0 ? null : { wert, matchdayId: letzter.matchdayId, binde };
}

/** DRAHT ZUM VORSTAND: Daempfung des gefuehlten Drucks (positiv = weniger Druck, negativ = mehr), −0,8 … +2,0. */
export function kapitaensVorstandsDaempfung(gameState: GameState, teamId: string): number | null {
  const binde = kapitaensBindeFuer(gameState, teamId);
  if (!binde) return null;
  return runde1(kapitaensWirkungsWert("vorstand", binde.profil.stufen.vorstand));
}

/** STRAHLKRAFT: Prozentpunkte Team-Anteil am Werbegeld (Posten „Kapitän“), −2 … +5. */
export function kapitaensStrahlkraft(gameState: GameState, teamId: string): { punkte: number; text: string } | null {
  const binde = kapitaensBindeFuer(gameState, teamId);
  if (!binde) return null;
  const punkte = runde1(kapitaensWirkungsWert("strahl", binde.profil.stufen.strahl));
  return { punkte, text: `${binde.traeger.name} · Strahlkraft ${binde.profil.stufen.strahl.toLocaleString("de-DE")}${binde.vertretung ? " (Vize trägt die Binde)" : ""}` };
}

/** HAERTE: Faktor auf den Erschoepfungs-Aufbau je Einsatz (1 − 1,5 % je Stufe; 0,925 … 1,03). */
export function kapitaensHaerteFaktor(gameState: GameState, teamId: string): number {
  const binde = kapitaensBindeFuer(gameState, teamId);
  if (!binde) return 1;
  return 1 - kapitaensWirkungsWert("haerte", binde.profil.stufen.haerte) / 100;
}

/* ------------------------------------------------------------------------------------------------------------------------------ */
/* Alter Weg (Regel "alt"): ein Datensatz mit Fuehrungswert, eine Formel.                                                         */
/* ------------------------------------------------------------------------------------------------------------------------------ */

/** Datensatz eines Spielers als Kapitaen (Fuehrungswert, alte Effekte, Rolle). Die EINE Stelle fuer alle Schreibwege. */
export function baueKapitaensDatensatz(gameState: GameState, teamId: string, player: Player, source: string): TeamCaptainRecord {
  const mvs = mvsBetrag(getCachedPlayerRatingContractMap(gameState).get(player.id));
  const fuehrung = fuehrungswertAlt(player, mvs);
  const traits = kapitaensTraits(player);
  return {
    seasonId: gameState.season.id,
    teamId,
    playerId: player.id,
    playerName: player.name,
    leadershipScore: fuehrung,
    style: kapitaensRolleVon(player),
    effects: alteKapitaensEffekte(fuehrung),
    traitSignals: traits.filter((t) => ["eloquent", "motivated", "ambitious", "disciplined", "resourceful", "loyal", "renegade", "scandalous", "gambler"].includes(t)).slice(0, 4),
    source,
  };
}
