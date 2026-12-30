import type { PrismaClient } from "@prisma/client";
import type { BandPoint } from "@/components/sortiment/PreisUeberblick";
import { revalidatePath } from "next/cache";
import { dbSignature } from "../db/signature";
import { merkeLadezeit } from "../speicher/ladezeiten";
import { computeMarketTargetRange } from "../pricing/costEngine";
import type { CostSettingsValues } from "../pricing/costSettings";
import { loadArticleAggregates, type ArticleAggregatesResult } from "./queries";
import { buildFullSortiment, classifyArticles, shopVolumeFromAggregates, type ArticleAggregate, type SortimentRow } from "./viewModel";

/**
 * Die Rechnung hinter Sortiment und Bestellungen (alle Artikel laden, einordnen, Zeilen bauen) dauert je Aufruf mehrere hundert Millisekunden
 * und ist auf beiden Seiten dieselbe. Sie wird deshalb einmal gerechnet und wiederverwendet, solange sich die Datenbank nicht ändert
 * (Kennzeichen aus `dbSignature`), höchstens `MAX_AGE_MS`, weil Zeilen auch von der Uhrzeit abhängen („vor 3 Tagen“). Die Zeilen sind gemeinsam
 * genutzt: nicht verändern.
 */
export interface SortimentData {
  aggregates: ArticleAggregate[];
  costSettings: CostSettingsValues;
  rows: SortimentRow[];
  /** Bildkennung je Artikel (steckt in der Bild-URL, damit der Browser geänderte Bilder neu lädt). */
  imageVersions: Record<string, string>;
  /** Zielband für das Streudiagramm. */
  band: BandPoint[];
  /** Laufende eBay-Gebührenaktion (für „Gewinn heute“), null = keine. */
  promo?: ArticleAggregatesResult["promo"];
}

export const MAX_AGE_MS = 5 * 60_000;

export async function computeSortimentData(prisma: PrismaClient): Promise<SortimentData> {
  // Teilzeiten (Chris 29.12.2026, Performance): unter GET /api/speicher → ladezeiten, damit klar ist, welcher Schritt die Rechnung bremst.
  let t = performance.now();
  const schritt = (name: string) => {
    const n = performance.now();
    merkeLadezeit(`(rechnen) Sortiment: ${name}`, n - t);
    t = n;
  };
  const { aggregates, costSettings, promo } = await loadArticleAggregates(prisma, { includeHidden: true });
  schritt("Daten laden");
  const klassen = classifyArticles(aggregates);
  schritt("einordnen");
  const rows = buildFullSortiment(aggregates, klassen, costSettings, undefined, promo);
  schritt("Zeilen bauen");

  // Zielband für das Streudiagramm: dieselbe Rechnung wie in jeder Zeile, an log-verteilten Marktwerten.
  const shop = shopVolumeFromAggregates(aggregates, costSettings);
  const band: BandPoint[] = [];
  for (let i = 0; i <= 40; i++) {
    const m = 0.3 * Math.pow(700 / 0.3, i / 40);
    const t = computeMarketTargetRange(m, { kind: "single", shop }, costSettings);
    band.push({ m, min: t.min, opt: t.opt });
  }

  const withImage = await prisma.article.findMany({ where: { imageFile: { not: null } }, select: { id: true, imageGuid: true } });
  const imageVersions: Record<string, string> = {};
  for (const a of withImage) imageVersions[a.id] = a.imageGuid ?? "1";
  schritt("Band und Bilder");
  return { aggregates, costSettings, rows, imageVersions, band, promo };
}

/**
 * Zwischenspeicher mit austauschbarer Rechnung, Kennzeichen und Uhr (für Tests).
 *
 * `staleMs` > 0 (Chris 09.12.: „die Heute-Seite reagiert sehr langsam“): Hat sich nur durch einen Hintergrund-Abruf etwas geändert
 * (Bestellungen alle 10 Minuten, Steuer-Takt, Marktwerte), liefert der Speicher sofort den bisherigen Stand und rechnet im Hintergrund neu,
 * höchstens `staleMs` alt. Nach einer Änderung durch den Benutzer (`veraltet()`, z. B. Preis gesetzt, Marktwert von Hand) wird dagegen
 * immer frisch gerechnet, damit die Änderung sofort zu sehen ist.
 */
export function createSortimentCache(
  compute: () => Promise<SortimentData>,
  signature: () => string,
  now: () => number = Date.now,
  maxAgeMs = MAX_AGE_MS,
  staleMs = 0,
  hintergrundAbstandMs = 0,
) {
  let entry: { sig: string; at: number; promise: Promise<SortimentData>; fertig: boolean } | null = null;
  let benutzerAenderung = false;
  let hintergrund: Promise<unknown> | null = null;
  let generation = 0;

  function frisch(sig: string, t: number): Promise<SortimentData> {
    const gen = ++generation;
    const promise = compute();
    const mine = { sig, at: t, promise, fertig: false };
    entry = mine;
    promise.then(
      () => {
        mine.fertig = true;
      },
      () => {
        // Ein Fehler wird nicht aufgehoben, sonst bliebe die Seite bis zum Ablauf kaputt.
        if (entry === mine && generation === gen) entry = null;
      },
    );
    return promise;
  }

  return {
    get(): Promise<SortimentData> {
      // Das Kennzeichen wird VOR dem Laden genommen: wird währenddessen geschrieben, passt es beim nächsten Aufruf nicht mehr.
      const sig = signature();
      const t = now();
      if (entry && entry.sig === sig && t - entry.at < maxAgeMs) return entry.promise;
      const alt = entry;
      if (staleMs > 0 && alt && alt.fertig && !benutzerAenderung && t - alt.at < staleMs) {
        // Hintergrund-Rechnung höchstens alle `hintergrundAbstandMs` (Chris 30.12.2026, Performance): Billbee-Abgleich, Bestellungen und
        // Marktwerte ändern das Kennzeichen jede Minute; jede Rechnung blockiert den Server ~2,5 s. Gemessen 30.12.: 157 Rechnungen in 30 Min.
        if (!hintergrund && t - alt.at >= hintergrundAbstandMs) {
          const gen = ++generation;
          const promise = compute();
          hintergrund = promise
            .then((d) => {
              // Nur übernehmen, wenn inzwischen nicht frisch gerechnet wurde (z. B. nach einer Benutzer-Änderung).
              if (generation === gen) entry = { sig, at: t, promise: Promise.resolve(d), fertig: true };
            })
            .catch(() => undefined)
            .finally(() => {
              hintergrund = null;
            });
        }
        return alt.promise;
      }
      benutzerAenderung = false;
      return frisch(sig, t);
    },
    /** Nach einer Änderung durch den Benutzer: der nächste Aufruf rechnet frisch (nicht den alten Stand zeigen). */
    veraltet() {
      benutzerAenderung = true;
    },
    clear() {
      entry = null;
    },
  };
}

declare global {
  var __lecSortimentCache: { veraltet(): void } | undefined;
  /** Ein Speicher je Datenbank-Verbindung (in der App genau eine; Tests legen je Test eine eigene Datenbank an). */
  var __lecSortimentCaches: Map<PrismaClient, ReturnType<typeof createSortimentCache>> | undefined;
}

/** Sortiment-Daten für Sortiment und Bestellungen, gemeinsam zwischengespeichert. */
export function loadSortimentCached(prisma: PrismaClient): Promise<SortimentData> {
  const alle = (globalThis.__lecSortimentCaches ??= new Map());
  // Über den globalen Namen erreichen auch Module ohne Import (Kostensätze speichern) alle Speicher.
  globalThis.__lecSortimentCache ??= { veraltet: () => alle.forEach((c) => c.veraltet()) };
  let c = alle.get(prisma);
  if (!c) {
    c = createSortimentCache(
      async () => {
        const s = performance.now();
        try {
          return await computeSortimentData(prisma);
        } finally {
          // Unter GET /api/speicher (`ladezeiten`) als eigene Zeile: so lange wartet eine Seite, die frisch rechnen muss.
          merkeLadezeit("(rechnen) Sortiment", performance.now() - s);
        }
      },
      () => dbSignature(),
      Date.now,
      MAX_AGE_MS,
      SORTIMENT_HOECHSTENS_ALT_MS,
      HINTERGRUND_ABSTAND_MS,
    );
    alle.set(prisma, c);
  }
  return c.get();
}

/** So alt darf der Stand höchstens sein, den Seiten nach einer Hintergrund-Änderung sofort zeigen (während neu gerechnet wird). */
export const SORTIMENT_HOECHSTENS_ALT_MS = 15 * 60_000;

/** Nach einer Hintergrund-Änderung wird frühestens so lange nach der letzten Rechnung im Hintergrund neu gerechnet. */
export const HINTERGRUND_ABSTAND_MS = 3 * 60_000;

/** Nach einer Benutzer-Änderung aufrufen: die nächste Seite rechnet frisch. */
export function sortimentVeraltet(): void {
  globalThis.__lecSortimentCache?.veraltet();
  vorrechnenBald();
}

/**
 * Nach einer Benutzer-Änderung so lange warten, ob noch eine kommt, dann schon im Hintergrund frisch rechnen. 30.12.2026: von 400 ms auf 8 s,
 * weil Chris beim Preise-Setzen jede Sekunde eine Änderung macht (3 Preise gleichzeitig) und sonst nach fast jedem Preis 2,5 s gerechnet wurde,
 * was alle anderen Anfragen (Heute, Preise, Häkchen) mit ausgebremst hat. Öffnet Chris vorher eine Seite, rechnet sie wie bisher selbst frisch.
 */
export const VORRECHNEN_NACH_MS = 8_000;
let vorrechnenTimer: ReturnType<typeof setTimeout> | null = null;

/**
 * Vorrechnen (Chris 29.12.2026, Performance): Nach einer eigenen Änderung (Preis gesetzt, Marktwert von Hand …) musste die nächste Seite das
 * Sortiment erst frisch rechnen und wartete so lange. Jetzt beginnt die Rechnung schon kurz nach der Änderung im Hintergrund; die Seite, die
 * danach lädt, bekommt dieselbe Rechnung (kein zweites Mal). Mehrere Änderungen kurz hintereinander lösen eine Rechnung aus. Nur im laufenden
 * Server, nicht in Tests.
 */
function vorrechnenBald(): void {
  if (process.env.NODE_ENV !== "production") return;
  if (vorrechnenTimer) clearTimeout(vorrechnenTimer);
  vorrechnenTimer = setTimeout(() => {
    vorrechnenTimer = null;
    for (const c of globalThis.__lecSortimentCaches?.values() ?? []) void c.get().catch(() => undefined);
  }, VORRECHNEN_NACH_MS);
  vorrechnenTimer.unref?.();
}

/**
 * Ersatz für `revalidatePath` in den Schreib-Routen: markiert den Sortiment-Speicher als veraltet und lässt Next die Seite neu rendern.
 * So sieht der Benutzer seine eigene Änderung sofort, während Hintergrund-Änderungen den alten Stand zeigen dürfen.
 */
export function revalidiere(pfad: string, typ?: "layout" | "page"): void {
  sortimentVeraltet();
  revalidatePath(pfad, typ);
}

/**
 * Artikel-Daten aller Seiten aus demselben Zwischenspeicher wie Sortiment und Heute (Chris 09.12.: „Ladezeiten auf allen LEC-Seiten
 * verbessern“): Dashboard, Finanzen, Anzeigen, Einstellungen und Tests luden bisher bei jedem Aufruf alle Artikel neu. Gleiche Form wie
 * `loadArticleAggregates`; die Objekte sind geteilt, also nicht verändern.
 */
export async function loadArticleAggregatesCached(prisma: PrismaClient, opts: { includeHidden?: boolean } = {}): Promise<ArticleAggregatesResult> {
  const d = await loadSortimentCached(prisma);
  return { aggregates: opts.includeHidden ? d.aggregates : d.aggregates.filter((a) => !a.hidden), allAggregates: d.aggregates, costSettings: d.costSettings, promo: d.promo ?? null };
}
