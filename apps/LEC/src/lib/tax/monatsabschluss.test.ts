import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "../pipeline/testDb";
import { abschlussMonate, abschlussStatus, ABSCHLUSS_PUNKTE, cleanHaken, loadAbschluesse, setzeHaken } from "./monatsabschluss";

describe("Monatsabschluss (rein)", () => {
  it("Monate ab Dezember 2026 bis zum Vormonat", () => {
    expect(abschlussMonate("2026-12-20")).toEqual([]);
    expect(abschlussMonate("2027-01-01")).toEqual(["2026-12"]);
    expect(abschlussMonate("2027-03-02")).toEqual(["2026-12", "2027-01", "2027-02"]);
  });

  it("zu erst, wenn alle Häkchen gesetzt und keine Zugänge offen sind; bis zum 5. des Folgemonats", () => {
    const alle = Object.fromEntries(ABSCHLUSS_PUNKTE.filter((p) => !p.auto).map((p) => [p.key, "2027-02-03"]));
    expect(abschlussStatus("2027-01", {}, 0)).toMatchObject({ offen: ABSCHLUSS_PUNKTE.length - 1, zu: false, bis: "2027-02-05" });
    expect(abschlussStatus("2027-01", { "2027-01": alle }, 2)).toMatchObject({ offen: 1, zu: false });
    expect(abschlussStatus("2027-01", { "2027-01": alle }, 0)).toMatchObject({ offen: 0, zu: true });
    expect(abschlussStatus("2026-12", {}, 0).bis).toBe("2027-01-05");
  });

  it("cleanHaken wirft Unbekanntes und den Auto-Punkt weg", () => {
    expect(cleanHaken({ "2027-01": { billbee: "2027-02-01", zugaenge: "2027-02-01", quatsch: "x" }, kaputt: 1 })).toEqual({ "2027-01": { billbee: "2027-02-01" } });
  });
});

describe("Monatsabschluss mit Datenbank", () => {
  let db: TestDb;
  beforeEach(async () => {
    db = await createTestDb();
  }, 30_000);
  afterEach(async () => {
    await db.cleanup();
  });

  it("Häkchen speichern, Auto-Punkt aus offenen Zugängen des Monats", async () => {
    const a = await db.prisma.article.create({ data: { nameNormalized: "a", nameRaw: "A", stock: 1 } });
    await db.prisma.stockLot.create({ data: { articleId: a.id, topf: "25a", menge: 1, rest: 1, herkunft: "nachkauf", am: new Date("2027-01-10T10:00:00Z") } });
    expect(await setzeHaken(db.prisma, "2027-01", "billbee", true, "2027-02-02")).toBe(true);
    expect(await setzeHaken(db.prisma, "2027-01", "zugaenge", true, "2027-02-02")).toBe(false);
    const [jan, dez] = await loadAbschluesse(db.prisma, "2027-02-02");
    expect(jan.month).toBe("2027-01");
    expect(jan.punkte.find((p) => p.key === "billbee")).toMatchObject({ erledigt: true, am: "2027-02-02" });
    expect(jan.punkte.find((p) => p.key === "zugaenge")).toMatchObject({ erledigt: false, offen: 1 });
    expect(dez.punkte.find((p) => p.key === "zugaenge")).toMatchObject({ erledigt: true, offen: 0 });
    await setzeHaken(db.prisma, "2027-01", "billbee", false, "2027-02-03");
    expect((await loadAbschluesse(db.prisma, "2027-02-03"))[0].punkte.find((p) => p.key === "billbee")?.erledigt).toBe(false);
  }, 30_000);
});
