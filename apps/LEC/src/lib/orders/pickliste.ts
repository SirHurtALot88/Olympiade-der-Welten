import { sortiereNachOrdner, type OrdnerSortierbar } from "./ordnerSort";
import { dayKey } from "./days";
import type { OrderView } from "./view";

/** Herkunft einer Menge in der Pickliste: welche Bestellung wie viele Stück braucht. */
export interface PickHerkunft {
  orderId: string;
  ref: string;
  placedAt: string;
  qty: number;
}

export interface PickZeile extends OrdnerSortierbar {
  articleId: string | null;
  qty: number;
  hasImage: boolean;
  imageVersion: string;
  von: PickHerkunft[];
}

const TAG = /^\d{4}-\d{2}-\d{2}$/;
/** Gültiger Tagesschlüssel YYYY-MM-DD oder null. */
export function parseTag(raw: string | string[] | undefined): string | null {
  const s = Array.isArray(raw) ? raw[0] : raw;
  if (!s || !TAG.test(s) || Number.isNaN(Date.parse(`${s}T12:00:00Z`))) return null;
  return s;
}

/** Bestellungen eines Zeitraums (Berliner Tage, beide Enden inklusive). */
export function imZeitraum(orders: OrderView[], von: string, bis: string): OrderView[] {
  return orders.filter((o) => {
    const k = dayKey(o.placedAt);
    return k >= von && k <= bis;
  });
}

/**
 * Gemeinsame Pickliste mehrerer Bestellungen: gleiche Karten (gleicher Artikel, sonst gleicher Titel) werden zusammengezählt,
 * die Reihenfolge ist dieselbe wie auf der Bestellseite (`sortiereNachOrdner`, keine zweite Logik). Je Zeile bleibt erkennbar, zu welcher Bestellung die Stücke gehören.
 */
export function bauePickliste(orders: OrderView[]): PickZeile[] {
  const map = new Map<string, PickZeile>();
  // Älteste Bestellung zuerst, damit die Herkunft je Zeile in Zeitfolge steht.
  const sortiert = [...orders].sort((a, b) => (a.placedAt < b.placedAt ? -1 : a.placedAt > b.placedAt ? 1 : 0));
  for (const o of sortiert) {
    for (const i of o.items) {
      const key = `${i.articleId ?? `t:${i.title}`}|${i.pack ? "p" : "k"}`;
      let z = map.get(key);
      if (!z) {
        z = { articleId: i.articleId, title: i.title, ordner: i.ordner, rarity: i.rarity, kartenart: i.kartenart, pack: i.pack, qty: 0, hasImage: i.hasImage, imageVersion: i.imageVersion, von: [] };
        map.set(key, z);
      }
      z.qty += i.qty;
      const v = z.von.find((x) => x.orderId === o.id);
      if (v) v.qty += i.qty;
      else z.von.push({ orderId: o.id, ref: o.ref, placedAt: o.placedAt, qty: i.qty });
    }
  }
  return sortiereNachOrdner([...map.values()]);
}
