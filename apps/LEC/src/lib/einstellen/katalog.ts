import { buildCatalogIndex, CM_PRICE_GUIDE_URL, CM_PRODUCTS_URL, type CatalogIndex, type CmPrice, type CmProduct, type RarityMap } from "../market/catalog";
import { buildCodeNames, type CodeName } from "../market/names";
import rarityMapData from "../market/rarityMap.json";
import { YGO_CARDINFO_URL } from "../images/ygoprodeck";
import { baueKartenDetails, type KartenDetails, type YgoKarteVoll } from "./artikelmerkmale";

/**
 * Katalog für „Karten einstellen“: Cardmarket-Preisführer und -Produktliste plus YGOPRODeck (englische und deutsche Namen je Code),
 * dieselben Quellen wie der tägliche Marktwert-Lauf (`market/sync.ts`). Einmal geladen, 6 Stunden im Speicher (der Preisführer
 * erscheint ohnehin nur einmal am Tag), damit nicht jede Abfrage 40 MB lädt.
 *
 * Arbeitsspeicher (Chris 24.12.2026, „LEC frisst so viel Speicher“): der fertige Katalog belegt gut 70 MB, das Laden kurz ein
 * Mehrfaches. Wird 30 Minuten lang nichts eingestellt, gibt der Server ihn frei (vorher blieb er bis zum nächsten Neustart liegen);
 * die nächste Abfrage lädt ihn neu (einige Sekunden).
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
/** So lange ohne Abfrage bleibt der Katalog im Speicher. */
export const UNBENUTZT_FREIGEBEN_MS = 30 * 60_000;
const KEY = Symbol.for("lec.einstellen.katalog");
const TIMER = Symbol.for("lec.einstellen.katalog.freigabe");
type Holder = { [KEY]?: Promise<EinstellKatalog>; [TIMER]?: ReturnType<typeof setTimeout> };

/** Startet die Frist bis zur Freigabe neu (bei jeder Abfrage). Der Zeitgeber hält den Prozess nicht am Leben. */
function freigabeNeuStellen(g: Holder, ms: number): void {
  if (g[TIMER]) clearTimeout(g[TIMER]);
  const t = setTimeout(() => {
    delete g[KEY];
    delete g[TIMER];
  }, ms);
  t.unref?.();
  g[TIMER] = t;
}

/** Gibt den Katalog sofort frei (Tests). */
export function katalogFreigeben(): void {
  const g = globalThis as Holder;
  if (g[TIMER]) clearTimeout(g[TIMER]);
  delete g[KEY];
  delete g[TIMER];
}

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

export async function einstellKatalog(fetchFn: typeof fetch = fetch, now = Date.now(), freigabeMs = UNBENUTZT_FREIGEBEN_MS): Promise<EinstellKatalog> {
  const g = globalThis as Holder;
  freigabeNeuStellen(g, freigabeMs);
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
