import { UST_IN_BRUTTO, UST_SATZ } from "./regime";
import { VAT_MODE_DIFF, type Zuteilung } from "./lots";

/**
 * Aufzeichnung nach § 25a Abs. 6 UStG je Quartal (Review 13.12.2026, Punkt 4.1, vor der ersten Voranmeldung am 10.04.2027):
 * Verkaufspreis, Einkaufspreis und Bemessungsgrundlage je Verkauf getrennt. Grundlage ist die Zuteilung der Stücke zu den Losen
 * (OrderTax.lots, ./orderTax.ts) und die Steuerart, die LEC in Billbee gesetzt hat: Nur eine Bestellung, die ganz aus §-25a-Stücken
 * besteht, läuft mit Differenzbesteuerung. Gemischte Bestellungen werden seit 01.01.2027 je Position gerechnet (Chris 31.12.2026: Display-Karten 19 %,
 * private Karten 0 % mit § 25a-Satz, eine gemeinsame Rechnung): § 25a-Stücke Differenzbesteuerung, 19-%-Stücke Regelbesteuerung. Der Versand einer
 * gemischten Bestellung zählt als 19 % („zu viel gezahlt, nie zu wenig“).
 *
 * Regeln der Datei:
 * - Steuertag = Lieferdatum (Versanddatum), sonst Bestelldatum (wie die Quartalsrechnung, ./load.ts `steuerTag`).
 * - Fehlt der Einkaufspreis eines Loses, zählt er als 0 (ganze Einnahme wird Differenz, also eher zu viel Steuer) und die Zeile trägt einen Hinweis.
 * - Versand des Käufers ist eine eigene Zeile mit EK 0. Ob er zum Verkaufspreis nach § 25a gehört, ist offen (Frage 4 ans Finanzamt);
 *   die Steuer ist in beiden Fällen 19/119 des Versands, die Zahl ändert sich also nicht.
 * - Die Differenz je Zeile steht mit Vorzeichen da; die Steuer der Differenzbesteuerung entsteht aus der Gesamtdifferenz des Zeitraums
 *   (§ 25a Abs. 4 UStG), ein negativer Rest wird 0. Keine Steuerberatung.
 *
 * Reine Rechnung ohne Datenbank; Laden in ./aufzeichnungLoad.ts.
 */

export type Besteuerung = "differenz" | "regel";

export interface AufzeichnungBestellung {
  ref: string;
  /** Steuertag JJJJ-MM-TT. */
  tag: string;
  /** Status der Steuerart (orderTax.ts), z. B. "gesetzt", "ausland". */
  status: string;
  /** Erwarteter Billbee-Steuermodus: 4 = Differenzbesteuerung, sonst Regelbesteuerung. */
  expected: number;
  lots: (Zuteilung & { articleId: string | null })[];
  items: { articleId: string | null; title: string; qty: number; unitPrice: number }[];
  /** Versand, den der Käufer zahlt; null/0 = keiner. */
  versand: number | null;
}

export interface AufzeichnungZeile {
  tag: string;
  bestellung: string;
  artikel: string;
  stueck: number;
  /** Topf des Loses; "–" für Versand. */
  topf: "19" | "25a" | "–";
  besteuerung: Besteuerung;
  ekStueck: number | null;
  vkStueck: number;
  ek: number;
  vk: number;
  /** VK − EK (nur Differenzbesteuerung), mit Vorzeichen. */
  differenz: number | null;
  /** Bemessungsgrundlage netto der Zeile (Differenz bzw. VK geteilt durch 1,19). */
  bemessung: number;
  steuer: number;
  hinweis: string;
}

export interface AufzeichnungSumme {
  regel: { zeilen: number; vk: number; bemessung: number; steuer: number };
  differenz: { zeilen: number; vk: number; ek: number; gesamtdifferenz: number; bemessung: number; steuer: number };
  /** Zeilen ohne Einkaufspreis (als 0 gerechnet). */
  ohneEk: number;
}

const r2 = (n: number) => Math.round(n * 100) / 100;

/** Zeilen der Aufzeichnung für eine Bestellung. */
export function zeilenFuerBestellung(o: AufzeichnungBestellung): AufzeichnungZeile[] {
  // Versand: nur bei reiner §-25a-Bestellung mit Differenzbesteuerung, sonst 19 %.
  const versandBesteuerung: Besteuerung = o.expected === VAT_MODE_DIFF ? "differenz" : "regel";
  const ausland = o.status === "ausland" ? "Drittland: Ausfuhr selbst prüfen" : "";
  // VK je Stück je Artikel (mehrere Positionen desselben Artikels: Durchschnitt), Positionen ohne Artikel der Reihe nach.
  const vkJe = new Map<string, { qty: number; vk: number; title: string }>();
  const ohneArtikel = o.items.filter((i) => !i.articleId);
  for (const it of o.items) {
    if (!it.articleId) continue;
    const cur = vkJe.get(it.articleId) ?? { qty: 0, vk: 0, title: it.title };
    cur.qty += it.qty;
    cur.vk += it.qty * it.unitPrice;
    vkJe.set(it.articleId, cur);
  }
  let naechsteOhne = 0;
  const out: AufzeichnungZeile[] = [];
  const zeile = (artikel: string, stueck: number, topf: AufzeichnungZeile["topf"], ekStueck: number | null, vkStueck: number, hinweise: string[], besteuerung: Besteuerung): AufzeichnungZeile => {
    const vk = vkStueck * stueck;
    const ek = (ekStueck ?? 0) * stueck;
    const differenz = besteuerung === "differenz" ? vk - ek : null;
    const basis = differenz ?? vk;
    return {
      tag: o.tag,
      bestellung: o.ref,
      artikel,
      stueck,
      topf,
      besteuerung,
      ekStueck: ekStueck == null ? null : r2(ekStueck),
      vkStueck: r2(vkStueck),
      ek: r2(ek),
      vk: r2(vk),
      differenz: differenz == null ? null : r2(differenz),
      bemessung: r2(basis / (1 + UST_SATZ)),
      steuer: r2(basis * UST_IN_BRUTTO),
      hinweis: [...hinweise, ausland].filter(Boolean).join("; "),
    };
  };
  for (const z of o.lots) {
    if (z.qty <= 0) continue;
    let titel: string;
    let vkStueck: number;
    if (z.articleId && vkJe.has(z.articleId)) {
      const v = vkJe.get(z.articleId)!;
      titel = v.title;
      vkStueck = v.qty > 0 ? v.vk / v.qty : 0;
    } else {
      const it = ohneArtikel[naechsteOhne++];
      titel = it?.title ?? "Position ohne Artikel";
      vkStueck = it?.unitPrice ?? 0;
    }
    const besteuerung: Besteuerung = z.topf === "25a" ? "differenz" : "regel";
    const hinweise: string[] = [];
    if (z.ek == null && besteuerung === "differenz") hinweise.push("EK fehlt, als 0 gerechnet");
    if (!z.lotId) hinweise.push("kein Los (als 19 % gezählt)");
    out.push(zeile(titel, z.qty, z.topf, z.ek, vkStueck, hinweise, besteuerung));
  }
  if (o.versand && o.versand > 0) {
    out.push(zeile("Versand", 1, "–", 0, o.versand, versandBesteuerung === "differenz" ? ["Versand im Verkaufspreis (Frage ans Finanzamt offen, Steuer gleich)"] : [], versandBesteuerung));
  }
  return out;
}

/** Alle Zeilen eines Zeitraums, sortiert nach Tag und Bestellung. */
export function baueAufzeichnung(orders: readonly AufzeichnungBestellung[]): { zeilen: AufzeichnungZeile[]; summe: AufzeichnungSumme } {
  const zeilen = [...orders].sort((a, b) => a.tag.localeCompare(b.tag) || a.ref.localeCompare(b.ref)).flatMap(zeilenFuerBestellung);
  return { zeilen, summe: summiere(zeilen) };
}

export function summiere(zeilen: readonly AufzeichnungZeile[]): AufzeichnungSumme {
  const regel = zeilen.filter((z) => z.besteuerung === "regel");
  const diff = zeilen.filter((z) => z.besteuerung === "differenz");
  const sum = (rows: readonly AufzeichnungZeile[], f: (z: AufzeichnungZeile) => number) => r2(rows.reduce((s, z) => s + f(z), 0));
  const vkD = sum(diff, (z) => z.vk);
  const ekD = sum(diff, (z) => z.ek);
  const gd = r2(vkD - ekD);
  const positiv = Math.max(0, gd);
  return {
    regel: { zeilen: regel.length, vk: sum(regel, (z) => z.vk), bemessung: r2(sum(regel, (z) => z.vk) / (1 + UST_SATZ)), steuer: r2(sum(regel, (z) => z.vk) * UST_IN_BRUTTO) },
    differenz: { zeilen: diff.length, vk: vkD, ek: ekD, gesamtdifferenz: gd, bemessung: r2(positiv / (1 + UST_SATZ)), steuer: r2(positiv * UST_IN_BRUTTO) },
    ohneEk: zeilen.filter((z) => z.hinweis.includes("EK fehlt")).length,
  };
}

// ---------- CSV (Semikolon, Dezimalkomma, für Excel und Lexoffice) ----------

const zahl = (n: number | null | undefined): string => (n == null ? "" : n.toFixed(2).replace(".", ","));
const text = (s: string): string => (/[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
const dmy = (d: string) => `${d.slice(8, 10)}.${d.slice(5, 7)}.${d.slice(0, 4)}`;

export function csvZeilen(header: string[], rows: (string | number | null)[][]): string {
  return [header, ...rows].map((r) => r.map((c) => (typeof c === "number" ? zahl(c) : text(c ?? ""))).join(";")).join("\r\n");
}

/** Die Quartalsdatei: alle Verkaufszeilen, dann eine Leerzeile und die Summen. */
export function aufzeichnungCsv(zeilen: readonly AufzeichnungZeile[], summe: AufzeichnungSumme, titel: string): string {
  const header = ["Steuertag", "Bestellung", "Artikel", "Stück", "Topf", "Besteuerung", "EK je Stück", "VK je Stück", "EK gesamt", "VK gesamt", "Differenz (VK − EK)", "Bemessungsgrundlage netto", "Umsatzsteuer", "Hinweis"];
  const rows = zeilen.map((z) => [
    dmy(z.tag),
    z.bestellung,
    z.artikel,
    String(z.stueck),
    z.topf === "–" ? "–" : z.topf === "19" ? "19 %" : "§ 25a",
    z.besteuerung === "differenz" ? "Differenzbesteuerung § 25a" : "Regelbesteuerung 19 %",
    z.ekStueck,
    z.vkStueck,
    z.ek,
    z.vk,
    z.differenz,
    z.bemessung,
    z.steuer,
    z.hinweis,
  ]);
  const s = summe;
  const fuss: (string | number | null)[][] = [
    [],
    [titel],
    ["Regelbesteuerung 19 %", "", `${s.regel.zeilen} Zeilen`, "", "", "", "", "", "", s.regel.vk, "", s.regel.bemessung, s.regel.steuer, ""],
    ["Differenzbesteuerung § 25a", "", `${s.differenz.zeilen} Zeilen`, "", "", "", "", "", s.differenz.ek, s.differenz.vk, s.differenz.gesamtdifferenz, s.differenz.bemessung, s.differenz.steuer, s.differenz.gesamtdifferenz < 0 ? "Gesamtdifferenz negativ: Steuer 0, Verrechnung im Kalenderjahr prüfen" : "Steuer aus der Gesamtdifferenz des Zeitraums"],
    ...(s.ohneEk > 0 ? [[`${s.ohneEk} Zeilen ohne Einkaufspreis (als 0 gerechnet)`]] : []),
    ["Erstellt von LEC. Keine Steuerberatung; Kennzahlen der Voranmeldung mit Lexoffice abgleichen."],
  ];
  return csvZeilen(header, [...rows, ...fuss]);
}
