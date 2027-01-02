/**
 * Automatischer Eintrag von Umsatz und Verkaufskosten (Chris 02.01.2027: „jeden Morgen den Stand des Vortags“).
 * Quelle ist die eBay-Finances-Abfrage (nur lesen). Das ist eine Näherung an „Prüfen Sie Ihren Umsatz“ (Dezember 2026 gemessen: Umsatz rund 13 €,
 * Kosten rund 1 % daneben), darum gilt der Wert als vorläufig; den genauen Wert trägt Chris zum Monatsabschluss von Hand ein.
 * Handwerte haben immer Vorrang: nur leere Zellen nimmt die Tabelle aus dieser Quelle.
 * Reine Rechnung hier, das Holen und Speichern steht in `autoLauf.ts`.
 */
import type { EbayTransaktion, NichtVerkaufsGebuehr } from "../ebay/finances";
import { neueZeile, tageImMonat, type VerkaufTabelle } from "./tabelle";

export interface AutoMonat {
  /** Umsatz wie eBay ihn zeigt (brutto), Erstattungen abgezogen */
  b: number;
  /** Verkaufskosten: Provision, Anzeigen, sonstige Gebühren (Shop), Versandetiketten */
  c: number;
  /** Letzter Tag, der enthalten ist (JJJJ-MM-TT) */
  standBis: string;
  /** Zeitpunkt des Laufs (ISO) */
  at: string;
  /** Darin enthaltene Schätzung für die noch nicht gebuchte Sammelgebühr (Shop) */
  schaetzung?: number;
}
export type AutoDaten = Record<string, AutoMonat>;

const r2 = (v: number) => Math.round(v * 100) / 100;
const tagNr = (iso: string) => Math.floor(Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10))) / 86_400_000);
const vonTag = (n: number) => new Date(n * 86_400_000).toISOString().slice(0, 10);

/** „2026-11-30 - 2026-12-30“ aus der Sammelbuchung „Sonstige Gebühren“. */
export function zeitraumAusNotiz(notiz: string | null): { von: string; bis: string } | null {
  const m = /(\d{4}-\d{2}-\d{2})\s*-\s*(\d{4}-\d{2}-\d{2})/.exec(notiz ?? "");
  return m && m[2] >= m[1] ? { von: m[1], bis: m[2] } : null;
}

/** Tage des Zeitraums (einschließlich), die in den Monat bis einschließlich `letzterTag` fallen. */
function tageImBereich(z: { von: string; bis: string }, monat: string, letzterTag: string): number {
  const von = Math.max(tagNr(z.von), tagNr(`${monat}-01`));
  const bis = Math.min(tagNr(z.bis), tagNr(letzterTag));
  return Math.max(0, bis - von + 1);
}

/**
 * Umsatz und Kosten eines Monats bis einschließlich `letzterTag`.
 * `transaktionen` und `gebuehren` dürfen mehr als den Monat enthalten (Sammelbuchungen kommen um den Monatswechsel), es zählt das Buchungsdatum bzw. bei der
 * Sammelgebühr „Sonstige Gebühren“ der Anteil der Tage ihres Zeitraums im Monat, damit sie den Monat nicht an einem einzigen Tag verzerrt.
 * Ist der neueste Zeitraum der Sammelgebühr noch nicht gebucht (laufender Monat), wird der Tagessatz der letzten Buchung fortgeschrieben.
 */
export function rechneAutoMonat(monat: string, letzterTag: string, transaktionen: EbayTransaktion[], gebuehren: NichtVerkaufsGebuehr[], jetzt: string): AutoMonat {
  const imMonat = (d: string | null) => !!d && d.slice(0, 7) === monat && d.slice(0, 10) <= letzterTag;
  let b = 0;
  let c = 0;
  for (const t of transaktionen) {
    if (!imMonat(t.datum)) continue;
    if (t.typ === "SALE") {
      b += t.betrag + t.gebuehr;
      c += t.gebuehr;
    } else if (t.typ === "REFUND") b += t.betrag;
    else if (t.typ === "SHIPPING_LABEL") c += Math.abs(t.betrag);
  }
  let schaetzung = 0;
  const sammel = gebuehren.filter((g) => g.gebuehrenart === "OTHER_FEES").map((g) => ({ g, z: zeitraumAusNotiz(g.notiz) })).filter((x): x is { g: NichtVerkaufsGebuehr; z: { von: string; bis: string } } => x.z !== null);
  for (const g of gebuehren) {
    if (g.gebuehrenart === "OTHER_FEES" && zeitraumAusNotiz(g.notiz)) continue;
    if (imMonat(g.datum)) c += Math.abs(g.betrag);
  }
  for (const { g, z } of sammel) {
    const tage = tagNr(z.bis) - tagNr(z.von) + 1;
    c += (Math.abs(g.betrag) * tageImBereich(z, monat, letzterTag)) / tage;
  }
  // Tage nach der letzten gebuchten Sammelgebühr (der nächste Zeitraum wird erst um den 30. gebucht): mit dem Tagessatz der letzten Buchung fortschreiben.
  const neueste = [...sammel].sort((x, y) => y.z.bis.localeCompare(x.z.bis))[0];
  if (neueste) {
    const ungedeckt = Math.max(0, tagNr(letzterTag) - Math.max(tagNr(neueste.z.bis), tagNr(`${monat}-01`) - 1));
    schaetzung = (Math.abs(neueste.g.betrag) / (tagNr(neueste.z.bis) - tagNr(neueste.z.von) + 1)) * ungedeckt;
    c += schaetzung;
  }
  return { b: r2(b), c: r2(c), standBis: letzterTag, at: jetzt, ...(schaetzung > 0 ? { schaetzung: r2(schaetzung) } : {}) };
}

/** Welche Monate der Lauf `heute` (Berliner Tag) nachzieht: der laufende bis gestern; der Vormonat in den ersten 7 Tagen noch einmal, weil eBay nachbucht. */
export function autoMonate(heute: string): { monat: string; letzterTag: string }[] {
  const out: { monat: string; letzterTag: string }[] = [];
  const gestern = vonTag(tagNr(heute) - 1);
  const tag = Number(heute.slice(8, 10));
  if (tag <= 7) {
    const vm = gestern.slice(0, 7) === heute.slice(0, 7) ? vonTag(tagNr(`${heute.slice(0, 7)}-01`) - 1).slice(0, 7) : gestern.slice(0, 7);
    out.push({ monat: vm, letzterTag: `${vm}-${String(tageImMonat(vm)).padStart(2, "0")}` });
  }
  if (tag > 1) out.push({ monat: heute.slice(0, 7), letzterTag: gestern });
  return out;
}

export interface AutoMarke {
  b?: true;
  c?: true;
  standBis: string;
  at: string;
  schaetzung?: number;
}

/**
 * Tabelle mit den automatischen Werten in leeren Zellen (Umsatz, Kosten). Die gespeicherte Tabelle bleibt unberührt; Handwerte haben Vorrang.
 * Fehlt der Monat, wird er nur in dieser Ansicht ergänzt (beim Speichern entsteht er erst mit der ersten Handeingabe oder dem Lauf).
 */
export function mitAutoWerten(t: VerkaufTabelle, auto: AutoDaten): { tabelle: VerkaufTabelle; marken: Record<string, AutoMarke> } {
  const marken: Record<string, AutoMarke> = {};
  const zeilen = t.zeilen.map((z) => ({ ...z }));
  for (const [monat, a] of Object.entries(auto)) {
    let z = zeilen.find((x) => x.monat === monat);
    if (!z) {
      if (monat < zeilen[zeilen.length - 1].monat) continue;
      z = neueZeile(monat, zeilen[zeilen.length - 1]);
      zeilen.push(z);
    }
    const m: AutoMarke = { standBis: a.standBis, at: a.at, ...(a.schaetzung ? { schaetzung: a.schaetzung } : {}) };
    if (z.b === null || z.b.trim() === "") {
      z.b = String(a.b);
      m.b = true;
    }
    if (z.c === null || z.c.trim() === "") {
      z.c = String(a.c);
      m.c = true;
    }
    if (m.b || m.c) marken[monat] = m;
  }
  zeilen.sort((x, y) => x.monat.localeCompare(y.monat));
  return { tabelle: { ...t, zeilen }, marken };
}
