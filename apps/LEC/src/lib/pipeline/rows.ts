import type { SaleWindowKey } from "../parsing/date";

/**
 * Zeilen, die der Billbee-API-Abruf (`billbee/map.ts`) an die Pipeline uebergibt: Verkaeufe je Artikel und Fenster (`BillbeeRow`,
 * `BillbeeImportResult`) und der Artikelstamm (`BillbeeArtikelRow`). Frueher kamen sie auch aus dem Datei-Import (Seite /import, am 05.12.2026
 * entfernt: die Billbee-API liefert alles alle 10 Minuten bzw. einmal am Tag).
 */

export interface BillbeeRow {
  sku: string | null;
  nameRaw: string;
  nameNormalized: string;
  packQty: number;
  setCode: string | null;
  isCard: boolean;
  qty: number;
  revenue: number;
  ek: number;
  marge: number;
  /**
   * Teil der Verkaeufe dieser Zeile ab Beginn der Regelbesteuerung (Verkaufsdatum, Berliner Tag >= 01.01.2027): Menge, Umsatz und EK.
   * Die Billbee-API liefert Verkaeufe mit Datum (dort immer gesetzt, ggf. mit 0); ohne das Feld folgt die Zeile dem Importdatum.
   */
  regel?: { qty: number; revenue: number; ek: number };
}

export interface BillbeeImportResult {
  window: SaleWindowKey;
  windowFrom: Date;
  windowTo: Date;
  rows: BillbeeRow[];
}

export interface BillbeeArtikelRow {
  nameRaw: string;
  nameNormalized: string;
  packQty: number;
  setCode: string | null;
  isCard: boolean;
  stock: number;
  currentVk: number | null;
  currentEk: number | null;
  statusRaw: string | null;
}
