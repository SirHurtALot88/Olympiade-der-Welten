import { describe, expect, it } from "vitest";
import { fifoEkJeVerkauf } from "./fifo";

const d = (s: string) => new Date(`2026-12-${s}T10:00:00Z`);

describe("fifoEkJeVerkauf", () => {
  it("Verkauf verbraucht zuerst das Anfangslos, dann den Zugang zum neuen EK", () => {
    const r = fifoEkJeVerkauf({
      anfang: { qty: 2, ek: 1 },
      zugaenge: [{ date: d("05"), qty: 3, unitEk: 2 }],
      verkaeufe: [
        { key: "a", soldAt: d("01"), qty: 1 },
        { key: "b", soldAt: d("06"), qty: 1 },
        { key: "c", soldAt: d("07"), qty: 1 },
      ],
    });
    expect(r.get("a")?.ek).toBe(1);
    expect(r.get("b")?.ek).toBe(1);
    expect(r.get("c")?.ek).toBe(2);
  });
  it("mehrere Lose in einer Position ergeben den Durchschnitt", () => {
    const r = fifoEkJeVerkauf({ anfang: { qty: 1, ek: 1 }, zugaenge: [{ date: d("02"), qty: 5, unitEk: 3 }], verkaeufe: [{ key: "x", soldAt: d("03"), qty: 2 }] });
    expect(r.get("x")?.ek).toBe(2);
  });
  it("ohne Lose fällt es auf den letzten bekannten EK zurück", () => {
    const r = fifoEkJeVerkauf({ anfang: null, zugaenge: [{ date: d("02"), qty: 1, unitEk: 4 }], verkaeufe: [{ key: "x", soldAt: d("03"), qty: 2 }] });
    expect(r.get("x")).toEqual({ ek: 4, ausLosen: 1 });
  });
  it("Schätz-EK aus Gerade nachbestellt wird im Ergebnis als geschätzt gekennzeichnet", () => {
    const r = fifoEkJeVerkauf({ anfang: { qty: 1, ek: 1 }, zugaenge: [{ date: d("02"), qty: 5, unitEk: 3, geschaetzt: true }], verkaeufe: [{ key: "a", soldAt: d("03"), qty: 1 }, { key: "b", soldAt: d("04"), qty: 1 }] });
    expect(r.get("a")?.geschaetzt).toBeUndefined();
    expect(r.get("b")?.geschaetzt).toBe(true);
  });
});
