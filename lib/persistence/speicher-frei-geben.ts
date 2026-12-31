/**
 * ARBEITSSPEICHER ZURÜCKGEBEN (24.12., Chris: „wenig Wartezeiten, mehr Stabilität“).
 *
 * V8 räumt erst auf, wenn die Heap-Grenze (3072 MB auf dem Server) näher rückt, und behält den Platz bis dahin belegt: nach einigen
 * Spieltagen meldete der Server nur noch rund 1,2 von 3,7 GB frei, obwohl davon gut 1 GB Abfall war. Darunter fallen die Vorrechnungen
 * (Spieltagsabschluss, Draft, Buchung) aus, und der Spieler wartet. Ein voller Aufräumlauf gibt den Platz an das System zurück.
 *
 * Es muss der `last-resort`-Lauf sein: ein gewöhnlicher voller Lauf leert den Heap, behält den Platz aber belegt (gemessen nach der
 * Saisonmitte: 2322 → 2302 MB gegen 2322 → 1075 MB). Er hält den Server rund eine Sekunde an, deshalb nur, wenn es wirklich knapp ist,
 * und höchstens alle 30 Sekunden. Ändert nichts am Spielstand und an keinem Ergebnis.
 * Rückweg: `OLY_SPEICHER_AUFRAEUMEN=aus`.
 */
import { freemem } from "node:os";
import { setFlagsFromString } from "node:v8";
import { runInNewContext } from "node:vm";

const MB = 1024 * 1024;
const MIN_ABSTAND_MS = 30_000;

type Gc = (optionen?: { type: "major"; execution: "sync"; flavor: "last-resort" } | { type: "major"; execution: "async" }) => unknown;

let aufraeumen: Gc | null | undefined;
let zuletzt = 0;
/** Heap-Größe nach dem letzten Lauf: ohne neuen Zuwachs bringt der Takt nichts und würde nur den Server anhalten. */
let heapNachLauf = 0;

function holeAufraeumen(): Gc | null {
  if (aufraeumen !== undefined) return aufraeumen;
  try {
    if (typeof globalThis.gc === "function") {
      aufraeumen = globalThis.gc as unknown as Gc;
    } else {
      setFlagsFromString("--expose-gc");
      const gc = runInNewContext("gc") as unknown;
      aufraeumen = typeof gc === "function" ? (gc as Gc) : null;
    }
  } catch {
    aufraeumen = null;
  }
  return aufraeumen;
}

/** Räumt auf, wenn weniger als `noetigMb` frei sind. Gibt den danach freien Speicher in MB zurück. */
export function freierSpeicherMb(noetigMb: number, jetzt = Date.now()): number {
  const frei = () => Math.round(freemem() / MB);
  const vorher = frei();
  if (vorher >= noetigMb || jetzt - zuletzt < MIN_ABSTAND_MS || process.env.OLY_SPEICHER_AUFRAEUMEN?.trim() === "aus") return vorher;
  const gc = holeAufraeumen();
  if (!gc) return vorher;
  zuletzt = jetzt;
  const beginn = Date.now();
  gc({ type: "major", execution: "sync", flavor: "last-resort" });
  heapNachLauf = process.memoryUsage().heapTotal / MB;
  const nachher = frei();
  console.info(`[speicher] aufgeräumt in ${Date.now() - beginn} ms: ${vorher} → ${nachher} MB frei`);
  return nachher;
}

const MIN_ABSTAND_NEBENBEI_MS = 5_000;
let nebenbeiZuletzt = 0;

/**
 * Nebenbei einen gewöhnlichen Aufräumlauf anstoßen, ohne den Server anzuhalten (31.12.): seit der Spielstand nicht mehr bei jedem
 * Laden neu gepackt wird, entsteht weniger Abfall, und V8 sammelt die alten Stände nach Änderungen erst viel später ein (gemessen
 * bis 0,5 GB mehr). Gibt dem System nichts zurück, lässt den belegten Platz aber nicht weiter wachsen.
 */
export function raeumeNebenbeiAuf(jetzt = Date.now()): void {
  if (jetzt - nebenbeiZuletzt < MIN_ABSTAND_NEBENBEI_MS || process.env.OLY_SPEICHER_AUFRAEUMEN?.trim() === "aus") return;
  const gc = holeAufraeumen();
  if (!gc) return;
  nebenbeiZuletzt = jetzt;
  void gc({ type: "major", execution: "async" });
}

/** Nur für Tests: die 30-Sekunden-Sperre zurücksetzen. */
export function setzeAufraeumSperreZurueck(): void {
  zuletzt = 0;
  heapNachLauf = 0;
}

/** Ab so wenig freiem Speicher räumt der Server auch von sich aus auf (Saisonmitte braucht 1500 MB, plus Luft). */
const RUHE_ZIEL_MB = 1800;
/** Darunter gibt es nichts Nennenswertes zurückzugeben. */
const LOHNT_AB_HEAP_MB = 800;
/** Und erst, wenn seit dem letzten Lauf so viel dazugekommen ist. */
const LOHNT_AB_ZUWACHS_MB = 250;
const TAKT_MS = 60_000;

/** Im Server einmal starten: jede Minute nachsehen, nur bei knappem Speicher und großem Heap aufräumen. */
export function halteSpeicherFrei(): NodeJS.Timeout {
  const uhr = setInterval(() => {
    const heap = process.memoryUsage().heapTotal / MB;
    if (heap >= LOHNT_AB_HEAP_MB && heap - heapNachLauf >= LOHNT_AB_ZUWACHS_MB) freierSpeicherMb(RUHE_ZIEL_MB);
  }, TAKT_MS);
  uhr.unref();
  return uhr;
}
