import { mitRechenMerker } from "@/lib/foundation/rechen-merker";
import { existsSync } from "node:fs";
import path from "node:path";
import { Worker } from "node:worker_threads";

import { ausDemVorrat, hintergrundFreigeben, imHintergrundRechnen, inDenVorrat, kannInDenVorrat, vorratSchluessel } from "@/lib/battle/arena-rechen-vorrat";
import { halteZfVorrechnenAn, zfStreckenFuerAuftrag } from "@/lib/battle/zeitfahren-strecken-vorrat";
import {
  baueArenaFixtureErgebnisse,
  baueBahnPodErgebnisse,
  baueBattlefieldPodErgebnisse,
  baueMiniDmPodErgebnisse,
  bereiteBahnPodsVor,
  bahnPodFormatUmschlag,
  bereiteBattlefieldPodsVor,
  bereiteFixturesVor,
  bereiteMiniDmPodsVor,
  waehleArenaChassis,
  type ArenaFixtureInput,
  type ArenaFixtureResult,
  type BahnPodFixtureInput,
  type BahnPodFixtureResult,
  type BattlefieldPodFixtureInput,
  type BattlefieldPodFixtureResult,
  type MiniDmFfaPodFixtureInput,
  type MiniDmFfaPodFixtureResult,
  type RoherBahnPodErgebnis,
  type RoherBattlefieldPodErgebnis,
  type RoherBrowserFixtureErgebnis,
  type RoherMiniDmFfaEventErgebnis,
  type RunArenaFixturesOptions,
  type RunBahnPodFixturesOptions,
  type RunBattlefieldPodFixturesOptions,
  type RunMiniDmFfaPodFixturesOptions,
} from "@/lib/battle/arena-headless-runner";
import { battlefieldPodFormatOption } from "@/lib/battle/arena-resolved-disciplines";
import { battlefieldFormatFuer } from "@/lib/resolve/battlefield-format";
import { kampfRollenUmschlag } from "@/lib/resolve/kampf-rollen";
import { podFormatUmschlag } from "@/lib/battle/pod-format-umschlag";
import { battlefieldBundUmschlag } from "@/lib/resolve/battlefield-bund";
import type { GameState } from "@/lib/data/olyDataTypes";

/**
 * ARENA-RUNNER OHNE CHROMIUM (Quick-Sim, 27.10.) — dieselbe Schnittstelle wie
 * `runArenaFixtures()`/`runMiniDmFfaPodFixtures()` aus `arena-headless-runner.ts`, dasselbe
 * Ergebnisformat (`ArenaFixtureResult` bzw. `MiniDmFfaPodFixtureResult`), aber der Motor laeuft
 * in einem Node-Worker-Thread (`arena-node-worker.mjs` -> `arena-node-motor.mjs`) statt in einem
 * headless Chromium.
 *
 * WARUM: Chris am 27.10. — "wir wollen ja nicht nach dem man auf Quick Sim drueckt 2 Minuten auf
 * ein Ergebnis warten!" Der Chromium-Pfad kostete je Spieltag 20-110 s (Task #212, gemessen:
 * Browserstart, Seitenaufbau und vor allem das Neu-Einhaengen des 7,7-MB-Motors je Fixture). In
 * Node entfaellt der Browser ganz; Motor-Laden kostet ~15 ms je Fixture statt 500-900 ms.
 *
 * WAS GLEICH BLEIBT (und warum das belastbar ist): Kaderaufbau, Saat-Normalisierung, Chassis-Wahl
 * und die Aufbereitung der Rohdaten sind DIESELBEN exportierten Funktionen wie im Chromium-Runner
 * (`bereiteFixturesVor`, `waehleArenaChassis`, `baueArenaFixtureErgebnisse`, ...), nicht Kopien.
 * Der Motor selbst ist dieselbe Datei. Die einzige Differenz ist die Browser-Nachbildung in
 * `arena-node-motor.mjs`; deren Paritaet zu Chromium prueft `tests/arena-node-runner-paritaet.test.ts`.
 *
 * WAS DIESE DATEI NICHT TUT: sie entscheidet nicht, WANN Node statt Chromium laeuft. Das tut
 * ausschliesslich der Quick-Sim-Pfad (`beschleunigeArenaVorlaufPerQuickSim()`,
 * arena-vorlauf-service.ts); der normale Hintergrund-Vorlauf bleibt beim Chromium-Runner.
 */

/** Wie lange ein einzelner Worker-Lauf (eine Liga-Stufe einer Disziplin) hoechstens dauern darf. */
export function resolveArenaNodeTimeoutMs(): number {
  const parsed = Number(process.env.OLY_ARENA_NODE_TIMEOUT_MS);
  // 180 s statt 60 s (28.12.): das ist nur die Notbremse gegen Haenger. Die grosse Zeitfahr-Karte braucht je Liga schon rund 60 s.
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 180_000;
}

/**
 * Hoechstens so viele Motor-Worker gleichzeitig im ganzen Prozess. Je Worker gemessen einige
 * hundert MB Heap; der CX23 hat 3,8 GB fuer App + SQLite + ggf. einen laufenden Chromium-Vorlauf.
 * 2 deckt die zwei parallelen Liga-Stufen eines Vorlaufs (`runBattleModeArenaMatchday()`) ab.
 */
function resolveArenaNodeParallel(): number {
  const parsed = Number(process.env.OLY_ARENA_NODE_PARALLEL);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : 2;
}

/** Heap-Obergrenze je Worker: ein ausufernder Lauf stirbt mit OOM im Worker, nicht im Server. */
function resolveArenaNodeMaxHeapMb(): number {
  const parsed = Number(process.env.OLY_ARENA_NODE_MAX_HEAP_MB);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 1024;
}

/**
 * VORRECHNEN (`arena-rechen-vorrat.ts`): nur in den Vorrat rechnen, mit niedriger Priorität, und nichts zurückgeben. Partien mit einem Team
 * aus `ohneTeamIds` bleiben aus (dort steht die Aufstellung noch nicht).
 */
export type ArenaNurVorrechnen = { stand: number; ohneTeamIds: ReadonlySet<string>; zuerstTeamIds?: ReadonlySet<string> };

export type RunArenaFixturesNodeOptions = RunArenaFixturesOptions & {
  nurVorrechnen?: ArenaNurVorrechnen;
  /** Uebersteuert `OLY_ARENA_NODE_TIMEOUT_MS` fuer diesen Aufruf. */
  nodeTimeoutMs?: number;
};

export type RunMiniDmFfaPodFixturesNodeOptions = RunMiniDmFfaPodFixturesOptions & {
  nodeTimeoutMs?: number;
};

export type RunBahnPodFixturesNodeOptions = RunBahnPodFixturesOptions & {
  nurVorrechnen?: ArenaNurVorrechnen;
  nodeTimeoutMs?: number;
};

export type RunBattlefieldPodFixturesNodeOptions = RunBattlefieldPodFixturesOptions & {
  nurVorrechnen?: ArenaNurVorrechnen;
  nodeTimeoutMs?: number;
};

// ---------------------------------------------------------------------------------------------
// Worker-Verwaltung
// ---------------------------------------------------------------------------------------------

type DuellAuftrag = {
  startlaufRechnen?: boolean;
  art: "duelle";
  zfStrecken?: Record<string, unknown>;
  disziplin: string;
  chassis: ReturnType<typeof waehleArenaChassis>;
  mutatoren: string[];
  buehneFlags?: Record<string, number>;
  fixtures: Array<{
    heim: unknown[];
    gast: unknown[];
    aufstellung: unknown;
    seed: number;
    /** Gebuchte Kulisse je Disziplin, wie im Chromium-Runner (s. `bereiteFixturesVor`). */
    kulisseByDisciplineId: Record<string, string>;
    /** Strategie-Vorlage je Disziplin [Heim, Gast]; fehlt bei neutral/Flagge aus (s. `bereiteFixturesVor`). */
    strategieByDisciplineId?: Record<string, [string | null, string | null]>;
    zurufeByDisciplineId?: Record<string, unknown>;
    /** Climbing-Format des Spieltags (Canyon live, 18.11.); nur fuer Climbing gesetzt (s. `bereiteFixturesVor`). */
    formatByDisciplineId?: { climbing?: "standard" | "canyon"; climbingRoute?: "kurz" | "lang"; hockey?: "alt" | "neu" | "rollen"; hockeyModus?: "shootout"; footballFormat?: "goalline"; basketballFormat?: "dreier"; gewichthebenFormat?: "schicht" | "seil"; basketball?: "alt" | "neu" | "defense" | "rang"; breaking?: "gauntlet" | "tagteam"; einMass?: "alt" | "neu"; wertungsModus?: Record<string, "team" | "solo">; kampf?: "alt" | "neu"; zeitfahrenStrecke?: "alt" | "lang" | "dicht"; bahnKontakt?: "neu"; schiri?: "an" | "neu"; zeitfahrenTyp?: "flach" | "bergig" | "kopfstein" | "dirt"; zeitfahrenRundfahrt?: Array<{ art: "zeitfahren" | "feld"; typ: "klassisch" | "flach" | "bergig" | "kopfstein" | "dirt"; gebiet: string }>; streckenAbschnitte?: "abschnitte"; zeitfahrenEtappenProfil?: "neu"; zeitfahrenEtappenLaenge?: "neu"; zeitfahrenKontaktNaehe?: "neu"; zeitfahrenKarte?: "echt"; staffelStrecke?: "gelaende"; takeshiKurs?: "alt" | "lang" | "weit"; takeshiPool?: "pool"; sozialBaustein?: "neu"; showcase?: "alt" | "neu"; wettessen?: "alt" | "neu"; speedSchach?: "alt" | "neu"; spielzeit?: "alt" | "kurz"; spurtFormat?: "klassisch" | "hatz" | "hyrox"; gastRueckfall?: "alt"; arenaKern?: "alt"; zurufKiFehler?: [number, number] };
  }>;
};

type MiniDmAuftrag = {
  startlaufRechnen?: boolean;
  art: "miniDm";
  mutatoren: string[];
  /** POD-KAMPFART (02.01.): Umschlag des Spieltags, s. `podFormatUmschlag()`; fehlt unter "alt". */
  formatByDisciplineId?: Record<string, unknown>;
  bootstrap: { heim: unknown[]; gast: unknown[] };
  pods: Array<{ teams: unknown[][]; seed: number; platzJeTeam: unknown[]; optionen?: { k?: number; formSaat?: number } }>;
};

type BahnPodAuftrag = {
  startlaufRechnen?: boolean;
  art: "bahnPod";
  disziplin: string;
  mutatoren: string[];
  /** TAKESHI-KURS (29.11.): Umschlag des Spieltags, s. `bahnPodFormatUmschlag()`; fuer die Staffel nur unter dem Stempel `staffelStrecke`. */
  formatByDisciplineId?: { takeshiKurs?: "alt" | "lang" | "weit"; takeshiPool?: "pool"; sozialBaustein?: "neu"; staffelStrecke?: "gelaende" };
  bootstrap: { heim: unknown[]; gast: unknown[] };
  pods: Array<{ teams: unknown[][]; seed: number; platzJeTeam: unknown[]; optionen?: { formSaat?: number; k?: number } }>;
};

type BattlefieldPodAuftrag = {
  startlaufRechnen?: boolean;
  art: "battlefieldPod";
  mutatoren: string[];
  /** POD-KAMPFART (02.01.): Umschlag des Spieltags, s. `podFormatUmschlag()`; fehlt unter "alt". */
  formatByDisciplineId?: Record<string, unknown>;
  bootstrap: { heim: unknown[]; gast: unknown[] };
  pods: Array<{ teams: unknown[][]; seed: number; platzJeTeam: unknown[]; optionen?: { jeSeite?: number; formSaat?: number } }>;
};

type WorkerAntwort = { ok: true; ergebnisse: unknown[]; dauerMs: number } | { ok: false; fehler: string };

function ermittlePfade() {
  const workerPfad = path.resolve(process.cwd(), "lib", "battle", "arena-node-worker.mjs");
  const mockupVerzeichnis = path.resolve(process.cwd(), "public", "mockups");
  if (!existsSync(workerPfad)) throw new Error(`arena-node-runner: Worker nicht gefunden unter ${workerPfad}.`);
  if (!existsSync(path.join(mockupVerzeichnis, "battle-mode.engine.js"))) {
    throw new Error(`arena-node-runner: battle-mode.engine.js nicht gefunden unter ${mockupVerzeichnis}.`);
  }
  return { workerPfad, mockupVerzeichnis };
}

let laufendeWorker = 0;
const wartendeWorker: Array<() => void> = [];

async function mitWorkerPlatz<T>(fn: () => Promise<T>): Promise<T> {
  if (laufendeWorker >= resolveArenaNodeParallel()) {
    await new Promise<void>((resolve) => wartendeWorker.push(resolve));
  }
  laufendeWorker += 1;
  try {
    return await fn();
  } finally {
    laufendeWorker -= 1;
    wartendeWorker.shift()?.();
  }
}

/** Wie `fuehreWorkerAus()`, aber schon vorgerechnete Partien/Gruppen kommen aus dem Vorrat; nur der Rest wird gerechnet. */
async function rechneAuftrag(auftrag: DuellAuftrag | MiniDmAuftrag | BahnPodAuftrag | BattlefieldPodAuftrag, timeoutMs: number): Promise<unknown[]> {
  if (!kannInDenVorrat(auftrag)) {
    await hintergrundFreigeben([]);
    return fuehreWorkerAus(auftrag, timeoutMs);
  }
  const schluessel = vorratSchluessel(auftrag);
  await hintergrundFreigeben(schluessel);
  const treffer = schluessel.map(ausDemVorrat);
  const fehlend = schluessel.map((_, i) => i).filter((i) => !treffer[i]);
  // Eine Zeile je Rechnung: am Server-Log sieht man, ob das Vorrechnen gegriffen hat.
  console.log(`[arena-rechen-vorrat] ${"disziplin" in auftrag ? auftrag.disziplin : auftrag.art}: ${schluessel.length - fehlend.length} von ${schluessel.length} vorgerechnet`);
  const feld = auftrag.art === "duelle" ? "fixtures" : "pods";
  const partien = (auftrag as unknown as Record<string, unknown[]>)[feld]!;
  const neu = fehlend.length === 0 ? [] : await fuehreWorkerAus({ ...auftrag, [feld]: fehlend.map((i) => partien[i]) } as typeof auftrag, timeoutMs);
  // Falsche Anzahl: unveraendert weiterreichen, der Aufrufer meldet den Fehler.
  if (neu.length !== fehlend.length) return neu;
  const ergebnisse = treffer.map((t) => t?.wert);
  fehlend.forEach((i, j) => {
    ergebnisse[i] = neu[j];
    inDenVorrat(schluessel[i]!, neu[j]);
  });
  return ergebnisse;
}

/** Vorrechnen statt rechnen, s. `ArenaNurVorrechnen`. */
async function rechneImHintergrund(
  auftrag: DuellAuftrag | BahnPodAuftrag | BattlefieldPodAuftrag,
  teamsJePartie: ReadonlyArray<ReadonlyArray<string>>,
  nur: ArenaNurVorrechnen,
): Promise<void> {
  if (!kannInDenVorrat(auftrag)) return;
  await imHintergrundRechnen({
    auftrag,
    ueberspringen: teamsJePartie.map((teams) => teams.some((teamId) => nur.ohneTeamIds.has(teamId))),
    zuerst: nur.zuerstTeamIds && teamsJePartie.map((teams) => teams.some((teamId) => nur.zuerstTeamIds!.has(teamId))),
    stand: nur.stand,
    ...ermittlePfade(),
    maxHeapMb: resolveArenaNodeMaxHeapMb(),
    timeoutMs: resolveArenaNodeTimeoutMs(),
  });
}

/**
 * Startet EINEN Worker fuer EINEN Auftrag und beendet ihn danach immer — auch bei Fehler oder
 * Zeitueberschreitung (`terminate()` stoppt auch eine haengende synchrone Simulation, anders als
 * jedes Timeout im selben Thread).
 */
function fuehreWorkerAus(auftrag: DuellAuftrag | MiniDmAuftrag | BahnPodAuftrag | BattlefieldPodAuftrag, timeoutMs: number): Promise<unknown[]> {
  const { workerPfad, mockupVerzeichnis } = ermittlePfade();
  return mitWorkerPlatz(
    () =>
      new Promise<unknown[]>((resolve, reject) => {
        const worker = new Worker(workerPfad, {
          workerData: { mockupVerzeichnis, auftrag },
          resourceLimits: { maxOldGenerationSizeMb: resolveArenaNodeMaxHeapMb() },
        });
        let erledigt = false;
        const beende = (fehler: Error | null, ergebnisse?: unknown[]) => {
          if (erledigt) return;
          erledigt = true;
          clearTimeout(zeitgrenze);
          void worker.terminate();
          if (fehler) reject(fehler);
          else resolve(ergebnisse ?? []);
        };
        const zeitgrenze = setTimeout(() => {
          beende(new Error(`arena-node-runner: Timeout (${timeoutMs}ms) ueberschritten -- Worker hart beendet.`));
        }, timeoutMs);
        worker.once("message", (antwort: WorkerAntwort) => {
          if (antwort && antwort.ok === true && Array.isArray(antwort.ergebnisse)) beende(null, antwort.ergebnisse);
          else beende(new Error(`arena-node-runner: Motor-Fehler im Worker: ${antwort && antwort.ok === false ? antwort.fehler : "unbekannte Antwort"}`));
        });
        worker.once("error", (fehler) => beende(fehler instanceof Error ? fehler : new Error(String(fehler))));
        worker.once("exit", (code) => beende(new Error(`arena-node-runner: Worker endete ohne Ergebnis (Exit-Code ${code}).`)));
      }),
  );
}

// ---------------------------------------------------------------------------------------------
// Formpruefung der Rohdaten
// ---------------------------------------------------------------------------------------------

const MOMENT_TYPEN = new Set(["fuehrungswechsel", "fuehrungswechselEntscheidend", "entscheidend", "turnover"]);

function istZahlenpaar(wert: unknown): wert is [number, number] {
  return Array.isArray(wert) && wert.length === 2 && wert.every((x) => typeof x === "number" && Number.isFinite(x));
}

/**
 * Prueft ein rohes Duell-Ergebnis auf GENAU die Felder, die `baueArenaFixtureErgebnisse()` und die
 * Wertung danach lesen. Wirft bei jeder Abweichung — der Aufrufer (Quick-Sim) faellt dann auf den
 * Chromium-Pfad zurueck, statt ein halbes Ergebnis zu buchen. `null` bleibt erlaubt: das behandelt
 * `baueArenaFixtureErgebnisse()` selbst (mit derselben Meldung wie im Chromium-Pfad).
 */
export function pruefeRohesDuellErgebnis(roh: unknown, kontext: string): RoherBrowserFixtureErgebnis | null {
  if (roh === null) return null;
  const fehler = (was: string) => new Error(`arena-node-runner: unerwartetes Ergebnisformat (${kontext}): ${was}`);
  if (typeof roh !== "object") throw fehler("kein Objekt");
  const r = roh as Record<string, unknown>;
  if (!istZahlenpaar(r.seiten)) throw fehler("`seiten` ist kein endliches Zahlenpaar");
  if (!Array.isArray(r.boxscore)) throw fehler("`boxscore` ist kein Array");
  for (const eintrag of r.boxscore) {
    const e = eintrag as Record<string, unknown> | null;
    if (!e || typeof e.name !== "string" || typeof e.wert !== "number" || Number.isNaN(e.wert)) {
      throw fehler("Boxscore-Eintrag ohne `name`/`wert`");
    }
  }
  if (r.gesamtKg !== undefined && !istZahlenpaar(r.gesamtKg)) throw fehler("`gesamtKg` ist kein Zahlenpaar");
  if (r.anzeige !== undefined) {
    const an = r.anzeige as Record<string, unknown> | null;
    if (!an || (an.art !== "zeit" && an.art !== "besiegt") || !istZahlenpaar(an.werte)) throw fehler("`anzeige` ist ungueltig");
  }
  if (r.momente !== undefined) {
    if (!Array.isArray(r.momente)) throw fehler("`momente` ist kein Array");
    for (const moment of r.momente) {
      const m = moment as Record<string, unknown> | null;
      if (!m || !MOMENT_TYPEN.has(String(m.typ)) || (m.seite !== 0 && m.seite !== 1)) throw fehler("ungueltiger Moment");
    }
  }
  return roh as RoherBrowserFixtureErgebnis;
}

/** Wie `pruefeRohesDuellErgebnis()`, fuer `miniDmFfaEvent()`. */
export function pruefeRohesMiniDmErgebnis(roh: unknown, kontext: string): RoherMiniDmFfaEventErgebnis | null {
  if (roh === null) return null;
  const fehler = (was: string) => new Error(`arena-node-runner: unerwartetes Mini-DM-Ergebnisformat (${kontext}): ${was}`);
  if (typeof roh !== "object") throw fehler("kein Objekt");
  const r = roh as Record<string, unknown>;
  if (!Array.isArray(r.runden) || !Array.isArray(r.teams)) throw fehler("`runden`/`teams` fehlen");
  for (const runde of r.runden as Array<Record<string, unknown> | null>) {
    if (!runde || typeof runde.slotId !== "string" || !Array.isArray(runde.teams)) throw fehler("ungueltige Runde");
    for (const t of runde.teams as Array<Record<string, unknown> | null>) {
      if (!t || typeof t.n !== "string" || typeof t.side !== "number" || typeof t.rundenPlatz !== "number" || typeof t.rundenPunkte !== "number" || typeof t.beitrag !== "number") {
        throw fehler("ungueltiger Runden-Eintrag");
      }
    }
  }
  for (const t of r.teams as Array<Record<string, unknown> | null>) {
    if (!t || ["side", "rundenPunkteSumme", "beitragSumme", "eventPlatz", "ligaPunkte"].some((k) => typeof t[k] !== "number")) {
      throw fehler("ungueltiger Team-Eintrag");
    }
  }
  return roh as RoherMiniDmFfaEventErgebnis;
}

/** Wie `pruefeRohesDuellErgebnis()`, fuer `spieleBahnPod()` (Staffel/Takeshi's Castle, 4-Team-Pod). */
export function pruefeRohesBahnPodErgebnis(roh: unknown, kontext: string): RoherBahnPodErgebnis | null {
  if (roh === null) return null;
  const fehler = (was: string) => new Error(`arena-node-runner: unerwartetes Bahn-Pod-Ergebnisformat (${kontext}): ${was}`);
  if (typeof roh !== "object") throw fehler("kein Objekt");
  const r = roh as Record<string, unknown>;
  if (typeof r.disziplin !== "string" || typeof r.saat !== "number") throw fehler("`disziplin`/`saat` fehlen");
  if (!Array.isArray(r.teams) || !Array.isArray(r.boxscore)) throw fehler("`teams`/`boxscore` fehlen");
  for (const t of r.teams as Array<Record<string, unknown> | null>) {
    if (!t || typeof t.side !== "number" || typeof t.eventPlatz !== "number" || typeof t.ligaPunkte !== "number") {
      throw fehler("ungueltiger Team-Eintrag");
    }
  }
  for (const eintrag of r.boxscore as Array<Record<string, unknown> | null>) {
    if (!eintrag || typeof eintrag.name !== "string" || typeof eintrag.side !== "number" || typeof eintrag.wert !== "number") {
      throw fehler("ungueltiger Boxscore-Eintrag");
    }
  }
  return roh as RoherBahnPodErgebnis;
}

/** Wie `pruefeRohesDuellErgebnis()`, fuer `spieleBattlefieldPod()` (Gefecht je Ort, 4-Team-Pod). */
export function pruefeRohesBattlefieldPodErgebnis(roh: unknown, kontext: string): RoherBattlefieldPodErgebnis | null {
  if (roh === null) return null;
  const fehler = (was: string) => new Error(`arena-node-runner: unerwartetes Battlefield-Pod-Ergebnisformat (${kontext}): ${was}`);
  if (typeof roh !== "object") throw fehler("kein Objekt");
  const r = roh as Record<string, unknown>;
  if (!Array.isArray(r.teams) || !Array.isArray(r.boxscore)) throw fehler("`teams`/`boxscore` fehlen");
  for (const t of r.teams as Array<Record<string, unknown> | null>) {
    if (!t || typeof t.side !== "number" || typeof t.punkte !== "number" || typeof t.lebend !== "number" || typeof t.eventPlatz !== "number" || typeof t.ligaPunkte !== "number") {
      throw fehler("ungueltiger Team-Eintrag");
    }
  }
  for (const eintrag of r.boxscore as Array<Record<string, unknown> | null>) {
    if (!eintrag || typeof eintrag.name !== "string" || typeof eintrag.side !== "number" || typeof eintrag.eig !== "number" || typeof eintrag.wert !== "number") {
      throw fehler("ungueltiger Boxscore-Eintrag");
    }
  }
  return roh as RoherBattlefieldPodErgebnis;
}

// ---------------------------------------------------------------------------------------------
// Oeffentliche Runner — Signaturen wie im Chromium-Runner
// ---------------------------------------------------------------------------------------------

/**
 * Node-Gegenstueck zu `runArenaFixtures()` — gleiche Eingaben, gleiches Ergebnis, kein Chromium.
 * Wirft bei jedem Fehler (Worker-Absturz, Timeout, unerwartetes Format); einen Rueckfall auf
 * Chromium entscheidet der Aufrufer.
 */
export async function runArenaFixturesNode(
  gameState: GameState,
  fixtures: ArenaFixtureInput[],
  disziplin: string,
  options: RunArenaFixturesNodeOptions = {},
): Promise<ArenaFixtureResult[]> {
  if (fixtures.length === 0) return [];
  // `disziplin` MUSS mit: nur damit waehlt `bereiteFixturesVor()` die gebuchte Kulisse
  // (`kulisseByDisciplineId`), genau wie `runArenaFixtures()`. Ohne sie fiel der Motor auf seinen
  // eigenen Hash ohne Teams/Spieltag zurueck und spielte Tennis (bisher die einzige Disziplin mit
  // Kulissen-Profil) oft auf einer anderen Oberflaeche als Chromium (Task #169, 16.11.).
  const vorbereitet = mitRechenMerker(() => bereiteFixturesVor(gameState, fixtures, options.attributeSheetOverrides, disziplin, options.verletzungsstand, options.gebucht));
  const chassis = waehleArenaChassis(disziplin);
  const mutatoren = [...(options.mutatoren ?? [])].map((trait) => String(trait).trim()).filter(Boolean);
  const auftrag: DuellAuftrag = {
      art: "duelle",
      ...(options.startlaufRechnen ? { startlaufRechnen: true } : {}),
      disziplin,
      chassis,
      mutatoren,
      ...(options.buehneFlags ? { buehneFlags: { ...options.buehneFlags } } : {}),
      ...(disziplin === "time-trial" ? await vorgerechneteStrecken() : {}),
      fixtures: vorbereitet.map(({ heim, gast, aufstellung, seed, kulisseByDisciplineId, strategieByDisciplineId, formatByDisciplineId, zurufeByDisciplineId }) => ({
        heim,
        gast,
        aufstellung,
        seed,
        kulisseByDisciplineId,
        ...(strategieByDisciplineId ? { strategieByDisciplineId } : {}),
        ...(formatByDisciplineId ? { formatByDisciplineId } : {}),
        ...(zurufeByDisciplineId ? { zurufeByDisciplineId } : {}),
      })),
  };
  if (options.nurVorrechnen) {
    await rechneImHintergrund(auftrag, vorbereitet.map((v) => [v.homeTeamId, v.awayTeamId]), options.nurVorrechnen);
    return [];
  }
  const roh = await rechneAuftrag(auftrag, options.nodeTimeoutMs ?? resolveArenaNodeTimeoutMs());
  if (roh.length !== vorbereitet.length) {
    throw new Error(`arena-node-runner: ${roh.length} Ergebnisse fuer ${vorbereitet.length} Fixtures ("${disziplin}").`);
  }
  const geprueft = roh.map((ergebnis, index) =>
    pruefeRohesDuellErgebnis(ergebnis, `${disziplin} #${index} ${vorbereitet[index].homeTeamId} vs. ${vorbereitet[index].awayTeamId}`),
  );
  return baueArenaFixtureErgebnisse(vorbereitet, geprueft, disziplin, chassis);
}

/** Zeitfahren: das Vorrechnen weicht dem echten Rennen, das Gefundene geht mit (`zeitfahren-strecken-vorrat.ts`). */
async function vorgerechneteStrecken(): Promise<{ zfStrecken?: Record<string, unknown> }> {
  await halteZfVorrechnenAn();
  const zfStrecken = zfStreckenFuerAuftrag();
  return zfStrecken ? { zfStrecken } : {};
}

/** Node-Gegenstueck zu `runMiniDmFfaPodFixtures()` (gleiche `formSaat`-/`k`-Regeln). */
export async function runMiniDmFfaPodFixturesNode(
  gameState: GameState,
  pods: MiniDmFfaPodFixtureInput[],
  options: RunMiniDmFfaPodFixturesNodeOptions = {},
): Promise<Array<MiniDmFfaPodFixtureResult | null>> {
  if (pods.length === 0) return [];
  const { vorbereitet, einsatzfaehig } = bereiteMiniDmPodsVor(gameState, pods, options);
  const laufbarePods = vorbereitet.filter((_, index) => einsatzfaehig[index]);
  if (laufbarePods.length === 0) return vorbereitet.map(() => null);
  const bootstrapPod = laufbarePods[0]!;
  const roh = await rechneAuftrag(
    {
      art: "miniDm",
      ...(options.startlaufRechnen ? { startlaufRechnen: true } : {}),
      mutatoren: options.mutatoren ?? [],
      ...podFormatUmschlag(gameState, "mini-dm", options.matchdayId !== undefined ? options.matchdayId : gameState.matchdayState?.matchdayId ?? null),
      bootstrap: { heim: bootstrapPod.kaderJeTeam[0], gast: bootstrapPod.kaderJeTeam[1] },
      pods: laufbarePods.map((pod) => ({
        teams: pod.kaderJeTeam,
        seed: pod.seed,
        platzJeTeam: pod.platzJeTeam,
        optionen: { ...(options.k != null ? { k: options.k } : {}), formSaat: pod.seed, kampf: pod.kampf, dauer: pod.dauer, ...(pod.kampfRollen ? { kampfRollen: pod.kampfRollen } : {}), ...(pod.minidmFallen ? { minidmFallen: pod.minidmFallen } : {}), ...(pod.sozialBaustein ? { sozialBaustein: pod.sozialBaustein } : {}) },
      })),
    },
    options.nodeTimeoutMs ?? resolveArenaNodeTimeoutMs(),
  );
  if (roh.length !== laufbarePods.length) {
    throw new Error(`arena-node-runner: ${roh.length} Mini-DM-Ergebnisse fuer ${laufbarePods.length} Pods.`);
  }
  const geprueft = roh.map((ergebnis, index) => pruefeRohesMiniDmErgebnis(ergebnis, `mini-dm ${laufbarePods[index].podId}`));
  return baueMiniDmPodErgebnisse(vorbereitet, einsatzfaehig, geprueft);
}

/**
 * Node-Gegenstueck zu `runBahnPodFixtures()` (Staffel/Takeshi's Castle, Vier-Team-Rennen) —
 * Rebase 11.11.: die beiden Pod-Chassis gab es im urspruenglichen Node-Runner (27.10.) noch nicht,
 * sie kamen am 02.11. auf main dazu. GENAU dieselbe Bauart wie `runMiniDmFfaPodFixturesNode()`
 * oben: EIN Worker-Lauf fuer alle Pods dieser Disziplin/dieses Spieltags.
 */
export async function runBahnPodFixturesNode(
  gameState: GameState,
  disciplineId: string,
  pods: BahnPodFixtureInput[],
  options: RunBahnPodFixturesNodeOptions = {},
): Promise<Array<BahnPodFixtureResult | null>> {
  if (pods.length === 0) return [];
  const { vorbereitet, einsatzfaehig } = mitRechenMerker(() => bereiteBahnPodsVor(gameState, pods, options));
  const laufbarePods = vorbereitet.filter((_, index) => einsatzfaehig[index]);
  if (laufbarePods.length === 0) return vorbereitet.map(() => null);
  const bootstrapPod = laufbarePods[0]!;
  const k = typeof options.k === "number" && Number.isInteger(options.k) && options.k >= 1 ? options.k : undefined;
  const auftrag: BahnPodAuftrag = {
      art: "bahnPod",
      ...(options.startlaufRechnen ? { startlaufRechnen: true } : {}),
      disziplin: disciplineId,
      mutatoren: options.mutatoren ?? [],
      ...(bahnPodFormatUmschlag(gameState, disciplineId, options.matchdayId) ? { formatByDisciplineId: bahnPodFormatUmschlag(gameState, disciplineId, options.matchdayId) } : {}),
      bootstrap: { heim: bootstrapPod.kaderJeTeam[0], gast: bootstrapPod.kaderJeTeam[1] },
      pods: laufbarePods.map((pod) => ({
        teams: pod.kaderJeTeam,
        seed: pod.seed,
        platzJeTeam: pod.platzJeTeam,
        optionen: { formSaat: pod.seed, ...(k != null ? { k } : {}) },
      })),
    };
  if (options.nurVorrechnen) {
    const teams = pods.filter((_, index) => einsatzfaehig[index]).map((pod) => pod.teamIds);
    await rechneImHintergrund(auftrag, teams, options.nurVorrechnen);
    return vorbereitet.map(() => null);
  }
  const roh = await rechneAuftrag(auftrag, options.nodeTimeoutMs ?? resolveArenaNodeTimeoutMs());
  if (roh.length !== laufbarePods.length) {
    throw new Error(`arena-node-runner: ${roh.length} Bahn-Pod-Ergebnisse fuer ${laufbarePods.length} Pods ("${disciplineId}").`);
  }
  const geprueft = roh.map((ergebnis, index) => pruefeRohesBahnPodErgebnis(ergebnis, `${disciplineId}-pod ${laufbarePods[index].podId}`));
  return baueBahnPodErgebnisse(vorbereitet, einsatzfaehig, disciplineId, geprueft);
}

/**
 * Node-Gegenstueck zu `runBattlefieldPodFixtures()` (Gefecht je Ort, Vier-Team-Pod) — Rebase
 * 11.11., s. `runBahnPodFixturesNode()` oben.
 */
export async function runBattlefieldPodFixturesNode(
  gameState: GameState,
  pods: BattlefieldPodFixtureInput[],
  options: RunBattlefieldPodFixturesNodeOptions = {},
): Promise<Array<BattlefieldPodFixtureResult | null>> {
  if (pods.length === 0) return [];
  const { vorbereitet, einsatzfaehig } = bereiteBattlefieldPodsVor(gameState, pods, options);
  const format = battlefieldFormatFuer(gameState, options.matchdayId !== undefined ? options.matchdayId : gameState.matchdayState?.matchdayId ?? null);
  const laufbarePods = vorbereitet.filter((_, index) => einsatzfaehig[index]);
  if (laufbarePods.length === 0) return vorbereitet.map(() => null);
  const bootstrapPod = laufbarePods[0]!;
  const auftrag: BattlefieldPodAuftrag = {
      art: "battlefieldPod",
      ...(options.startlaufRechnen ? { startlaufRechnen: true } : {}),
      mutatoren: options.mutatoren ?? [],
      ...podFormatUmschlag(gameState, "battlefield", options.matchdayId !== undefined ? options.matchdayId : gameState.matchdayState?.matchdayId ?? null),
      bootstrap: { heim: bootstrapPod.kaderJeTeam[0], gast: bootstrapPod.kaderJeTeam[1] },
      pods: laufbarePods.map((pod) => ({
        teams: pod.kaderJeTeam,
        seed: pod.seed,
        platzJeTeam: pod.platzJeTeam,
        optionen: {
          ...(options.k != null ? { jeSeite: options.k } : {}),
          formSaat: pod.seed,
          ...battlefieldPodFormatOption(format),
          ...kampfRollenUmschlag(gameState, options.matchdayId !== undefined ? options.matchdayId : gameState.matchdayState?.matchdayId ?? null),
          ...battlefieldBundUmschlag(gameState, options.matchdayId !== undefined ? options.matchdayId : gameState.matchdayState?.matchdayId ?? null),
        },
      })),
    };
  if (options.nurVorrechnen) {
    const teams = pods.filter((_, index) => einsatzfaehig[index]).map((pod) => pod.teamIds);
    await rechneImHintergrund(auftrag, teams, options.nurVorrechnen);
    return vorbereitet.map(() => null);
  }
  const roh = await rechneAuftrag(auftrag, options.nodeTimeoutMs ?? resolveArenaNodeTimeoutMs());
  if (roh.length !== laufbarePods.length) {
    throw new Error(`arena-node-runner: ${roh.length} Battlefield-Pod-Ergebnisse fuer ${laufbarePods.length} Pods.`);
  }
  const geprueft = roh.map((ergebnis, index) => pruefeRohesBattlefieldPodErgebnis(ergebnis, `battlefield-pod ${laufbarePods[index].podId}`));
  return baueBattlefieldPodErgebnisse(vorbereitet, einsatzfaehig, geprueft);
}
