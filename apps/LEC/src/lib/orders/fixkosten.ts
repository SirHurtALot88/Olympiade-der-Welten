import type { CostSettingsValues } from "../pricing/costSettings";
import { withUmsatzsteuer } from "../pricing/costSettings";
import { totalFixedYearly } from "../pricing/costEngine";
import { umsatzsteuerAm } from "../tax/regime";

/**
 * Fixkosten eines Berliner Tages (JJJJ-MM-TT): Jahresfixkosten ÷ 365. Ab 01.01.2027 (Regelbesteuerung) sind Shop-Abo, Billbee, Lexoffice und
 * Verpackungslizenz netto (Vorsteuer wird erstattet), dieselbe Rechnung wie im Sortiment (`totalFixedYearly`). Davor brutto (Kleinunternehmer).
 */
export function fixedCostForDay(key: string, settings: CostSettingsValues): number {
  const u = umsatzsteuerAm(new Date(`${key}T12:00:00Z`));
  return totalFixedYearly(withUmsatzsteuer(settings, u)) / 365;
}

/** Fixkosten der Tage von `from` bis `to` einschließlich (JJJJ-MM-TT). */
export function fixedCostForRange(from: string, to: string, settings: CostSettingsValues): number {
  let sum = 0;
  for (let t = Date.parse(`${from}T12:00:00Z`); t <= Date.parse(`${to}T12:00:00Z`); t += 86_400_000) {
    sum += fixedCostForDay(new Date(t).toISOString().slice(0, 10), settings);
  }
  return sum;
}
