import ExcelJS from "exceljs";
import { EINGABE_FELDER, MONAT_RE, type SummenBereich, type VerkaufTabelle, type VerkaufZeile } from "./tabelle";

/** Blattname und Kopfzeile der Excel: Monatszeilen ab Zeile 5, Summenzeile danach. */
const BLATT = "eBay Verkäufe";
const ERSTE_ZEILE = 5;
const SPALTE: Record<(typeof EINGABE_FELDER)[number], number> = { b: 2, c: 3, m: 13, o: 15, p: 16, q: 17, r: 18, s: 19, t: 20 };

function roh(v: ExcelJS.CellValue): { text: string | null; ergebnis: unknown } {
  if (v === null || v === undefined) return { text: null, ergebnis: null };
  if (typeof v === "number") return { text: String(v), ergebnis: v };
  if (typeof v === "string") return { text: v.trim() || null, ergebnis: v };
  if (v instanceof Date) return { text: null, ergebnis: v };
  const o = v as { formula?: string; sharedFormula?: string; result?: unknown; richText?: { text: string }[] };
  if (o.richText) return { text: o.richText.map((r) => r.text).join(""), ergebnis: null };
  if (o.formula) return { text: `=${o.formula}`, ergebnis: o.result ?? null };
  // Geteilte Formel (Zelle kopiert): der Text steht nur in der ersten Zelle, hier zählt der berechnete Wert.
  if (o.sharedFormula && typeof o.result === "number") return { text: String(o.result), ergebnis: o.result };
  return { text: null, ergebnis: o.result ?? null };
}

function monatVon(v: ExcelJS.CellValue): string | null {
  const { text, ergebnis } = roh(v);
  if (ergebnis instanceof Date) return `${ergebnis.getUTCFullYear()}-${String(ergebnis.getUTCMonth() + 1).padStart(2, "0")}`;
  // Die Excel schreibt „2021-1“ statt „2021-01“; LEC führt immer zweistellig.
  const m = /^(\d{4})-(\d{1,2})$/.exec((text ?? String(ergebnis ?? "")).trim());
  const s = m ? `${m[1]}-${m[2].padStart(2, "0")}` : "";
  return MONAT_RE.test(s) ? s : null;
}

/** Zeilennummern in „SUM(B5:B82)“ oder „AVERAGE(J33:J79)“ → Monatsbereich (über das Ende hinaus = letzter Monat). */
function bereich(formel: string | null, monate: string[], standard: SummenBereich): SummenBereich {
  const m = formel ? /([A-Z]+)(\d+):[A-Z]+(\d+)/.exec(formel) : null;
  if (!m) return standard;
  const monat = (zeile: number) => monate[Math.min(Math.max(zeile - ERSTE_ZEILE, 0), monate.length - 1)];
  return { von: monat(Number(m[2])), bis: monat(Number(m[3])) };
}

/**
 * Liest das Blatt „eBay Verkäufe“ aus einer xlsx (nur Lesen): Eingaben als Rohtext (Zahl oder Rechnung), Teiler je Zeile,
 * Summenbereiche. Die Berechnung selbst macht LEC (tabelle.ts), nicht die Formeln der Datei.
 */
export async function leseVerkaufBlatt(buf: ArrayBuffer): Promise<VerkaufTabelle | null> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buf);
  const ws = wb.getWorksheet(BLATT);
  if (!ws) return null;
  const zeilen: VerkaufZeile[] = [];
  let r = ERSTE_ZEILE;
  for (; r <= ws.rowCount; r++) {
    const monat = monatVon(ws.getRow(r).getCell(1).value);
    if (!monat) break;
    const row = ws.getRow(r);
    const z = { monat, tage: null as number | null, marge: false } as VerkaufZeile;
    for (const f of EINGABE_FELDER) z[f] = roh(row.getCell(SPALTE[f]).value).text;
    const teiler = (spalte: number): number | null => {
      const tm = /\/\s*(\d+)\s*$/.exec(roh(row.getCell(spalte).value).text ?? "");
      return tm ? Number(tm[1]) : null;
    };
    z.tage = teiler(10);
    const tk = teiler(11);
    if (tk !== z.tage) z.tageK = tk;
    z.marge = roh(row.getCell(22).value).text !== null;
    zeilen.push(z);
  }
  if (!zeilen.length) return null;
  // Summenzeile: erste Zeile nach den Monaten, die in Spalte B oder E etwas hat (in der Excel steht davor eine Leerzeile).
  let summeRow = r;
  while (summeRow <= ws.rowCount && roh(ws.getRow(summeRow).getCell(2).value).text === null) summeRow++;
  const sr = ws.getRow(summeRow);
  const monate = zeilen.map((z) => z.monat);
  const voll = { von: monate[0], bis: monate[monate.length - 1] };
  const e = roh(sr.getCell(5).value).ergebnis;
  return {
    notizen: [roh(ws.getRow(1).getCell(2).value).text ?? "", roh(ws.getRow(2).getCell(2).value).text ?? ""].filter(Boolean),
    zeilen,
    bereiche: {
      bc: bereich(roh(sr.getCell(2).value).text, monate, voll),
      pqrsu: bereich(roh(sr.getCell(16).value).text, monate, voll),
      jk: bereich(roh(sr.getCell(10).value).text, monate, voll),
    },
    summeE: typeof e === "number" ? e : null,
  };
}
