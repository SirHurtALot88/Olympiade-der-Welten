import { createHash } from "node:crypto";
import zlib from "node:zlib";

import type Database from "better-sqlite3";

/**
 * SAISON-CHRONIK (Chris, 31.12.): „Wenn ich 20 Seasons spiele, dann will ich genau sehen, wann welcher Spieler wohin gewechselt ist, was er
 * gemacht hat ...“ Nichts, was man nachschlagen koennte, geht verloren. Der laufende Spielstand bleibt klein (Saisonwechsel leert,
 * `rueckblick-kompakt.ts` verdichtet, Listen werden gekappt), die vollen Zeilen liegen gepackt in der Tabelle `saison_chronik`,
 * eine Zeile je Saison und Art, und werden nur gelesen, wenn jemand sie ansieht (`leseSaisonChronik`).
 *
 * ZWEI WEGE HINEIN, beide in der Speicher-Transaktion, bevor der neue Stand geschrieben wird:
 *  - SAISON-ARTEN (Auftritte, Aufstellungen, Training ...): beim Saisonwechsel aus dem noch gespeicherten alten Stand, und bei jedem
 *    Speichern, solange der Abschluss-Rueckblick der laufenden Saison schon da ist.
 *  - LAUFENDE ARTEN (gekappte Listen: Zeitung, Chronik, Angebote ...): bei jedem Speichern, wenn sich die Liste geaendert hat.
 * Zusammenfuehren statt ersetzen: was einmal in der Chronik steht, verschwindet nie, ein spaeterer duennerer Eintrag nimmt kein Feld weg.
 *
 * Rueckweg `OLY_SAISON_CHRONIK=aus` (nur Server): nichts wird mehr abgelegt, vorhandene Zeilen bleiben.
 */

export const SAISON_CHRONIK_TABELLE = "saison_chronik";

export function saisonChronikAktiv(env: Record<string, string | undefined> = process.env): boolean {
  return env.OLY_SAISON_CHRONIK?.trim().toLowerCase() !== "aus";
}

type Zeile = Record<string, any>;
/** Die Teile eines Spielstands, aus denen die Chronik liest. Ein `GameState` passt genauso. */
export type ChronikStand = {
  seasonState: any;
  players?: ReadonlyArray<any> | null;
  rosters?: ReadonlyArray<any> | null;
  playerFormState?: ReadonlyArray<any> | null;
  playerLifecycle?: ReadonlyArray<any> | null;
  playerPotential?: ReadonlyArray<any> | null;
};

type Quelle = {
  lese: (stand: ChronikStand, saison: string) => unknown;
  /** Woran zwei Zeilen als dieselbe erkannt werden. Ohne Treffer zaehlt der ganze Inhalt. */
  felder?: string[];
  /** Zeilen ohne verlaessliche Saison liegen zusammen unter `gesamt`, sonst wuerden sie je Saison erneut abgelegt. */
  ohneSaison?: true;
};

const liste = (wert: unknown): Zeile[] => (Array.isArray(wert) ? (wert as Zeile[]).filter((z) => !!z && typeof z === "object") : []);
const nurSaison = (wert: unknown, saison: string) => liste(wert).filter((z) => z.seasonId == null || z.seasonId === saison);
const ergaenze = (karte: unknown, feld: string): Zeile[] =>
  Object.entries((karte ?? {}) as Record<string, any>).flatMap(([schluessel, w]) => liste(w).map((z) => ({ [feld]: schluessel, ...z })));
const jeSchluessel = (karte: unknown, feld: string): Zeile[] =>
  Object.entries((karte ?? {}) as Record<string, any>)
    .filter(([, w]) => w && typeof w === "object")
    .map(([schluessel, w]) => ({ [feld]: schluessel, ...w }));
const einzeln = (wert: unknown): Zeile[] => (wert && typeof wert === "object" ? [wert as Zeile] : []);
const rueckblick = (stand: ChronikStand, saison: string): any =>
  liste(stand.seasonState?.seasonSnapshots).find((s) => s.seasonId === saison && s.status !== "dry_run") ?? null;

/** Rueckblick zuerst, laufende Liste danach: bei Gleichheit ergaenzt die (vollere) laufende Zeile die des Rueckblicks. */
const mitRueckblick = (feld: string) => (stand: ChronikStand, saison: string) => [
  ...liste(rueckblick(stand, saison)?.[feld]),
  ...nurSaison(stand.seasonState?.[feld], saison),
];

function klubTagebuch(stand: ChronikStand): Zeile[] {
  const zeilen: Zeile[] = [];
  const besuche = (wert: any, pfad: string[]) => {
    if (!wert || typeof wert !== "object") return;
    if (Array.isArray(wert.log)) {
      for (const [saison, anlass, punkte] of wert.log) {
        zeilen.push({ playerId: pfad[0], ...(pfad[1] ? { teamId: pfad[1] } : {}), seasonId: `season-${saison}`, anlass, punkte });
      }
      return;
    }
    for (const [k, w] of Object.entries(wert)) besuche(w, [...pfad, k]);
  };
  besuche(stand.seasonState?.klubBuch?.paare, []);
  return zeilen;
}

/** Spieler-Stand zum Saisonende; `leben` trennt die Leben eines wiedergeborenen Spielers. */
function spielerStaende(stand: ChronikStand): Zeile[] {
  const teamVon = new Map(liste(stand.rosters).map((r) => [r.playerId, r.teamId]));
  const lebenVon = new Map(liste(stand.playerLifecycle).map((l) => [l.playerId, l.leben ?? 1]));
  const potenzialVon = new Map(liste(stand.playerPotential).map((p) => [p.playerId, p.hiddenPotentialScore]));
  return liste(stand.players).map((p) => ({
    playerId: p.id,
    leben: lebenVon.get(p.id) ?? 1,
    teamId: teamVon.get(p.id) ?? null,
    name: p.name,
    className: p.className,
    attribute: p.attributeSheetStats,
    disciplineRatings: p.disciplineRatings,
    rating: p.rating,
    potenzial: potenzialVon.get(p.id) ?? p.potential ?? null,
    marketValue: p.marketValue,
    salary: p.salaryDemand,
    leiden: p.leiden,
    praegung: p.praegung,
    verletzungsSchaeden: p.verletzungsSchaeden,
    attributAbzuege: p.attributAbzuege,
  }));
}

export const SAISON_ARTEN: Record<string, Quelle> = {
  auftritte: { lese: mitRueckblick("playerDisciplinePerformances"), felder: ["id"] },
  ergebnisse: { lese: mitRueckblick("disciplineResults"), felder: ["matchdayResultId", "teamId", "disciplineId", "disciplineSide"] },
  highlights: { lese: mitRueckblick("disciplineHighlights"), felder: ["id"] },
  spieltage: { lese: mitRueckblick("matchdayResults"), felder: ["id"] },
  aufstellungen: { lese: (s, id) => nurSaison(s.seasonState?.lineupDrafts, id), felder: ["lineupId"] },
  formkarten: { lese: (s, id) => nurSaison(s.seasonState?.formCards, id), felder: ["id"] },
  belastung: { lese: (s, id) => nurSaison(s.seasonState?.injuryEvents, id), felder: ["id", "playerId", "matchdayId", "timestamp"] },
  training: {
    lese: (s, id) =>
      liste(s.players)
        .filter((p) => p.seasonTrainingAccumulator?.seasonId === id)
        .map((p) => ({ playerId: p.id, ...p.seasonTrainingAccumulator })),
    felder: ["playerId"],
  },
  form: { lese: (s, id) => liste(s.playerFormState).filter((z) => z.lastSeasonId === id), felder: ["playerId", "teamId"] },
  ereignisse: { lese: (s, id) => nurSaison(s.seasonState?.ereignisBuch?.eintraege, id), felder: ["id"] },
  marktwerte: { lese: (s, id) => (s.seasonState?.marktwertBuch?.saison === id ? einzeln(s.seasonState.marktwertBuch) : []), felder: ["saison"] },
  spielplan: { lese: (s, id) => nurSaison(s.seasonState?.schedule, id), felder: ["id"] },
  disziplinplan: { lese: (s, id) => nurSaison(s.seasonState?.disciplineSchedule, id), felder: ["matchdayId"] },
  wirtschaftsfaktoren: { lese: (s) => liste(s.seasonState?.seasonEconomyFactors), felder: ["seasonId", "horizonIndex"] },
  arena: { lese: (s) => jeSchluessel(s.seasonState?.arena, "teamId"), felder: ["teamId"] },
  beziehungen: { lese: (s) => einzeln(s.seasonState?.spielerBeziehungen), felder: ["version"] },
  spieler: { lese: spielerStaende, felder: ["playerId", "leben"] },
};

export const LAUFENDE_ARTEN: Record<string, Quelle> = {
  zeitung: { lese: (s) => liste(s.seasonState?.zeitungsArchiv), felder: ["seasonId", "nr"] },
  ausblicke: { lese: (s) => liste(s.seasonState?.zeitungsAusblicke).map((z) => ({ nr: z.ausblick?.nr, ...z })), felder: ["seasonId", "nr"] },
  klubtagebuch: { lese: klubTagebuch },
  chronik: { lese: (s) => ergaenze(s.seasonState?.vereinsChronik, "teamId"), felder: ["teamId", "seasonId", "matchdayId", "art", "ids"] },
  angebote: { lese: (s) => liste(s.seasonState?.angebote), felder: ["id"] },
  klubverlauf: { lese: (s) => liste(s.seasonState?.klubHandel?.verlauf) },
  klubanrufe: { lese: (s) => liste(s.seasonState?.klubHandel?.anrufe), felder: ["id"] },
  leihverlauf: { lese: (s) => liste(s.seasonState?.leihBuch?.verlauf), felder: ["seasonId", "playerId", "verleiherTeamId", "ausleiherTeamId"] },
  leihangebote: { lese: (s) => liste(s.seasonState?.leihBuch?.angebote), felder: ["id"] },
  fahrten: { lese: (s) => liste(s.seasonState?.reisen?.fahrten), felder: ["s", "m", "t", "g"] },
  fahrtentopf: { lese: (s) => liste(s.seasonState?.reisen?.topf), felder: ["s", "m", "t"] },
  strafen: { lese: (s) => liste(s.seasonState?.kartenStrafenStand?.strafen), felder: ["s", "m", "d", "t", "p", "art", "c"] },
  strafgespraeche: { lese: (s) => liste(s.seasonState?.kartenStrafenStand?.gespraeche), felder: ["s", "m", "t", "p"] },
  straftopf: { lese: (s) => liste(s.seasonState?.kartenStrafenStand?.topf) },
  bestechung: { lese: (s) => liste(s.seasonState?.bestechungsBuch?.faelle), felder: ["seasonId", "matchdayId", "teamId", "spielerId", "disziplinId"] },
  frust: { lese: (s) => liste(s.seasonState?.frustBuch) },
  neid: { lese: (s) => liste(s.seasonState?.neidStimmungen), felder: ["seasonId", "teamId", "playerId", "vergleichId"] },
  vorstand: {
    lese: (s) =>
      Object.entries((s.seasonState?.vorstandGespraeche ?? {}) as Record<string, any>).flatMap(([teamId, z]) =>
        liste(z?.protokoll).map((p) => ({ teamId, seasonId: z.seasonId, ...p })),
      ),
  },
  managererinnerungen: {
    lese: (s) =>
      Object.entries((s.seasonState?.managerAkte ?? {}) as Record<string, any>).flatMap(([gmId, akte]) =>
        // Das Gewicht verblasst je Saison und bleibt weg, sonst waere jede Saison eine neue Zeile.
        liste(akte?.erinnerungen).map(({ gewicht: _gewicht, ...rest }) => ({ gmId, ...rest })),
      ),
  },
  ausruestung: {
    ohneSaison: true,
    felder: ["teamId", "spieltag", "text"],
    lese: (s: any) =>
      Object.entries((s.ausruestung?.teams ?? {}) as Record<string, any>).flatMap(([teamId, t]) => liste(t?.verlauf).map((v) => ({ teamId, ...v }))),
  },
};

/** Wo die laufende Art im Stand liegt (`ausruestung` oben, alles andere unter `seasonState`). */
export const WURZEL: Record<string, string> = {
  zeitung: "zeitungsArchiv",
  ausblicke: "zeitungsAusblicke",
  klubtagebuch: "klubBuch",
  chronik: "vereinsChronik",
  angebote: "angebote",
  klubverlauf: "klubHandel",
  klubanrufe: "klubHandel",
  leihverlauf: "leihBuch",
  leihangebote: "leihBuch",
  fahrten: "reisen",
  fahrtentopf: "reisen",
  strafen: "kartenStrafenStand",
  strafgespraeche: "kartenStrafenStand",
  straftopf: "kartenStrafenStand",
  bestechung: "bestechungsBuch",
  frust: "frustBuch",
  neid: "neidStimmungen",
  vorstand: "vorstandGespraeche",
  managererinnerungen: "managerAkte",
  ausruestung: "ausruestung",
};

const wurzel = (stand: any, feld: string) => (feld === "ausruestung" ? stand.ausruestung : stand.seasonState?.[feld]);

export type ChronikArt = keyof typeof SAISON_ARTEN | keyof typeof LAUFENDE_ARTEN | "summen";

/** Kennung je Zeile; gleiche Kennungen im selben Stapel werden durchgezaehlt, damit zwei gleiche Ereignisse zwei bleiben. */
function kennungen(zeilen: Zeile[], felder: string[] | undefined, zaehlen: boolean): string[] {
  const zahl = new Map<string, number>();
  return zeilen.map((zeile) => {
    const treffer = felder?.some((f) => zeile[f] != null) ? JSON.stringify(felder.map((f) => zeile[f] ?? null)) : JSON.stringify(zeile);
    if (!zaehlen) return treffer;
    const n = zahl.get(treffer) ?? 0;
    zahl.set(treffer, n + 1);
    return `${treffer}#${n}`;
  });
}

/** Alte Zeilen bleiben, neue kommen dazu, bekannte werden Feld fuer Feld ergaenzt. */
export function fuehreZusammen(alt: Zeile[], neu: Zeile[], felder?: string[]): Zeile[] {
  const zaehlen = !felder;
  const ergebnis = new Map<string, Zeile>();
  const altIds = kennungen(alt, felder, zaehlen);
  alt.forEach((z, i) => ergebnis.set(altIds[i]!, z));
  const neuIds = kennungen(neu, felder, zaehlen);
  neu.forEach((z, i) => {
    const bisher = ergebnis.get(neuIds[i]!);
    ergebnis.set(neuIds[i]!, bisher ? { ...bisher, ...z } : z);
  });
  return [...ergebnis.values()];
}

/** Je Spieler, Klub und Disziplin: Einsaetze, Punkte, bester Wert. Daraus entstehen die ewigen Bestenlisten. */
export function summenAusAuftritten(auftritte: Zeile[]): Zeile[] {
  const summen = new Map<string, Zeile>();
  for (const a of auftritte) {
    const schluessel = `${a.playerId}|${a.teamId}|${a.disciplineId}`;
    const s = summen.get(schluessel) ?? { playerId: a.playerId, teamId: a.teamId, disciplineId: a.disciplineId, einsaetze: 0, punkte: 0, bestwert: 0 };
    s.einsaetze += 1;
    s.punkte = Math.round((s.punkte + (Number(a.scoreContribution) || 0)) * 100) / 100;
    s.bestwert = Math.max(s.bestwert, Number(a.finalPlayerScore) || 0);
    summen.set(schluessel, s);
  }
  return [...summen.values()];
}

type Db = Pick<Database.Database, "prepare">;

/** Brotli 5: knapp ein Drittel kleiner als gzip bei fast gleicher Zeit (Messung 31.12., eine Saison 3,2 -> 2,3 MB). */
const packe = (json: string) => zlib.brotliCompressSync(json, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 5 } });

const zeileLesen = (db: Db, saveId: string, id: string) =>
  db.prepare(`SELECT payload_json, hash FROM ${SAISON_CHRONIK_TABELLE} WHERE save_id = ? AND chronik_id = ?`).get(saveId, id) as
    | { payload_json: Buffer; hash: string }
    | undefined;

const entpackeZeilen = (wert: Buffer): Zeile[] => JSON.parse(zlib.brotliDecompressSync(wert).toString("utf8")) as Zeile[];

function schreibe(db: Db, saveId: string, saison: string, art: string, neu: Zeile[], felder?: string[]): Zeile[] | null {
  if (neu.length === 0) return null;
  const id = `${saison}|${art}`;
  const vorhanden = zeileLesen(db, saveId, id);
  const zeilen = fuehreZusammen(vorhanden ? entpackeZeilen(vorhanden.payload_json) : [], neu, felder);
  const json = JSON.stringify(zeilen);
  const hash = createHash("sha1").update(json).digest("hex");
  if (vorhanden?.hash === hash) return zeilen;
  db.prepare(
    `INSERT INTO ${SAISON_CHRONIK_TABELLE} (save_id, chronik_id, season_id, art, payload_json, zeilen, hash) VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(save_id, chronik_id) DO UPDATE SET payload_json = excluded.payload_json, zeilen = excluded.zeilen, hash = excluded.hash`,
  ).run(saveId, id, saison, art, packe(json), zeilen.length, hash);
  return zeilen;
}

/** Zuletzt abgelegter Inhalt je Verbindung: unveraenderte Listen kosten kein Lesen und Packen. */
let gesehen = new WeakMap<object, Map<string, string>>();

export function vergissChronikMerker() {
  gesehen = new WeakMap();
}

/** `setze` erst NACH geglueckter Transaktion aufrufen. */
function merker(db: Db) {
  const bekannt = gesehen.get(db) ?? new Map<string, string>();
  gesehen.set(db, bekannt);
  const merken: Array<[string, string]> = [];
  const setze = () => {
    for (const [schluessel, hash] of merken) bekannt.set(schluessel, hash);
  };
  return { bekannt, merken, setze };
}

/** Legt alle Saison-Arten von `saison` ab, samt der Summen fuer die Bestenlisten. */
export function archiviereSaison(db: Db, saveId: string, stand: ChronikStand, saison: string): () => void {
  const { bekannt, merken, setze } = merker(db);
  for (const [art, quelle] of Object.entries(SAISON_ARTEN)) {
    const roh = quelle.lese(stand, saison) as Zeile[];
    if (roh.length === 0) continue;
    const schluessel = `${saveId}|${saison}|${art}`;
    const hash = createHash("sha1").update(JSON.stringify(roh)).digest("hex");
    if (bekannt.get(schluessel) === hash) continue;
    // Rueckblick und laufende Liste enthalten dieselben Zeilen zweimal: erst zusammenfuehren.
    const neu = quelle.felder ? fuehreZusammen([], roh, quelle.felder) : roh;
    const zeilen = schreibe(db, saveId, saison, art, neu, quelle.felder);
    if (art === "auftritte" && zeilen) {
      schreibe(db, saveId, saison, "summen", summenAusAuftritten(zeilen), ["playerId", "teamId", "disciplineId"]);
    }
    merken.push([schluessel, hash]);
  }
  return setze;
}

const saisonDerZeile = (zeile: Zeile, laufend: string): string =>
  typeof zeile.seasonId === "string"
    ? zeile.seasonId
    : typeof zeile.s === "string"
      ? zeile.s
      : typeof zeile.seasonNr === "number"
        ? `season-${zeile.seasonNr}`
        : laufend;

/**
 * Legt die gekappten Listen ab. Gibt eine Funktion zurueck, die den Merker setzt: erst NACH geglueckter Transaktion aufrufen.
 */
export function archiviereLaufendes(db: Db, saveId: string, stand: ChronikStand, laufendeSaison: string): () => void {
  const { bekannt, merken, setze } = merker(db);
  for (const [art, quelle] of Object.entries(LAUFENDE_ARTEN)) {
    const zeilen = quelle.lese(stand, laufendeSaison) as Zeile[];
    if (zeilen.length === 0) continue;
    const schluessel = `${saveId}|${art}`;
    const hash = createHash("sha1").update(JSON.stringify(zeilen)).digest("hex");
    if (bekannt.get(schluessel) === hash) continue;
    const jeSaison = new Map<string, Zeile[]>();
    for (const zeile of zeilen) {
      const saison = quelle.ohneSaison ? "gesamt" : saisonDerZeile(zeile, laufendeSaison);
      const stapel = jeSaison.get(saison);
      if (stapel) stapel.push(zeile);
      else jeSaison.set(saison, [zeile]);
    }
    for (const [saison, stapel] of jeSaison) schreibe(db, saveId, saison, art, stapel, quelle.felder);
    merken.push([schluessel, hash]);
  }
  return setze;
}

/**
 * GESAMMELTES SPEICHERN (`gesammelt-speichern.ts`): geschrieben wird nur der Endstand. Was zwischen zwei Buchungen eines Blocks aus
 * einer Liste faellt, reist als `seasonState.chronikNachtrag` mit (auch aus dem Kindprozess zurueck) und wird beim echten Schreiben
 * abgelegt und wieder entfernt.
 */
export type ChronikNachtrag = Array<{ art: string; saison: string; zeilen: Zeile[] }>;

export function mitChronikNachtrag<T extends ChronikStand & { season: { id: string } }>(vorher: T, nachher: T): T {
  const dazu: ChronikNachtrag = [];
  const laufend = vorher.season.id;
  if (nachher.season.id !== laufend) {
    for (const [art, quelle] of Object.entries(SAISON_ARTEN)) {
      const zeilen = quelle.lese(vorher, laufend) as Zeile[];
      if (zeilen.length) dazu.push({ art, saison: laufend, zeilen });
    }
  }
  for (const [art, quelle] of Object.entries(LAUFENDE_ARTEN)) {
    // Dieselbe Liste im Speicher: nichts kann weggefallen sein (spart den Vergleich bei Hunderten Buchungen).
    // Das Klubtagebuch (ueber 12.000 Zeilen) kuerzt nur an der Saisongrenze, dort liegt es schon gespeichert: der Vergleich kostete je Buchung Speicher und Zeit.
    if (art === "klubtagebuch") continue;
    const feld = WURZEL[art]!;
    if (wurzel(vorher, feld) === wurzel(nachher, feld)) continue;
    const alt = quelle.lese(vorher, laufend) as Zeile[];
    if (alt.length === 0) continue;
    const neu = new Set(kennungen(quelle.lese(nachher, laufend) as Zeile[], quelle.felder, !quelle.felder));
    const altIds = kennungen(alt, quelle.felder, !quelle.felder);
    const jeSaison = new Map<string, Zeile[]>();
    alt.forEach((zeile, i) => {
      if (neu.has(altIds[i]!)) return;
      const saison = quelle.ohneSaison ? "gesamt" : saisonDerZeile(zeile, laufend);
      jeSaison.set(saison, [...(jeSaison.get(saison) ?? []), zeile]);
    });
    for (const [saison, zeilen] of jeSaison) dazu.push({ art, saison, zeilen });
  }
  const bisher = [vorher.seasonState?.chronikNachtrag, nachher.seasonState?.chronikNachtrag] as Array<ChronikNachtrag | undefined>;
  if (dazu.length === 0 && (bisher[0] == null || bisher[0] === bisher[1])) return nachher;
  const alle = [...new Set([...(bisher[0] ?? []), ...(bisher[1] ?? []), ...dazu])];
  return { ...nachher, seasonState: { ...nachher.seasonState, chronikNachtrag: alle } };
}

export function schreibeNachtrag(db: Db, saveId: string, nachtrag: ChronikNachtrag) {
  for (const { art, saison, zeilen } of nachtrag) {
    const felder = (SAISON_ARTEN[art] ?? LAUFENDE_ARTEN[art])?.felder;
    const alle = schreibe(db, saveId, saison, art, zeilen, felder);
    if (art === "auftritte" && alle) schreibe(db, saveId, saison, "summen", summenAusAuftritten(alle), ["playerId", "teamId", "disciplineId"]);
  }
}

export const hatChronik = (db: Db, saveId: string): boolean =>
  db.prepare(`SELECT 1 FROM ${SAISON_CHRONIK_TABELLE} WHERE save_id = ? LIMIT 1`).get(saveId) != null;

export type ChronikFilter = { art: string; seasonId?: string; playerId?: string; teamId?: string; disciplineId?: string };
export type ChronikAntwort = { saisons: Array<{ seasonId: string; zeilen: Zeile[] }> };

function passt(zeile: Zeile, filter: ChronikFilter): boolean {
  const { playerId, teamId, disciplineId } = filter;
  if (playerId) {
    const spieler = [zeile.playerId, zeile.spielerId, zeile.p, zeile.akteurId, zeile.zielId, zeile.partnerId];
    if (!spieler.includes(playerId) && !(Array.isArray(zeile.ids) && zeile.ids.includes(playerId)) && !liste(zeile.entries).some((e) => e.playerId === playerId)) return false;
  }
  if (teamId) {
    const teams = [zeile.teamId, zeile.t, zeile.g, zeile.homeTeamId, zeile.awayTeamId, zeile.kaeuferTeamId, zeile.verkaeuferTeamId, zeile.verleiherTeamId, zeile.ausleiherTeamId, zeile.a, zeile.b, zeile.vonTeamId, zeile.anTeamId];
    if (!teams.includes(teamId)) return false;
  }
  if (disciplineId) {
    const genannt = [zeile.disciplineId, zeile.d, zeile.discipline1, zeile.discipline2, zeile.discipline1?.disciplineId, zeile.discipline2?.disciplineId];
    if (!genannt.includes(disciplineId) && !liste(zeile.entries).some((e) => e.disciplineId === disciplineId)) return false;
  }
  return true;
}

/** Die abgelegten Zeilen einer Art, je Saison, gefiltert. Liest nur die verlangte Art (und Saison). Die laufende Saison steht im GameState. */
export function leseSaisonChronik(db: Db, saveId: string, filter: ChronikFilter): ChronikAntwort {
  const zeilen = db
    .prepare(
      `SELECT season_id, payload_json FROM ${SAISON_CHRONIK_TABELLE} WHERE save_id = ? AND art = ?${filter.seasonId ? " AND season_id = ?" : ""}`,
    )
    .all(...[saveId, filter.art, ...(filter.seasonId ? [filter.seasonId] : [])]) as Array<{ season_id: string; payload_json: Buffer }>;
  const nummer = (id: string) => Number(/(\d+)$/.exec(id)?.[1] ?? 0);
  return {
    saisons: zeilen
      .sort((a, b) => nummer(a.season_id) - nummer(b.season_id))
      .map((z) => ({ seasonId: z.season_id, zeilen: entpackeZeilen(z.payload_json).filter((zeile) => passt(zeile, filter)) })),
  };
}

/** Alle Chronik-Zeilen eines Spielstands in einen anderen kopieren (Kopie und Szenario-Stand). */
export function kopiereSaisonChronik(db: Db, vonSaveId: string, nachSaveId: string) {
  db.prepare(
    `INSERT OR REPLACE INTO ${SAISON_CHRONIK_TABELLE} (save_id, chronik_id, season_id, art, payload_json, zeilen, hash)
     SELECT ?, chronik_id, season_id, art, payload_json, zeilen, hash FROM ${SAISON_CHRONIK_TABELLE} WHERE save_id = ?`,
  ).run(nachSaveId, vonSaveId);
}

/** Arten, die die Lese-Route ausliefert. Alles andere nur serverseitig, mit eigener Sichtbarkeitsregel. */
export const OEFFENTLICHE_ARTEN: ReadonlySet<string> = new Set([
  "summen",
  "auftritte",
  "ergebnisse",
  "highlights",
  "spieltage",
  "aufstellungen",
  "spielplan",
  "disziplinplan",
  "zeitung",
  "chronik",
  "leihverlauf",
]);
