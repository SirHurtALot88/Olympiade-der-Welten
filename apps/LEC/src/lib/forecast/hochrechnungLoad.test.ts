import type { PrismaClient } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import { ladeHochrechnung } from "./hochrechnungLoad";

const zeile = (monat: string, b: string | null) => ({ monat, b, c: null, m: null, o: null, p: null, q: null, r: null, s: null, t: null, tage: null, marge: false });
const tabelle = { notizen: [], zeilen: [zeile("2026-11", "1000"), zeile("2026-12", "=1000+1000"), zeile("2027-01", null)], bereiche: {}, summeE: null };

function db(werte: Record<string, unknown>): PrismaClient {
  return { appSetting: { findUnique: async ({ where }: { where: { key: string } }) => (werte[where.key] ? { value: JSON.stringify(werte[where.key]) } : null) } } as unknown as PrismaClient;
}
const jetzt = new Date("2027-01-15T12:00:00Z");

describe("Hochrechnung laden", () => {
  it("nimmt den automatischen eBay-Wert mit Stand bis", async () => {
    const r = await ladeHochrechnung(db({ ebayVerkaeufe: tabelle, ebayVerkaeufeAuto: { "2027-01": { b: 500, c: 50, standBis: "2027-01-13", at: "2027-01-14T05:00:00Z" } } }), jetzt);
    expect(r).toMatchObject({ heuteMonat: "2027-01", tag: 13, tageImMonat: 31, istBisHeute: 500, istQuelle: "ebay-auto", standBis: "2027-01-13" });
    expect(r?.monate).toEqual([{ monat: "2026-11", u: 1000 }, { monat: "2026-12", u: 2000 }]);
  });

  it("Handwert hat Vorrang, Stand ist gestern", async () => {
    const hand = { ...tabelle, zeilen: [...tabelle.zeilen.slice(0, 2), zeile("2027-01", "700")] };
    const r = await ladeHochrechnung(db({ ebayVerkaeufe: hand }), jetzt);
    expect(r).toMatchObject({ tag: 14, istBisHeute: 700, istQuelle: "tabelle", standBis: null });
  });

  it("gibt ohne Tabelle oder bei Fehlern null zurück", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(await ladeHochrechnung(db({}), jetzt)).toBeNull();
    // Ohne Tabellenwert im laufenden Monat und ohne Bestelldaten in der Datenbank.
    expect(await ladeHochrechnung(db({ ebayVerkaeufe: tabelle }), jetzt)).toBeNull();
  });
});
