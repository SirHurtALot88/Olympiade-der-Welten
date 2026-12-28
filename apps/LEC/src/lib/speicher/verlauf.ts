/**
 * Speicher-Verlauf je Hintergrundlauf (Chris 28.12.2026: „genauso dahinterher sein und das ordentlich machen“): statt zu schätzen, welcher
 * Lauf wie viel Arbeitsspeicher braucht, misst der Server es selbst. Alle 5 Sekunden ein Blick auf den Arbeitsspeicher (RSS, Heap) und auf die
 * Läufe, die gerade arbeiten. Daraus entstehen
 *  - je Lauf: Zahl der Läufe, höchster RSS während des Laufs und größter Anstieg gegenüber dem Start (gleichzeitige Läufe stehen dabei),
 *  - ein Minutenverlauf der letzten 24 Stunden (höchster und niedrigster RSS, Heap, welche Läufe aktiv waren).
 * Nur im Arbeitsspeicher, nach einem Neustart leer; kostet selbst wenige hundert KB. Nur lesen, ändert nichts an den Läufen.
 */

export interface LaufSpeicher {
  name: string;
  laeufe: number;
  /** Höchster RSS des Prozesses, solange der Lauf aktiv war (MB). */
  spitzeMb: number;
  /** Größter Anstieg des RSS gegenüber dem Start eines Laufs (MB). */
  anstiegMb: number;
  /** Andere Läufe, die bei der Spitze gleichzeitig aktiv waren. */
  gleichzeitig: string[];
  letzteDauerS: number | null;
  letzterStart: string | null;
}

export interface VerlaufMinute {
  t: string;
  rssMaxMb: number;
  rssMinMb: number;
  heapMb: number;
  laeufe: string[];
}

interface Offen {
  start: number;
  startRss: number;
}

interface Zustand {
  aktiv: Map<string, Offen[]>;
  jobs: Map<string, LaufSpeicher>;
  verlauf: VerlaufMinute[];
  minute: { key: string; rssMax: number; rssMin: number; heap: number; laeufe: Set<string> } | null;
  timer: ReturnType<typeof setInterval> | null;
}

declare global {
  // eslint-disable-next-line no-var
  var __lecSpeicherVerlauf: Zustand | undefined;
}

function zustand(): Zustand {
  return (globalThis.__lecSpeicherVerlauf ??= { aktiv: new Map(), jobs: new Map(), verlauf: [], minute: null, timer: null });
}

const MB = 1_048_576;
const rund = (b: number) => Math.round((b / MB) * 10) / 10;
const VERLAUF_MINUTEN = 24 * 60;

/** Läufe, die ihren Zustand selbst führen (eigene Runner); der Takt erkennt sie an ihrem running-Kennzeichen. */
const RUNNER: { name: string; laeuft: () => boolean }[] = [
  { name: "billbee-voll", laeuft: () => !!globalThis.__lecBillbeeSync?.running },
  { name: "cardmarket", laeuft: () => !!globalThis.__lecMarketSync?.running },
  { name: "gefragt", laeuft: () => !!globalThis.__lecGefragtSync?.running },
  { name: "bilder-shop", laeuft: () => !!globalThis.__lecImageSync?.state.running },
  { name: "bestellungen-takt", laeuft: () => !!globalThis.__lecOrderRun?.running },
  { name: "einstell-katalog im Speicher", laeuft: () => (globalThis as Record<symbol, unknown>)[Symbol.for("lec.einstellen.katalog")] !== undefined },
];

function jobEintrag(z: Zustand, name: string): LaufSpeicher {
  let j = z.jobs.get(name);
  if (!j) {
    j = { name, laeufe: 0, spitzeMb: 0, anstiegMb: 0, gleichzeitig: [], letzteDauerS: null, letzterStart: null };
    z.jobs.set(name, j);
  }
  return j;
}

/** Lauf beginnt (von `protokolliere` und vom Takt für die Runner aufgerufen). */
export function laufBeginnt(name: string, rss: number = process.memoryUsage.rss(), jetzt: number = Date.now()): void {
  const z = zustand();
  const offen = z.aktiv.get(name) ?? [];
  offen.push({ start: jetzt, startRss: rss });
  z.aktiv.set(name, offen);
  const j = jobEintrag(z, name);
  j.laeufe++;
  j.letzterStart = new Date(jetzt).toISOString();
}

/** Lauf endet. */
export function laufEndet(name: string, jetzt: number = Date.now()): void {
  const z = zustand();
  const offen = z.aktiv.get(name);
  const o = offen?.shift();
  if (!o) return;
  if (offen && offen.length === 0) z.aktiv.delete(name);
  jobEintrag(z, name).letzteDauerS = Math.round((jetzt - o.start) / 1000);
}

/** Ein Blick: Spitzen der aktiven Läufe und Minutenverlauf fortschreiben. */
export function speicherBlick(rss: number = process.memoryUsage.rss(), heap: number = process.memoryUsage().heapUsed, jetzt: number = Date.now()): void {
  const z = zustand();
  for (const r of RUNNER) {
    const an = r.laeuft();
    const war = z.aktiv.has(r.name);
    if (an && !war) laufBeginnt(r.name, rss, jetzt);
    else if (!an && war) laufEndet(r.name, jetzt);
  }
  const namen = [...z.aktiv.keys()];
  for (const name of namen) {
    const j = jobEintrag(z, name);
    for (const o of z.aktiv.get(name) ?? []) {
      const anstieg = rund(Math.max(0, rss - o.startRss));
      if (anstieg > j.anstiegMb) j.anstiegMb = anstieg;
    }
    if (rund(rss) > j.spitzeMb) {
      j.spitzeMb = rund(rss);
      j.gleichzeitig = namen.filter((n) => n !== name);
    }
  }
  const key = new Date(jetzt).toISOString().slice(0, 16);
  if (!z.minute || z.minute.key !== key) {
    if (z.minute) {
      z.verlauf.push({ t: z.minute.key, rssMaxMb: rund(z.minute.rssMax), rssMinMb: rund(z.minute.rssMin), heapMb: rund(z.minute.heap), laeufe: [...z.minute.laeufe] });
      if (z.verlauf.length > VERLAUF_MINUTEN) z.verlauf.splice(0, z.verlauf.length - VERLAUF_MINUTEN);
    }
    z.minute = { key, rssMax: rss, rssMin: rss, heap, laeufe: new Set(namen) };
  } else {
    z.minute.rssMax = Math.max(z.minute.rssMax, rss);
    z.minute.rssMin = Math.min(z.minute.rssMin, rss);
    z.minute.heap = Math.max(z.minute.heap, heap);
    for (const n of namen) z.minute.laeufe.add(n);
  }
}

/** Startet den 5-Sekunden-Takt (einmal je Prozess); hält den Prozess nicht am Leben. */
export function starteSpeicherTakt(ms = 5000): void {
  const z = zustand();
  if (z.timer) return;
  z.timer = setInterval(() => speicherBlick(), ms);
  z.timer.unref?.();
}

export function speicherJobs(): LaufSpeicher[] {
  return [...zustand().jobs.values()].sort((a, b) => b.anstiegMb - a.anstiegMb);
}

export function speicherVerlauf(): VerlaufMinute[] {
  return zustand().verlauf.slice();
}

/** Nur für Tests. */
export function speicherVerlaufLeeren(): void {
  const z = zustand();
  if (z.timer) clearInterval(z.timer);
  globalThis.__lecSpeicherVerlauf = undefined;
}
