/**
 * RECHEN-VORRAT DER ARENA (31.12.): Partien ohne Beteiligung eines Menschen, der noch aufstellt, stehen schon vor seiner Abgabe fest.
 * Sie werden gerechnet, sobald jemand die Taktik öffnet, und beim Abgeben nur noch nachgeschlagen.
 *
 * Schlüssel ist der VOLLE Motor-Auftrag dieser einen Partie bzw. Gruppe (Kader mit Werten, Aufstellung, Saat, Format, Mutatoren …).
 * Weicht irgendetwas ab, wird neu gerechnet; ein Treffer ist deshalb dasselbe Ergebnis. Dass eine Partie allein dasselbe liefert wie
 * im Sammellauf, hält `tests/arena-rechen-vorrat.test.ts` fest. Liegt nur im Speicher. Rückweg: `OLY_ARENA_RECHEN_VORRAT=aus`.
 */
import { createHash } from "node:crypto";
import { Worker } from "node:worker_threads";

const HOECHSTENS = 600;

const vorrat = new Map<string, unknown>();

export function istRechenVorratAktiv(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.OLY_ARENA_RECHEN_VORRAT?.trim().toLowerCase() !== "aus";
}

type Auftrag = { art: string; fixtures?: unknown[]; pods?: unknown[]; bootstrap?: unknown; zfStrecken?: unknown };

/** Mini-DM bleibt außen vor: dort ist der Einzellauf nicht geprüft. */
const ARTEN = new Set(["duelle", "bahnPod", "battlefieldPod"]);

const feldVon = (auftrag: Auftrag) => (auftrag.art === "duelle" ? "fixtures" : "pods");

export function kannInDenVorrat(auftrag: Auftrag): boolean {
  return ARTEN.has(auftrag.art) && istRechenVorratAktiv();
}

/** Ein Schlüssel je Partie/Gruppe. `bootstrap` (nur zum Laden) und vorgerechnete Zeitfahr-Strecken ändern das Ergebnis nicht. */
export function vorratSchluessel(auftrag: Auftrag): string[] {
  const rest: Record<string, unknown> = { ...auftrag };
  delete rest.fixtures;
  delete rest.pods;
  delete rest.bootstrap;
  delete rest.zfStrecken;
  const alsText = (wert: unknown) =>
    JSON.stringify(wert, (_, v) => (v instanceof Map || v instanceof Set ? [...v] : typeof v === "number" && !Number.isFinite(v) ? `#${v}` : v));
  const kopf = alsText(rest);
  return (auftrag[feldVon(auftrag)] ?? []).map((partie) => createHash("sha1").update(kopf).update("\0").update(alsText(partie)).digest("base64"));
}

export function ausDemVorrat(schluessel: string): { wert: unknown } | null {
  if (!vorrat.has(schluessel)) return null;
  return { wert: structuredClone(vorrat.get(schluessel)) };
}

export function inDenVorrat(schluessel: string, wert: unknown): void {
  // `null` = der Motor hat nichts geliefert: nicht festhalten, beim nächsten Mal neu versuchen.
  if (wert == null) return;
  vorrat.delete(schluessel);
  vorrat.set(schluessel, structuredClone(wert));
  for (const alt of vorrat.keys()) {
    if (vorrat.size <= HOECHSTENS) break;
    vorrat.delete(alt);
  }
}

// ---------------------------------------------------------------------------------------------
// Der Hintergrund-Lauf: höchstens ein Worker mit niedriger Priorität, je fertiger Partie eine Nachricht.
// ---------------------------------------------------------------------------------------------

type Lauf = { worker: Worker; offen: string[]; naechste: Map<string, Array<() => void>>; fertig: Promise<void> };

let lauf: Lauf | null = null;
/** Zählt jede Rechnung, auf die jemand wartet: ein Vorrechnen, das vorher begann, hört dann auf. */
let echteRechnungen = 0;

export function vorratStand(): number {
  return echteRechnungen;
}

/**
 * Vor einer Rechnung, auf die jemand wartet: steckt der Hintergrund gerade in einer gefragten Partie, wird genau die noch abgewartet,
 * dann gehört der Rechner der echten Rechnung.
 */
export async function hintergrundFreigeben(gefragt: readonly string[]): Promise<void> {
  echteRechnungen += 1;
  const laeuft = lauf;
  if (!laeuft) return;
  const aktuell = laeuft.offen[0];
  if (aktuell && gefragt.includes(aktuell)) {
    await Promise.race([new Promise<void>((resolve) => laeuft.naechste.set(aktuell, [...(laeuft.naechste.get(aktuell) ?? []), resolve])), laeuft.fertig]);
  }
  if (lauf === laeuft) lauf = null;
  await laeuft.worker.terminate();
}

/**
 * Vor einem dringenderen Vorrechnen (Bestätigungsfenster): den laufenden Hintergrund-Lauf beenden, ohne das Vorrechnen insgesamt zu
 * stoppen. Was er nicht geschafft hat, rechnet der neue Lauf mit.
 */
export async function hintergrundAbbrechen(): Promise<void> {
  const laeuft = lauf;
  if (!laeuft) return;
  lauf = null;
  await laeuft.worker.terminate();
}

/**
 * Rechnet im Hintergrund alle Partien, die noch nicht im Vorrat liegen und nicht übersprungen werden sollen.
 * `stand` = `vorratStand()` beim Beginn des Vorrechnens.
 */
export async function imHintergrundRechnen(input: {
  auftrag: Auftrag;
  ueberspringen: boolean[];
  /** Beim Bestätigen der Abgabe: diese Partien zuerst (die eigene), und ein laufender Hintergrund-Lauf weicht. */
  zuerst?: boolean[];
  stand: number;
  workerPfad: string;
  mockupVerzeichnis: string;
  maxHeapMb: number;
  timeoutMs: number;
}): Promise<void> {
  while (lauf) await (input.zuerst ? hintergrundAbbrechen() : lauf.fertig);
  if (input.stand !== echteRechnungen) return;
  const schluessel = vorratSchluessel(input.auftrag);
  const feld = feldVon(input.auftrag);
  const fehlend = schluessel.map((_, i) => i).filter((i) => !input.ueberspringen[i] && !vorrat.has(schluessel[i]!));
  fehlend.sort((a, b) => Number(input.zuerst?.[b] ?? false) - Number(input.zuerst?.[a] ?? false));
  if (fehlend.length === 0) return;

  const worker = new Worker(input.workerPfad, {
    workerData: {
      mockupVerzeichnis: input.mockupVerzeichnis,
      auftrag: { ...input.auftrag, [feld]: fehlend.map((i) => input.auftrag[feld]![i]), einzeln: true },
    },
    resourceLimits: { maxOldGenerationSizeMb: input.maxHeapMb },
  });
  const eigener: Lauf = { worker, offen: fehlend.map((i) => schluessel[i]!), naechste: new Map(), fertig: Promise.resolve() };
  eigener.fertig = new Promise<void>((resolve) => {
    const zeitgrenze = setTimeout(() => void worker.terminate(), input.timeoutMs);
    worker.on("message", (antwort: { teil?: [number, unknown] }) => {
      if (!antwort?.teil) {
        void worker.terminate();
        return;
      }
      const [index, ergebnis] = antwort.teil;
      const fertig = schluessel[fehlend[index]!]!;
      inDenVorrat(fertig, ergebnis);
      eigener.offen.shift();
      for (const wartender of eigener.naechste.get(fertig) ?? []) wartender();
    });
    // Ein Fehler hier kostet nur den Vorsprung: die echte Rechnung läuft ohnehin und meldet ihn.
    worker.once("error", (fehler) => console.warn("[arena-rechen-vorrat] Vorrechnen abgebrochen:", fehler instanceof Error ? fehler.message : fehler));
    worker.once("exit", () => {
      clearTimeout(zeitgrenze);
      if (lauf === eigener) lauf = null;
      resolve();
    });
  });
  lauf = eigener;
  await eigener.fertig;
}

/** Nur für Tests. */
export function leereVorrat(): void {
  vorrat.clear();
  echteRechnungen = 0;
}
