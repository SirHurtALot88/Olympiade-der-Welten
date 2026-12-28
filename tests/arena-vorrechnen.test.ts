import { beforeEach, describe, expect, it, vi } from "vitest";

import { alsVorrechnung, mitVorrechnung, verwerfeVorgerechnetes, zahlDerVorrechnungsTreffer } from "@/lib/battle/arena-vorrechnen";

const auftrag = (kader: string, saat = 7) => ({ art: "duelle", disziplin: "staffel", fixtures: [{ heim: [kader], seed: saat }] });

/** Ein Lauf, der erst auf `fertig()` antwortet und ein Abbrechen mitbekommt. */
function haengend(ergebnis: unknown[]) {
  let fertig!: () => void;
  const abgebrochen = vi.fn();
  const rechne = vi.fn(
    (abbruch?: AbortSignal) =>
      new Promise<unknown[]>((resolve, reject) => {
        fertig = () => resolve(ergebnis);
        abbruch?.addEventListener("abort", () => {
          abgebrochen();
          reject(new Error("verworfen"));
        });
      }),
  );
  return { rechne, abgebrochen, fertig: () => fertig() };
}

const sofort = (ergebnis: unknown[]) => vi.fn(async () => ergebnis);

describe("vorgerechnete Motorläufe", () => {
  beforeEach(() => verwerfeVorgerechnetes());

  it("gibt dem echten Lauf mit gleichem Auftrag dasselbe Ergebnis, ohne neu zu rechnen", async () => {
    const vorher = zahlDerVorrechnungsTreffer();
    await alsVorrechnung(new AbortController().signal, () => mitVorrechnung(auftrag("a"), sofort([{ punkte: 3 }])));
    const echt = sofort([{ punkte: 99 }]);
    await expect(mitVorrechnung(auftrag("a"), echt)).resolves.toEqual([{ punkte: 3 }]);
    expect(echt).not.toHaveBeenCalled();
    expect(zahlDerVorrechnungsTreffer()).toBe(vorher + 1);
  });

  it("rechnet nach dem Umstellen frisch", async () => {
    await alsVorrechnung(new AbortController().signal, () => mitVorrechnung(auftrag("a"), sofort([1])));
    const echt = sofort([2]);
    await expect(mitVorrechnung(auftrag("b"), echt)).resolves.toEqual([2]);
    expect(echt).toHaveBeenCalledTimes(1);
  });

  it("hängt den echten Lauf an die noch laufende Vorrechnung, auch wenn danach abgebrochen wird", async () => {
    const abbruch = new AbortController();
    const lauf = haengend([5]);
    const vor = alsVorrechnung(abbruch.signal, () => mitVorrechnung(auftrag("a"), lauf.rechne));
    const echt = sofort([0]);
    const ergebnis = mitVorrechnung(auftrag("a"), echt);
    abbruch.abort();
    lauf.fertig();
    await expect(ergebnis).resolves.toEqual([5]);
    await vor;
    expect(echt).not.toHaveBeenCalled();
    expect(lauf.abgebrochen).not.toHaveBeenCalled();
  });

  it("beendet beim Abbrechen den laufenden Motor und vergisst ihn", async () => {
    const abbruch = new AbortController();
    const lauf = haengend([5]);
    const vor = alsVorrechnung(abbruch.signal, () => mitVorrechnung(auftrag("a"), lauf.rechne));
    abbruch.abort();
    await expect(vor).rejects.toThrow("verworfen");
    expect(lauf.abgebrochen).toHaveBeenCalledTimes(1);
    const echt = sofort([2]);
    await expect(mitVorrechnung(auftrag("a"), echt)).resolves.toEqual([2]);
    expect(echt).toHaveBeenCalledTimes(1);
  });

  it("beendet eine überholte Vorrechnung, sobald derselbe Platz mit anderem Auftrag echt gerechnet wird", async () => {
    const lauf = haengend([5]);
    const vor = alsVorrechnung(new AbortController().signal, () => mitVorrechnung(auftrag("a"), lauf.rechne));
    const andererPlatz = haengend([6]);
    const vor2 = alsVorrechnung(new AbortController().signal, () => mitVorrechnung(auftrag("a", 8), andererPlatz.rechne));
    await expect(mitVorrechnung(auftrag("b"), sofort([2]))).resolves.toEqual([2]);
    await expect(vor).rejects.toThrow("verworfen");
    expect(andererPlatz.abgebrochen).not.toHaveBeenCalled();
    andererPlatz.fertig();
    await vor2;
  });
});
