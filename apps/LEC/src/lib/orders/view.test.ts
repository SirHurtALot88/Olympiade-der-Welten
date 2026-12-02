import { describe, expect, it } from "vitest";
import { itemLabel, shortTitle, singleItemLabel, todoFor, type OrderItemView } from "./view";

const item = (title: string, answer: "ja" | "nein" | "abwarten" | "unklar"): OrderItemView => ({
  articleId: "a", title, shortTitle: shortTitle(title), qty: 1, unitPrice: 5, ek: 1, ekEstimated: false, ekManual: false, marginPct: 0.5, stock: 1, hasImage: false, verdict: { answer, label: answer, reason: "" }, cardmarketUrl: null, reorderQty: null, reorderedAt: null, reorderedQty: null,
});

describe("shortTitle", () => {
  it("laesst nur den Kartennamen uebrig", () => {
    expect(shortTitle("3x Yu-Gi-Oh! DLCS-DE001 Legendärer Ritter Timaeus Critias Hermos UR NM 1st Ed")).toBe("Legendärer Ritter Timaeus Critias Hermos");
    expect(shortTitle("Yu-Gi-Oh! MZMU-DE012 Timaeus der vereinte magische Drache Ultra Rare 1st NM")).toBe("Timaeus der vereinte magische Drache");
    expect(shortTitle("Irgendein Titel")).toBe("Irgendein Titel");
  });
});

describe("todoFor", () => {
  it("nennt zuerst, was nachbestellt werden soll", () => {
    const t = todoFor([item("Yu-Gi-Oh! AAAA-DE001 Alpha Rare NM", "ja"), item("Yu-Gi-Oh! AAAA-DE002 Beta Rare NM", "abwarten")]);
    expect(t).toEqual({ kind: "nachbestellen", text: "Nachbestellen: Alpha" });
  });
  it("fasst mehr als zwei zusammen", () => {
    const t = todoFor(["A", "B", "C", "D"].map((n) => item(`Yu-Gi-Oh! AAAA-DE00${n.charCodeAt(0) - 64} ${n}name Rare NM`, "ja")));
    expect(t.text).toContain("und 2 weitere");
  });
  it("EK eintragen vor nichts zu tun, sonst nichts zu tun", () => {
    expect(todoFor([item("Yu-Gi-Oh! AAAA-DE001 Alpha Rare NM", "unklar")]).kind).toBe("pruefen");
    expect(todoFor([item("Yu-Gi-Oh! AAAA-DE001 Alpha Rare NM", "abwarten")])).toEqual({ kind: "nichts", text: "Nichts zu tun, Bestand reicht" });
    expect(todoFor([item("Yu-Gi-Oh! AAAA-DE001 Alpha Rare NM", "nein")])).toEqual({ kind: "nichts", text: "Nichts zu tun, kein Nachbestellen nötig" });
  });
  it("nennt einen verkauften Ladenhueter beim Namen", () => {
    const it1 = { ...item("Yu-Gi-Oh! OLD-DE005 Ladenhüter der Zeit Rare NM 1st", "nein"), verdict: { answer: "nein" as const, label: "n", reason: "Ladenhüter: seit über 36 Monaten eingestellt." } };
    expect(todoFor([it1])).toEqual({ kind: "nichts", text: "Ladenhüter verkauft (Ladenhüter der Zeit), nicht nachbestellen" });
  });
});

describe("itemLabel", () => {
  it("Set-Code, Kurzname und Seltenheit", () => {
    expect(itemLabel("3x Yu-Gi-Oh! LEDD-DEA04 Robe des Magiers Common NM")).toBe("3x LEDD-DEA04 · Robe des Magiers · Common");
    expect(itemLabel("Yu-Gi-Oh! MZMI-DE014 Clorless Chaoskönig der Finsteren Welt Super Rare NM 1st")).toBe("MZMI-DE014 · Clorless Chaoskönig der Finsteren Welt · Super Rare");
  });
  it("nur bei genau einer Position, mit Menge", () => {
    expect(singleItemLabel([{ title: "Yu-Gi-Oh! MZMI-DE014 Clorless Super Rare NM", qty: 1 }])).toMatch(/^MZMI-DE014/);
    expect(singleItemLabel([{ title: "Yu-Gi-Oh! MZMI-DE014 Clorless Super Rare NM", qty: 2 }])).toMatch(/^2× /);
    expect(singleItemLabel([{ title: "a", qty: 1 }, { title: "b", qty: 1 }])).toBeNull();
  });
});
