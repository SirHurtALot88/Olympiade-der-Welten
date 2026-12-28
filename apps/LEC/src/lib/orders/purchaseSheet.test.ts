import { beforeEach, describe, expect, it } from "vitest";
import ExcelJS from "exceljs";
import { normalizeDropboxUrl, parsePurchaseSheet, refreshPurchaseSheetNow, resetPurchaseSheetCache, sheetPurchaseForMonth, warmPurchaseSheet } from "./purchaseSheet";

async function book(): Promise<ArrayBuffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("eBay Verkäufe");
  ws.getRow(4).values = ["Ebay", "Umsatz eBay", "x", "x", "x", "x", "x", "x", "x", "x", "x", null, "Inventar in €", "Inventarwert", "Artikel", "EK eBay etc.", "EK Cardmarket", "EK Briefmarken / Büromaterial"];
  ws.getRow(5).values = ["2026-11", 2425.52, ...Array(14).fill(null), 664.63];
  ws.getRow(6).values = ["2026-12", 193.97, ...Array(14).fill(null), { formula: "10+20.97", result: 30.97 }];
  return (await wb.xlsx.writeBuffer()) as ArrayBuffer;
}

describe("Einkauf aus der Verkaufs-Tabelle", () => {
  it("liest „EK Cardmarket“ je Monat, auch aus Formeln", async () => {
    const m = await parsePurchaseSheet(await book());
    expect(m.get("2026-11")).toBeCloseTo(664.63);
    expect(m.get("2026-12")).toBeCloseTo(30.97);
  });
  it("nimmt nur Dropbox-Links und erzwingt den Download", () => {
    expect(normalizeDropboxUrl("https://www.dropbox.com/scl/fi/abc/Datei.xlsx?cloud_editor=excel&dl=0&rlkey=xyz&wdinitialsession=1")).toBe("https://www.dropbox.com/scl/fi/abc/Datei.xlsx?rlkey=xyz&dl=1");
    expect(normalizeDropboxUrl("https://example.com/a.xlsx")).toBeNull();
    expect(normalizeDropboxUrl("kein link")).toBeNull();
  });
});

describe("Abruf hängt nie die Seite auf (07.12.2026)", () => {
  const prisma = { appSetting: { findUnique: async () => ({ key: "purchaseSheet", value: JSON.stringify({ url: "https://www.dropbox.com/scl/fi/abc/D.xlsx?dl=1" }) }) } } as never;
  beforeEach(() => resetPurchaseSheetCache());

  it("hängender Abruf: Seite bekommt nach waitMs null, der Wert kommt beim nächsten Aufruf", async () => {
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    const buf = await book();
    let calls = 0;
    const slow = (async () => {
      calls++;
      await gate;
      return new Response(buf);
    }) as unknown as typeof fetch;
    const t0 = Date.now();
    expect(await sheetPurchaseForMonth(prisma, "2026-11", slow, 50)).toBeNull();
    expect(Date.now() - t0).toBeLessThan(1000);
    // Ein zweiter Aufruf startet keinen zweiten Abruf.
    expect(await sheetPurchaseForMonth(prisma, "2026-11", slow, 10)).toBeNull();
    expect(calls).toBe(1);
    release();
    await new Promise((r) => setTimeout(r, 200));
    expect(await sheetPurchaseForMonth(prisma, "2026-11", slow, 10)).toBeCloseTo(664.63);
    expect(calls).toBe(1);
  });

  it("nach einem Fehler 5 Minuten Pause statt bei jedem Seitenaufruf neu zu laden", async () => {
    let calls = 0;
    const kaputt = (async () => {
      calls++;
      return new Response("nein", { status: 500 });
    }) as unknown as typeof fetch;
    expect(await sheetPurchaseForMonth(prisma, "2026-11", kaputt, 100)).toBeNull();
    expect(await sheetPurchaseForMonth(prisma, "2026-11", kaputt, 100)).toBeNull();
    expect(calls).toBe(1);
  });
});

describe("Neustart: letzter Stand aus der Datenbank (07.12.2026)", () => {
  const URL_ = "https://www.dropbox.com/scl/fi/abc/D.xlsx?dl=1";
  function db() {
    const rows = new Map<string, string>([["purchaseSheet", JSON.stringify({ url: URL_ })]]);
    return {
      rows,
      prisma: {
        appSetting: {
          findUnique: async ({ where }: { where: { key: string } }) => (rows.has(where.key) ? { key: where.key, value: rows.get(where.key)! } : null),
          upsert: async ({ where, update }: { where: { key: string }; update: { value: string } }) => void rows.set(where.key, update.value),
        },
      } as never,
    };
  }
  beforeEach(() => resetPurchaseSheetCache());

  it("vorgeladen und gespeichert; nach dem Neustart steht der Wert sofort da, auch wenn Dropbox hängt", async () => {
    const { rows, prisma } = db();
    const buf = await book();
    await warmPurchaseSheet(prisma, (async () => new Response(buf)) as unknown as typeof fetch);
    expect(await sheetPurchaseForMonth(prisma, "2026-12", (async () => new Response(buf)) as unknown as typeof fetch, 10)).toBeCloseTo(30.97);
    expect(rows.has("purchaseSheetStand")).toBe(true);

    resetPurchaseSheetCache();
    const haengt = (() => new Promise<Response>(() => undefined)) as unknown as typeof fetch;
    expect(await sheetPurchaseForMonth(prisma, "2026-12", haengt, 10)).toBeCloseTo(30.97);
  });

  it("anderer Link: alter Stand gilt nicht", async () => {
    const { rows, prisma } = db();
    rows.set("purchaseSheetStand", JSON.stringify({ url: "https://www.dropbox.com/scl/fi/alt/A.xlsx?dl=1", at: Date.now(), data: { "2026-12": 999 } }));
    const kaputt = (async () => new Response("nein", { status: 500 })) as unknown as typeof fetch;
    expect(await sheetPurchaseForMonth(prisma, "2026-12", kaputt, 50)).toBeNull();
  });
});

describe("Jetzt prüfen lädt die Tabelle sofort neu (20.12.2026)", () => {
  const prisma = {
    appSetting: {
      findUnique: async () => ({ key: "purchaseSheet", value: JSON.stringify({ url: "https://www.dropbox.com/scl/fi/abc/D.xlsx?dl=1" }) }),
      upsert: async () => ({}),
    },
  } as never;
  beforeEach(() => resetPurchaseSheetCache());

  it("umgeht den 30-Minuten-Zwischenspeicher und die Fehlerpause", async () => {
    const buf = await book();
    let calls = 0;
    const ok = (async () => {
      calls++;
      return new Response(buf);
    }) as unknown as typeof fetch;
    expect(await sheetPurchaseForMonth(prisma, "2026-11", ok)).toBeCloseTo(664.63);
    const r = await refreshPurchaseSheetNow(prisma, "2026-12", ok);
    expect(r.linked).toBe(true);
    expect(r.purchase).toBeCloseTo(30.97);
    expect(calls).toBe(2);
  });
  it("ohne Link: linked false", async () => {
    const leer = { appSetting: { findUnique: async () => null } } as never;
    expect(await refreshPurchaseSheetNow(leer, "2026-12")).toEqual({ linked: false, purchase: null });
  });
});

describe("Unveränderte Datei wird nicht erneut eingelesen (28.12.2026)", () => {
  const prisma = {
    appSetting: {
      findUnique: async () => ({ key: "purchaseSheet", value: JSON.stringify({ url: "https://www.dropbox.com/scl/fi/abc/D.xlsx?dl=1" }) }),
      upsert: async () => ({}),
    },
  } as never;
  beforeEach(() => resetPurchaseSheetCache());

  it("zweiter Abruf schickt If-None-Match, bei 304 bleibt der Stand", async () => {
    const buf = await book();
    const gesehen: (string | undefined)[] = [];
    const f = (async (_u: unknown, init?: { headers?: Record<string, string> }) => {
      gesehen.push(init?.headers?.["If-None-Match"]);
      return init?.headers?.["If-None-Match"] ? new Response(null, { status: 304 }) : new Response(buf, { headers: { etag: '"v1"' } });
    }) as unknown as typeof fetch;
    expect(await sheetPurchaseForMonth(prisma, "2026-11", f)).toBeCloseTo(664.63);
    const r = await refreshPurchaseSheetNow(prisma, "2026-12", f);
    expect(r.purchase).toBeCloseTo(30.97);
    expect(gesehen).toEqual([undefined, '"v1"']);
  });

  it("ohne ETag: gleiche Datei wird nicht noch einmal eingelesen, geänderte schon", async () => {
    const a = await book();
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(a);
    wb.getWorksheet("eBay Verkäufe")!.getRow(5).getCell(17).value = 700;
    const b = (await wb.xlsx.writeBuffer()) as ArrayBuffer;
    let welche = a;
    const f = (async () => new Response(welche)) as unknown as typeof fetch;
    expect(await sheetPurchaseForMonth(prisma, "2026-11", f)).toBeCloseTo(664.63);
    welche = b;
    expect((await refreshPurchaseSheetNow(prisma, "2026-11", f)).purchase).toBe(700);
    expect((await refreshPurchaseSheetNow(prisma, "2026-11", f)).purchase).toBe(700);
  });
});
