import { buildCatalogIndex, CM_PRICE_GUIDE_URL, CM_PRODUCTS_URL, type CatalogIndex, type CmPrice, type CmProduct, type RarityMap } from "../market/catalog";
import { buildCodeNames, type CodeName } from "../market/names";
import rarityMapData from "../market/rarityMap.json";
import { YGO_CARDINFO_URL } from "../images/ygoprodeck";
import { baueKartenDetails, type KartenDetails, type YgoKarteVoll } from "./artikelmerkmale";
import { laufBeginnt, laufEndet } from "../speicher/verlauf";

/**
 * Katalog für „Karten einstellen“: Cardmarket-Preisführer und -Produktliste plus YGOPRODeck (englische und deutsche Namen je Code),
 * dieselben Quellen wie der tägliche Marktwert-Lauf (`market/sync.ts`). Einmal geladen, 6 Stunden im Speicher (der Preisführer
 * erscheint ohnehin nur einmal am Tag), damit nicht jede Abfrage 40 MB lädt.
 *
 * Arbeitsspeicher (Chris 24.12.2026, „LEC frisst so viel Speicher“): der fertige Katalog belegt gut 70 MB, das Laden kurz ein
 * Mehrfaches. Wird 10 Minuten lang nichts eingestellt, gibt der Server ihn frei (vorher blieb er bis zum nächsten Neustart liegen;
 * 28.12.2026 von 30 auf 10 Minuten, gemessen der größte Posten im Speicher); die nächste Abfrage lädt ihn neu (wenige Sekunden, die
 * Ladezeit steht unter GET /api/speicher als „einstell-katalog laden“).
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
export const UNBENUTZT_FREIGEBEN_MS = 10 * 60_000;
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

async function holeBytes(fetchFn: typeof fetch, url: string): Promise<ArrayBuffer> {
  const res = await fetchFn(url);
  if (!res.ok) throw new Error(`Abruf fehlgeschlagen (${res.status}): ${url}`);
  return res.arrayBuffer();
}

/** JSON aus den geladenen Bytes; der Puffer wird danach nicht mehr gebraucht. */
function lies<T>(bytes: ArrayBuffer): T {
  return JSON.parse(new TextDecoder().decode(bytes)) as T;
}

type YgoRoh = Omit<YgoKarteVoll, "card_sets"> & { id?: number; card_sets?: { set_code?: string; set_name?: string; set_rarity?: string }[] };

/** Nur die Felder, die Katalog, Namen und Merkmale lesen (Kartentext, Bilder, Preise von YGOPRODeck fallen weg). */
function schlankeKarte(c: YgoRoh): YgoRoh {
  return {
    id: c.id,
    name: c.name,
    type: c.type,
    attribute: c.attribute,
    race: c.race,
    level: c.level,
    linkval: c.linkval,
    atk: c.atk,
    def: c.def,
    card_sets: c.card_sets?.map((s) => ({ set_code: s.set_code, set_name: s.set_name, set_rarity: s.set_rarity })),
  };
}

/**
 * Speicher beim Laden (Chris 28.12.2026, gemessen: der Katalog hob den Server um gut 300 MB): die vier Dateien werden gleichzeitig geladen,
 * aber nacheinander gelesen, und jede wird sofort auf die gebrauchten Felder verkleinert. So liegen nie alle Rohdaten gleichzeitig als
 * Objekte im Speicher, und der fertige Katalog hält nur schlanke Einträge (Preisführer ohne Foil-Werte, Produkte ohne Kategorie).
 */
async function lade(fetchFn: typeof fetch): Promise<EinstellKatalog> {
  const [guideBytes, productBytes, ygoBytes, ygoDeBytes] = await Promise.all([
    holeBytes(fetchFn, CM_PRICE_GUIDE_URL),
    holeBytes(fetchFn, CM_PRODUCTS_URL),
    holeBytes(fetchFn, YGO_CARDINFO_URL),
    holeBytes(fetchFn, `${YGO_CARDINFO_URL}?language=de`).catch(() => null),
  ]);
  const bytes: (ArrayBuffer | null)[] = [guideBytes, productBytes, ygoBytes, ygoDeBytes];

  const guide = lies<{ createdAt?: string; priceGuides: CmPrice[] }>(bytes[0]!);
  bytes[0] = null;
  const preisStand = guide.createdAt ?? null;
  const preise: CmPrice[] = guide.priceGuides.map((p) => ({ idProduct: p.idProduct, avg: p.avg, low: p.low, trend: p.trend, avg1: p.avg1, avg7: p.avg7, avg30: p.avg30 }));
  guide.priceGuides = [];

  const produkteRoh = lies<{ products: CmProduct[] }>(bytes[1]!).products;
  bytes[1] = null;
  const produkte: CmProduct[] = produkteRoh.map((p) => ({ idProduct: p.idProduct, name: p.name, idExpansion: p.idExpansion, dateAdded: p.dateAdded }));
  produkteRoh.length = 0;

  const ygoRoh = lies<{ data?: YgoRoh[] }>(bytes[2]!).data ?? [];
  bytes[2] = null;
  const ygo = ygoRoh.map(schlankeKarte);
  ygoRoh.length = 0;

  let ygoDe: { id?: number; name?: string }[] | null = null;
  if (bytes[3]) {
    try {
      ygoDe = (lies<{ data?: { id?: number; name?: string }[] }>(bytes[3]).data ?? []).map((c) => ({ id: c.id, name: c.name }));
    } catch {
      ygoDe = null;
    }
    bytes[3] = null;
  }

  return {
    index: buildCatalogIndex(ygo, produkte, preise),
    namen: buildCodeNames(ygo, ygoDe),
    details: baueKartenDetails(ygo),
    rarityMap: rarityMapData as RarityMap,
    preisStand,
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
  laufBeginnt("einstell-katalog laden");
  const neu = lade(fetchFn).finally(() => laufEndet("einstell-katalog laden"));
  g[KEY] = neu;
  neu.catch(() => {
    if (g[KEY] === neu) delete g[KEY];
  });
  return neu;
}
