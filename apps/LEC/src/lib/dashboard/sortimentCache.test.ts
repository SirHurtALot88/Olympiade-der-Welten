import { describe, expect, it, vi } from "vitest";
import { createSortimentCache, type SortimentData } from "./sortimentCache";

const data = (): SortimentData => ({ aggregates: [], costSettings: {} as never, rows: [], imageVersions: {}, band: [] });

describe("Sortiment-Zwischenspeicher", () => {
  it("rechnet nur einmal, solange das Kennzeichen gleich bleibt", async () => {
    const compute = vi.fn(async () => data());
    const c = createSortimentCache(compute, () => "a");
    const [x, y] = await Promise.all([c.get(), c.get()]);
    await c.get();
    expect(compute).toHaveBeenCalledTimes(1);
    expect(x).toBe(y);
  });

  it("rechnet neu, sobald sich die Datenbank geändert hat", async () => {
    const compute = vi.fn(async () => data());
    let sig = "a";
    const c = createSortimentCache(compute, () => sig);
    await c.get();
    sig = "b";
    await c.get();
    expect(compute).toHaveBeenCalledTimes(2);
  });

  it("rechnet nach Ablauf der Höchstdauer neu", async () => {
    const compute = vi.fn(async () => data());
    let t = 0;
    const c = createSortimentCache(compute, () => "a", () => t, 1000);
    await c.get();
    t = 999;
    await c.get();
    expect(compute).toHaveBeenCalledTimes(1);
    t = 1001;
    await c.get();
    expect(compute).toHaveBeenCalledTimes(2);
  });

  it("ein Fehler bleibt nicht im Speicher hängen", async () => {
    const compute = vi.fn().mockRejectedValueOnce(new Error("kaputt")).mockResolvedValue(data());
    const c = createSortimentCache(compute, () => "a");
    await expect(c.get()).rejects.toThrow("kaputt");
    await expect(c.get()).resolves.toBeTruthy();
    expect(compute).toHaveBeenCalledTimes(2);
  });

  it("wird während des Ladens geschrieben, gilt der Stand beim nächsten Aufruf als veraltet", async () => {
    let sig = "a";
    let resolveLoad: (d: SortimentData) => void = () => undefined;
    const compute = vi.fn(() => new Promise<SortimentData>((r) => (resolveLoad = r)));
    const c = createSortimentCache(compute, () => sig);
    const first = c.get();
    sig = "b"; // Schreibzugriff mitten im Laden
    resolveLoad(data());
    await first;
    compute.mockImplementation(async () => data());
    await c.get();
    expect(compute).toHaveBeenCalledTimes(2);
  });
});
