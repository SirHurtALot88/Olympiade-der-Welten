// Kleiner, abhängigkeitsfreier .xlsx-Schreiber (nur node:zlib, node:fs, node:path).
import { deflateRawSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

export type Zelle = string | number | boolean | null | undefined;
export type Blatt = { name: string; kopf: string[]; zeilen: Zelle[][]; breiten?: number[] };

// ---------- CRC32 ----------
const CRC_TABELLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABELLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

// ---------- ZIP ----------
function zipSchreiben(dateien: Array<{ name: string; inhalt: Buffer }>): Buffer {
  const teile: Buffer[] = [];
  const zentral: Buffer[] = [];
  let offset = 0;
  // feste DOS-Zeit: 2024-01-01 00:00
  const dosZeit = 0;
  const dosDatum = ((2024 - 1980) << 9) | (1 << 5) | 1;
  for (const d of dateien) {
    const name = Buffer.from(d.name, "utf8");
    const roh = d.inhalt;
    const komprimiert = deflateRawSync(roh);
    const crc = crc32(roh);
    const lokal = Buffer.alloc(30);
    lokal.writeUInt32LE(0x04034b50, 0);
    lokal.writeUInt16LE(20, 4);
    lokal.writeUInt16LE(0x0800, 6); // UTF-8-Namen
    lokal.writeUInt16LE(8, 8); // deflate
    lokal.writeUInt16LE(dosZeit, 10);
    lokal.writeUInt16LE(dosDatum, 12);
    lokal.writeUInt32LE(crc, 14);
    lokal.writeUInt32LE(komprimiert.length, 18);
    lokal.writeUInt32LE(roh.length, 22);
    lokal.writeUInt16LE(name.length, 26);
    lokal.writeUInt16LE(0, 28);
    teile.push(lokal, name, komprimiert);

    const zen = Buffer.alloc(46);
    zen.writeUInt32LE(0x02014b50, 0);
    zen.writeUInt16LE(20, 4);
    zen.writeUInt16LE(20, 6);
    zen.writeUInt16LE(0x0800, 8);
    zen.writeUInt16LE(8, 10);
    zen.writeUInt16LE(dosZeit, 12);
    zen.writeUInt16LE(dosDatum, 14);
    zen.writeUInt32LE(crc, 16);
    zen.writeUInt32LE(komprimiert.length, 20);
    zen.writeUInt32LE(roh.length, 24);
    zen.writeUInt16LE(name.length, 28);
    zen.writeUInt32LE(offset, 42);
    zentral.push(zen, name);
    offset += lokal.length + name.length + komprimiert.length;
  }
  const zentralGesamt = Buffer.concat(zentral);
  const ende = Buffer.alloc(22);
  ende.writeUInt32LE(0x06054b50, 0);
  ende.writeUInt16LE(dateien.length, 8);
  ende.writeUInt16LE(dateien.length, 10);
  ende.writeUInt32LE(zentralGesamt.length, 12);
  ende.writeUInt32LE(offset, 16);
  return Buffer.concat([...teile, zentralGesamt, ende]);
}

// ---------- XML-Helfer ----------
const UNGUELTIG = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g;

function xmlText(s: string): string {
  return s
    .replace(UNGUELTIG, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function spaltenBuchstabe(index: number): string {
  let n = index + 1;
  let s = "";
  while (n > 0) {
    const r = (n - 1) % 26;
    s = String.fromCharCode(65 + r) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

function blattName(roh: string, benutzt: Set<string>): string {
  let basis = roh.replace(/[\\/?*[\]:]/g, "_").replace(UNGUELTIG, "").trim();
  basis = basis.replace(/^'+|'+$/g, "");
  if (!basis) basis = "Blatt";
  basis = basis.slice(0, 31);
  let name = basis;
  let i = 2;
  while (benutzt.has(name.toLowerCase())) {
    const suffix = `_${i++}`;
    name = basis.slice(0, 31 - suffix.length) + suffix;
  }
  benutzt.add(name.toLowerCase());
  return name;
}

function zelleXml(wert: Zelle, ref: string, stil?: number): string {
  const s = stil ? ` s="${stil}"` : "";
  if (wert === null || wert === undefined || wert === "") return "";
  if (typeof wert === "number") {
    if (!Number.isFinite(wert)) return "";
    return `<c r="${ref}"${s}><v>${wert}</v></c>`;
  }
  if (typeof wert === "boolean") return `<c r="${ref}"${s} t="b"><v>${wert ? 1 : 0}</v></c>`;
  const text = xmlText(String(wert));
  const preserve = /^\s|\s$|\n/.test(text) ? ' xml:space="preserve"' : "";
  return `<c r="${ref}"${s} t="inlineStr"><is><t${preserve}>${text}</t></is></c>`;
}

function laenge(w: Zelle): number {
  if (w === null || w === undefined) return 0;
  return typeof w === "string" ? w.length : String(w).length;
}

function blattXml(b: Blatt): string {
  const spalten = Math.max(b.kopf.length, ...b.zeilen.slice(0, 200).map((z) => z.length), 1);
  const breiten: number[] = [];
  for (let c = 0; c < spalten; c++) {
    if (b.breiten && b.breiten[c] !== undefined) {
      breiten.push(b.breiten[c]);
      continue;
    }
    let m = laenge(b.kopf[c]);
    const n = Math.min(b.zeilen.length, 200);
    for (let r = 0; r < n; r++) m = Math.max(m, laenge(b.zeilen[r][c]));
    breiten.push(Math.min(40, Math.max(6, m + 2)));
  }
  const letzteSpalte = spaltenBuchstabe(spalten - 1);
  const letzteZeile = b.zeilen.length + 1;
  const out: string[] = [];
  out.push('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>');
  out.push('<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">');
  out.push(`<dimension ref="A1:${letzteSpalte}${letzteZeile}"/>`);
  out.push(
    '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft"/></sheetView></sheetViews>',
  );
  out.push('<sheetFormatPr defaultRowHeight="15"/>');
  out.push("<cols>");
  breiten.forEach((w, i) => out.push(`<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`));
  out.push("</cols>");
  out.push("<sheetData>");
  let kopfZeile = '<row r="1">';
  for (let c = 0; c < b.kopf.length; c++) kopfZeile += zelleXml(b.kopf[c] ?? "", `${spaltenBuchstabe(c)}1`, 1);
  out.push(kopfZeile + "</row>");
  for (let r = 0; r < b.zeilen.length; r++) {
    const z = b.zeilen[r];
    let x = `<row r="${r + 2}">`;
    for (let c = 0; c < z.length; c++) x += zelleXml(z[c], `${spaltenBuchstabe(c)}${r + 2}`);
    out.push(x + "</row>");
  }
  out.push("</sheetData>");
  out.push(`<autoFilter ref="A1:${letzteSpalte}${letzteZeile}"/>`);
  out.push("</worksheet>");
  return out.join("");
}

export function schreibeXlsx(datei: string, blaetter: Blatt[]): void {
  if (blaetter.length < 1) throw new Error("schreibeXlsx: mindestens ein Blatt nötig");
  const benutzt = new Set<string>();
  const namen = blaetter.map((b) => blattName(b.name, benutzt));
  const n = blaetter.length;
  const nr = (i: number) => i + 1;

  const dateien: Array<{ name: string; inhalt: Buffer }> = [];
  const add = (name: string, inhalt: string) => dateien.push({ name, inhalt: Buffer.from(inhalt, "utf8") });

  let ct =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
    '<Default Extension="xml" ContentType="application/xml"/>' +
    '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
    '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>';
  for (let i = 0; i < n; i++)
    ct += `<Override PartName="/xl/worksheets/sheet${nr(i)}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`;
  ct += "</Types>";
  add("[Content_Types].xml", ct);

  add(
    "_rels/.rels",
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
  );

  let wb =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>';
  for (let i = 0; i < n; i++) wb += `<sheet name="${xmlText(namen[i])}" sheetId="${nr(i)}" r:id="rId${nr(i)}"/>`;
  wb += "</sheets></workbook>";
  add("xl/workbook.xml", wb);

  let rels =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">';
  for (let i = 0; i < n; i++)
    rels += `<Relationship Id="rId${nr(i)}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${nr(i)}.xml"/>`;
  rels += `<Relationship Id="rId${n + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`;
  add("xl/_rels/workbook.xml.rels", rels);

  add(
    "xl/styles.xml",
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
      '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>' +
      '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>' +
      '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
      '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
      '<cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs>' +
      '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>',
  );

  blaetter.forEach((b, i) => add(`xl/worksheets/sheet${nr(i)}.xml`, blattXml(b)));

  mkdirSync(path.dirname(path.resolve(datei)), { recursive: true });
  writeFileSync(datei, zipSchreiben(dateien));
}

export function zeilenAusObjekten(objekte: Array<Record<string, unknown>>): { kopf: string[]; zeilen: Zelle[][] } {
  const kopf: string[] = [];
  const gesehen = new Set<string>();
  for (const o of objekte) {
    for (const k of Object.keys(o)) {
      if (!gesehen.has(k)) {
        gesehen.add(k);
        kopf.push(k);
      }
    }
  }
  const zeilen = objekte.map((o) =>
    kopf.map((k): Zelle => {
      const v = o[k];
      if (v === null || v === undefined) return null;
      if (typeof v === "string" || typeof v === "number" || typeof v === "boolean") return v;
      if (typeof v === "bigint") return Number(v);
      if (v instanceof Date) return v.toISOString();
      try {
        return JSON.stringify(v);
      } catch {
        return String(v);
      }
    }),
  );
  return { kopf, zeilen };
}
