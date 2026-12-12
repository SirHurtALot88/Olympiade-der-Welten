import { istLadenhueter } from "./ladenhueter";
import { REORDER_RULES } from "./reorder";

/**
 * "Lohnt sich Nachbestellen?" in einem Satz mit Grund (Chris, 28.11.), fuer die Handy-Ansicht des Artikels.
 * Reine Auswertung der schon berechneten Zeile, keine zweite Rechnung: dieselben Regeln wie "Nachbestellen faellig" (reorder.ts).
 */
export interface VerdictInput {
  active: boolean;
  ekMissing: boolean;
  stock: number;
  /** Verkaeufe in 90 und 365 Tagen (Stueck). */
  units90: number;
  units365: number;
  /** Bestand reicht ca. so viele Monate, null ohne Tempo oder Bestand. */
  coverMonths: number | null;
  /** Gewinn je Stueck und Marge bei heutigem Preis, null wenn nicht berechenbar. */
  profitPerUnit: number | null;
  marginPct: number | null;
  reorderDue: boolean;
  /** "Gerade nachbestellt" seit (ISO). */
  reorderedAt: string | null;
  reorderedQty: number | null;
  /** Mindestens so viele Tage bei eBay eingestellt (Schaetzung), null = unbekannt. */
  listedDays?: number | null;
  /** Tage seit dem letzten Verkauf (null = nie verkauft). Fehlt die Angabe, gilt: Verkauf im Jahr = heute, sonst unbekannt (nie/vor ueber einem Jahr). */
  daysSinceSale?: number | null;
  /** Laut Kampagnenbericht bei eBay aktiv (true), beendet (false) oder unbekannt (null/fehlt). */
  ebayActive?: boolean | null;
}

export type VerdictAnswer = "ja" | "nein" | "abwarten" | "unklar" | "beendet";

export interface Verdict {
  answer: VerdictAnswer;
  reason: string;
}

const de1 = (v: number) => v.toLocaleString("de-DE", { maximumFractionDigits: 1 });
const eur = (v: number) => `${v.toFixed(2).replace(".", ",")} €`;
const pct = (v: number) => `${Math.round(v * 100)} %`;
const DAY_FMT = new Intl.DateTimeFormat("de-DE", { day: "2-digit", month: "2-digit", timeZone: "Europe/Berlin" });
const day = (iso: string) => DAY_FMT.format(new Date(iso));

export function reorderVerdict(i: VerdictInput): Verdict {
  if (!i.active) return { answer: "nein", reason: "Der Artikel ist ausgelaufen, er steht nicht mehr im Billbee-Stamm." };
  // Bei eBay beendet und ausverkauft (Review 02.12., T2): oft ein Renner, den eBay bei Bestand 0 beendet hat. Eigene Frage statt des normalen Urteils.
  if (i.ebayActive === false && i.stock <= 0 && !i.reorderedAt) {
    return { answer: "beendet", reason: "Bei eBay beendet (ausverkauft): nachbestellen und neu einstellen?" };
  }
  if (i.reorderedAt) {
    return { answer: "abwarten", reason: `Schon nachbestellt am ${day(i.reorderedAt)}${i.reorderedQty ? ` (${i.reorderedQty} Stück)` : ""}. Der Hinweis kommt wieder, wenn die Ware da ist und wieder knapp wird.` };
  }
  // Ladenhueter nach der EINEN Definition (ladenhueter.ts): nie verkauft und seit 365 Tagen gelistet, oder letzter Verkauf vor ueber 365 Tagen. Gilt auch ohne EK.
  const daysSinceSale = i.daysSinceSale !== undefined ? i.daysSinceSale : i.units365 > 0 ? 0 : null;
  if (istLadenhueter({ daysSinceSale, listedDays: i.listedDays ?? null })) {
    const was = daysSinceSale === null ? `seit ${Math.round((i.listedDays ?? 365) / 30)} Monaten eingestellt und nie verkauft` : `der letzte Verkauf ist ${Math.round(daysSinceSale / 30)} Monate her`;
    return { answer: "nein", reason: `Ladenhüter: ${was}. Nicht nachbestellen.` };
  }
  if (i.ekMissing) return { answer: "unklar", reason: "Der Einkaufspreis fehlt, darum lässt sich die Marge nicht rechnen. Erst EK in Billbee eintragen." };
  if (i.units365 <= 0) return { answer: "nein", reason: "In den letzten 365 Tagen nicht verkauft." };
  if (i.profitPerUnit !== null && i.profitPerUnit <= 0) {
    return { answer: "nein", reason: `Bei heutigem Preis bleibt nichts übrig (${eur(i.profitPerUnit)} je Stück nach Gebühr, Porto und Einkauf).` };
  }
  const sales = `${i.units90} ${i.units90 === 1 ? "Stück" : "Stück"} in 90 Tagen, ${i.units365} im Jahr`;
  const gain = i.profitPerUnit !== null && i.marginPct !== null ? ` Gewinn ${eur(i.profitPerUnit)} je Stück, Marge ${pct(i.marginPct)}.` : "";
  const worth = i.units365 >= REORDER_RULES.minUnitsPerYear || (i.units365 >= 1 && (i.profitPerUnit ?? 0) >= REORDER_RULES.minUnitProfitSingleSale);
  if (!worth) {
    return { answer: "nein", reason: `Nur ${i.units365} Verkauf im Jahr mit ${i.profitPerUnit !== null ? eur(i.profitPerUnit) : "unbekanntem"} Gewinn je Stück: zu wenig, um Geld zu binden.` };
  }
  const cover = i.stock <= 0 ? "Bestand 0, ausverkauft." : i.coverMonths !== null ? `Bestand ${i.stock}, reicht ca. ${de1(i.coverMonths)} Monate.` : `Bestand ${i.stock}.`;
  if (i.reorderDue || i.stock <= 0) return { answer: "ja", reason: `${sales}. ${cover}${gain}` };
  if (i.coverMonths !== null && i.coverMonths > REORDER_RULES.orderCoverMonths) return { answer: "abwarten", reason: `${cover} Es eilt nicht. ${sales}.${gain}` };
  return { answer: "abwarten", reason: `${cover} ${sales}.${gain}` };
}
