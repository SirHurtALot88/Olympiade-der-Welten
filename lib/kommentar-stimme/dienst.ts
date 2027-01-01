/**
 * Stimmen-Dienst: ein fertiger Satz mit Sprecher und Stimmung rein, Ton (WAV) raus.
 * Kostenbremse (Tag und 7 Tage), Speicher auf der Platte, dieselbe Anfrage wird nur einmal bezahlt.
 * Der Schluessel verlaesst den Server nicht und steht in keinem Protokoll.
 */
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import {
  FISH_MODELL,
  FISH_URL,
  SAETZE_MAX_ZEICHEN,
  SAMPLE_RATE,
  SPRECHER,
  stimmeEinstellung,
  USD_JE_BYTE,
  type Sprecher,
  type Stimmung,
} from "@/lib/kommentar-stimme/config";
import { angleichen, leseWav, schreibeWav, tonhoeheHz } from "@/lib/kommentar-stimme/wav";

export type Satz = { sprecher: Sprecher; stimmung: Stimmung; text: string };

export type Grund = "aus" | "ungueltig" | "grenze" | "tonhoehe" | "fehler" | "abgebrochen";
export type Ergebnis = { ok: true; ton: Buffer; dauerMs: number; ausSpeicher: boolean } | { ok: false; grund: Grund };

export type DienstOptionen = {
  env?: NodeJS.ProcessEnv;
  ordner?: string;
  holen?: typeof fetch;
  jetzt?: () => number;
};

const PARALLEL_MAX = 5;
const ZEITLIMIT_MS = 20_000;
const PAUSE_NACH_FEHLER_MS = 60_000;
const ALTER_MAX_MS = 60 * 86_400_000;

export function pruefeSatz(roh: unknown): Satz | null {
  if (!roh || typeof roh !== "object") return null;
  const { sprecher, stimmung = "neutral", text } = roh as Record<string, unknown>;
  if (typeof sprecher !== "string" || !Object.hasOwn(SPRECHER, sprecher)) return null;
  if (typeof stimmung !== "string" || !Object.hasOwn(SPRECHER.gorrak.marken, stimmung)) return null;
  if (typeof text !== "string") return null;
  // Regie-Marken legt allein der Dienst fest.
  const sauber = text.replace(/[\u0000-\u001f()[\]<>|]/g, " ").replace(/\s+/g, " ").trim();
  if (!sauber || sauber.length > SAETZE_MAX_ZEICHEN) return null;
  return { sprecher: sprecher as Sprecher, stimmung: stimmung as Stimmung, text: sauber };
}

export function standardOrdner(env: NodeJS.ProcessEnv = process.env): string {
  const db = env.OLY_APP_SQLITE_PATH;
  if (db) return path.join(path.dirname(db), "kommentar-stimme");
  if (env.NODE_ENV === "test" || env.VITEST === "true") return path.join(os.tmpdir(), "oly-kommentar-stimme-test");
  return path.join(/*turbopackIgnore: true*/ process.cwd(), "data", "persistence", "kommentar-stimme");
}

// ---- Zaehler ------------------------------------------------------------------------------------
type Tag = { usd: number; saetze: number };
type Zaehler = Record<string, Tag>;

const tagSchluessel = (ms: number) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin" }).format(ms);

function letzteTage(jetzt: number): string[] {
  return Array.from({ length: 7 }, (_, i) => tagSchluessel(jetzt - i * 86_400_000));
}

function schreibeDatei(datei: string, daten: string | Buffer) {
  fs.mkdirSync(path.dirname(datei), { recursive: true });
  const zwischen = `${datei}.${process.pid}.tmp`;
  fs.writeFileSync(zwischen, daten);
  fs.renameSync(zwischen, datei);
}

function leseZaehler(ordner: string, jetzt: number, tagGrenze: number): Zaehler {
  const datei = path.join(ordner, "zaehler.json");
  let roh: string;
  try {
    roh = fs.readFileSync(datei, "utf8");
  } catch (fehler) {
    if ((fehler as NodeJS.ErrnoException).code === "ENOENT") return {};
    return { [tagSchluessel(jetzt)]: { usd: tagGrenze, saetze: 0 } };
  }
  try {
    const z = JSON.parse(roh) as Zaehler;
    for (const t of Object.values(z)) if (!Number.isFinite(t.usd) || !Number.isFinite(t.saetze)) throw new Error("kaputt");
    return z;
  } catch {
    // Unlesbarer Zaehler: lieber heute still als unbegrenzt ausgeben; morgen geht es weiter.
    const voll = { [tagSchluessel(jetzt)]: { usd: tagGrenze, saetze: 0 } };
    schreibeDatei(datei, JSON.stringify(voll));
    return voll;
  }
}

function summen(z: Zaehler, jetzt: number) {
  const heute = z[tagSchluessel(jetzt)] ?? { usd: 0, saetze: 0 };
  return { heute, wocheUsd: letzteTage(jetzt).reduce((s, t) => s + (z[t]?.usd ?? 0), 0) };
}

/** Bucht VOR dem Aufruf (ein Prozess, synchron): parallele Anfragen koennen die Grenze nicht gemeinsam reissen. */
function buche(ordner: string, jetzt: number, usd: number, tagGrenze: number, wochenGrenze: number): boolean {
  const z = leseZaehler(ordner, jetzt, tagGrenze);
  const { heute, wocheUsd } = summen(z, jetzt);
  if (heute.usd + usd > tagGrenze + 1e-9 || wocheUsd + usd > wochenGrenze + 1e-9) return false;
  const behalten = new Set(letzteTage(jetzt));
  const neu: Zaehler = Object.fromEntries(Object.entries(z).filter(([t]) => behalten.has(t)));
  neu[tagSchluessel(jetzt)] = { usd: heute.usd + usd, saetze: heute.saetze + 1 };
  schreibeDatei(path.join(ordner, "zaehler.json"), JSON.stringify(neu));
  return true;
}

function erstatte(ordner: string, jetzt: number, usd: number, tagGrenze: number) {
  const z = leseZaehler(ordner, jetzt, tagGrenze);
  const t = z[tagSchluessel(jetzt)];
  if (!t) return;
  t.usd = Math.max(0, t.usd - usd);
  t.saetze = Math.max(0, t.saetze - 1);
  schreibeDatei(path.join(ordner, "zaehler.json"), JSON.stringify(z));
}

export function stimmeStand(opt: DienstOptionen = {}) {
  const env = opt.env ?? process.env;
  const e = stimmeEinstellung(env);
  const jetzt = (opt.jetzt ?? Date.now)();
  const { heute, wocheUsd } = summen(leseZaehler(opt.ordner ?? standardOrdner(env), jetzt, e.tagUsd), jetzt);
  return { aktiv: e.aktiv, heuteUsd: heute.usd, heuteSaetze: heute.saetze, tagUsd: e.tagUsd, wocheUsd, wocheGrenzeUsd: e.wocheUsd };
}

// ---- Speicher ------------------------------------------------------------------------------------
export function raeumeSpeicher(ordner: string, maxMb: number, jetzt = Date.now()) {
  let dateien: { pfad: string; groesse: number; zeit: number }[];
  try {
    dateien = fs
      .readdirSync(ordner)
      .filter((n) => n.endsWith(".wav") || n.endsWith(".weg"))
      .map((n) => {
        const pfad = path.join(ordner, n);
        const s = fs.statSync(pfad);
        return { pfad, groesse: s.size, zeit: s.mtimeMs };
      })
      .sort((a, b) => b.zeit - a.zeit);
  } catch {
    return;
  }
  let summe = 0;
  for (const d of dateien) {
    summe += d.groesse;
    if (summe > maxMb * 1024 * 1024 || jetzt - d.zeit > ALTER_MAX_MS) fs.rmSync(d.pfad, { force: true });
  }
}

// ---- Erzeugen ------------------------------------------------------------------------------------
type Lauf = { ergebnis: Promise<Ergebnis>; wartende: AbortSignal[]; ohneSignal: boolean };
const laufend = new Map<string, Lauf>();
const schlange: (() => void)[] = [];
let aktivAufrufe = 0;
let pauseBis = 0;

async function mitPlatz<T>(arbeit: () => Promise<T>): Promise<T> {
  if (aktivAufrufe >= PARALLEL_MAX) await new Promise<void>((frei) => schlange.push(frei));
  else aktivAufrufe++;
  try {
    return await arbeit();
  } finally {
    const naechster = schlange.shift();
    if (naechster) naechster();
    else aktivAufrufe--;
  }
}

export function setzeDienstZurueckFuerTests() {
  laufend.clear();
  schlange.length = 0;
  aktivAufrufe = 0;
  pauseBis = 0;
}

export async function sprich(satz: Satz, opt: DienstOptionen & { signal?: AbortSignal } = {}): Promise<Ergebnis> {
  const env = opt.env ?? process.env;
  const e = stimmeEinstellung(env);
  if (!e.aktiv) return { ok: false, grund: "aus" };
  const ordner = opt.ordner ?? standardOrdner(env);
  const jetzt = opt.jetzt ?? Date.now;
  const regel = SPRECHER[satz.sprecher];
  const marke = regel.marken[satz.stimmung];
  const anfrage = {
    text: marke ? `${marke} ${satz.text}` : satz.text,
    reference_id: regel.stimme,
    format: "wav",
    sample_rate: SAMPLE_RATE,
    prosody: { speed: regel.tempo, volume: 0 },
    ...regel.extra,
  };
  const koerper = JSON.stringify(anfrage);
  const kennung = createHash("sha256").update(`${FISH_MODELL}|${koerper}`).digest("hex").slice(0, 32);
  const datei = path.join(ordner, `${kennung}.wav`);
  const verworfen = path.join(ordner, `${kennung}.weg`);

  const gespeichert = ausSpeicher(datei, jetzt());
  if (gespeichert) return gespeichert;
  if (fs.existsSync(verworfen)) return { ok: false, grund: "tonhoehe" };

  let lauf = laufend.get(kennung);
  if (!lauf) {
    const neu: Lauf = { ergebnis: Promise.resolve({ ok: false, grund: "fehler" }), wartende: [], ohneSignal: false };
    laufend.set(kennung, neu);
    // Niemand wartet mehr (Abbruch im Browser): dann gar nicht erst anfordern.
    const verlassen = () => !neu.ohneSignal && neu.wartende.length > 0 && neu.wartende.every((s) => s.aborted);
    neu.ergebnis = Promise.resolve()
      .then(() => mitPlatz(() => erzeuge()))
      .catch((): Ergebnis => ({ ok: false, grund: "fehler" }))
      .finally(() => laufend.delete(kennung));
    lauf = neu;

    async function erzeuge(): Promise<Ergebnis> {
      const bytes = Buffer.byteLength(anfrage.text, "utf8");
      const usd = bytes * USD_JE_BYTE;
      // Hoechstens zweimal: kippt die Tonhoehe, genau einmal neu.
      for (let versuch = 0; versuch < 2; versuch++) {
        if (verlassen()) return { ok: false, grund: "abgebrochen" };
        if (jetzt() < pauseBis) return { ok: false, grund: "fehler" };
        if (!buche(ordner, jetzt(), usd, e.tagUsd, e.wocheUsd)) return { ok: false, grund: "grenze" };
        let antwort: Response;
        try {
          antwort = await (opt.holen ?? fetch)(FISH_URL, {
            method: "POST",
            headers: { Authorization: `Bearer ${e.schluessel}`, "Content-Type": "application/json", model: FISH_MODELL },
            body: koerper,
            signal: AbortSignal.timeout(ZEITLIMIT_MS),
          });
        } catch {
          // Zeitlimit oder Netz: ob Fish abrechnet, ist offen, die Buchung bleibt stehen.
          pauseBis = jetzt() + PAUSE_NACH_FEHLER_MS;
          return { ok: false, grund: "fehler" };
        }
        if (!antwort.ok) {
          erstatte(ordner, jetzt(), usd, e.tagUsd);
          pauseBis = jetzt() + PAUSE_NACH_FEHLER_MS;
          console.warn(`[kommentar-stimme] Fish antwortet ${antwort.status}, ${PAUSE_NACH_FEHLER_MS / 1000} s Pause`);
          return { ok: false, grund: "fehler" };
        }
        const roh = leseWav(Buffer.from(await antwort.arrayBuffer()));
        if (!roh || roh.samples.length === 0) return { ok: false, grund: "fehler" };
        if (regel.tonhoeheMaxHz && tonhoeheHz(roh) > regel.tonhoeheMaxHz) continue;
        const fertig = angleichen(roh);
        const ton = schreibeWav(fertig);
        schreibeDatei(datei, ton);
        raeumeSpeicher(ordner, e.speicherMb, jetzt());
        return { ok: true, ton, dauerMs: Math.round((fertig.samples.length / fertig.rate) * 1000), ausSpeicher: false };
      }
      // Merken, damit dasselbe Spiel beim zweiten Ansehen nicht noch einmal dafuer bezahlt.
      schreibeDatei(verworfen, "");
      return { ok: false, grund: "tonhoehe" };
    }
  }
  if (opt.signal) lauf.wartende.push(opt.signal);
  else lauf.ohneSignal = true;
  return lauf.ergebnis;
}

function ausSpeicher(datei: string, jetzt: number): Ergebnis | null {
  let ton: Buffer;
  try {
    ton = fs.readFileSync(datei);
  } catch {
    return null;
  }
  const gelesen = leseWav(ton);
  if (!gelesen) return null;
  try {
    fs.utimesSync(datei, new Date(jetzt), new Date(jetzt));
  } catch {}
  return { ok: true, ton, dauerMs: Math.round((gelesen.samples.length / gelesen.rate) * 1000), ausSpeicher: true };
}
