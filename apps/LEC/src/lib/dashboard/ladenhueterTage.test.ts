import { describe, expect, it } from "vitest";
import { abschnittVon, berechneLadenhueter, waehleAus, seltenheitRang, sortiereFuerOrdner, zaehle, type LadenhueterEingabe } from "./ladenhueterTage";
import { TAG_MS } from "./verkaufsquote";

const now = new Date("2026-12-15T00:00:00Z");
const vor = (t: number) => new Date(now.getTime() - t * TAG_MS);
const a = (id: string, o: Partial<LadenhueterEingabe>): LadenhueterEingabe => ({
  id, name: id, preis: 4.99, startExakt: null, itemIds: [], verkaeufe: [], stock: 1, hidden: false, ausgelistet: false, ordner: null, seltenheit: null, kartenart: null, markiert: false, beendet: false, packQty: 1, ebayItemId: null, ...o,
});

describe("Ladenhüter", () => {
  it("zählt ab letztem Verkauf, sonst ab Einstellen, und trennt nach Preis", () => {
    const e = berechneLadenhueter(
      [
        a("m", { startExakt: vor(600) }), // nie verkauft, 600 Tage, Mindest-VK
        a("t", { preis: 12, verkaeufe: [vor(900), vor(450)] }), // letzter Verkauf 450
        a("neu", { verkaeufe: [vor(10)] }),
        a("leer", { stock: 0, startExakt: vor(900) }),
        a("keinDatum", {}),
        a("p", { preis: null, startExakt: vor(400), hidden: true }),
      ],
      [],
      now,
    );
    expect(e.ohneDatum).toBe(1);
    expect(e.mitBestand).toBe(5);
    expect(zaehle(e.zeilen, 365)).toEqual({ alle: 3, mindest: 1, teurer: 1, ohnePreis: 1, markiert: 0 });
    expect(zaehle(e.zeilen, 500)).toEqual({ alle: 1, mindest: 1, teurer: 0, ohnePreis: 0, markiert: 0 });
  });
  it("sortiert nach Ordner, Seltenheit, Name", () => {
    const e = berechneLadenhueter(
      [
        a("b", { name: "Bär", ordner: "4", seltenheit: "Ultra Rare", startExakt: vor(500) }),
        a("a", { name: "Adler", ordner: "4", seltenheit: "Ultra Rare", startExakt: vor(500) }),
        a("c", { name: "Z", ordner: "4", seltenheit: "Common", startExakt: vor(500) }),
        a("d", { name: "Y", ordner: "1", seltenheit: "Starlight Rare", startExakt: vor(500) }),
      ],
      [],
      now,
    );
    expect(sortiereFuerOrdner(e.zeilen).map((r) => r.id)).toEqual(["d", "c", "a", "b"]);
    expect(seltenheitRang("Quarter Century Secret Rare")).toBeGreaterThan(seltenheitRang("Ultra Rare"));
  });
  it("zählt nur aktive; markierte beendete erscheinen nur in der Markiert-Liste", () => {
    const e = berechneLadenhueter(
      [
        a("aktiv", { startExakt: vor(600) }),
        a("beendet", { startExakt: vor(600), beendet: true }),
        a("beendetMarkiert", { startExakt: vor(600), beendet: true, markiert: true }),
        a("aktivMarkiert", { startExakt: vor(600), markiert: true }),
      ],
      [],
      now,
    );
    expect(zaehle(e.zeilen, 365).alle).toBe(2);
    expect(waehleAus(e.zeilen, 365, "alle", false).map((r) => r.id).sort()).toEqual(["aktiv", "aktivMarkiert"]);
    expect(waehleAus(e.zeilen, 365, "alle", true).map((r) => r.id).sort()).toEqual(["aktivMarkiert", "beendetMarkiert"]);
  });
  it("3er-Packs stehen getrennt nach den Einzelkarten, im selben Ordner-Schema", () => {
    const e = berechneLadenhueter(
      [
        a("pack", { name: "A", ordner: "3 · Farbig", seltenheit: "Ultra Rare", packQty: 3, startExakt: vor(500) }),
        a("einzel", { name: "B", ordner: "5 · ZF", seltenheit: "Common", startExakt: vor(500) }),
      ],
      [],
      now,
    );
    const s = sortiereFuerOrdner(e.zeilen);
    expect(s.map((r) => r.id)).toEqual(["einzel", "pack"]);
    expect(abschnittVon(s[1])).toBe("3er-Packs · 3 · Farbig");
  });
});
