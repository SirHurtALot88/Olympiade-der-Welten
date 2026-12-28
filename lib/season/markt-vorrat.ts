/**
 * MARKTRUNDEN IM VORRAT (28.12., `docs/regeln/ki-marktrunden.md`): der Klick auf „Weiter“ in der Marktwoche rechnete mehrere Sekunden.
 * Deshalb rechnet ein Kindprozess die KI-Runde schon, während der Mensch die Seite liest; der Klick übernimmt nur noch.
 *
 * GLEICH WIE OHNE VORRAT: Übernommen wird nur, wenn die Stand-Kennung in der Datenbank noch die ist, auf der gerechnet wurde. Jedes
 * Speichern (ein Gebot, eine Antwort, „fertig“ des Mitspielers) ändert sie; dann wird der Vorrat verworfen und neu bzw. erst beim Klick
 * gerechnet. Prüfen und Schreiben liegen ohne `await` beieinander, es kann also kein Gebot verloren gehen. Der Kindprozess schreibt nie.
 *
 * WÄCHTER: `beobachteMarkt` (beim Öffnen einer Wochen-Seite und nach jedem „Fertig“) sieht alle paar Sekunden nach, ob sich der Stand
 * geändert hat, und rechnet nach einer ruhigen Spanne neu.
 *
 * SPEICHER: höchstens EIN Kindprozess im ganzen Server, auf dem gemeinsamen Rechenplatz (`rechen-reihe.ts`), er weicht jeder anderen
 * großen Rechnung. Rückweg `OLY_MARKT_VORRAT=aus`; aktiv bei `NODE_ENV=production` (oder `=an`).
 */
import { fork, type ChildProcess } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { freemem, setPriority, tmpdir } from "node:os";
import path from "node:path";
import { deserialize, serialize } from "node:v8";

import type { GameState } from "@/lib/data/olyDataTypes";
import type { KiAntwortZahlen } from "@/lib/market/ki-antwortet-lauf";
import { freierSpeicherMb } from "@/lib/persistence/speicher-frei-geben";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { createSaveRepository } from "@/lib/persistence/save-repository";
import { gebauteSchalter } from "@/lib/season/abschluss-nebenlauf";
import { naechsterMarktSchritt, type VorratSchritt } from "@/lib/season/markt-vorrat-rechnung";
import { marktVorratStand as zaehler } from "@/lib/season/markt-vorrat-stand";
import { nimmRechenPlatzSofort } from "@/lib/season/rechen-reihe";

export type VorratVomKind =
  | { art: "bereit" }
  | { art: "fertig"; ergebnis: Gerechnet | null }
  | { art: "fehler"; fehler: string };

/** `datei`: der Stand, mit `v8.serialize` abgelegt. `antwort`: erst „Die KI soll das machen“ übernehmen, dann gilt `datei`. */
type Gerechnet = { schritt: VorratSchritt; datei: string; antwort: { teamId: string; zahlen: KiAntwortZahlen; datei: string } | null };
/** Die Dateien liegen in `ordner` und bleiben bis zum Verwerfen dort, nicht im Speicher des Servers. */
type Vorrat = Gerechnet & { basis: string; ordner: string };
type Lauf = { saveId: string; basis: string; beginn: number; ende: Promise<void>; abbrechen: () => void };
type Wache = { bis: number; gesehen: string | null; uhr: NodeJS.Timeout };
/** `gescheitert`: auf diesem Stand kam nichts heraus, nicht alle paar Sekunden neu versuchen. */
type Zustand = { vorrat: Map<string, Vorrat>; lauf: Lauf | null; wachen: Map<string, Wache>; gescheitert: Map<string, string> };

// An `globalThis`, weil `server.ts` und die Next-Routen Module getrennt laden.
const geteilt = globalThis as typeof globalThis & { __olyMarktVorrat?: Zustand };
const zustand = (geteilt.__olyMarktVorrat ??= { vorrat: new Map(), lauf: null, wachen: new Map(), gescheitert: new Map() });

const TAKT_MS = 1_500;
const WACHE_MS = 20 * 60_000;
const ZEITGRENZE_MS = 120_000;
/**
 * Vorrechnen ist entbehrlich: lieber gar nicht als knapp. Gemessen 28.12.: ein Lauf drückt den freien Speicher um 280 bis 400 MB (Stand
 * serialisiert 40 MB), bei künstlich auf 120 MB vergrößertem Stand um rund 630 MB. Deshalb wächst die Startschwelle mit dem Stand, damit
 * über der Abbruchgrenze Reserve bleibt (`docs/regeln/ki-marktrunden.md`).
 */
const MIN_FREI_MB = 1000;
const STAND_REFERENZ_MB = 40;
const FREI_JE_STAND_MB = 4;
const ABBRUCH_FREI_MB = 400;
const WACH_TAKT_MS = 100;
const MAX_HEAP_MB = 448;
/** Kleiner junger Speicher: etwas langsamer, dafür weniger in der Spitze (nebenher zählt der Speicher). */
const JUNGE_HALDE = "--max-semi-space-size=4";
/** Läuft die Rechnung erst kürzer, ist der Klick selbst schneller als das Warten (der Kindprozess braucht zum Start ein paar Sekunden). */
const WARTEN_AB_MS = 5_000;

export function marktVorratAktiv(env: NodeJS.ProcessEnv = process.env): boolean {
  const schalter = env.OLY_MARKT_VORRAT?.trim().toLowerCase();
  if (schalter === "aus") return false;
  return schalter === "an" || env.NODE_ENV === "production";
}

function standKennung(saveId: string): string | null {
  const meta = createSaveRepository().getSaveVersionMetadata(saveId);
  return meta ? `${meta.saveVersion}|${meta.updatedAt}|${meta.contentSignature}` : null;
}

/** Ablage für die Übergabe an das Kind und für den Vorrat. Beim ersten Lauf leer geräumt (Reste eines früheren Prozesses). */
let ablageBereit = false;
function neuerOrdner(): string {
  const ablage = path.join(tmpdir(), `oly-markt-vorrat-${process.pid}`);
  if (!ablageBereit) rmSync(ablage, { recursive: true, force: true });
  ablageBereit = true;
  mkdirSync(ablage, { recursive: true });
  return mkdtempSync(path.join(ablage, "lauf-"));
}

function raeume(ordner: string): void {
  rmSync(ordner, { recursive: true, force: true });
}

function verwirf(saveId: string): void {
  const vorrat = zustand.vorrat.get(saveId);
  zustand.vorrat.delete(saveId);
  if (vorrat) raeume(vorrat.ordner);
}

function liesStand(datei: string): GameState | null {
  try {
    return deserialize(readFileSync(datei)) as GameState;
  } catch (error) {
    console.warn(`[markt-vorrat] Vorrat nicht lesbar: ${error instanceof Error ? error.message : String(error)}`);
    return null;
  }
}

function kindEinstieg(): { datei: string; execArgv: string[] } {
  const buendel = path.resolve(process.cwd(), ".next", "markt-vorrat-kind.cjs");
  const aus = process.env.OLY_ABSCHLUSS_KIND_BUENDEL?.trim().toLowerCase() === "aus";
  if (!aus && process.env.NODE_ENV === "production" && existsSync(buendel)) return { datei: buendel, execArgv: [] };
  return { datei: path.resolve(process.cwd(), "lib", "season", "markt-vorrat-lauf.ts"), execArgv: ["--import", "tsx"] };
}

/** Startet den Kindprozess für den heutigen Stand. Ohne `await` vom Lesen der Kennung bis zum Verschicken des Stands. */
function starte(saveId: string, basis: string): void {
  if (zustand.lauf) return;
  const save = createPersistenceService().getSaveById(saveId);
  if (!save || !naechsterMarktSchritt(save.gameState)) return;
  let abbrechen = () => {};
  const platz = nimmRechenPlatzSofort(() => abbrechen());
  if (!platz) return;
  const grundMb = Number(process.env.OLY_MARKT_VORRAT_MIN_FREI_MB?.trim() || MIN_FREI_MB);
  // Die Schwelle hängt an der Standgröße; vor dem Serialisieren zählt die des letzten Laufs, danach wird genau geprüft.
  const schwelle = (standMb: number | null) => grundMb + Math.max(0, (standMb ?? 0) - STAND_REFERENZ_MB) * FREI_JE_STAND_MB;
  const knapp = (freiMb: number, noetigMb: number) => {
    if (zustand.gescheitert.get(saveId) !== `knapp:${basis}`) {
      zaehler.ausgelassenSpeicher += 1;
      zaehler.letzteSchwelleMb = noetigMb;
      console.info(`[markt-vorrat] ${saveId}: nur ${freiMb} von ${noetigMb} MB frei, kein Vorrechnen`);
    }
    zustand.gescheitert.set(saveId, `knapp:${basis}`);
    platz();
  };
  const freiMb = freierSpeicherMb(schwelle(zaehler.letzterStandMb));
  if (freiMb < schwelle(zaehler.letzterStandMb)) return knapp(freiMb, schwelle(zaehler.letzterStandMb));
  const serialisiert = serialize(save);
  zaehler.letzterStandMb = Math.round(serialisiert.length / 1024 ** 2);
  zaehler.letzteSchwelleMb = schwelle(zaehler.letzterStandMb);
  if (freiMb < zaehler.letzteSchwelleMb) return knapp(freiMb, zaehler.letzteSchwelleMb);
  verwirf(saveId);
  const beginn = Date.now();
  let meldeEnde = () => {};
  const ende = new Promise<void>((resolve) => (meldeEnde = resolve));
  let kind: ChildProcess | null = null;
  let uhren: NodeJS.Timeout[] = [];
  let erledigt = false;
  let ordner: string | null = null;
  let behalten = false;
  let spitzeMb = 0;
  let tiefsteMb = Number.POSITIVE_INFINITY;
  const miss = () => {
    tiefsteMb = Math.min(tiefsteMb, Math.round(freemem() / 1024 ** 2));
    try {
      const kb = /VmHWM:\s+(\d+)/.exec(readFileSync(`/proc/${kind?.pid}/status`, "utf8"))?.[1];
      if (kb) spitzeMb = Math.max(spitzeMb, Math.round(Number(kb) / 1024));
    } catch {
      // Kein Linux oder Kind schon weg: ohne Spitzenwert.
    }
  };
  const fertig = (grund?: string, art: "gescheitert" | "abgebrochenSpeicher" | "abgebrochenSonst" = "gescheitert") => {
    if (erledigt) return;
    erledigt = true;
    uhren.forEach(clearTimeout);
    if (behalten) zaehler.vorgerechnet += 1;
    else zaehler[art] += 1;
    if (spitzeMb > 0) {
      zaehler.letzteSpitzeMb = spitzeMb;
      zaehler.hoechsteSpitzeMb = Math.max(zaehler.hoechsteSpitzeMb ?? 0, spitzeMb);
    }
    if (Number.isFinite(tiefsteMb)) zaehler.letzterTiefststandFreiMb = tiefsteMb;
    if (grund) {
      zustand.gescheitert.set(saveId, basis);
      console.warn(`[markt-vorrat] ${saveId}: ${grund}`);
    }
    zustand.lauf = null;
    kind?.kill("SIGKILL");
    if (ordner && !behalten) raeume(ordner);
    platz();
    meldeEnde();
  };
  abbrechen = () => fertig(undefined, "abgebrochenSonst");
  zustand.lauf = { saveId, basis, beginn, ende, abbrechen };
  try {
    ordner = neuerOrdner();
    const stand = path.join(ordner, "stand.v8");
    writeFileSync(stand, serialisiert);
    const einstieg = kindEinstieg();
    // `MALLOC_ARENA_MAX`: weniger Vorratshaltung der C-Bibliothek, rund 30 MB.
    const env: NodeJS.ProcessEnv = { ...process.env, MALLOC_ARENA_MAX: "2", NODE_OPTIONS: `--max-old-space-size=${MAX_HEAP_MB} ${JUNGE_HALDE}` };
    for (const [name, wert] of Object.entries(gebauteSchalter())) if (wert !== undefined) env[name] = wert;
    const prozess = fork(einstieg.datei, [], {
      env,
      execArgv: [`--max-old-space-size=${MAX_HEAP_MB}`, JUNGE_HALDE, ...einstieg.execArgv],
      serialization: "advanced",
      stdio: ["ignore", "ignore", "inherit", "ipc"],
    });
    kind = prozess;
    try {
      // Wird der Speicher knapp, soll der Kern zuerst den Kindprozess beenden, nicht den Server (nur Linux).
      writeFileSync(`/proc/${prozess.pid}/oom_score_adj`, "700");
      // Der Server und die Klicks der anderen gehen vor.
      if (prozess.pid) setPriority(prozess.pid, 10);
    } catch {
      // Kein Linux oder nicht erlaubt: ohne Vorrang.
    }
    const wache = setInterval(() => {
      miss();
      if (freemem() < ABBRUCH_FREI_MB * 1024 * 1024) fertig("Speicher knapp, Kindprozess beendet", "abgebrochenSpeicher");
    }, WACH_TAKT_MS);
    const grenze = setTimeout(() => fertig("Zeitgrenze"), ZEITGRENZE_MS);
    wache.unref();
    grenze.unref();
    uhren = [wache, grenze];
    prozess.on("message", (nachricht: VorratVomKind) => {
      if (erledigt) return;
      miss();
      if (nachricht.art === "bereit") return void prozess.send({ ordner, stand });
      if (nachricht.art === "fehler") return fertig(nachricht.fehler);
      if (nachricht.ergebnis) {
        behalten = true;
        rmSync(stand, { force: true });
        zustand.vorrat.set(saveId, { basis, ordner: ordner!, ...nachricht.ergebnis });
        console.info(`[markt-vorrat] ${saveId}: ${nachricht.ergebnis.schritt} liegt bereit (${Math.round((Date.now() - beginn) / 100) / 10} s)`);
        return fertig();
      }
      fertig("kein Ergebnis");
    });
    prozess.on("error", (error) => fertig(error.message));
    prozess.on("exit", (code, signal) => fertig(`Kindprozess vorzeitig beendet (${signal ?? code})`));
  } catch (error) {
    fertig(error instanceof Error ? error.message : String(error));
  }
}

function beende(saveId: string): void {
  clearInterval(zustand.wachen.get(saveId)?.uhr);
  zustand.wachen.delete(saveId);
  verwirf(saveId);
}

function takt(saveId: string): void {
  const wache = zustand.wachen.get(saveId);
  if (!wache) return;
  try {
    const basis = standKennung(saveId);
    if (!basis || Date.now() > wache.bis) return beende(saveId);
    const ruhig = wache.gesehen === basis;
    wache.gesehen = basis;
    const lauf = zustand.lauf?.saveId === saveId ? zustand.lauf : null;
    if (lauf && lauf.basis !== basis) return lauf.abbrechen();
    // Erst wenn der Stand einen Takt lang stillsteht: während jemand bietet, lohnt sich kein Start.
    if (!ruhig || lauf || zustand.vorrat.get(saveId)?.basis === basis) return;
    if (zustand.gescheitert.get(saveId) === basis) return;
    starte(saveId, basis);
  } catch (error) {
    console.warn(`[markt-vorrat] ${saveId}: ${error instanceof Error ? error.message : String(error)}`);
    beende(saveId);
  }
}

/** Ab jetzt für diesen Spielstand vorrechnen (kehrt sofort zurück; außerhalb der betroffenen Wochen ein No-Op). Ein Vorrat zur Zeit. */
export function beobachteMarkt(saveId: string): void {
  if (!marktVorratAktiv()) return;
  const save = createPersistenceService().getSaveById(saveId);
  if (!save || !naechsterMarktSchritt(save.gameState)) return beende(saveId);
  const wache = zustand.wachen.get(saveId);
  if (wache) {
    wache.bis = Date.now() + WACHE_MS;
    return;
  }
  const uhr = setInterval(() => takt(saveId), TAKT_MS);
  uhr.unref();
  // `gesehen` gleich gesetzt: der erste Takt darf schon rechnen.
  zustand.wachen.set(saveId, { bis: Date.now() + WACHE_MS, gesehen: standKennung(saveId), uhr });
}

/**
 * Rechnet gerade ein Lauf für genau den heutigen Stand und ist er schon eine Weile dabei, dann auf ihn warten. Ein eben erst gestarteter
 * wird beendet (z. B. bei „Die KI soll das machen“: antworten und gleich weiter).
 */
export async function warteAufMarktVorrat(saveId: string): Promise<void> {
  const lauf = zustand.lauf;
  if (lauf?.saveId !== saveId) return;
  if (lauf.basis !== standKennung(saveId) || Date.now() - lauf.beginn < WARTEN_AB_MS) return lauf.abbrechen();
  await lauf.ende;
}

/**
 * Der Vorrat, wenn er zum heutigen Stand und zum Schritt dieses Klicks passt, sonst `null`. Aufrufen, BEVOR der Klick etwas schreibt,
 * und ohne `await` zwischen diesem Aufruf, dem Lesen des Stands und dem Schreiben.
 */
export function nimmMarktVorrat(saveId: string, schritt: string | null): GameState | null {
  const vorrat = zustand.vorrat.get(saveId);
  // Mit `antwort` baut der Stand auf Antworten auf, die noch niemand gegeben hat.
  const passt = vorrat && !vorrat.antwort && marktVorratAktiv() && vorrat.schritt === schritt && vorrat.basis === standKennung(saveId);
  const stand = passt ? liesStand(vorrat.datei) : null;
  if (stand) zaehler.uebernommen += 1;
  verwirf(saveId);
  return stand;
}

/**
 * Dasselbe für „Die KI soll das machen“. `uebernommen` gleich nach dem Schreiben rufen (ohne `await`): ab dann gilt der Rest des Vorrats,
 * die Runde, für genau diesen neuen Stand.
 */
export function nimmAntwortVorrat(saveId: string, teamId: string): { zahlen: KiAntwortZahlen; gameState: GameState; uebernommen: () => void } | null {
  const vorrat = zustand.vorrat.get(saveId);
  const antwort = vorrat?.antwort;
  if (!vorrat || !antwort || !marktVorratAktiv() || antwort.teamId !== teamId || vorrat.basis !== standKennung(saveId)) return null;
  const gameState = liesStand(antwort.datei);
  if (!gameState) return null;
  return {
    zahlen: antwort.zahlen,
    gameState,
    uebernommen: () => {
      zaehler.uebernommen += 1;
      const basis = standKennung(saveId);
      if (basis) zustand.vorrat.set(saveId, { ...vorrat, basis, antwort: null });
    },
  };
}
