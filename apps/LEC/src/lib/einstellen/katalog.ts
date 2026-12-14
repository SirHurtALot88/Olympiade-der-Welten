import { buildCatalogIndex, CM_PRICE_GUIDE_URL, CM_PRODUCTS_URL, type CatalogIndex, type CmPrice, type CmProduct, type RarityMap } from "../market/catalog";
import { buildCodeNames, type CodeName } from "../market/names";
import rarityMapData from "../market/rarityMap.json";
import { YGO_CARDINFO_URL } from "../images/ygoprodeck";
import { baueKartenDetails, type KartenDetails, type YgoKarteVoll } from "./artikelmerkmale";

/**
 * Katalog für „Karten einstellen“: Cardmarket-Preisführer und -Produktliste plus YGOPRODeck (englische und deutsche Namen je Code),
 * dieselben Quellen wie der tägliche Marktwert-Lauf (`market/sync.ts`). Einmal geladen, 6 Stunden im Speicher (der Preisführer
 * erscheint ohnehin nur einmal am Tag), damit nicht jede Abfrage 40 MB lädt.
 */

export interface EinstellKatalog {
  index: CatalogIndex;
  namen: Map<string, CodeName>;
  /** Set-Code (englisch) → Set-Name und Kartendaten für die Artikelmerkmale. */
  details: Map<string, KartenDetails>;
  rarityMap: RarityMap;
  preisStand: string | null;
  geladen: number;
}

const HALTBAR_MS = 6 * 3_600_000;
const KEY = Symbol.for("lec.einstellen.katalog");
type Holder = { [KEY]?: Promise<EinstellKatalog> };

async function json<T>(fetchFn: typeof fetch, url: string): Promise<T> {
  const res = await fetchFn(url);
  if (!res.ok) throw new Error(`Abruf fehlgeschlagen (${res.status}): ${url}`);
  return (await res.json()) as T;
}

async function lade(fetchFn: typeof fetch): Promise<EinstellKatalog> {
  const [guide, products, ygo, ygoDe] = await Promise.all([
    json<{ createdAt?: string; priceGuides: CmPrice[] }>(fetchFn, CM_PRICE_GUIDE_URL),
    json<{ products: CmProduct[] }>(fetchFn, CM_PRODUCTS_URL),
    json<{ data?: (YgoKarteVoll & { id?: number })[] }>(fetchFn, YGO_CARDINFO_URL),
    json<{ data?: { id?: number; name?: string }[] }>(fetchFn, `${YGO_CARDINFO_URL}?language=de`).catch(() => null),
  ]);
  return {
    index: buildCatalogIndex(ygo.data ?? [], products.products, guide.priceGuides),
    namen: buildCodeNames(ygo.data ?? [], ygoDe?.data ?? null),
    details: baueKartenDetails(ygo.data ?? []),
    rarityMap: rarityMapData as RarityMap,
    preisStand: guide.createdAt ?? null,
    geladen: Date.now(),
  };
}

export async function einstellKatalog(fetchFn: typeof fetch = fetch, now = Date.now()): Promise<EinstellKatalog> {
  const g = globalThis as Holder;
  const alt = g[KEY];
  if (alt) {
    const k = await alt.catch(() => null);
    if (k && now - k.geladen < HALTBAR_MS) return k;
  }
  const neu = lade(fetchFn);
  g[KEY] = neu;
  neu.catch(() => {
    if (g[KEY] === neu) delete g[KEY];
  });
  return neu;
}
