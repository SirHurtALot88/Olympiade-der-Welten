/**
 * Kleiner xlsx-Schreiber ohne Abhaengigkeit (nur node:zlib), damit der Draft-Vergleich auch im oly-app-Container eine
 * Excel-Datei schreiben kann (dort gibt es weder exceljs noch Python). Kann nur, was der Vergleich braucht: mehrere Blaetter,
 * Texte und Zahlen, fette Kopfzeile, Spaltenbreiten, Autofilter, eingefrorene Kopfzeile.
 */
import fs from "node:fs";
import zlib from "node:zlib";

export type XlsxZelle = string | number | boolean | null | undefined;
export type XlsxBlatt = {
  name: string;
  /** Erste Zeile = Kopf. */
  zeilen: XlsxZelle[][];
  /** Spaltenbreiten in Zeichen (optional, sonst aus dem Inhalt geschaetzt). */
  breiten?: number[];
};

function xmlText(wert: string): string {
  return wert.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function spaltenName(index: number): string {
  let n = index + 1;
  let s = "";
  while (n > 0) {
    const rest = (n - 1) % 26;
    s = String.fromCharCode(65 + rest) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

function blattName(name: string, benutzt: Set<string>): string {
  let sauber = name.replace(/[\\/?*[\]:]/g, " ").trim().slice(0, 31) || "Blatt";
  let i = 2;
  while (benutzt.has(sauber.toLowerCase())) sauber = `${sauber.slice(0, 28)} ${i++}`;
  benutzt.add(sauber.toLowerCase());
  return sauber;
}

function blattXml(blatt: XlsxBlatt): string {
  const zeilen = blatt.zeilen;
  const spalten = Math.max(1, ...zeilen.map((z) => z.length));
  const breiten =
    blatt.breiten ??
    Array.from({ length: spalten }, (_, c) => {
      let max = 6;
      for (const z of zeilen.slice(0, 400)) {
        const v = z[c];
        const laenge = v == null ? 0 : String(v).split("\n")[0]!.length;
        if (laenge > max) max = laenge;
      }
      return Math.min(60, max + 2);
    });
  const cols = breiten.map((b, i) => `<col min="${i + 1}" max="${i + 1}" width="${b}" customWidth="1"/>`).join("");
  const rows = zeilen
    .map((zeile, r) => {
      const zellen = zeile
        .map((wert, c) => {
          if (wert == null || wert === "") return "";
          const ref = `${spaltenName(c)}${r + 1}`;
          const stil = r === 0 ? ' s="1"' : "";
          if (typeof wert === "number" && Number.isFinite(wert)) return `<c r="${ref}"${stil}><v>${wert}</v></c>`;
          if (typeof wert === "boolean") return `<c r="${ref}"${stil} t="b"><v>${wert ? 1 : 0}</v></c>`;
          return `<c r="${ref}"${stil} t="inlineStr"><is><t xml:space="preserve">${xmlText(String(wert))}</t></is></c>`;
        })
        .join("");
      return `<row r="${r + 1}">${zellen}</row>`;
    })
    .join("");
  const filter = zeilen.length > 1 ? `<autoFilter ref="A1:${spaltenName(spalten - 1)}${zeilen.length}"/>` : "";
  return (
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
    `<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>` +
    `<cols>${cols}</cols><sheetData>${rows}</sheetData>${filter}</worksheet>`
  );
}

const CRC_TABELLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) c = CRC_TABELLE[(c ^ buf[i]!) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function zipBauen(dateien: Array<{ name: string; inhalt: string }>): Buffer {
  const teile: Buffer[] = [];
  const zentral: Buffer[] = [];
  let versatz = 0;
  for (const datei of dateien) {
    const name = Buffer.from(datei.name, "utf8");
    const roh = Buffer.from(datei.inhalt, "utf8");
    const gepackt = zlib.deflateRawSync(roh);
    const crc = crc32(roh);
    const lokal = Buffer.alloc(30);
    lokal.writeUInt32LE(0x04034b50, 0);
    lokal.writeUInt16LE(20, 4);
    lokal.writeUInt16LE(0x0800, 6);
    lokal.writeUInt16LE(8, 8);
    lokal.writeUInt16LE(0, 10);
    lokal.writeUInt16LE(0x21, 12);
    lokal.writeUInt32LE(crc, 14);
    lokal.writeUInt32LE(gepackt.length, 18);
    lokal.writeUInt32LE(roh.length, 22);
    lokal.writeUInt16LE(name.length, 26);
    lokal.writeUInt16LE(0, 28);
    teile.push(lokal, name, gepackt);
    const z = Buffer.alloc(46);
    z.writeUInt32LE(0x02014b50, 0);
    z.writeUInt16LE(20, 4);
    z.writeUInt16LE(20, 6);
    z.writeUInt16LE(0x0800, 8);
    z.writeUInt16LE(8, 10);
    z.writeUInt16LE(0, 12);
    z.writeUInt16LE(0x21, 14);
    z.writeUInt32LE(crc, 16);
    z.writeUInt32LE(gepackt.length, 20);
    z.writeUInt32LE(roh.length, 24);
    z.writeUInt16LE(name.length, 28);
    z.writeUInt32LE(versatz, 42);
    zentral.push(z, name);
    versatz += lokal.length + name.length + gepackt.length;
  }
  const zentralBuf = Buffer.concat(zentral);
  const ende = Buffer.alloc(22);
  ende.writeUInt32LE(0x06054b50, 0);
  ende.writeUInt16LE(dateien.length, 8);
  ende.writeUInt16LE(dateien.length, 10);
  ende.writeUInt32LE(zentralBuf.length, 12);
  ende.writeUInt32LE(versatz, 16);
  return Buffer.concat([...teile, zentralBuf, ende]);
}

export function schreibeXlsx(pfad: string, blaetter: XlsxBlatt[]): void {
  const benutzt = new Set<string>();
  const namen = blaetter.map((b) => blattName(b.name, benutzt));
  const dateien = [
    {
      name: "[Content_Types].xml",
      inhalt:
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
        `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>` +
        `<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>` +
        `<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>` +
        blaetter.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("") +
        `</Types>`,
    },
    {
      name: "_rels/.rels",
      inhalt:
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
        `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    },
    {
      name: "xl/workbook.xml",
      inhalt:
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>` +
        namen.map((n, i) => `<sheet name="${xmlText(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("") +
        `</sheets></workbook>`,
    },
    {
      name: "xl/_rels/workbook.xml.rels",
      inhalt:
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
        blaetter.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("") +
        `<Relationship Id="rId${blaetter.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
    },
    {
      name: "xl/styles.xml",
      inhalt:
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
        `<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>` +
        `<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFD9E1F2"/></patternFill></fill></fills>` +
        `<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>` +
        `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>` +
        `<cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/></cellXfs>` +
        `<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`,
    },
    ...blaetter.map((b, i) => ({ name: `xl/worksheets/sheet${i + 1}.xml`, inhalt: blattXml(b) })),
  ];
  fs.writeFileSync(pfad, zipBauen(dateien));
}
