import { rarityFromTitle } from "../market/rarity";
import { cardmarketDirektPfad } from "../market/cardmarketDirekt";
import { cardmarketDirektLink, cardmarketLink, cleanTitle } from "../dashboard/board";
import type { SortimentRow } from "../dashboard/viewModel";

/**
 * Cardmarket-Link zum Nachkaufen: Direktlink auf die Seltenheit (wo bekannt), sonst die Suche, jeweils mit der Pack-Menge des Artikels.
 * EINE Funktion für Einkauf und Bestellseiten; null bei Sammlungen und Titeln mit mehreren Codes.
 */
export function cardmarketKaufLink(row: Pick<SortimentRow, "setCode" | "nameRaw" | "codeName" | "cmPfad">): string | null {
  const pack = cleanTitle(row.nameRaw).pack;
  const pfad = cardmarketDirektPfad(row.setCode, rarityFromTitle(row.nameRaw)) ?? row.cmPfad ?? null;
  return pfad ? cardmarketDirektLink(row, pfad, pack) : cardmarketLink(row, pack);
}
