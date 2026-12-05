import { computeHk, computeMargin, nettoFaktor, type ItemKind, type ShopVolume } from "../pricing/costEngine";
import type { CostSettingsValues } from "../pricing/costSettings";

/**
 * DB II je Stück VOR Anzeigengebühr bei einem Preis (netto nach Umsatzsteuer, ohne Fixkostenanteil) und der Netto-Preis.
 * Gleiche Rechnung wie das Sortiment (`computeHk` + `computeMargin`, Anzeigensatz 0); `settings` trägt die Preiskalkulations-Umsatzsteuer.
 * Null, wenn der Einkaufspreis fehlt.
 */
export function dbBeforeAds(
  input: { ek: number | null; vk: number; packQty: number; shop: ShopVolume | null },
  settings: CostSettingsValues
): { db: number; netPrice: number } | null {
  if (input.ek === null || !(input.ek > 0) || !(input.vk > 0)) return null;
  const kind: ItemKind = input.packQty > 1 ? "pack" : "single";
  const hk = computeHk({ ek: input.ek, kind, packSize: input.packQty, fixedCostPerUnit: 0, vk: input.vk, shop: input.shop }, settings);
  const m = computeMargin(input.vk, hk.total, 0, settings);
  return { db: m.profit, netPrice: input.vk * nettoFaktor(settings) };
}
