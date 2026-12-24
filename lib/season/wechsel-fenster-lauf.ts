/**
 * DAS FENSTER ZUM SAISONWECHSEL IM HINTERGRUND (23.12.). Der Marktlauf rechnet bei 40 Klubs mehrere Minuten am Stueck. Im
 * Serverprozess beantwortete der Server solange keine Anfrage, deshalb rechnet ihn ein eigener Prozess
 * (`scripts/saisonwechsel-lauf.ts`, dieselbe Funktion `advanceSeasonTransitionToWechselFenster` wie ueberall).
 *
 *  - SPERRE: solange der Lauf rechnet, schreibt der Server diesen Spielstand nicht (`lib/persistence/schreibsperre.ts`); ein
 *    zweiter Klick haengt sich an den laufenden Lauf.
 *  - ALLES ODER NICHTS: der Lauf schreibt EINMAL am Ende. Stirbt er oder der Server mittendrin, ist nichts gebucht.
 *  - WIEDERAUFNAHME: vor dem Start steht `seasonState.wechselFensterLauf` im Spielstand; der Lauf raeumt die Marke weg. Liegt sie
 *    ohne laufenden Lauf da (Neustart), startet der Serverstart bzw. die naechste Statusfrage ihn neu, hoechstens `MAX_ANLAEUFE` mal.
 */
import { spawn } from "node:child_process";
import path from "node:path";

import type { GameState } from "@/lib/data/olyDataTypes";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { entsperreSpielstand, sperreSpielstand } from "@/lib/persistence/schreibsperre";
import { freierSpeicherMb } from "@/lib/persistence/speicher-frei-geben";
import type { PersistedSaveGame, PersistenceService } from "@/lib/persistence/types";
import { wechselFensterSperre } from "@/lib/season/season-transition-service";
import { WECHSEL_SPEICHER_KNAPP_TEXT, type WechselFortschritt } from "@/lib/season/wechsel-fortschritt";

export const MAX_ANLAEUFE = 3;
/**
 * Speichergrenze des Laufs, 1800 statt 3072 MB (24.12.): mit 3072 durfte er auf dem 3,7-GB-Server fast alles belegen.
 * Rückweg: `OLY_WECHSEL_HEAP_MB=3072`.
 */
const MAX_HEAP_MB_STANDARD = 1800;
/** So viel muss vor dem Start frei sein, sonst bleibt das Fenster zu und der Klick sagt es. `OLY_WECHSEL_MIN_FREI_MB=0` prüft nicht. */
const MIN_FREI_MB_STANDARD = 1300;
export const SPEICHER_KNAPP = "server_speicher_knapp";
/**
 * Die Prüfung bittet nur einmal um Geduld: wer nach einer Minute (und höchstens einer halben Stunde) wieder klickt, startet den Lauf auch
 * bei knappem Speicher, wie vor der Prüfung. Sonst hinge der Saisonwechsel fest, solange der Server dauerhaft darunter liegt.
 */
const GEDULD_AB_MS = 60_000;
const GEDULD_BIS_MS = 30 * 60_000;

function zahl(name: string, standard: number): number {
  const wert = Number(process.env[name]?.trim() || Number.NaN);
  return Number.isFinite(wert) && wert >= 0 ? wert : standard;
}
export const WECHSEL_LAUF_MELDUNG = "Das Transferfenster wird gerade geöffnet, die Klubs handeln. Bitte warte, bis der Lauf fertig ist.";
const FORTSCHRITT_KENNUNG = "WECHSEL_FORTSCHRITT ";
export const ERGEBNIS_KENNUNG = "WECHSEL_ERGEBNIS ";

export type WechselLaufStand = {
  status: "laeuft" | "fertig" | "fehler";
  gestartetAm: string;
  fortschritt: WechselFortschritt;
  fehler: string | null;
};

type Starter = (input: { saveId: string; zeile: (text: string) => void }) => Promise<{ ok: boolean; fehler: string | null }>;

const speicher = globalThis as typeof globalThis & { __olyWechselLaeufe?: Map<string, WechselLaufStand>; __olyWechselVertagt?: Map<string, number> };
const laeufe = (speicher.__olyWechselLaeufe ??= new Map<string, WechselLaufStand>());
/** Wann ein Start wegen knappem Speicher zuerst vertagt wurde (je Spielstand). */
const vertagt = (speicher.__olyWechselVertagt ??= new Map<string, number>());

/** Knapp: vertagen (`true`) oder nach der Wartezeit doch starten (`false`). */
function vertageWegenSpeicher(saveId: string, jetzt: number): boolean {
  const seit = jetzt - (vertagt.get(saveId) ?? Number.NEGATIVE_INFINITY);
  if (seit >= GEDULD_AB_MS && seit <= GEDULD_BIS_MS) return false;
  if (seit > GEDULD_BIS_MS) vertagt.set(saveId, jetzt);
  return true;
}

/** Der echte Starter: ein eigener Node-Prozess mit dem ganzen Quelltext (laeuft in Entwicklung wie im Server-Image). */
const starteProzess: Starter = ({ saveId, zeile }) =>
  new Promise((resolve) => {
    const wurzel = process.cwd();
    const kind = spawn(
      process.execPath,
      [path.join(wurzel, "node_modules", "tsx", "dist", "cli.mjs"), `--max-old-space-size=${zahl("OLY_WECHSEL_HEAP_MB", MAX_HEAP_MB_STANDARD)}`, path.join(wurzel, "scripts", "saisonwechsel-lauf.ts"), saveId],
      { cwd: wurzel, env: process.env, stdio: ["ignore", "pipe", "pipe"] },
    );
    let rest = "";
    let ergebnis: { ok: boolean; fehler: string | null } | null = null;
    let letzteFehlerzeile = "";
    kind.stdout.on("data", (stueck: Buffer) => {
      const zeilen = (rest + stueck.toString("utf8")).split("\n");
      rest = zeilen.pop() ?? "";
      for (const text of zeilen) {
        if (text.startsWith(ERGEBNIS_KENNUNG)) ergebnis = JSON.parse(text.slice(ERGEBNIS_KENNUNG.length)) as { ok: boolean; fehler: string | null };
        else zeile(text);
      }
    });
    kind.stderr.on("data", (stueck: Buffer) => {
      const text = stueck.toString("utf8");
      letzteFehlerzeile = text.trim().split("\n").pop() ?? letzteFehlerzeile;
      process.stderr.write(text);
    });
    kind.on("error", (error) => resolve({ ok: false, fehler: error.message }));
    kind.on("close", (code) => resolve(ergebnis ?? { ok: false, fehler: `abgebrochen (Code ${code}) ${letzteFehlerzeile}`.trim() }));
  });

export function wechselLaufZeile(fortschritt: WechselFortschritt): string {
  return `${FORTSCHRITT_KENNUNG}${JSON.stringify(fortschritt)}`;
}

function marke(gameState: GameState) {
  const lauf = gameState.seasonState.wechselFensterLauf;
  return lauf && lauf.seasonId === gameState.season.id ? lauf : null;
}

export function wechselLaufStand(saveId: string): WechselLaufStand | null {
  return laeufe.get(saveId) ?? null;
}

/**
 * Startet den Lauf, wenn das Fenster jetzt geoeffnet werden darf. Laeuft schon einer, bleibt es bei dem einen. Gibt die Sperrgruende
 * zurueck, wenn nicht geoeffnet werden darf (dann passiert nichts).
 */
export function starteWechselFensterLauf(input: {
  save: PersistedSaveGame;
  persistence?: PersistenceService;
  starter?: Starter;
  onFertig?: () => void;
  /** Nur für Tests: freier Speicher in MB (Standard: aufräumen und messen, `speicher-frei-geben.ts`). */
  freiMb?: (noetigMb: number) => number;
  /** Nur für Tests: Uhrzeit in ms. */
  jetzt?: number;
}): { stand: WechselLaufStand | null; blockingReasons: string[]; fertig: Promise<void> } {
  const persistence = input.persistence ?? createPersistenceService();
  const saveId = input.save.saveId;
  const laeuft = laeufe.get(saveId);
  if (laeuft?.status === "laeuft") return { stand: laeuft, blockingReasons: [], fertig: Promise.resolve() };

  const save = persistence.getSaveById(saveId) ?? input.save;
  const sperre = wechselFensterSperre(save.gameState);
  // Schon offen: nichts zu tun. Liegengebliebene Marke (z. B. von Hand weitergeschaltet) stoert nicht, sie gilt nur fuer diese Phase.
  if (sperre.length > 0 || save.gameState.gamePhase === "next_season_ready") {
    return { stand: null, blockingReasons: sperre, fertig: Promise.resolve() };
  }

  const noetigMb = zahl("OLY_WECHSEL_MIN_FREI_MB", MIN_FREI_MB_STANDARD);
  const frei = (input.freiMb ?? freierSpeicherMb)(noetigMb);
  if (frei < noetigMb) {
    const warten = vertageWegenSpeicher(saveId, input.jetzt ?? Date.now());
    console.warn(`[saisonwechsel] ${saveId}: zu wenig Speicher frei (${frei} von ${noetigMb} MB), ${warten ? "nicht gestartet" : "zweiter Klick, trotzdem gestartet"}`);
    if (warten) return { stand: null, blockingReasons: [SPEICHER_KNAPP], fertig: Promise.resolve() };
  }
  vertagt.delete(saveId);

  persistence.saveSingleplayerState(saveId, {
    ...save.gameState,
    seasonState: {
      ...save.gameState.seasonState,
      wechselFensterLauf: { seasonId: save.gameState.season.id, anlaeufe: (marke(save.gameState)?.anlaeufe ?? 0) + 1 },
    },
  });
  const stand: WechselLaufStand = { status: "laeuft", gestartetAm: new Date().toISOString(), fortschritt: { schritt: 1 }, fehler: null };
  laeufe.set(saveId, stand);
  sperreSpielstand(saveId, WECHSEL_LAUF_MELDUNG);

  const fertig = (input.starter ?? starteProzess)({
    saveId,
    zeile: (text) => {
      if (text.startsWith(FORTSCHRITT_KENNUNG)) stand.fortschritt = JSON.parse(text.slice(FORTSCHRITT_KENNUNG.length)) as WechselFortschritt;
    },
  })
    .catch((error) => ({ ok: false, fehler: error instanceof Error ? error.message : String(error) }))
    .then((ergebnis) => {
      entsperreSpielstand(saveId);
      stand.status = ergebnis.ok ? "fertig" : "fehler";
      stand.fehler = ergebnis.fehler;
      if (!ergebnis.ok) console.error(`[saisonwechsel] ${saveId}: ${ergebnis.fehler}`);
      else input.onFertig?.();
    });
  return { stand, blockingReasons: [], fertig };
}

/**
 * NACHHOLEN nach einem Neustart: Marke im Spielstand, aber kein Lauf in diesem Prozess. Ein Fehlschlag im laufenden Prozess wird
 * nicht von allein wiederholt (dafuer gibt es den Knopf), nach `MAX_ANLAEUFE` Starts ueberhaupt nicht mehr.
 */
export function holeWechselFensterLaufNach(saveId: string, persistence: PersistenceService = createPersistenceService()): WechselLaufStand | null {
  const bekannt = laeufe.get(saveId);
  if (bekannt) return bekannt;
  const save = persistence.getSaveById(saveId);
  const offen = save ? marke(save.gameState) : null;
  if (!save || !offen || offen.anlaeufe >= MAX_ANLAEUFE || save.gameState.gamePhase !== "season_end_management") return null;
  const { stand, blockingReasons } = starteWechselFensterLauf({ save, persistence });
  // Zu wenig Speicher: als Abbruch melden (nicht merken), damit die Oberfläche „Erneut versuchen“ zeigt und nicht endlos wartet.
  if (blockingReasons.includes(SPEICHER_KNAPP)) {
    return { status: "fehler", gestartetAm: new Date().toISOString(), fortschritt: { schritt: 1 }, fehler: WECHSEL_SPEICHER_KNAPP_TEXT };
  }
  return stand;
}

/** Serverstart: die zuletzt bewegten Spielstaende nach liegengebliebenen Laeufen durchsehen. */
export function holeOffeneWechselLaeufeNach(persistence: PersistenceService = createPersistenceService()): void {
  for (const eintrag of persistence.listSaves().filter((s) => s.status !== "archived").slice(0, 5)) {
    try {
      if (holeWechselFensterLaufNach(eintrag.saveId, persistence)?.status === "laeuft") console.info(`[serverstart] Transferfenster wird nachgeholt: ${eintrag.saveId}`);
    } catch (error) {
      console.error(`[serverstart] Transferfenster ${eintrag.saveId} nicht nachgeholt`, error);
    }
  }
}
