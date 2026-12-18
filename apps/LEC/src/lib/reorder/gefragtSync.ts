/**
 * Nächtlicher Abruf für „Gefragt und fehlt“: YGOPRODeck (Aufrufe, Sets, englisch; zweiter Abruf mit language=de für die deutschen Namen)
 * und die öffentlichen Cardmarket-Dateien (Preisliste mit Trend, Produktliste) -> Tabelle `GefragtKarte`.
 *
 * YGOPRODeck-Regeln (api-guide, 13.12.2026): Daten lokal speichern und nicht je Seitenaufruf abrufen, höchstens 20 Anfragen je Sekunde.
 * Hier: zwei Abrufe je Lauf (en mit misc=yes, de), höchstens einmal pro Nacht plus der Knopf „jetzt aktualisieren“ (frühestens eine Stunde
 * nach dem letzten Lauf). Von Cardmarket kommen nur die öffentlichen S3-Dateien, nie die Webseite.
 */
import type { PrismaClient } from "@prisma/client";
import { laufEintragen, fehlerText } from "../protokoll/lauf";
import { YGO_CARDINFO_URL } from "../images/ygoprodeck";
import { CM_PRICE_GUIDE_URL, CM_PRODUCTS_URL, buildCatalogIndex, type CmPrice, type CmProduct, type RarityMap } from "../market/catalog";
import rarityMapData from "../market/rarityMap.json";
import { rememberRun } from "../syncMemory";
import { baueGefragtKarten, type BauBericht, type YgoKarteRoh } from "./gefragtBauen";

const RARITY_MAP = rarityMapData as RarityMap;
const MEMORY_KEY = "gefragt";
/** Knopf und Start-Check lassen frühestens nach so vielen Stunden einen neuen Abruf zu (YGOPRODeck: nicht öfter als nötig). */
export const GEFRAGT_MIN_ABSTAND_STUNDEN = 1;

async function getJson<T>(url: string, fetchFn: typeof fetch): Promise<T> {
  const res = await fetchFn(url, { headers: { "user-agent": "LEC-Einkauf-Radar" } });
  if (!res.ok) throw new Error(`${new URL(url).host} antwortet mit HTTP ${res.status}`);
  return (await res.json()) as T;
}

export interface GefragtSyncReport extends BauBericht {
  priceGuideDate: string | null;
  startedAt: string;
  finishedAt: string;
}

/** Holt alles, baut die Karten und ersetzt die Tabelle in einer Transaktion (bei einem Fehler bleibt der alte Stand). */
export async function syncGefragt(prisma: PrismaClient, fetchFn: typeof fetch = fetch): Promise<GefragtSyncReport> {
  const startedAt = new Date().toISOString();
  const [guide, products, ygo, ygoDe] = await Promise.all([
    getJson<{ createdAt?: string; priceGuides: CmPrice[] }>(CM_PRICE_GUIDE_URL, fetchFn),
    getJson<{ products: CmProduct[] }>(CM_PRODUCTS_URL, fetchFn),
    getJson<{ data?: YgoKarteRoh[] }>(`${YGO_CARDINFO_URL}?misc=yes`, fetchFn),
    // Deutsche Namen: Fällt der Abruf aus, laufen die Karten mit englischem Namen weiter.
    getJson<{ data?: { id?: number; name?: string }[] }>(`${YGO_CARDINFO_URL}?language=de`, fetchFn).catch(() => null),
  ]);
  const deNamen = new Map<number, string>();
  for (const c of ygoDe?.data ?? []) if (c.id !== undefined && c.name) deNamen.set(c.id, c.name);
  const index = buildCatalogIndex(ygo.data ?? [], products.products, guide.priceGuides);
  const { karten, bericht } = baueGefragtKarten(ygo.data ?? [], deNamen, index, RARITY_MAP);
  if (karten.length === 0) throw new Error("YGOPRODeck lieferte keine Karten");

  const jetzt = new Date();
  const daten = karten.map((k) => ({
    ygoId: k.ygoId,
    nameEn: k.nameEn,
    nameDe: k.nameDe,
    views: k.views,
    viewsWeek: k.viewsWeek,
    codes: JSON.stringify(k.codes),
    drucke: JSON.stringify(k.drucke),
    updatedAt: jetzt,
  }));
  const chunk = 500;
  await prisma.$transaction(
    async (tx) => {
      await tx.gefragtKarte.deleteMany();
      for (let i = 0; i < daten.length; i += chunk) await tx.gefragtKarte.createMany({ data: daten.slice(i, i + chunk) });
    },
    { timeout: 120_000, maxWait: 30_000 }
  );
  return { ...bericht, priceGuideDate: guide.createdAt ?? null, startedAt, finishedAt: new Date().toISOString() };
}

export interface GefragtSyncState {
  running: boolean;
  lastReport: GefragtSyncReport | null;
  lastError: string | null;
}

declare global {
  // eslint-disable-next-line no-var
  var __lecGefragtSync: GefragtSyncState | undefined;
}

function state(): GefragtSyncState {
  globalThis.__lecGefragtSync ??= { running: false, lastReport: null, lastError: null };
  return globalThis.__lecGefragtSync;
}

export function getGefragtSyncState(): GefragtSyncState {
  return { ...state() };
}

/** Stand des Abrufs: jüngste Zeile der Tabelle (überlebt Neustarts). */
export async function gefragtStand(prisma: PrismaClient): Promise<Date | null> {
  const z = await prisma.gefragtKarte.findFirst({ select: { updatedAt: true }, orderBy: { updatedAt: "desc" } });
  return z?.updatedAt ?? null;
}

/** Im Hintergrund starten; false, wenn schon einer läuft. `mitAbstand`: nur, wenn der letzte Stand älter als der Mindestabstand ist. */
export async function startGefragtSync(prisma: PrismaClient, opts: { mitAbstand?: boolean } = {}): Promise<boolean> {
  const s = state();
  if (s.running) return false;
  if (opts.mitAbstand) {
    const stand = await gefragtStand(prisma).catch(() => null);
    if (stand && Date.now() - stand.getTime() < GEFRAGT_MIN_ABSTAND_STUNDEN * 3_600_000) return false;
  }
  s.running = true;
  s.lastError = null;
  const start = new Date();
  syncGefragt(prisma)
    .then(async (r) => {
      s.lastReport = r;
      await rememberRun(prisma, MEMORY_KEY, { finishedAt: r.finishedAt, error: null, detail: `${r.karten} Karten, ${r.mitDruckInSpanne} mit Druck von 1 bis 10 €` });
      await laufEintragen(prisma, "gefragt", { startedAt: start, dauerMs: Date.now() - start.getTime(), ok: true, ergebnis: `${r.karten} Karten, ${r.mitDruckInSpanne} mit Druck von 1 bis 10 €` });
    })
    .catch(async (e: unknown) => {
      s.lastError = e instanceof Error ? e.message : String(e);
      console.error("[gefragt] Abruf fehlgeschlagen:", s.lastError);
      await rememberRun(prisma, MEMORY_KEY, { finishedAt: new Date().toISOString(), error: s.lastError, detail: null });
      await laufEintragen(prisma, "gefragt", { startedAt: start, dauerMs: Date.now() - start.getTime(), ok: false, fehler: fehlerText(s.lastError) });
    })
    .finally(() => {
      s.running = false;
    });
  return true;
}
