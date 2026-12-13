import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "../pipeline/testDb";
import { aufzeichnungDatei, loadAufzeichnung, stichtagDatei, zugaengeDatei } from "./aufzeichnungLoad";
import { applyStichtag } from "./lotsDb";
import { abgleichLose } from "./lotsSync";
import { runOrderTax } from "./orderTax";

const T = 30_000;
const JAN = new Date("2027-01-05T10:00:00Z");

describe("§ 25a-Dateien mit Datenbank", () => {
  let db: TestDb;
  let display: string;
  let alt: string;
  beforeEach(async () => {
    db = await createTestDb();
    display = (await db.prisma.article.create({ data: { nameNormalized: "display", nameRaw: "Display", stock: 2, currentEk: 1, createdAt: new Date("2026-11-01T12:00:00Z") } })).id;
    alt = (await db.prisma.article.create({ data: { nameNormalized: "alt", nameRaw: "Alt", stock: 3, currentEk: 0.5, createdAt: new Date("2026-11-01T12:00:00Z") } })).id;
    await db.prisma.sale.create({ data: { articleId: alt, soldAt: new Date("2025-01-01T10:00:00Z"), qty: 1, unitPrice: 3, source: "t" } });
  }, T);
  afterEach(async () => {
    await db.cleanup();
  });

  it("Stichtagsliste: vorher Vorschau, nach dem Festschreiben eingefroren (spätere Änderungen am Artikel ändern sie nicht)", async () => {
    expect((await stichtagDatei(db.prisma)).name).toBe("stichtag-31-12-2026-VORSCHAU.csv");
    await applyStichtag(db.prisma, JAN);
    await db.prisma.article.update({ where: { id: alt }, data: { stock: 99, currentEk: 7 } });
    const d = await stichtagDatei(db.prisma);
    expect(d.name).toBe("stichtag-31-12-2026.csv");
    expect(d.csv).toContain(`${alt};Alt;§ 25a;schon verkauft: Nachkauf von privat;3;0,50;1,50`);
    expect(d.csv).toContain(`${display};Display;19 %;nie verkauft (Display-Ware);2;1,00;2,00`);
    expect(d.csv).toMatch(/Festgeschrieben am 05\.01\.2027/);
  }, T);

  it("Quartal: Steuertag = Versanddatum, nur zugeteilte Bestellungen; Datei mit Summen", async () => {
    await applyStichtag(db.prisma, JAN);
    const order = (ref: string, articleId: string, qty: number, shippedAt: Date | null) =>
      db.prisma.shopOrder.create({ data: { ref, billbeeId: ref, placedAt: JAN, shippedAt, country: "DE", shippingPaid: 1.6, items: { create: [{ articleId, title: ref, qty, unitPrice: 4 }] } } });
    await order("D-1", alt, 2, new Date("2027-01-06T10:00:00Z"));
    await order("R-1", display, 1, new Date("2027-01-06T10:00:00Z"));
    await order("D-2", alt, 1, new Date("2027-04-02T10:00:00Z"));
    await runOrderTax(db.prisma, null, JAN);
    const a = await loadAufzeichnung(db.prisma, { year: 2027, q: 1 });
    expect(a.bestellungen).toBe(2);
    expect(a.summe.differenz).toMatchObject({ vk: 9.6, ek: 1, gesamtdifferenz: 8.6, steuer: 1.37 });
    expect(a.summe.regel).toMatchObject({ vk: 5.6, steuer: 0.89 });
    expect((await loadAufzeichnung(db.prisma, { year: 2027, q: 2 })).bestellungen).toBe(1);
    const f = await aufzeichnungDatei(db.prisma, { year: 2027, q: 1 });
    expect(f.name).toBe("paragraf-25a-aufzeichnung-2027-Q1.csv");
    expect(f.csv).toContain("06.01.2027;D-1;D-1;2;§ 25a;Differenzbesteuerung § 25a;0,50;4,00;1,00;8,00;7,00;5,88;1,12;");
  }, T);

  it("Wareneingänge des Quartals mit Topf und Bestätigung", async () => {
    await applyStichtag(db.prisma, JAN);
    await db.prisma.purchase.create({ data: { articleId: alt, date: new Date("2027-01-03T10:00:00Z"), qty: 2, unitEk: 0.8, source: "Billbee-Abgleich" } });
    await abgleichLose(db.prisma);
    const d = await zugaengeDatei(db.prisma, { year: 2027, q: 1 });
    expect(d.csv).toContain("03.01.2027;Alt;Nachkauf;§ 25a (ohne USt-Rechnung);offen;2;0,80;1,60");
    expect(d.csv).toMatch(/1 Lose, davon 1 ohne bestätigten Topf/);
  }, T);
});
