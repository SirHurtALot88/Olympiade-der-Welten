/**
 * ZEITFAHR-STRECKEN VORRECHNEN (28.12.): an einem Spieltag mit Zeitfahr-Rundfahrt sucht der Motor je Partie drei Strecken; bei der großen Karte
 * sind das zwei Drittel der Rechenzeit. Die Strecken hängen nur an Spielstand, Spieltag und Paarung, nicht an der Aufstellung. Deshalb werden sie
 * gleich nach dem Wechsel auf diesen Spieltag in einem eigenen Worker-Thread mit niedriger Priorität gesucht, während der Mensch liest und aufstellt.
 *
 * Fehlt etwas (Neustart, erster Spieltag, Vorspulen, Abbruch), rechnet das Rennen die Strecke wie bisher selbst. Nichts landet im Spielstand.
 * Höchstens ein Lauf, auf dem gemeinsamen Rechenplatz (`rechen-reihe.ts`); er weicht jeder großen Rechnung und jeder KI-Einkaufsrunde, hält bei
 * knappem Speicher an und versucht es dann später noch einmal.
 * Rückweg `OLY_ZF_VORRAT=aus`; aktiv bei `NODE_ENV=production` (oder `=an`).
 */
import { freemem } from "node:os";
import path from "node:path";
import { Worker } from "node:worker_threads";

import { kiLaufImProzess } from "@/lib/ai/ai-preseason-background-service";
import type { GameState } from "@/lib/data/olyDataTypes";
import { bereiteFixturesVor } from "@/lib/battle/arena-headless-runner";
import { meldeZfVorrechnen, merkeZfStrecke, zfRennenZaehler, zfStreckenFuerAuftrag } from "@/lib/battle/zeitfahren-strecken-vorrat";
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
// So lange wird auf Platz und Speicher gewartet (eine Einkaufsrunde dauert Minuten).
const VERSUCHE = 90;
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

/** Länger rechnet der Worker nach der Bitte anzuhalten nicht weiter (eine Strecke braucht bis etwa 4 s). */
const HALT_HOECHSTENS_MS = 8_000;

export type ZfLauf = {
  /** `true` = alle Strecken gefunden, `false` = angehalten oder gescheitert. */
  fertig: Promise<boolean>;
  /** `sofort`: Speicher oder Rechenplatz werden gebraucht. Sonst erst die laufende Strecke zu Ende rechnen. */
  anhalten: (sofort: boolean) => Promise<void>;
};

/** Sucht die Strecken dieser Partien im Worker; jede gefundene liegt sofort im Vorrat. */
export function rechneZfStrecken(partien: Array<Record<string, unknown>>): ZfLauf {
  const worker = new Worker(path.resolve(process.cwd(), "lib", "battle", "arena-node-worker.mjs"), {
    workerData: {
      mockupVerzeichnis: path.resolve(process.cwd(), "public", "mockups"),
      auftrag: { art: "zfStrecken", fixtures: partien, zfStrecken: zfStreckenFuerAuftrag() },
    },
    resourceLimits: { maxOldGenerationSizeMb: 384 },
  });
  let ende: (gut: boolean) => void = () => {};
  let nachDieserStrecke = false;
  const fertig = new Promise<boolean>((loese) => {
    let erledigt = false;
    ende = (gut) => {
      if (erledigt) return;
      erledigt = true;
      clearInterval(wache);
      clearTimeout(zeitgrenze);
      // Erst melden, wenn der Thread wirklich weg ist: dann ist auch sein Speicher frei.
      void worker.terminate().then(() => loese(gut));
    };
    const wache = setInterval(() => {
      if (Math.round(freemem() / 1024 / 1024) < ABBRUCH_FREI_MB || kiLaufImProzess()) ende(false);
    }, 500);
    const zeitgrenze = setTimeout(() => ende(false), ZEITGRENZE_MS);
    worker.on("message", (nachricht: { strecke?: [string, unknown]; ok?: boolean; fehler?: string }) => {
      if (nachricht.strecke) {
        merkeZfStrecke(nachricht.strecke[0], nachricht.strecke[1]);
        if (nachDieserStrecke) ende(false);
        return;
      }
      if (nachricht.fehler) console.warn(`[zf-vorrat] ${nachricht.fehler}`);
      ende(nachricht.ok === true);
    });
    worker.on("error", (fehler) => {
      console.warn(`[zf-vorrat] ${fehler.message}`);
      ende(false);
    });
    worker.on("exit", () => ende(false));
  });
  const anhalten = async (sofort: boolean) => {
    if (sofort) ende(false);
    else {
      nachDieserStrecke = true;
      setTimeout(() => ende(false), HALT_HOECHSTENS_MS).unref?.();
    }
    await fertig;
  };
  return { fertig, anhalten };
}

async function laufe(saveId: string, kennung: string, rennen: number, versuch: number): Promise<void> {
  // Ein neuerer Spieltag oder ein echtes Rennen: erledigt.
  if (zustand.auftrag !== kennung || zfRennenZaehler() !== rennen) return;
  const spaeter = () => {
    if (versuch < VERSUCHE) setTimeout(() => starte(saveId, kennung, rennen, versuch + 1), NOCHMAL_MS).unref?.();
  };
  let weichen = false;
  let lauf: ZfLauf | null = null;
  const platz =
    !kiLaufImProzess() && freierSpeicherMb(MIN_FREI_MB) >= MIN_FREI_MB
      ? nimmRechenPlatzSofort(() => {
          weichen = true;
          void lauf?.anhalten(true);
        })
      : null;
  if (!platz) return spaeter();
  try {
    const gameState = createPersistenceService().getSaveById(saveId)?.gameState;
    if (!gameState || `${saveId}|${gameState.season.id}|${gameState.matchdayState.matchdayId}` !== kennung) return;
    const partien = await sammleZfPartien(gameState, saveId);
    if (!partien.length || zfRennenZaehler() !== rennen) return;
    if (weichen) return spaeter();
    const start = Date.now();
    lauf = rechneZfStrecken(partien);
    meldeZfVorrechnen(() => lauf!.anhalten(false));
    const gut = await lauf.fertig;
    console.info(`[zf-vorrat] ${kennung}: ${gut ? "fertig" : "angehalten"} nach ${Math.round((Date.now() - start) / 1000)} s`);
    // Von einer großen Rechnung oder knappem Speicher verdrängt: später weiter, Gefundenes wird übersprungen.
    if (!gut && zfRennenZaehler() === rennen) spaeter();
  } finally {
    meldeZfVorrechnen(null);
    platz();
  }
}

function starte(saveId: string, kennung: string, rennen: number, versuch: number): void {
  void laufe(saveId, kennung, rennen, versuch).catch((fehler) => console.warn("[zf-vorrat]", fehler));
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
        starte(saveId, kennung, zfRennenZaehler(), 1);
      } catch (fehler) {
        console.warn("[zf-vorrat]", fehler);
      }
    }, ANLAUF_MS).unref?.();
  } catch (fehler) {
    console.warn("[zf-vorrat]", fehler);
  }
}
