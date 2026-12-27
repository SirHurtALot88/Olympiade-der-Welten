/**
 * RANG AM SAISONENDE, AUSSERHALB DES SERVERS (27.12.): die Rechnung dauert auf dem Server rund 20 Sekunden. Sie läuft in einem eigenen,
 * kurzlebigen Prozess, damit der Server währenddessen allen weiter antwortet. Der Server merkt sich nur die Ergebnisse.
 *
 * Höchstens ein solcher Prozess zugleich. Der Spieltagsabschluss geht vor: läuft er, wird nicht gerechnet (`null`), startet er, weicht
 * dieser Prozess (`abschluss-kind-marke.ts`). Bei knappem Speicher wird auch nicht gerechnet (`null`, der Browser fragt später wieder).
 * Nur ohne Kindprozess (Entwicklung, Tests, Rückweg `OLY_RANG_KIND=aus`) rechnet der Server selbst; dann steht er je Team rund 1 s.
 */
import { fork } from "node:child_process";
import { existsSync, writeFileSync } from "node:fs";
import path from "node:path";

import type { GameState } from "@/lib/data/olyDataTypes";
import { freierSpeicherMb } from "@/lib/persistence/speicher-frei-geben";
import { abschlussKindLaeuft, meldeEntbehrlichesKind } from "@/lib/season/abschluss-kind-marke";
import { gebauteSchalter } from "@/lib/season/abschluss-nebenlauf";
import {
  berechneRangAmSaisonende,
  merkeTeamStaende,
  rangSaisonendeSignatur,
  teamStaendeVon,
  type PlanStand,
  type RangAmSaisonende,
  type TeamStaende,
} from "@/lib/training/rang-saisonende";

export type RangKindAuftrag = { saveId: string; teamId: string; plaene: PlanStand; staende: TeamStaende };
export type RangKindAntwort =
  | { art: "bereit" }
  | { art: "fertig"; ergebnis: RangAmSaisonende; signatur: string; staende: TeamStaende }
  | { art: "fehler"; fehler: string };

/** Gemessen 27.12. (602 Kaderspieler): der Kindprozess braucht in der Spitze rund 320 MB; dazu Luft für den Server. */
const MIN_FREI_MB = 600;
const MAX_HEAP_MB = 768;
const ZEITGRENZE_MS = 120_000;
const MERKEN_MAX = 12;

const ergebnisse = new Map<string, { signatur: string; ergebnis: RangAmSaisonende }>();
const offen = new Map<string, Promise<RangAmSaisonende | null>>();
let schlange: Promise<unknown> = Promise.resolve();

const luft = () => new Promise<void>((fertig) => setImmediate(fertig));

export function rangKindEinstieg(env: NodeJS.ProcessEnv = process.env, wurzel = process.cwd()): string {
  const buendel = path.resolve(wurzel, ".next", "rang-saisonende-kind.cjs");
  if (env.NODE_ENV === "production" && existsSync(buendel)) return buendel;
  return path.resolve(wurzel, "lib", "training", "rang-saisonende-worker.mjs");
}

function alsKindErlaubt(env: NodeJS.ProcessEnv = process.env): boolean {
  const schalter = env.OLY_RANG_KIND?.trim().toLowerCase();
  if (schalter === "aus") return false;
  return schalter === "an" || env.NODE_ENV === "production";
}

function imKind(auftrag: RangKindAuftrag): Promise<Extract<RangKindAntwort, { art: "fertig" }> | null> {
  return new Promise((resolve) => {
    const env: NodeJS.ProcessEnv = { ...process.env };
    for (const [name, wert] of Object.entries(gebauteSchalter())) if (wert !== undefined) env[name] = wert;
    const heap = `--max-old-space-size=${MAX_HEAP_MB}`;
    const kind = fork(rangKindEinstieg(), [], {
      env: { ...env, NODE_OPTIONS: heap },
      execArgv: [heap],
      serialization: "advanced",
      stdio: ["ignore", "inherit", "inherit", "ipc"],
    });
    let erledigt = false;
    const fertig = (antwort: Extract<RangKindAntwort, { art: "fertig" }> | null, grund?: string) => {
      if (erledigt) return;
      erledigt = true;
      clearTimeout(uhr);
      abmelden();
      if (grund) console.warn(`[rang-saisonende] ${auftrag.saveId}: ${grund}`);
      kind.kill("SIGKILL");
      resolve(antwort);
    };
    const uhr = setTimeout(() => fertig(null, "Zeitgrenze"), ZEITGRENZE_MS);
    const abmelden = meldeEntbehrlichesKind(() => fertig(null, "weicht dem Spieltagsabschluss"));
    try {
      // Wird der Speicher knapp, soll der Kern zuerst diesen Prozess beenden (nur Linux).
      writeFileSync(`/proc/${kind.pid}/oom_score_adj`, "800");
    } catch {
      // Kein Linux oder nicht erlaubt: ohne Vorrang.
    }
    kind.on("message", (nachricht: RangKindAntwort) => {
      if (nachricht.art === "bereit") kind.send(auftrag);
      else if (nachricht.art === "fertig") fertig(nachricht);
      else fertig(null, nachricht.fehler);
    });
    kind.on("error", (error) => fertig(null, error.message));
    kind.on("exit", (code, signal) => fertig(null, `Kindprozess vorzeitig beendet (${signal ?? code})`));
  });
}

async function rechne(gameState: GameState, saveId: string, teamId: string, plaene: PlanStand, signatur: string): Promise<RangAmSaisonende | null> {
  if (abschlussKindLaeuft()) return null;
  let ergebnis: RangAmSaisonende;
  if (alsKindErlaubt()) {
    if (freierSpeicherMb(MIN_FREI_MB) < MIN_FREI_MB) return null;
    const antwort = await imKind({ saveId, teamId, plaene, staende: teamStaendeVon(saveId) });
    if (!antwort) return null;
    merkeTeamStaende(saveId, antwort.staende);
    ({ ergebnis, signatur } = antwort);
  } else {
    ergebnis = await berechneRangAmSaisonende({ gameState, teamId, saveKey: saveId, plaene, pause: luft });
  }
  const schluessel = `${saveId}|${teamId}`;
  ergebnisse.delete(schluessel);
  ergebnisse.set(schluessel, { signatur, ergebnis });
  while (ergebnisse.size > MERKEN_MAX) ergebnisse.delete(ergebnisse.keys().next().value!);
  return ergebnis;
}

/** `null`: gerade nicht berechenbar (Abschluss läuft oder die Rechnung brach ab); später noch einmal fragen. */
export function holeRangAmSaisonende(input: { gameState: GameState; saveId: string; teamId: string; plaene: PlanStand }): Promise<RangAmSaisonende | null> {
  const { gameState, saveId, teamId, plaene } = input;
  const signatur = rangSaisonendeSignatur(gameState, teamId, plaene);
  const da = ergebnisse.get(`${saveId}|${teamId}`);
  if (da?.signatur === signatur) return Promise.resolve(da.ergebnis);
  const schluessel = `${saveId}\u0001${signatur}`;
  const laeuft = offen.get(schluessel);
  if (laeuft) return laeuft;
  const lauf = schlange.then(() => rechne(gameState, saveId, teamId, plaene, signatur));
  schlange = lauf.catch(() => undefined);
  offen.set(schluessel, lauf);
  void lauf.finally(() => offen.delete(schluessel)).catch(() => undefined);
  return lauf;
}
