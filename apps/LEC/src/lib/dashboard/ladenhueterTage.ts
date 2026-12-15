/**
 * Ladenhüter nach Tagen (Chris, 15.12.2026): Artikel mit Bestand, die seit mehr als X Tagen nicht verkauft wurden.
 * "Seit" zählt ab dem letzten Verkauf; bei nie verkauften Artikeln ab dem Einstelldatum (wie die Verkaufsquote: exakt aus dem
 * Kampagnenbericht, sonst aus der eBay-Artikelnummer geschätzt). Mindest-VK = Preis unter 5 € (Einstieg am Boden, 4,99 €):
 * die echten Ladenhüter (Aktion, 3er-Sets); teurere sind Kandidaten für eine Preissenkung. Nur Anzeige: nichts wird gelöscht,
 * ausgeblendete und ausgelistete Artikel bleiben in der Liste und sind gekennzeichnet.
 */
import { datumAusKurve, TAG_MS, type KurvenPunkt, type QuoteArtikel } from "./verkaufsquote";

export const LADENHUETER_TAGE = [180, 365, 500, 730] as const;
/** Preise unter dieser Grenze gelten als Mindest-VK (4,99 €). */
export const MINDEST_VK_GRENZE = 5;

export interface LadenhueterEingabe extends QuoteArtikel {
  name: string;
  stock: number;
  hidden: boolean;
  ausgelistet: boolean;
  /** Ordner nach Chris' Ordnerstruktur (kartenart.ts), null = noch unbekannt. */
  ordner: string | null;
  /** Seltenheit (aus dem Titel) und Kartenart mit Ordnerfarbe, für Sortierung und Export. */
  seltenheit: string | null;
  kartenart: string | null;
  /** Von Chris zum Auslisten markiert (Drawer-Knopf). */
  markiert: boolean;
  /** Bei eBay beendet (Shopseite meldet den Artikel nicht mehr als gelistet). */
  beendet: boolean;
  /** Stück je Verkaufseinheit: ab 2 ein Mehrfachpack (3er-Pack), eigene Kategorie. */
  packQty: number;
  /** Aktuelle eBay-Artikelnummer (zum Beenden bei eBay), null = unbekannt. */
  ebayItemId: string | null;
}

export type LadenhueterGruppe = "mindest" | "teurer" | "ohnePreis";

export interface LadenhueterZeile {
  id: string;
  name: string;
  stock: number;
  preis: number | null;
  /** Tage seit dem letzten Verkauf bzw. seit dem Einstellen. */
  tage: number;
  bezug: "verkauf" | "einstellen" | "einstellenGeschaetzt";
  gruppe: LadenhueterGruppe;
  hidden: boolean;
  ausgelistet: boolean;
  ordner: string | null;
  seltenheit: string | null;
  kartenart: string | null;
  markiert: boolean;
  beendet: boolean;
  packQty: number;
  ebayItemId: string | null;
}

export interface LadenhueterErgebnis {
  zeilen: LadenhueterZeile[];
  /** Artikel mit Bestand, nie verkauft und ohne bekanntes Einstelldatum: fehlen in der Rechnung. */
  ohneDatum: number;
  mitBestand: number;
}

const ITEM_RE = /^\d{9,14}$/;

export function berechneLadenhueter(artikel: LadenhueterEingabe[], kurve: KurvenPunkt[], now: Date): LadenhueterErgebnis {
  const zeilen: LadenhueterZeile[] = [];
  let ohneDatum = 0;
  let mitBestand = 0;
  for (const a of artikel) {
    if (a.stock <= 0) continue;
    mitBestand++;
    let ms: number | null = null;
    let bezug: LadenhueterZeile["bezug"] = "verkauf";
    if (a.verkaeufe.length) ms = Math.max(...a.verkaeufe.map((d) => d.getTime()));
    else {
      const ids = a.itemIds.filter((x) => ITEM_RE.test(x)).map(Number);
      const geschaetzt = ids.length ? datumAusKurve(kurve, Math.min(...ids)) : null;
      const exakt = a.startExakt ? a.startExakt.getTime() : null;
      if (exakt !== null && (geschaetzt === null || exakt <= geschaetzt)) {
        ms = exakt;
        bezug = "einstellen";
      } else if (geschaetzt !== null) {
        ms = geschaetzt;
        bezug = "einstellenGeschaetzt";
      }
    }
    if (ms === null) {
      ohneDatum++;
      continue;
    }
    zeilen.push({
      id: a.id,
      name: a.name,
      stock: a.stock,
      preis: a.preis,
      tage: Math.max(0, Math.floor((now.getTime() - ms) / TAG_MS)),
      bezug,
      gruppe: a.preis === null ? "ohnePreis" : a.preis < MINDEST_VK_GRENZE ? "mindest" : "teurer",
      hidden: a.hidden,
      ausgelistet: a.ausgelistet,
      ordner: a.ordner,
      seltenheit: a.seltenheit,
      kartenart: a.kartenart,
      markiert: a.markiert,
      beendet: a.beendet,
      packQty: a.packQty,
      ebayItemId: a.ebayItemId,
    });
  }
  return { zeilen, ohneDatum, mitBestand };
}

export function zaehle(zeilen: LadenhueterZeile[], tage: number): Record<LadenhueterGruppe | "alle" | "markiert", number> {
  const r = { alle: 0, mindest: 0, teurer: 0, ohnePreis: 0, markiert: 0 };
  for (const z of zeilen) {
    if (z.tage <= tage || z.beendet) continue; // gezählt werden nur aktive Artikel
    r.alle++;
    r[z.gruppe]++;
    if (z.markiert) r.markiert++;
  }
  return r;
}

const SELTENHEIT_REIHE = ["common", "normal", "rare", "super", "ultra", "secret", "platinum", "ultimate", "collector", "starlight", "ghost", "grand master"];

/** Rang der Seltenheit für die Sortierung: gewöhnlich zuerst, Starlight und Ghost zuletzt; Unbekanntes ans Ende. */
export function seltenheitRang(s: string | null): number {
  if (!s) return 99;
  const t = s.toLowerCase();
  let best = -1;
  SELTENHEIT_REIHE.forEach((k, i) => {
    if (t.includes(k) && i > best) best = i;
  });
  return best < 0 ? 98 : best;
}

/** Ordner (Nummer im Namen) → Seltenheit (Rang) → Kartenart → Name. Unbekannter Ordner zuletzt. */
export function sortiereFuerOrdner(zeilen: LadenhueterZeile[]): LadenhueterZeile[] {
  return [...zeilen].sort(
    (a, b) =>
      Number(a.packQty > 1) - Number(b.packQty > 1) ||
      (a.ordner ?? "~").localeCompare(b.ordner ?? "~", "de") ||
      seltenheitRang(a.seltenheit) - seltenheitRang(b.seltenheit) ||
      (a.kartenart ?? "~").localeCompare(b.kartenart ?? "~", "de") ||
      a.name.localeCompare(b.name, "de"),
  );
}

/**
 * Auswahl für Liste und Druck. Normal nur aktive Artikel (bei eBay beendete zählen nicht mehr). Mit Filter "zum Auslisten markiert"
 * kommen auch bei eBay schon beendete dazu, solange Bestand da ist: Ramonas Liste, damit sie aus den Ordnern geholt werden.
 */
export function waehleAus(zeilen: LadenhueterZeile[], tage: number, gruppe: string, nurMarkiert: boolean): LadenhueterZeile[] {
  return zeilen.filter((r) => r.tage > tage && (gruppe === "alle" || r.gruppe === gruppe) && (nurMarkiert ? r.markiert : !r.beendet));
}

/** Abschnitt in Liste und Druck: 3er-Packs eigene Kategorie, aber im selben Ordner-Schema wie die Einzelkarten (Chris, 15.12.2026). */
export function abschnittVon(r: Pick<LadenhueterZeile, "ordner" | "packQty">): string {
  const o = r.ordner ?? "Ordner unbekannt";
  return r.packQty > 1 ? `3er-Packs · ${o}` : o;
}
