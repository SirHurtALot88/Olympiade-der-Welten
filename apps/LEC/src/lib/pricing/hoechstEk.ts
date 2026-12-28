/**
 * „Höchstens zahlen“ (Chris 28.12.2026, Gesamtkonzept): der höchste Einkaufspreis je Karte, bei dem nach dem Verkauf netto noch etwas übrig bleibt,
 * getrennt nach Steuertopf und gerechnet mit dem Preis, den der Markt beim Verkauf hergibt. Reine Rechnung, ohne Datenbank; alle Posten kommen aus
 * dem Kostenkern (`costEngine`), es gibt keine zweite Gebührenrechnung.
 *
 * - Verkaufspreis: untere realistische Verkaufszone (1,25-faches des Marktwerts bei Karten ab 40 €, bei Karten zwischen 5 und 40 € entsprechend dem
 *   Marktdeckel darunter), mindestens 4,99 €; Karten unter 5 € gehen zum Preis-Boden. Bewusst vorsichtig: die Obergrenze des Marktdeckels ist selten zu haben.
 * - Inland: kein Käuferversand im Umsatz (Chris 27.12.: Versand ist für deutsche Käufer frei, nur das Ausland zahlt). Der Verkaufspreis ist der ganze Umsatz.
 * - Topf 19 %: Einkauf mit USt-Rechnung (Display, Großhändler): die Vorsteuer wird abgezogen. Höchstpreis brutto = netto × 1,19.
 * - Topf § 25a: Einkauf von privat, keine Vorsteuer; die USt fällt nur auf die Marge (VK − EK) an.
 * - „Netto übrig“ heißt nach EK, Einkaufs-Porto, Versand, Verpackung, Einschreiben, eBay-Gebühren, Anzeigen und USt, vor den Fixkosten
 *   (wie die Verlustgrenze im Sortiment). Zusätzlich der Höchstpreis für die Mindestmarge von 25 % (`DB_MARGIN_MIN`).
 * - Beim bloßen „netto übrig“ sind beide Töpfe gleich (die Umsatzsteuer ist neutral); bei der Mindestmarge liegt § 25a etwas anders, weil dort der Nettoumsatz vom EK abhängt.
 */
import type { CostSettingsValues } from "./costSettings";
import {
  computeHk,
  DB_MARGIN_MIN,
  linearFeeModel,
  marketCapFactor,
  nettoFaktor,
  PRICE_FLOOR,
  SELL_ZONE_LOW,
  type ItemKind,
  type ShopVolume,
} from "./costEngine";
import { REGEL_UST, ustAnteil } from "../tax/regime";

export interface HoechstEkEingabe {
  /** Marktwert der Verkaufseinheit (bei Pack: des Packs). */
  markt: number;
  kind: ItemKind;
  packSize?: number;
  shop: ShopVolume | null;
  /** Effektiver Anzeigensatz; ohne Angabe der globale Satz. */
  adRate?: number;
}

export interface HoechstEk {
  /** Verkaufspreis, mit dem gerechnet wurde. */
  vk: number;
  /** Höchster Einkaufspreis brutto bei Einkauf mit USt-Rechnung (Topf 19 %); null = auch bei EK 0 bleibt nichts übrig. */
  topf19: number | null;
  /** Höchster Einkaufspreis bei Einkauf von privat (Topf § 25a). */
  topf25a: number | null;
  /** Dasselbe für 25 % Marge vor Fixkosten. */
  marge19: number | null;
  marge25a: number | null;
}

/** Preis, den der Markt beim Verkauf hergibt (vorsichtig, siehe Kopf). */
export function verkaufspreisAmMarkt(markt: number): number {
  const faktor = marketCapFactor(markt);
  if (faktor === null) return Math.max(PRICE_FLOOR, markt);
  return Math.max(PRICE_FLOOR, SELL_ZONE_LOW * Math.max(PRICE_FLOOR, faktor * markt));
}

const r2 = (n: number) => Math.round(n * 100) / 100;
const oderNull = (n: number) => (n > 0 ? r2(n) : null);

export function hoechstEk(e: HoechstEkEingabe, basis: CostSettingsValues): HoechstEk | null {
  if (!(e.markt > 0)) return null;
  const u = basis.umsatzsteuer ?? REGEL_UST;
  // Beide Töpfe laufen mit Regelbesteuerung; der Anteil „Einkauf mit Rechnung“ wird je Topf selbst behandelt (19 %: alles, § 25a: nichts).
  const s: CostSettingsValues = { ...basis, umsatzsteuer: { satz: u.satz, ekMitRechnung: 1 } };
  const vk = verkaufspreisAmMarkt(e.markt);
  const ad = e.adRate ?? s.adFeeRate;
  const { feeFixed, feeRate } = linearFeeModel(s, ad);
  const sonst = computeHk({ ek: 0, kind: e.kind, packSize: e.packSize, fixedCostPerUnit: 0, vk, shop: e.shop }, s).total;
  const ustA = ustAnteil(s.umsatzsteuer!);
  const nf = nettoFaktor(s);
  const gebuehrNetto = feeFixed + vk * (feeRate - ustA);

  // Topf 19 %: Gewinn = VK·(1 − feeRate) − feeFixed − sonst − EK netto; Marge m bezieht sich auf den Nettoumsatz VK/(1+Satz).
  const netto19 = (m: number) => vk * (1 - feeRate - m * nf) - feeFixed - sonst;
  // Topf § 25a: Gewinn = VK − Gebühren netto − sonst − EK − ustA·(VK − EK) (USt nur auf die Marge); Nettoumsatz = VK − ustA·(VK − EK).
  // Gewinn ≥ m · Nettoumsatz nach EK aufgelöst. Bei m = 0 kommt dasselbe heraus wie im Topf 19 % (die Umsatzsteuer ist neutral: hier USt nur auf
  // die Marge, dort Vorsteuer auf den Einkauf); der Unterschied zeigt sich erst bei der Marge, weil der Nettoumsatz verschieden ist.
  const hoechst25a = (m: number) => (vk * (1 - ustA) * (1 - m) - gebuehrNetto - sonst) / (1 - ustA + m * ustA);
  return {
    vk: r2(vk),
    topf19: oderNull(netto19(0) * (1 + s.umsatzsteuer!.satz)),
    topf25a: oderNull(hoechst25a(0)),
    marge19: oderNull(netto19(DB_MARGIN_MIN) * (1 + s.umsatzsteuer!.satz)),
    marge25a: oderNull(hoechst25a(DB_MARGIN_MIN)),
  };
}
