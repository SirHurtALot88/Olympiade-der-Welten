/**
 * ZEITFAHR-STRECKEN VORRECHNEN (28.12.): an einem Spieltag mit Zeitfahr-Rundfahrt sucht der Motor je Partie drei Strecken; bei der großen Karte
 * sind das zwei Drittel der Rechenzeit. Die Strecken hängen nur an Spielstand, Spieltag und Paarung, nicht an der Aufstellung. Deshalb werden sie
 * gleich nach dem Wechsel auf diesen Spieltag in einem eigenen Worker-Thread mit niedriger Priorität gesucht, während der Mensch liest und aufstellt.
 *
 * Fehlt etwas (Neustart, erster Spieltag, Vorspulen, Abbruch), rechnet das Rennen die Strecke wie bisher selbst. Nichts landet im Spielstand.
 * Höchstens ein Lauf, auf dem gemeinsamen Rechenplatz (`rechen-reihe.ts`); er weicht jeder großen Rechnung und hält bei knappem Speicher an.
 * Rückweg `OLY_ZF_VORRAT=aus`; aktiv bei `NODE_ENV=production` (oder `=an`).
 */
import { freemem } from "node:os";
import path from "node:path";
import { Worker } from "node:worker_threads";

import type { GameState } from "@/lib/data/olyDataTypes";
import { bereiteFixturesVor } from "@/lib/battle/arena-headless-runner";
import { meldeZfVorrechnen, merkeZfStrecke, zfStreckenFuerAuftrag } from "@/lib/battle/zeitfahren-strecken-vorrat";
import { mitRechenMerker } from "@/lib/foundation/rechen-merker";
import { freierSpeicherMb } from "@/lib/persistence/speicher-frei-geben";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { runBattleModeArenaMatchday } from "@/lib/resolve/battle-mode-arena-team-points";
import { isBattleModeSave } from "@/lib/season/game-mode";
import { nimmRechenPlatzSofort } from "@/lib/season/rechen-reihe";
import { getSeasonDisciplineSchedule } from "@/lib/season/season-discipline-schedule";

const ZEITFAHREN = "time-trial";
/** Erst die Seiten nach dem Wechsel aufbauen lassen. */
const ANLAUF_MS = 8_000;
const NOCHMAL_MS = 10_000;
const VERSUCHE = 30;
/** Der Worker braucht rund 250 MB; 500 MB sollen immer frei bleiben. */
const MIN_FREI_MB = 900;
const ABBRUCH_FREI_MB = 500;
const ZEITGRENZE_MS = 15 * 60_000;

const geteilt = globalThis as typeof globalThis & { __olyZfVorrechnen?: { auftrag: string | null } };
const zustand = (geteilt.__olyZfVorrechnen ??= { auftrag: null });

export function zfVorrechnenAktiv(env: NodeJS.ProcessEnv = process.env): boolean {
  const schalter = env.OLY_ZF_VORRAT?.trim().toLowerCase();
  if (schalter === "aus") return false;
  return schalter === "an" || env.NODE_ENV === "production";
}

export function hatZeitfahren(gameState: GameState, matchdayId: string): boolean {
  if (!isBattleModeSave(gameState)) return false;
  const tag = getSeasonDisciplineSchedule(gameState).find((eintrag) => eintrag.matchdayId === matchdayId);
  return tag?.discipline1?.disciplineId === ZEITFAHREN || tag?.discipline2?.disciplineId === ZEITFAHREN;
}

/** Die Partien dieses Spieltags, vorbereitet wie fürs Rennen (Saat und Format). Aufstellungen braucht es dafür nicht. */
export async function sammleZfPartien(gameState: GameState, saveId: string) {
  const partien: Array<Record<string, unknown>> = [];
  await runBattleModeArenaMatchday({
    gameState,
    saveId,
    seasonId: gameState.season.id,
    matchdayId: gameState.matchdayState.matchdayId,
    disciplineId: ZEITFAHREN,
    tierParallel: false,
    runArenaFixturesImpl: async (stand, fixtures, disziplin, optionen) => {
      const vorbereitet = mitRechenMerker(() => bereiteFixturesVor(stand, fixtures, undefined, disziplin, optionen?.verletzungsstand));
      for (const p of vorbereitet) {
        const format = p.formatByDisciplineId as { zeitfahrenKarte?: string } | undefined;
        // Ohne „echte Karte“ sucht der Server beim Rennen gar keine Strecke.
        if (format?.zeitfahrenKarte !== "echt") continue;
        const { heim, gast, aufstellung, seed, kulisseByDisciplineId, strategieByDisciplineId, formatByDisciplineId } = p;
        partien.push({ heim, gast, aufstellung, seed, kulisseByDisciplineId, strategieByDisciplineId, formatByDisciplineId });
      }
      return [];
    },
  });
  return partien;
}

/** Sucht die Strecken dieser Partien im Worker; jede gefundene liegt sofort im Vorrat. `false` = angehalten oder gescheitert. */
export function rechneZfStrecken(partien: Array<Record<string, unknown>>, anhalten: (halt: () => void) => void): Promise<boolean> {
  const worker = new Worker(path.resolve(process.cwd(), "lib", "battle", "arena-node-worker.mjs"), {
    workerData: {
      mockupVerzeichnis: path.resolve(process.cwd(), "public", "mockups"),
      auftrag: { art: "zfStrecken", fixtures: partien, zfStrecken: zfStreckenFuerAuftrag() },
    },
    resourceLimits: { maxOldGenerationSizeMb: 384 },
  });
  return new Promise<boolean>((fertig) => {
    let erledigt = false;
    const ende = (gut: boolean) => {
      if (erledigt) return;
      erledigt = true;
      clearInterval(wache);
      clearTimeout(zeitgrenze);
      void worker.terminate();
      fertig(gut);
    };
    const wache = setInterval(() => {
      if (Math.round(freemem() / 1024 / 1024) < ABBRUCH_FREI_MB) ende(false);
    }, 500);
    const zeitgrenze = setTimeout(() => ende(false), ZEITGRENZE_MS);
    anhalten(() => ende(false));
    worker.on("message", (nachricht: { strecke?: [string, unknown]; ok?: boolean; fehler?: string }) => {
      if (nachricht.strecke) return merkeZfStrecke(nachricht.strecke[0], nachricht.strecke[1]);
      if (nachricht.fehler) console.warn(`[zf-vorrat] ${nachricht.fehler}`);
      ende(nachricht.ok === true);
    });
    worker.on("error", (fehler) => {
      console.warn(`[zf-vorrat] ${fehler.message}`);
      ende(false);
    });
    worker.on("exit", () => ende(false));
  });
}

async function laufe(saveId: string, kennung: string, versuch: number): Promise<void> {
  if (zustand.auftrag !== kennung) return;
  let angehalten = false;
  let halt: (() => void) | null = null;
  const anhalten = () => {
    angehalten = true;
    halt?.();
  };
  const frei = freierSpeicherMb(MIN_FREI_MB) >= MIN_FREI_MB ? nimmRechenPlatzSofort(anhalten) : null;
  if (!frei) {
    if (versuch < VERSUCHE) setTimeout(() => void laufe(saveId, kennung, versuch + 1), NOCHMAL_MS).unref?.();
    return;
  }
  try {
    const gameState = createPersistenceService().getSaveById(saveId)?.gameState;
    if (!gameState || `${saveId}|${gameState.season.id}|${gameState.matchdayState.matchdayId}` !== kennung) return;
    const partien = await sammleZfPartien(gameState, saveId);
    if (!partien.length || angehalten) return;
    meldeZfVorrechnen(anhalten);
    const start = Date.now();
    const gut = await rechneZfStrecken(partien, (h) => {
      halt = h;
    });
    console.info(`[zf-vorrat] ${kennung}: ${gut ? "fertig" : "angehalten"} nach ${Math.round((Date.now() - start) / 1000)} s`);
  } finally {
    meldeZfVorrechnen(null);
    frei();
  }
}

/** Nach dem Wechsel auf einen neuen Spieltag aufrufen. Kehrt sofort zurück und wirft nie. */
export function stosseZfVorrechnenAn(saveId: string): void {
  try {
    if (!zfVorrechnenAktiv()) return;
    setTimeout(() => {
      try {
        const gameState = createPersistenceService().getSaveById(saveId)?.gameState;
        if (!gameState || !hatZeitfahren(gameState, gameState.matchdayState.matchdayId)) return;
        const kennung = `${saveId}|${gameState.season.id}|${gameState.matchdayState.matchdayId}`;
        if (zustand.auftrag === kennung) return;
        zustand.auftrag = kennung;
        void laufe(saveId, kennung, 1).catch((fehler) => console.warn("[zf-vorrat]", fehler));
      } catch (fehler) {
        console.warn("[zf-vorrat]", fehler);
      }
    }, ANLAUF_MS).unref?.();
  } catch (fehler) {
    console.warn("[zf-vorrat]", fehler);
  }
}
