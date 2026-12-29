/**
 * EIN DURCHGANG des Tempo-Wächters: spielt die aufgezeichnete Klickfolge (`klickfolge.json.gz`) ohne Browser und ohne Build nach,
 * indem er dieselben API-Funktionen wie der Server der Reihe nach aufruft. Je Klick: Dauer, Antwortgröße, wie oft der ganze
 * Spielstand gelesen und geschrieben wurde; am Ende Arbeitsspeicher und Größe des Spielstands.
 *
 * Wird von `waechter.mjs` gestartet (im Ordner des zu messenden Codes, mit `preload.cjs`). Argument: Ausgabedatei.
 */
import { readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { setFlagsFromString } from "node:v8";
import { runInNewContext } from "node:vm";
import { gunzipSync } from "node:zlib";

import { standGroesseKb } from "./groesse.cjs";

type Anfrage = { m: string; u: string; b: string | null };
type Schritt = { name: string; anfragen: Anfrage[] };
type Zaehler = { gelesen: number; geschrieben: number; zeilen: number; bytes: number };
declare global {
  // eslint-disable-next-line no-var
  var __olyWaechter: Zaehler;
}

setFlagsFromString("--expose-gc");
const gc = runInNewContext("gc") as () => void;
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Laufende Rechen-Kindprozesse dieses Prozesses; nebenbei ihre Speicherspitze (`VmHWM`, wächst nur). Der Abschluss-Kindprozess wird hart
 * beendet und lädt `preload.cjs` nicht, deshalb wird von außen abgelesen.
 */
let kindSpitzeKb = 0;
function kinder(): number {
  let n = 0;
  for (const e of readdirSync("/proc")) {
    if (!/^\d+$/.test(e) || Number(e) === process.pid) continue;
    try {
      const s = readFileSync(`/proc/${e}/stat`, "utf8");
      const [zustand, eltern] = s.slice(s.lastIndexOf(")") + 2).split(" ");
      const name = s.slice(s.indexOf("(") + 1, s.lastIndexOf(")"));
      if (Number(eltern) !== process.pid || zustand === "Z" || name.startsWith("esbuild")) continue;
      n += 1;
      kindSpitzeKb = Math.max(kindSpitzeKb, Number(/VmHWM:\s+(\d+)/.exec(readFileSync(`/proc/${e}/status`, "utf8"))?.[1] ?? 0));
    } catch {
      /* gerade beendet */
    }
  }
  return n;
}

/** Wartet, bis nichts mehr nachläuft: kein Kind, keine Datenbankzugriffe, kaum CPU. */
async function ruhe() {
  let stillSeit = performance.now();
  let vorher = JSON.stringify(globalThis.__olyWaechter);
  let cpu = process.cpuUsage();
  const start = performance.now();
  while (performance.now() - start < 300_000) {
    await pause(100);
    const jetzt = JSON.stringify(globalThis.__olyWaechter);
    const last = process.cpuUsage(cpu);
    cpu = process.cpuUsage();
    if (jetzt !== vorher || (last.user + last.system) / 1000 > 30 || kinder() > 0) stillSeit = performance.now();
    vorher = jetzt;
    if (performance.now() - stillSeit >= 700) return stillSeit;
  }
  return performance.now();
}

async function main() {
  const ziel = process.argv[2];
  const datei = process.env.OLY_APP_SQLITE_PATH!;
  const folge = JSON.parse(gunzipSync(readFileSync(path.join(__dirname, "klickfolge.json.gz"))).toString("utf8")) as { saveId: string; schritte: Schritt[] };
  const z = globalThis.__olyWaechter;
  const schritte: Record<string, unknown>[] = [];
  const standVorherKb = standGroesseKb(datei, folge.saveId);

  const { loadFoundationInitialPersistenceStateJson } = await import("@/lib/persistence/foundation-state-read");
  const seiteLaden = () => loadFoundationInitialPersistenceStateJson({ ownerId: null }) ?? "";
  // Wie der Browser: die Kennung des zuletzt erhaltenen Spielstands mitschicken (`?stand=`), nicht die aufgezeichnete. Die
  // aufgezeichnete passt auf einer anderen Maschine nicht, dann käme statt der Änderung der ganze Stand (GitHub: 60 statt 35 MB).
  let kennung = "";
  const merkeKennung = (text: string) => {
    kennung = /"stand":\{"kennung":"([^"]+)"/.exec(text.slice(-200))?.[1] ?? kennung;
  };

  const probe = setInterval(kinder, 100);
  for (const [i, schritt] of folge.schritte.entries()) {
    const davor = { ...z };
    let bytes = 0;
    const fehler: string[] = [];
    let ms = 0;
    const start = performance.now();
    if (i === 0) {
      const seite = seiteLaden();
      bytes += Buffer.byteLength(seite);
      merkeKennung(seite);
      ms += performance.now() - start;
    }
    for (const a of schritt.anfragen) {
      const url = new URL(a.u, "http://localhost");
      if (url.searchParams.has("stand")) url.searchParams.set("stand", kennung);
      // Die Route erst laden (einmalige Übersetzung zählt nicht zur Klickzeit).
      const route = (await import(`@/app${url.pathname}/route`)) as Record<string, (r: Request) => Promise<Response>>;
      const t0 = performance.now();
      const antwort = await route[a.m](new Request(url, { method: a.m, body: a.b ?? undefined, headers: a.b ? { "content-type": "application/json" } : {} }));
      const inhalt = await antwort.arrayBuffer();
      ms += performance.now() - t0;
      bytes += inhalt.byteLength;
      if (url.pathname === "/api/singleplayer-state") merkeKennung(Buffer.from(inhalt.slice(-200)).toString("utf8"));
      if (antwort.status >= 400) fehler.push(`${antwort.status} ${a.m} ${url.pathname}: ${Buffer.from(inhalt).toString("utf8").slice(0, 200)}`);
    }
    const ruhig = await ruhe();
    // Kinder, die während des Klicks fertig wurden, zählen mit.
    const kind = { gelesen: 0, geschrieben: 0, zeilen: 0, bytes: 0 };
    for (const f of readdirSync(process.env.OLY_WAECHTER_DIR!).filter((f) => f.startsWith("kind-"))) {
      const voll = path.join(process.env.OLY_WAECHTER_DIR!, f);
      const k = JSON.parse(readFileSync(voll, "utf8")) as Zaehler;
      for (const s of ["gelesen", "geschrieben", "zeilen", "bytes"] as const) kind[s] += k[s];
      rmSync(voll);
    }
    schritte.push({
      name: schritt.name,
      ms: Math.round(ms),
      ruhigMs: Math.round(ruhig - start),
      antwortBytes: bytes,
      gelesen: z.gelesen - davor.gelesen + kind.gelesen,
      geschrieben: z.geschrieben - davor.geschrieben + kind.geschrieben,
      zeilen: z.zeilen - davor.zeilen + kind.zeilen,
      schreibBytes: z.bytes - davor.bytes + kind.bytes,
      fehler,
    });
    process.stderr.write(`  ${schritt.name}: ${Math.round(ms)} ms\n`);
  }

  clearInterval(probe);
  for (let i = 0; i < 4; i += 1) {
    gc();
    await pause(100);
  }
  const speicher = process.memoryUsage();
  writeFileSync(
    ziel,
    JSON.stringify(
      {
        schritte,
        heapMb: Math.round((speicher.heapUsed + speicher.external) / 1024 ** 2),
        kindSpitzeMb: Math.round(kindSpitzeKb / 1024),
        spitzeMb: Math.round(process.resourceUsage().maxRSS / 1024),
        standVorherKb,
        standNachherKb: standGroesseKb(datei, folge.saveId),
      },
      null,
      1,
    ),
  );
}

main().then(
  () => process.exit(0),
  (e) => {
    console.error(e);
    process.exit(1);
  },
);
