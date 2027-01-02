/**
 * SPIELTAGSABSCHLUSS IM NEBENLAUF (23.12.): „Spieltag abschließen“ rechnet Sekunden, zur Saisonmitte und am Saisonende Minuten am Stück. Im
 * Server-Prozess stand dabei alles, auch für die Mitspieler. Deshalb rechnet ein eigener Kindprozess (`abschluss-nebenlauf-lauf.ts`) den Abschluss
 * im Speicher; dieser Prozess schreibt nur noch das Ergebnis. Gerechnet wird schon während des Ergebnisbilds (`planeAbschlussVorrechnen` nach der
 * letzten Disziplin), der Klick übernimmt.
 *
 * KINDPROZESS STATT THREAD: nur er bekommt eine eigene Speichergrenze (in einem Thread hebt `NODE_OPTIONS` aus dem Dockerfile sie auf). Damit
 * braucht das Fenster zur Saisonmitte rund halb so viel Speicher, und bei Knappheit trifft es den Kindprozess, nie den Server.
 *
 * KI-AUFSTELLUNGEN (23.12.): Nach dem Abschluss rechnet derselbe Kindprozess gleich die KI-Aufstellungen des neuen Spieltags (im Server-Prozess
 * stand dafür nach jedem Spieltag mehrere Sekunden alles). Geschrieben werden sie erst, wenn die Oberfläche wie bisher `ai-batch-prewarm` ruft,
 * und nur, wenn seit dem Abschluss niemand gespeichert hat; sonst rechnet die Route selbst. Der Kindprozess ist vor dem Schreiben weg, beide
 * brauchen also nie gleichzeitig viel Speicher. Bei offenem Fenster zur Saisonmitte bleibt alles beim Alten (dort ändert die KI-Runde gerade die
 * Kader). Rückweg `OLY_ABSCHLUSS_AUFSTELLUNGEN=aus`.
 *
 * NICHT AUF DIE AUFSTELLUNGEN WARTEN (24.12.): Der Klick schreibt den Abschluss, sobald er gerechnet ist; die Aufstellungen folgen im selben
 * Kindprozess, `ai-batch-prewarm` wartet auf sie. Ist dabei wenig Speicher frei, wartet der Klick wie früher, bis der Kindprozess weg ist.
 *
 * SCHON BEIM ZUSCHAUEN (24.12.): Liegt die Buchung der letzten Disziplin vorgerechnet im Speicher (`matchday-vorbuchung.ts`), rechnet der
 * Kindprozess gleich auf diesem Stand den Abschluss. Gültig wird das erst, wenn genau diese Buchung geschrieben ist
 * (`bestaetigeAbschlussVoraus`); vorher passt es auf keinen Stand. Rückweg `OLY_ABSCHLUSS_VORAUS=aus`.
 *
 * EIN PLATZ (27.12.): Alle großen Rechnungen des Servers teilen sich einen (`rechen-reihe.ts`). Der Klick wartet auf ihn, das Vorrechnen
 * fällt aus, wenn er besetzt ist; eine Vorausrechnung ohne Buchung macht ihn frei, sobald jemand wartet.
 *
 * REGELN: Der Kindprozess schreibt nie. Geschrieben wird der Abschluss genau einmal und nur, wenn der Spielstand in der Datenbank seit Beginn der Rechnung
 * unverändert ist (jeder Schreibvorgang von Mitspielern, Transfers oder Briefen setzt `updated_at` neu), Prüfen und Schreiben ohne `await`
 * dazwischen. Sonst wird neu gerechnet. Fällt der Kindprozess aus (Absturz, Zeitgrenze, zu wenig Speicher), läuft der Abschluss wie bisher im
 * Server-Prozess.
 *
 * WENIGER SPEICHER (24.12., der 3,7-GB-Server hatte oft nur 1,2 GB frei, dann fiel das Vorrechnen aus): Der Kindprozess laeuft als eine
 * zusammengebaute Datei (`scripts/baue-abschluss-kind.mjs`, Teil von `npm run build`) statt ueber `tsx`; Rueckweg
 * `OLY_ABSCHLUSS_KIND_BUENDEL=aus`. Unter 1300 MB frei rechnet er ausserdem mit kleinerem jungem Speicher (etwas langsamer), und wird
 * der Speicher waehrend der Rechnung doch knapp, wird er beendet und es gilt der bisherige Weg
 * (`OLY_ABSCHLUSS_NEBENLAUF_ABBRUCH_FREI_MB`, Standard 150, 0 = nie).
 *
 * Schalter: aktiv bei `NODE_ENV=production` (oder `OLY_ABSCHLUSS_NEBENLAUF=an`), Rückweg `OLY_ABSCHLUSS_NEBENLAUF=aus`; nur das Vorrechnen
 * stellt `OLY_ABSCHLUSS_VORRECHNEN=aus` ab. Freier Speicher mindestens 1000 MB (Saisonmitte 1200, Saisonende
 * 1500), sonst alter Weg (`OLY_ABSCHLUSS_NEBENLAUF_MIN_FREI_MB` setzt alle Grenzen auf einen Wert).
 */
import { fork, type ChildProcess } from "node:child_process";
import { existsSync, writeFileSync } from "node:fs";
import { freemem } from "node:os";
import path from "node:path";
import { deserialize, serialize } from "node:v8";

import type { AiBatchApplyResult } from "@/lib/ai/ai-legacy-lineup-batch-apply-service";
import { kaeuferGeboteFensterNach } from "@/lib/ai/kaeufer-gebot";
import type { GameState } from "@/lib/data/olyDataTypes";
import { nurImSpeicher } from "@/lib/persistence/gesammelt-speichern";
import { freierSpeicherMb } from "@/lib/persistence/speicher-frei-geben";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { createSaveRepository } from "@/lib/persistence/save-repository";
import type { PersistedSaveGame } from "@/lib/persistence/types";
import type { AbschlussSchritt } from "@/lib/season/abschluss-fortschritt";
import { merkeAbschluss, type AbschlussGrund } from "@/lib/season/abschluss-verlauf";
import { nimmRechenPlatz, nimmRechenPlatzSofort } from "@/lib/season/rechen-reihe";
import {
  ADVANCE_MATCHDAY_CONFIRM_TOKEN,
  executeMatchdayAdvance,
  previewMatchdayAdvance,
  type MatchdayProgressParams,
  type MatchdayProgressResult,
} from "@/lib/season/matchday-progress-service";

type Spiel = { saveId: string; seasonId: string };
/** `daten`: der Stand samt Abschluss und Aufstellungen. */
type Aufstellungen = { matchdayId: string; summary: AiBatchApplyResult["summary"]; daten: Uint8Array };
/** Stand-Kennung, auf der gerechnet wird. Als Objekt, weil sie beim Vorausrechnen erst mit dem Schreiben der Buchung feststeht. */
type Kennung = { basis: string };
/** `aufstellungen`: folgen dem Abschluss im selben Kindprozess (`null` = keine). */
type Rechnung = { kennung: Kennung; ergebnis: MatchdayProgressResult; daten: Uint8Array; aufstellungen: Promise<Aufstellungen | null> };
export type NachrichtVomKind =
  | { art: "bereit" }
  | { art: "schritt"; schritt: AbschlussSchritt }
  /** `folgt`: der Kindprozess rechnet noch die Aufstellungen und meldet sie mit `aufstellungen`. */
  | { art: "fertig"; ergebnis: MatchdayProgressResult; daten: Uint8Array; folgt?: boolean }
  | ({ art: "aufstellungen" } & Aufstellungen)
  | { art: "fehler"; fehler: string };
/** `zusage`: der Abschluss steht. `ende`: der Kindprozess ist weg. */
type Lauf = {
  kennung: Kennung;
  seasonId: string;
  gerechnet: boolean;
  zusage: Promise<Rechnung | null>;
  ende: Promise<Aufstellungen | null>;
  abbrechen: () => void;
};

/**
 * Freier Speicher für den Start (gemessen 24.12., 40 Klubs, Spieltag 4, 9 und 10, sparsam): der Kindprozess braucht in der Spitze 540 bis
 * 710 MB (mit `tsx` waren es 740 bis 840), dazu rund 150 MB im Server für Stand und Ergebnis. Der Server (3,7 GB) meldet im Leerlauf 1,2 bis
 * 1,7 GB frei. Das Saisonende ist nicht neu gemessen und behält seine alte Grenze (23.12.: rund 1,1 GB mit `tsx`).
 */
const MIN_FREI_MB_STANDARD = 1000;
const MIN_FREI_SAISONMITTE_MB_STANDARD = 1200;
const MIN_FREI_SAISONENDE_MB_STANDARD = 1500;
/** Darunter rechnet der Kindprozess sparsam: kleinerer junger Speicher, gemessen 40 bis 70 MB weniger und bis zu einem Zehntel langsamer. */
const SPARSAM_UNTER_MB = 1300;
const JUNGE_HALDE_SPARSAM = "--max-semi-space-size=8";
/** Fällt der freie Speicher waehrend der Rechnung darunter, wird der Kindprozess beendet, bevor der Server ins Auslagern kommt. */
const ABBRUCH_FREI_MB_STANDARD = 150;
/** Speichergrenze des Kindprozesses. 1024 MB reichen für das Fenster zur Saisonmitte mit 40 Klubs, ohne Grenze nimmt sich V8 das Doppelte. */
const MAX_HEAP_MB_STANDARD = 1024;
/** Groesserer junger Speicher: der Abschluss erzeugt viel Kurzlebiges, die Speicherbereinigung kostete sonst rund ein Zehntel der Zeit (gemessen 24.12.). */
const JUNGE_HALDE = "--max-semi-space-size=32";
const ZEITGRENZE_MS_STANDARD = 240_000;
/** Fenster zur Saisonmitte und letzter Spieltag: lokal rund 3 Minuten, der Server ist langsamer. */
const ZEITGRENZE_FENSTER_MS_STANDARD = 900_000;
/** So lange bleibt ein Vorgerechnetes liegen, wenn niemand klickt (Ungültiges verwirft ohnehin die Stand-Kennung). */
const HALTBAR_MS = 60 * 60_000;
/** Ab so viel freiem Speicher schreibt der Klick, während der Kindprozess noch die Aufstellungen rechnet. */
const MIN_FREI_NEBENHER_MB = 600;
/** Kennung einer Vorausrechnung, deren Buchung noch nicht geschrieben ist. */
const VORAUS = "voraus:";
/** Kurz warten, damit die Oberfläche nach der Buchung erst in Ruhe neu lädt. */
const VERZOEGERUNG_MS = 3_000;

const laeufe = new Map<string, Lauf>();
const bereit = new Map<string, Rechnung>();
const abschliessend = new Map<string, Promise<MatchdayProgressResult>>();
const schritte = new Map<string, AbschlussSchritt>();
/** Nach dem Schreiben eines Abschlusses: die Aufstellungen dazu und die Kennung des Stands, auf den sie passen. */
const offeneAufstellungen = new Map<string, { zusage: Promise<Aufstellungen | null>; kennung: string | null; seasonId: string }>();
/** Vorausrechnungen, die noch auf das Schreiben ihrer Buchung warten. */
const offenVoraus = new Map<string, { marke: string; kennung: Kennung }>();

/** Woran rechnet der Abschluss dieses Spielstands gerade? `null` = es läuft keiner im Nebenlauf. */
export function abschlussFortschritt(saveId: string): { schritt: AbschlussSchritt | null; wartet: boolean } | null {
  const lauf = laeufe.get(saveId);
  const rechnet = lauf != null && !lauf.gerechnet && !lauf.kennung.basis.startsWith(VORAUS);
  if (!rechnet && !abschliessend.has(saveId)) return null;
  return { schritt: schritte.get(saveId) ?? null, wartet: abschliessend.has(saveId) };
}

function zahl(name: string, standard: number): number {
  const wert = Number(process.env[name]?.trim() || Number.NaN);
  return Number.isFinite(wert) && wert >= 0 ? wert : standard;
}

export function abschlussNebenlaufAktiv(env: NodeJS.ProcessEnv = process.env): boolean {
  const schalter = env.OLY_ABSCHLUSS_NEBENLAUF?.trim().toLowerCase();
  if (schalter === "aus") return false;
  return schalter === "an" || env.NODE_ENV === "production";
}

function genugSpeicher(saveId: string): boolean {
  const noetig = { normal: MIN_FREI_MB_STANDARD, mitte: MIN_FREI_SAISONMITTE_MB_STANDARD, ende: MIN_FREI_SAISONENDE_MB_STANDARD };
  const noetigMb = zahl("OLY_ABSCHLUSS_NEBENLAUF_MIN_FREI_MB", noetig[spieltagArt(saveId)]);
  // Ist es knapp, räumt der Server erst seinen eigenen Abfall weg (speicher-frei-geben.ts).
  const freiMb = freierSpeicherMb(noetigMb);
  if (freiMb >= noetigMb) return true;
  console.warn(`[abschluss-nebenlauf] ${saveId}: zu wenig Speicher frei (${freiMb} von ${noetigMb} MB), bisheriger Weg`);
  return false;
}

function standKennung(saveId: string): string | null {
  const meta = createSaveRepository().getSaveVersionMetadata(saveId);
  return meta ? `${meta.saveVersion}|${meta.updatedAt}|${meta.contentSignature}` : null;
}

/** Transferfenster am Abschluss (Saisonmitte, letzter Spieltag) rechnen um ein Vielfaches länger als ein normaler Spieltag. */
function spieltagArt(saveId: string): "normal" | "mitte" | "ende" {
  const gameState = createPersistenceService().getSaveById(saveId)?.gameState;
  if (!gameState) return "normal";
  const spieltage = gameState.season.matchdayIds ?? [];
  const nummer = spieltage.indexOf(gameState.matchdayState.matchdayId) + 1;
  if (nummer <= 0) return "normal";
  if (nummer >= spieltage.length) return "ende";
  return kaeuferGeboteFensterNach(nummer, spieltage.length) ? "mitte" : "normal";
}

/** Darf dieser Spielstand jetzt abschließen, ist der Spieltag also fertig gewertet? Nur lesend. */
export async function abschliessbar({ saveId, seasonId }: Spiel): Promise<boolean> {
  return (await previewMatchdayAdvance({ saveId, seasonId, source: "sqlite" })).canApply;
}

/**
 * Next setzt `NEXT_PUBLIC_*` beim Bau fest in den Server ein; der Kindprozess läuft ohne Bau-Schritt. Diese Liste reicht ihm dieselben Werte
 * weiter, damit er mit denselben Schaltern rechnet. `tests/abschluss-nebenlauf.test.ts` hält sie vollständig.
 */
export function gebauteSchalter(): Record<string, string | undefined> {
  return {
    NEXT_PUBLIC_OLY_AUSLAND_NIVEAU: process.env.NEXT_PUBLIC_OLY_AUSLAND_NIVEAU,
    NEXT_PUBLIC_OLY_BASKETBALL_REBOUND: process.env.NEXT_PUBLIC_OLY_BASKETBALL_REBOUND,
    NEXT_PUBLIC_OLY_BASKETBALL_REGEL: process.env.NEXT_PUBLIC_OLY_BASKETBALL_REGEL,
    NEXT_PUBLIC_OLY_BATTLEFIELD_FORMAT: process.env.NEXT_PUBLIC_OLY_BATTLEFIELD_FORMAT,
    NEXT_PUBLIC_OLY_BOARD_ERWARTUNG_ANKER: process.env.NEXT_PUBLIC_OLY_BOARD_ERWARTUNG_ANKER,
    NEXT_PUBLIC_OLY_BREAKING_FORMAT: process.env.NEXT_PUBLIC_OLY_BREAKING_FORMAT,
    NEXT_PUBLIC_OLY_CHARAKTER: process.env.NEXT_PUBLIC_OLY_CHARAKTER,
    NEXT_PUBLIC_OLY_CHARAKTER_NEUN: process.env.NEXT_PUBLIC_OLY_CHARAKTER_NEUN,
    NEXT_PUBLIC_OLY_CLIMBING_FORMAT: process.env.NEXT_PUBLIC_OLY_CLIMBING_FORMAT,
    NEXT_PUBLIC_OLY_CLIMBING_MAUERSTURM: process.env.NEXT_PUBLIC_OLY_CLIMBING_MAUERSTURM,
    NEXT_PUBLIC_OLY_CLIMBING_ROUTE: process.env.NEXT_PUBLIC_OLY_CLIMBING_ROUTE,
    NEXT_PUBLIC_OLY_DAUER_REGEL: process.env.NEXT_PUBLIC_OLY_DAUER_REGEL,
    NEXT_PUBLIC_OLY_ERGEBNIS_SKALA: process.env.NEXT_PUBLIC_OLY_ERGEBNIS_SKALA,
    NEXT_PUBLIC_OLY_ERWARTUNGSRANG_AUFSTEIGER: process.env.NEXT_PUBLIC_OLY_ERWARTUNGSRANG_AUFSTEIGER,
    NEXT_PUBLIC_OLY_FECHTEN_PLANKE: process.env.NEXT_PUBLIC_OLY_FECHTEN_PLANKE,
    NEXT_PUBLIC_OLY_FORMAT_VARIANTEN: process.env.NEXT_PUBLIC_OLY_FORMAT_VARIANTEN,
    NEXT_PUBLIC_OLY_HOCKEY_MODUS: process.env.NEXT_PUBLIC_OLY_HOCKEY_MODUS,
    NEXT_PUBLIC_OLY_HOCKEY_ROLLEN: process.env.NEXT_PUBLIC_OLY_HOCKEY_ROLLEN,
    NEXT_PUBLIC_OLY_HOCKEY_TORWART: process.env.NEXT_PUBLIC_OLY_HOCKEY_TORWART,
    NEXT_PUBLIC_OLY_ISPY_RUHE: process.env.NEXT_PUBLIC_OLY_ISPY_RUHE,
    NEXT_PUBLIC_OLY_SCHIRI_NACHSICHT: process.env.NEXT_PUBLIC_OLY_SCHIRI_NACHSICHT,
    NEXT_PUBLIC_OLY_KARTEN_STRAFEN: process.env.NEXT_PUBLIC_OLY_KARTEN_STRAFEN,
    NEXT_PUBLIC_OLY_PRAEGUNG: process.env.NEXT_PUBLIC_OLY_PRAEGUNG,
    NEXT_PUBLIC_OLY_TAUZIEHEN: process.env.NEXT_PUBLIC_OLY_TAUZIEHEN,
    NEXT_PUBLIC_OLY_DIRTY_SPORT: process.env.NEXT_PUBLIC_OLY_DIRTY_SPORT,
    NEXT_PUBLIC_OLY_AUSWEICHEN: process.env.NEXT_PUBLIC_OLY_AUSWEICHEN,
    NEXT_PUBLIC_OLY_EINGRIFFE: process.env.NEXT_PUBLIC_OLY_EINGRIFFE,
    NEXT_PUBLIC_OLY_ZURUF_SCHUTZ: process.env.NEXT_PUBLIC_OLY_ZURUF_SCHUTZ,
    NEXT_PUBLIC_OLY_RENN_ROLLEN: process.env.NEXT_PUBLIC_OLY_RENN_ROLLEN,
    NEXT_PUBLIC_OLY_ZEITFAHREN_SOLO_RANG: process.env.NEXT_PUBLIC_OLY_ZEITFAHREN_SOLO_RANG,
    NEXT_PUBLIC_OLY_WETTESSEN_GERICHTE: process.env.NEXT_PUBLIC_OLY_WETTESSEN_GERICHTE,
    NEXT_PUBLIC_OLY_WETTESSEN_KOENNEN: process.env.NEXT_PUBLIC_OLY_WETTESSEN_KOENNEN,
    NEXT_PUBLIC_OLY_STREIT_ZEIT: process.env.NEXT_PUBLIC_OLY_STREIT_ZEIT,
    NEXT_PUBLIC_OLY_ISPY_GEMEINSAM: process.env.NEXT_PUBLIC_OLY_ISPY_GEMEINSAM,
    NEXT_PUBLIC_OLY_KAMPF_REGEL: process.env.NEXT_PUBLIC_OLY_KAMPF_REGEL,
    NEXT_PUBLIC_OLY_KI_KERNSCHUTZ: process.env.NEXT_PUBLIC_OLY_KI_KERNSCHUTZ,
    NEXT_PUBLIC_OLY_KI_RESTGEHALT: process.env.NEXT_PUBLIC_OLY_KI_RESTGEHALT,
    NEXT_PUBLIC_OLY_KI_VERKAUF_SCHWELLEN: process.env.NEXT_PUBLIC_OLY_KI_VERKAUF_SCHWELLEN,
    NEXT_PUBLIC_OLY_KI_VERTRAGSPLAN: process.env.NEXT_PUBLIC_OLY_KI_VERTRAGSPLAN,
    NEXT_PUBLIC_OLY_LAUFZEIT_FORDERUNG: process.env.NEXT_PUBLIC_OLY_LAUFZEIT_FORDERUNG,
    NEXT_PUBLIC_OLY_LIGAGELD: process.env.NEXT_PUBLIC_OLY_LIGAGELD,
    NEXT_PUBLIC_OLY_PP_SKALA: process.env.NEXT_PUBLIC_OLY_PP_SKALA,
    NEXT_PUBLIC_OLY_PP_TAGESANKER: process.env.NEXT_PUBLIC_OLY_PP_TAGESANKER,
    NEXT_PUBLIC_OLY_QUOTE_UEBER_PFLICHTKADER: process.env.NEXT_PUBLIC_OLY_QUOTE_UEBER_PFLICHTKADER,
    NEXT_PUBLIC_OLY_SHOWCASE: process.env.NEXT_PUBLIC_OLY_SHOWCASE,
    NEXT_PUBLIC_OLY_SHOWCASE_FORMAT: process.env.NEXT_PUBLIC_OLY_SHOWCASE_FORMAT,
    NEXT_PUBLIC_OLY_SOZIAL_BAUSTEIN: process.env.NEXT_PUBLIC_OLY_SOZIAL_BAUSTEIN,
    NEXT_PUBLIC_OLY_SPEED_SCHACH_FORMAT: process.env.NEXT_PUBLIC_OLY_SPEED_SCHACH_FORMAT,
    NEXT_PUBLIC_OLY_SPIELER_BEZIEHUNGEN: process.env.NEXT_PUBLIC_OLY_SPIELER_BEZIEHUNGEN,
    NEXT_PUBLIC_OLY_SPIELZEIT: process.env.NEXT_PUBLIC_OLY_SPIELZEIT,
    NEXT_PUBLIC_OLY_STRATEGIE_VORLAGEN: process.env.NEXT_PUBLIC_OLY_STRATEGIE_VORLAGEN,
    NEXT_PUBLIC_OLY_TAKESHI_KURS: process.env.NEXT_PUBLIC_OLY_TAKESHI_KURS,
    NEXT_PUBLIC_OLY_TAKESHI_POOL: process.env.NEXT_PUBLIC_OLY_TAKESHI_POOL,
    NEXT_PUBLIC_OLY_TOEPFE_AB_SAISON_1: process.env.NEXT_PUBLIC_OLY_TOEPFE_AB_SAISON_1,
    NEXT_PUBLIC_OLY_TRANSFERFENSTER_GEMEINSAM: process.env.NEXT_PUBLIC_OLY_TRANSFERFENSTER_GEMEINSAM,
    NEXT_PUBLIC_OLY_VERLAENGERUNG_IN_SAISON: process.env.NEXT_PUBLIC_OLY_VERLAENGERUNG_IN_SAISON,
    NEXT_PUBLIC_OLY_WERTUNG_EIN_MASS: process.env.NEXT_PUBLIC_OLY_WERTUNG_EIN_MASS,
    NEXT_PUBLIC_OLY_WERTUNG_EIN_MASS_AB: process.env.NEXT_PUBLIC_OLY_WERTUNG_EIN_MASS_AB,
    NEXT_PUBLIC_OLY_WERTUNGSMODUS: process.env.NEXT_PUBLIC_OLY_WERTUNGSMODUS,
    NEXT_PUBLIC_OLY_WETTESSEN_FORMAT: process.env.NEXT_PUBLIC_OLY_WETTESSEN_FORMAT,
    NEXT_PUBLIC_OLY_ZEITFAHREN_STRECKE: process.env.NEXT_PUBLIC_OLY_ZEITFAHREN_STRECKE,
    NEXT_PUBLIC_OLY_ZEITFAHREN_TYP: process.env.NEXT_PUBLIC_OLY_ZEITFAHREN_TYP,
  };
}

/** Der zusammengebaute Kindprozess aus `npm run build`; ohne ihn (Entwicklung, Tests) liest `tsx` die Quellen. */
export function kindEinstieg(env: NodeJS.ProcessEnv = process.env, wurzel = process.cwd()): string {
  const buendel = path.resolve(wurzel, ".next", "abschluss-kind.cjs");
  const aus = env.OLY_ABSCHLUSS_KIND_BUENDEL?.trim().toLowerCase() === "aus";
  if (!aus && env.NODE_ENV === "production" && existsSync(buendel)) return buendel;
  return path.resolve(wurzel, "lib", "season", "abschluss-nebenlauf-worker.mjs");
}

function umgebungFuerKind(): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = { ...process.env };
  for (const [name, wert] of Object.entries(gebauteSchalter())) if (wert !== undefined) env[name] = wert;
  return env;
}

/**
 * Startet den Kindprozess für den heutigen Stand (oder `vorgabe`). `platz` gibt den Rechenplatz frei (`rechen-reihe.ts`), den der Aufrufer belegt hat.
 */
function starteLauf({ saveId, seasonId }: Spiel, kennung: Kennung, platz: () => void, vorgabe?: PersistedSaveGame): Lauf {
  let kind: ChildProcess | null = null;
  const beginn = Date.now();
  let meldeAbschluss: (rechnung: Rechnung | null) => void = () => {};
  let meldeEnde: (aufstellungen: Aufstellungen | null) => void = () => {};
  const zusage = new Promise<Rechnung | null>((resolve) => (meldeAbschluss = resolve));
  const ende = new Promise<Aufstellungen | null>((resolve) => (meldeEnde = resolve));
  let erledigt = false;
  let zeitgrenze: NodeJS.Timeout | null = null;
  let speicherWache: NodeJS.Timeout | null = null;
  // Was nach dem fertigen Abschluss schiefgeht, verwirft nur die Aufstellungen.
  const fertig = (aufstellungen: Aufstellungen | null, grund?: string) => {
    if (erledigt) return;
    erledigt = true;
    if (zeitgrenze) clearTimeout(zeitgrenze);
    if (speicherWache) clearInterval(speicherWache);
    if (grund) console.warn(`[abschluss-nebenlauf] ${saveId}: ${grund}`);
    if (laeufe.get(saveId) === lauf) {
      laeufe.delete(saveId);
      schritte.delete(saveId);
    }
    // SIGKILL wirkt auch mitten in der Rechnung; der Kindprozess hat nichts zu retten, er schreibt nie.
    kind?.kill("SIGKILL");
    platz();
    meldeAbschluss(null);
    meldeEnde(aufstellungen);
  };
  const lauf: Lauf = { kennung, seasonId, gerechnet: false, zusage, ende, abbrechen: () => fertig(null) };
  try {
    const grenze = spieltagArt(saveId) !== "normal"
      ? zahl("OLY_ABSCHLUSS_NEBENLAUF_FENSTER_TIMEOUT_MS", ZEITGRENZE_FENSTER_MS_STANDARD)
      : zahl("OLY_ABSCHLUSS_NEBENLAUF_TIMEOUT_MS", ZEITGRENZE_MS_STANDARD);
    zeitgrenze = setTimeout(() => fertig(null, "Zeitgrenze"), grenze);
    zeitgrenze.unref();
    // Der Stand, mit dem auch dieser Prozess rechnen wuerde (samt dem, was nur im Speicher steht); ein frisch aus der Datenbank gelesener
    // weicht in Marktwerten leicht ab. Lesen und Kennung liegen ohne `await` beieinander, passen also zusammen.
    const save = vorgabe ?? createPersistenceService().getSaveById(saveId);
    if (!save) throw new Error("Spielstand fehlt");
    // Ohne zweite Kopie: `serialize` liefert schon Bytes.
    const stand: Uint8Array = serialize(save);
    const heap = `--max-old-space-size=${zahl("OLY_ABSCHLUSS_NEBENLAUF_MAX_HEAP_MB", MAX_HEAP_MB_STANDARD)}`;
    const junge = freemem() < SPARSAM_UNTER_MB * 1024 * 1024 ? JUNGE_HALDE_SPARSAM : JUNGE_HALDE;
    const prozess = fork(kindEinstieg(), [], {
      env: { ...umgebungFuerKind(), NODE_OPTIONS: `${heap} ${junge}` },
      execArgv: [heap, junge],
      serialization: "advanced",
      stdio: ["ignore", "inherit", "inherit", "ipc"],
    });
    kind = prozess;
    try {
      // Wird der Speicher im Ganzen knapp, soll der Kern zuerst den Kindprozess beenden, nicht den Server (nur Linux).
      writeFileSync(`/proc/${prozess.pid}/oom_score_adj`, "600");
    } catch {
      // Kein Linux oder nicht erlaubt: ohne Vorrang.
    }
    prozess.on("message", (nachricht: NachrichtVomKind) => {
      if (erledigt) return;
      if (nachricht.art === "bereit") prozess.send({ saveId, seasonId, stand });
      else if (nachricht.art === "schritt") schritte.set(saveId, nachricht.schritt);
      else if (nachricht.art === "fertig") {
        lauf.gerechnet = true;
        console.info(`[abschluss-nebenlauf] ${saveId}: gerechnet in ${Math.round((Date.now() - beginn) / 1000)} s`);
        meldeAbschluss({ kennung, ergebnis: nachricht.ergebnis, daten: nachricht.daten, aufstellungen: ende });
        if (!nachricht.folgt) fertig(null);
      } else if (nachricht.art === "aufstellungen") {
        const { matchdayId, summary, daten } = nachricht;
        fertig({ matchdayId, summary, daten });
      } else fertig(null, nachricht.fehler);
    });
    prozess.on("error", (error) => fertig(null, error.message));
    prozess.on("exit", (code, signal) => fertig(null, code === 0 && lauf.gerechnet ? undefined : `Kindprozess vorzeitig beendet (${signal ?? code})`));
    const abbruchMb = zahl("OLY_ABSCHLUSS_NEBENLAUF_ABBRUCH_FREI_MB", ABBRUCH_FREI_MB_STANDARD);
    speicherWache = setInterval(() => {
      if (freemem() < abbruchMb * 1024 * 1024) fertig(null, `Speicher knapp (unter ${abbruchMb} MB frei), Kindprozess beendet`);
    }, 250);
    speicherWache.unref();
    // Nur eintragen, solange er wirklich laeuft.
    laeufe.set(saveId, lauf);
  } catch (error) {
    fertig(null, error instanceof Error ? error.message : String(error));
  }
  return lauf;
}

/** Die Uhr des Vorgerechneten. Ein Zeitgeber darf die Rechnung nicht selbst festhalten (sonst bliebe jede übernommene eine Stunde im Speicher). */
let verfall: NodeJS.Timeout | null = null;

function merke(saveId: string, rechnung: Rechnung) {
  bereit.clear();
  bereit.set(saveId, rechnung);
  if (verfall) clearTimeout(verfall);
  verfall = setTimeout(() => bereit.clear(), HALTBAR_MS);
  verfall.unref();
}

/** Fürs Vorrechnen: der Platz, wenn er frei ist und der Speicher reicht. Wartet nie. */
function belegePlatz(saveId: string, weicht?: () => void): (() => void) | null {
  const platz = nimmRechenPlatzSofort(weicht);
  let reicht = false;
  try {
    reicht = platz != null && genugSpeicher(saveId);
  } finally {
    if (!reicht) platz?.();
  }
  return reicht ? platz : null;
}

/** Rechnet den Abschluss vor. `true` = liegt bereit. Schreibt nie. */
export async function rechneAbschlussVor(spiel: Spiel): Promise<boolean> {
  if (!abschlussNebenlaufAktiv() || process.env.OLY_ABSCHLUSS_VORRECHNEN?.trim().toLowerCase() === "aus") return false;
  const { saveId, seasonId } = spiel;
  if (abschliessend.has(saveId) || !(await abschliessbar(spiel))) return false;
  // Ab hier ohne `await` bis zum Start: so laeuft nie mehr als ein Kindprozess.
  const basis = standKennung(saveId);
  if (!basis || bereit.get(saveId)?.kennung.basis === basis) return basis != null;
  const eigener = laeufe.get(saveId);
  if (eigener?.kennung.basis === basis) return (await eigener.zusage) != null;
  eigener?.abbrechen();
  if (laeufe.size > 0 || abschliessend.size > 0) return false;
  const platz = belegePlatz(saveId);
  if (!platz) return false;
  bereit.delete(saveId);
  const rechnung = await starteLauf({ saveId, seasonId }, { basis }, platz).zusage;
  // Wartet inzwischen ein Klick auf diesen Lauf, hat er das Ergebnis schon selbst.
  if (!rechnung || abschliessend.has(saveId) || standKennung(saveId) !== rechnung.kennung.basis) return rechnung != null;
  merke(saveId, rechnung);
  return true;
}

/**
 * Rechnet den Abschluss auf `stand`, der Buchung, die erst noch geschrieben wird. `marke` benennt diese Buchung, `nochOffen` sagt, ob sie
 * noch wartet. Bricht nie einen anderen Lauf ab. Schreibt nie.
 */
export async function rechneAbschlussVoraus(spiel: Spiel, stand: PersistedSaveGame, marke: string, nochOffen: () => boolean): Promise<boolean> {
  if (!abschlussNebenlaufAktiv() || [process.env.OLY_ABSCHLUSS_VORRECHNEN, process.env.OLY_ABSCHLUSS_VORAUS].some((w) => w?.trim().toLowerCase() === "aus")) {
    return false;
  }
  const { saveId } = spiel;
  if (offenVoraus.get(saveId)?.marke === marke) return true;
  const darf = await nurImSpeicher(saveId, () => abschliessbar(spiel), stand);
  // Ab hier ohne `await` bis zum Start.
  if (!darf?.ergebnis || !nochOffen() || laeufe.size > 0 || abschliessend.size > 0) return false;
  const kennung = { basis: `${VORAUS}${marke}` };
  const platz = belegePlatz(saveId, () => {
    if (kennung.basis.startsWith(VORAUS)) laeufe.get(saveId)?.abbrechen();
  });
  if (!platz) return false;
  offenVoraus.set(saveId, { marke, kennung });
  bereit.delete(saveId);
  const rechnung = await starteLauf(spiel, kennung, platz, stand).zusage;
  if (!rechnung || abschliessend.has(saveId)) return rechnung != null;
  // Noch nicht geschrieben (Kennung passt dann auf keinen Stand) oder geschrieben und seither unverändert.
  if (kennung.basis.startsWith(VORAUS) || standKennung(saveId) === kennung.basis) merke(saveId, rechnung);
  return true;
}

/** Die Buchung `marke` ist eben geschrieben worden (ohne `await` danach aufrufen): ab jetzt gilt die Vorausrechnung für diesen Stand. */
export function bestaetigeAbschlussVoraus(saveId: string, marke: string): void {
  const offen = offenVoraus.get(saveId);
  if (offen?.marke !== marke) return;
  offenVoraus.delete(saveId);
  offen.kennung.basis = standKennung(saveId) ?? offen.kennung.basis;
}

/** Nach der letzten Disziplin des Spieltags anstoßen (kehrt sofort zurück, Fehler sind egal: dann rechnet der Klick). */
export function planeAbschlussVorrechnen(spiel: Spiel): void {
  if (!abschlussNebenlaufAktiv()) return;
  setTimeout(() => {
    void rechneAbschlussVor(spiel).catch((error) => {
      console.warn(`[abschluss-nebenlauf] Vorrechnen uebersprungen: ${error instanceof Error ? error.message : String(error)}`);
    });
  }, VERZOEGERUNG_MS).unref();
}

const GESCHEITERT: AbschlussGrund = "Rechen-Prozess gescheitert oder zu langsam";

/** Das Vorgerechnete bzw. ein neuer Lauf für den heutigen Stand; ein `grund` heißt: bitte den bisherigen Weg nehmen. */
async function holeRechnung(spiel: Spiel): Promise<{ rechnung: Rechnung; vorgerechnet: boolean } | { grund: AbschlussGrund }> {
  const { saveId } = spiel;
  // Auf fremde Laeufe warten (nur ein Kindprozess gleichzeitig); der Server bleibt dabei erreichbar.
  for (;;) {
    const fremder = [...laeufe.entries()].find(([id]) => id !== saveId)?.[1];
    if (!fremder) break;
    // Eine Vorausrechnung ohne Buchung weicht dem, der wirklich klickt.
    if (fremder.kennung.basis.startsWith(VORAUS)) fremder.abbrechen();
    else await fremder.ende;
  }
  let platz: (() => void) | null = null;
  try {
    for (;;) {
      const basis = standKennung(saveId);
      if (!basis) return { grund: "Spielstand nicht lesbar" };
      const fertig = bereit.get(saveId);
      bereit.delete(saveId);
      if (fertig?.kennung.basis === basis) return { rechnung: fertig, vorgerechnet: true };
      const eigener = laeufe.get(saveId);
      if (eigener?.kennung.basis === basis) {
        const rechnung = await eigener.zusage;
        return rechnung ? { rechnung, vorgerechnet: true } : { grund: GESCHEITERT };
      }
      eigener?.abbrechen();
      platz ??= nimmRechenPlatzSofort();
      if (!platz) {
        // Eine andere große Rechnung läuft: anstellen, danach den Stand neu ansehen.
        platz = await nimmRechenPlatz();
        continue;
      }
      if (!genugSpeicher(saveId)) return { grund: "zu wenig Speicher" };
      const lauf = starteLauf(spiel, { basis }, platz);
      platz = null;
      const rechnung = await lauf.zusage;
      return rechnung ? { rechnung, vorgerechnet: false } : { grund: GESCHEITERT };
    }
  } finally {
    platz?.();
  }
}

/** Bisheriger Weg im Server-Prozess, mit Vermerk für `/api/health` (nur wenn wirklich abgeschlossen wurde). */
async function alterWeg(params: MatchdayProgressParams, grund: AbschlussGrund, begonnenUm = Date.now()): Promise<MatchdayProgressResult> {
  const ergebnis = await executeMatchdayAdvance(params);
  if (ergebnis.applied) merkeAbschluss("alter-weg", begonnenUm, grund);
  return ergebnis;
}

async function ueberNebenlauf(params: MatchdayProgressParams): Promise<MatchdayProgressResult> {
  const begonnenUm = Date.now();
  const spiel = { saveId: params.saveId, seasonId: params.seasonId };
  // Aendert waehrend der Rechnung jemand den Spielstand, wird neu gerechnet, erst danach der bisherige Weg (er sperrt den Server).
  let grund: AbschlussGrund = "Spielstand hat sich während der Rechnung mehrfach geändert";
  for (let versuch = 0; versuch < 3; versuch += 1) {
    const geholt = await holeRechnung(spiel);
    if ("grund" in geholt) {
      grund = geholt.grund;
      break;
    }
    const { rechnung, vorgerechnet } = geholt;
    // Wenig Speicher: erst den Kindprozess (Aufstellungen) zu Ende laufen lassen, dann schreiben.
    if (freemem() < MIN_FREI_NEBENHER_MB * 1024 * 1024) await rechnung.aufstellungen;
    // Pruefen und Schreiben ohne `await` dazwischen: in diesem Prozess kann sich nichts dazwischenschieben.
    if (standKennung(spiel.saveId) !== rechnung.kennung.basis) {
      console.info(`[abschluss-nebenlauf] ${spiel.saveId}: Spielstand inzwischen geaendert, rechne neu`);
      continue;
    }
    createSaveRepository().saveGameState({ saveId: spiel.saveId, gameState: deserialize(rechnung.daten) as GameState });
    offeneAufstellungen.set(spiel.saveId, { zusage: rechnung.aufstellungen, kennung: standKennung(spiel.saveId), seasonId: spiel.seasonId });
    starteFensterLauf(spiel.saveId);
    merkeAbschluss(vorgerechnet ? "vorgerechnet" : "nebenlauf", begonnenUm);
    return rechnung.ergebnis;
  }
  return alterWeg(params, grund, begonnenUm);
}

/** Der Hintergrundlauf der KI im Transferfenster startet im Server-Prozess, nie im Kindprozess (ohne offenes Fenster ein No-Op). */
function starteFensterLauf(saveId: string) {
  void import("@/lib/ai/ai-preseason-background-service")
    .then((modul) => modul.starteKiMittelFensterLaufImHintergrund({ saveId, persistence: createPersistenceService(), logPrefix: "[matchday-advance]" }))
    .catch(() => undefined);
}

/**
 * Für `ai-batch-prewarm`: schreibt die mitgerechneten KI-Aufstellungen zum letzten Abschluss und wartet auf sie, wenn sie noch gerechnet
 * werden. `null` = keine da oder inzwischen hat jemand gespeichert: dann rechnet der Aufrufer wie bisher selbst.
 */
export async function uebernimmAufstellungen({ saveId, seasonId }: Spiel): Promise<Pick<Aufstellungen, "matchdayId" | "summary"> | null> {
  const offen = offeneAufstellungen.get(saveId);
  if (!offen || offen.seasonId !== seasonId) return null;
  const aufstellungen = standKennung(saveId) === offen.kennung ? await offen.zusage : null;
  // Ein zweiter Aufruf war schneller.
  if (offeneAufstellungen.get(saveId) !== offen) return null;
  offeneAufstellungen.delete(saveId);
  // Pruefen und Schreiben ohne `await` dazwischen, wie beim Abschluss.
  if (!aufstellungen || standKennung(saveId) !== offen.kennung) return null;
  createSaveRepository().saveGameState({ saveId, gameState: deserialize(aufstellungen.daten) as GameState });
  return { matchdayId: aufstellungen.matchdayId, summary: aufstellungen.summary };
}

/** „Spieltag abschließen“: wie `executeMatchdayAdvance`, aber ohne den Server zu blockieren, wo es geht. */
export async function fuehreAbschlussAus(params: MatchdayProgressParams): Promise<MatchdayProgressResult> {
  const { saveId } = params;
  if (!abschlussNebenlaufAktiv()) return alterWeg(params, "Nebenlauf abgeschaltet");
  if (params.source === "prisma" || params.confirm !== ADVANCE_MATCHDAY_CONFIRM_TOKEN) return executeMatchdayAdvance(params);
  // Doppelklick: beide warten auf denselben Lauf, geschrieben wird einmal.
  const offen = abschliessend.get(saveId);
  if (offen) return offen;
  if (!(await abschliessbar(params))) return executeMatchdayAdvance(params);
  const spaeter = abschliessend.get(saveId);
  if (spaeter) return spaeter;
  const zusage = ueberNebenlauf(params).finally(() => abschliessend.delete(saveId));
  abschliessend.set(saveId, zusage);
  return zusage;
}
