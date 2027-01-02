import { describe, expect, it } from "vitest";
import ExcelJS from "exceljs";
import { berechneSummen, berechneZeile, rechne, type VerkaufTabelle } from "./tabelle";
import { leseVerkaufBlatt } from "./excel";
import { setzeZelle, uebernimmVerkaufTabelle, verkaufTabelleEinkauf } from "./speicher";
import { sheetPurchaseForMonth } from "../orders/purchaseSheet";

// Nur erfundene Zahlen: echte Werte stehen nie im Repo (öffentlich).
async function buch(): Promise<ArrayBuffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("eBay Verkäufe");
  ws.getCell("B1").value = "Notiz A";
  ws.getRow(4).values = ["Ebay", "Umsatz eBay"];
  const zeile = (r: number, monat: string, b: number, c: number, m: number, q: number, teiler: string, mit: boolean) => {
    ws.getCell(`A${r}`).value = monat;
    ws.getCell(`B${r}`).value = b;
    ws.getCell(`C${r}`).value = c;
    ws.getCell(`E${r}`).value = { formula: `B${r}-C${r}`, result: b - c };
    ws.getCell(`J${r}`).value = { formula: `B${r}/${teiler}`, result: 0 };
    ws.getCell(`M${r}`).value = m;
    ws.getCell(`Q${r}`).value = q;
    ws.getCell(`R${r}`).value = { formula: "10+5", result: 15 };
    ws.getCell(`S${r}`).value = { formula: "100+20", result: 120 };
    if (mit) ws.getCell(`V${r}`).value = { formula: `U${r}/E${r}`, result: 0 };
  };
  zeile(5, "2026-10", 1000, 200, 5000, 300, "31", false);
  zeile(6, "2026-11", 2000, 500, 5300, 400, "30", true);
  zeile(7, "2026-12", 1500, 300, 5300, 250, "$X$2", true);
  ws.getCell("B9").value = { formula: "SUM(B5:B8)", result: 4500 };
  ws.getCell("E9").value = 1234;
  ws.getCell("P9").value = { formula: "SUM(P6:P7)", result: 0 };
  ws.getCell("J9").value = { formula: "AVERAGE(J6:J7)", result: 0 };
  return (await wb.xlsx.writeBuffer()) as ArrayBuffer;
}

function fakePrisma() {
  const db = new Map<string, string>();
  return {
    appSetting: {
      findUnique: async ({ where }: { where: { key: string } }) => (db.has(where.key) ? { key: where.key, value: db.get(where.key)! } : null),
      upsert: async ({ where, create }: { where: { key: string }; create: { value: string } }) => void db.set(where.key, create.value),
      create: async ({ data }: { data: { key: string; value: string } }) => void db.set(data.key, data.value),
    },
    db,
  };
}

describe("Rechner für Zelleneingaben", () => {
  it("Zahlen, Komma, Rechnungen", () => {
    expect(rechne("1000.50")).toBeCloseTo(1000.5);
    expect(rechne("12,50")).toBeCloseTo(12.5);
    expect(rechne("1.000,50")).toBeCloseTo(1000.5);
    expect(rechne("=10,50+2*1,50")).toBeCloseTo(13.5);
    expect(rechne("=(1+2)*3-4/2")).toBe(7);
    expect(rechne("")).toBeNull();
    expect(rechne("abc")).toBeNull();
    expect(rechne("1+")).toBeNull();
    expect(rechne("1/0")).toBeNull();
  });
});

describe("Tabelle „eBay Verkäufe“", () => {
  it("liest Eingaben, Teiler, Bereiche und rechnet wie die Excel", async () => {
    const t = (await leseVerkaufBlatt(await buch())) as VerkaufTabelle;
    expect(t.zeilen.map((z) => z.monat)).toEqual(["2026-10", "2026-11", "2026-12"]);
    expect(t.zeilen.map((z) => z.tage)).toEqual([31, 30, null]);
    expect(t.zeilen.map((z) => z.marge)).toEqual([false, true, true]);
    expect(t.zeilen[1].r).toBe("=10+5");
    expect(t.bereiche.pqrsu).toEqual({ von: "2026-11", bis: "2026-12" });
    expect(t.summeE).toBe(1234);
    const r = berechneZeile(t.zeilen[1], t.zeilen[0], "2027-01-02");
    expect(r.e).toBe(1500);
    expect(r.g).toBeCloseTo(0.25);
    expect(r.i).toBeCloseTo((500 + 15) / 2000);
    expect(r.k).toBeCloseTo(50);
    expect(r.n).toBeCloseTo(5300 * 0.33);
    expect(r.u).toBeCloseTo(1500 - 400 - 15 - 120);
    expect(r.v).toBeCloseTo(r.u / (1500 + 300 / 3));
    expect(berechneZeile(t.zeilen[0], null, "2027-01-02").v).toBeNull();
    // Dezember ohne festen Teiler: Tage des Monats, im laufenden Monat Tage bis heute
    expect(berechneZeile(t.zeilen[2], t.zeilen[1], "2027-01-02").tage).toBe(31);
    expect(berechneZeile(t.zeilen[2], t.zeilen[1], "2026-12-15").tage).toBe(15);
    const s = berechneSummen(t, "2027-01-02");
    expect(s.b).toBe(4500);
    expect(s.q).toBeCloseTo(650);
    expect(s.e).toBe(1234);
  });

  it("Übernahme überschreibt nie, Änderungen gehen ins Protokoll, Einkauf kommt aus der Tabelle", async () => {
    const t = (await leseVerkaufBlatt(await buch())) as VerkaufTabelle;
    const p = fakePrisma();
    const prisma = p as never;
    expect(await uebernimmVerkaufTabelle(prisma, t, "test")).toBe(true);
    expect(await uebernimmVerkaufTabelle(prisma, t, "test")).toBe(false);
    expect((await verkaufTabelleEinkauf(prisma, "2026-12")).q).toBe(250);
    const ok = await setzeZelle(prisma, "2026-12", "q", "12,50", "test");
    expect(ok.ok).toBe(true);
    expect(await sheetPurchaseForMonth(prisma, "2026-12")).toBeCloseTo(12.5);
    expect((await setzeZelle(prisma, "2026-12", "e", "1", "test")).ok).toBe(false);
    expect((await setzeZelle(prisma, "2026-12", "q", "abc", "test")).ok).toBe(false);
    const neu = await setzeZelle(prisma, "2027-02", "q", "5", "test");
    expect(neu.ok && neu.tabelle.zeilen.map((z) => z.monat)).toEqual(["2026-10", "2026-11", "2026-12", "2027-01", "2027-02"]);
    expect((await setzeZelle(prisma, "2026-01", "q", "5", "test")).ok).toBe(false);
    const logs = [...p.db.keys()].filter((k) => k.startsWith("ebayVerkaeufeLog:"));
    expect(logs.length).toBe(3);
  });
});

describe("Umsatzsteuer ab 2027", () => {
  const zeile = (monat: string) => ({ monat, b: "1190", c: "119", m: null, o: null, p: null, q: null, r: null, s: null, t: null, tage: null, marge: true });
  it("zieht die Steuer ab Januar 2027 ab, davor nicht", () => {
    expect(berechneZeile(zeile("2026-12"), null, "2027-02-01").e).toBe(1071);
    const r = berechneZeile(zeile("2027-01"), null, "2027-02-01");
    expect(r.ust).toBeCloseTo(190);
    expect(r.e).toBeCloseTo(900);
    expect(r.g).toBeCloseTo(0.1);
  });
  it("nimmt den Steueranteil aus den Bestellungen, wenn vorhanden", () => {
    const r = berechneZeile(zeile("2027-01"), null, "2027-02-01", { "2027-01": 0.1 });
    expect(r.ust).toBeCloseTo(119);
    expect(r.e).toBeCloseTo(971);
  });
});
