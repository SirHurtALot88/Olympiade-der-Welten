import { describe, expect, it } from "vitest";
import { aufzeichnungCsv, baueAufzeichnung, zeilenFuerBestellung, type AufzeichnungBestellung } from "./aufzeichnung25a";
import { VAT_MODE_DIFF, VAT_MODE_REGEL } from "./lots";

const best = (o: Partial<AufzeichnungBestellung>): AufzeichnungBestellung => ({ ref: "B1", tag: "2027-01-10", status: "gesetzt", expected: VAT_MODE_DIFF, lots: [], items: [], versand: null, ...o });

describe("§ 25a-Aufzeichnung je Verkauf", () => {
  it("reine §-25a-Bestellung: Differenz je Stück, Steuer 19/119 der Differenz, Versand als eigene Zeile mit EK 0", () => {
    const z = zeilenFuerBestellung(best({
      lots: [{ articleId: "a", lotId: "l1", topf: "25a", qty: 2, ek: 1 }],
      items: [{ articleId: "a", title: "Karte A", qty: 2, unitPrice: 4.99 }],
      versand: 1.6,
    }));
    expect(z).toHaveLength(2);
    expect(z[0]).toMatchObject({ artikel: "Karte A", stueck: 2, topf: "25a", besteuerung: "differenz", ekStueck: 1, vkStueck: 4.99, ek: 2, vk: 9.98, differenz: 7.98, bemessung: 6.71, steuer: 1.27, hinweis: "" });
    expect(z[1]).toMatchObject({ artikel: "Versand", topf: "–", ek: 0, vk: 1.6, differenz: 1.6, steuer: 0.26 });
    expect(z[1].hinweis).toMatch(/Finanzamt/);
  });

  it("gemischte Bestellung wird je Position gerechnet: 19-%-Stück Regel, §-25a-Stück Differenz, Versand 19 %", () => {
    const z = zeilenFuerBestellung(best({
      expected: VAT_MODE_REGEL,
      lots: [
        { articleId: "a", lotId: "l1", topf: "19", qty: 1, ek: 2 },
        { articleId: "b", lotId: "l2", topf: "25a", qty: 1, ek: 0.5 },
      ],
      items: [{ articleId: "a", title: "A", qty: 1, unitPrice: 11.9 }, { articleId: "b", title: "B", qty: 1, unitPrice: 2.38 }],
      versand: 1.19,
    }));
    expect(z.map((r) => [r.besteuerung, r.differenz, r.bemessung, r.steuer])).toEqual([["regel", null, 10, 1.9], ["differenz", 1.88, 1.58, 0.3], ["regel", null, 1, 0.19]]);
    expect(z[1].hinweis).toBe("");
  });

  it("ein Artikel aus zwei Losen: VK je Stück gleich, EK je Los; fehlender EK zählt als 0 mit Hinweis; Position ohne Artikel der Reihe nach", () => {
    const z = zeilenFuerBestellung(best({
      lots: [
        { articleId: "a", lotId: "l1", topf: "25a", qty: 1, ek: 1 },
        { articleId: "a", lotId: "l2", topf: "25a", qty: 2, ek: null },
        { articleId: null, lotId: null, topf: "19", qty: 1, ek: null },
      ],
      items: [{ articleId: "a", title: "A", qty: 3, unitPrice: 3 }, { articleId: null, title: "Sonstiges", qty: 1, unitPrice: 5 }],
      status: "ausland",
    }));
    expect(z.map((r) => [r.artikel, r.ek, r.vk, r.differenz])).toEqual([["A", 1, 3, 2], ["A", 0, 6, 6], ["Sonstiges", 0, 5, null]]);
    expect(z[1].hinweis).toMatch(/EK fehlt/);
    expect(z[2].hinweis).toMatch(/kein Los/);
    expect(z.every((r) => r.hinweis.includes("Drittland"))).toBe(true);
  });

  it("Summen: Gesamtdifferenz mit Vorzeichen, negative wird zu Steuer 0; sortiert nach Tag", () => {
    const { zeilen, summe } = baueAufzeichnung([
      best({ ref: "B2", tag: "2027-02-01", lots: [{ articleId: "a", lotId: "l", topf: "25a", qty: 1, ek: 10 }], items: [{ articleId: "a", title: "A", qty: 1, unitPrice: 4 }] }),
      best({ ref: "B1", tag: "2027-01-05", lots: [{ articleId: "b", lotId: "m", topf: "25a", qty: 1, ek: 1 }], items: [{ articleId: "b", title: "B", qty: 1, unitPrice: 3 }] }),
    ]);
    expect(zeilen.map((r) => r.bestellung)).toEqual(["B1", "B2"]);
    expect(summe.differenz).toMatchObject({ zeilen: 2, vk: 7, ek: 11, gesamtdifferenz: -4, bemessung: 0, steuer: 0 });
    const csv = aufzeichnungCsv(zeilen, summe, "Summen Q1");
    expect(csv.split("\r\n")[0]).toMatch(/^Steuertag;Bestellung;Artikel;Stück;Topf;Besteuerung;EK je Stück/);
    expect(csv).toContain("05.01.2027;B1;B;1;§ 25a;Differenzbesteuerung § 25a;1,00;3,00;1,00;3,00;2,00;1,68;0,32;");
    expect(csv).toMatch(/Gesamtdifferenz negativ/);
  });

  it("CSV setzt Text mit Semikolon in Anführungszeichen", () => {
    const { zeilen, summe } = baueAufzeichnung([best({ lots: [{ articleId: "a", lotId: "l", topf: "25a", qty: 1, ek: 1 }], items: [{ articleId: "a", title: 'Karte; "Holo"', qty: 1, unitPrice: 2 }] })]);
    expect(aufzeichnungCsv(zeilen, summe, "x")).toContain('"Karte; ""Holo"""');
  });
});
