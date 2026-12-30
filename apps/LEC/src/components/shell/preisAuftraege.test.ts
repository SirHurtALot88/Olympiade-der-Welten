import { afterEach, describe, expect, it, vi } from "vitest";
import { alleAuftraege, auftraegeLeeren, OK_STEHEN_MS, setzePreisBeiEbay, starteAuftrag } from "./preisAuftraege";

describe("Preise im Hintergrund", () => {
  afterEach(() => {
    auftraegeLeeren();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("nimmt den Klick sofort an, mehrere laufen nebeneinander, Fehler bleiben mit Grund, Erfolg verschwindet", async () => {
    vi.useFakeTimers();
    let fertigA!: (v: { ok: true; text: string }) => void;
    let fertigB!: (v: { ok: false; text: string }) => void;
    const a = starteAuftrag("a", "Karte A", 6.99, () => new Promise((r) => (fertigA = r)));
    const b = starteAuftrag("b", "Karte B", 4.99, () => new Promise((r) => (fertigB = r)));
    expect(alleAuftraege().map((x) => [x.articleId, x.zustand])).toEqual([["a", "laeuft"], ["b", "laeuft"]]);
    fertigB({ ok: false, text: "Angebot beendet" });
    await b;
    fertigA({ ok: true, text: "Bei eBay gesetzt: 6,99 €" });
    await a;
    expect(alleAuftraege().map((x) => [x.articleId, x.zustand, x.text])).toEqual([["a", "ok", "Bei eBay gesetzt: 6,99 €"], ["b", "fehler", "Angebot beendet"]]);
    vi.advanceTimersByTime(OK_STEHEN_MS + 1);
    expect(alleAuftraege().map((x) => x.articleId)).toEqual(["b"]);
    // Neuer Versuch für B ersetzt den alten Fehler.
    void starteAuftrag("b", "Karte B", 5.99, () => new Promise(() => undefined));
    expect(alleAuftraege().map((x) => [x.articleId, x.zustand, x.preis])).toEqual([["b", "laeuft", 5.99]]);
  });

  it("nach 502 ohne Meldung: bei eBay nachsehen, Preis steht → gesetzt", async () => {
    const calls: string[] = [];
    vi.stubGlobal("fetch", async (_u: string, init?: RequestInit) => {
      calls.push(init?.method ?? "GET");
      if (init?.method === "POST" && calls.length === 1) return new Response("Bad Gateway", { status: 502 });
      if (init?.method === "POST") return new Response("{}");
      return new Response(JSON.stringify({ ok: true, preis: 6.99 }));
    });
    const zwischen: string[] = [];
    const r = await setzePreisBeiEbay("a", 6.99, (t) => zwischen.push(t), async () => undefined);
    expect(r).toMatchObject({ ok: true });
    expect(r.text).toMatch(/nach Serverfehler bei eBay geprüft/);
    expect(zwischen).toEqual(["Prüfe bei eBay …"]);
  });

  it("nach 502 und altem Preis bei eBay: sendet einmal selbst neu", async () => {
    let posts = 0;
    let preisBeiEbay = 8.99;
    vi.stubGlobal("fetch", async (_u: string, init?: RequestInit) => {
      if (init?.method === "POST") {
        posts++;
        if (posts === 1) return new Response("Bad Gateway", { status: 502 });
        preisBeiEbay = 6.99;
        return new Response(JSON.stringify({ ok: true }));
      }
      return new Response(JSON.stringify({ ok: true, preis: preisBeiEbay }));
    });
    const r = await setzePreisBeiEbay("a", 6.99, undefined, async () => undefined);
    expect(r).toMatchObject({ ok: true });
    expect(r.text).toMatch(/beim zweiten Senden/);
    expect(posts).toBe(2);
  });

  it("Neustart: wartet, bis LEC wieder antwortet, und sendet dann selbst", async () => {
    let posts = 0;
    let gets = 0;
    let preisBeiEbay = 8.99;
    vi.stubGlobal("fetch", async (_u: string, init?: RequestInit) => {
      if (init?.method === "POST") {
        posts++;
        if (posts === 1) return new Response("Bad Gateway", { status: 502 });
        preisBeiEbay = 6.99;
        return new Response(JSON.stringify({ ok: true }));
      }
      gets++;
      if (gets <= 10) throw new TypeError("Failed to fetch");
      return new Response(JSON.stringify({ ok: true, preis: preisBeiEbay }));
    });
    const zwischen: string[] = [];
    const r = await setzePreisBeiEbay("a", 6.99, (t) => zwischen.push(t), async () => undefined);
    expect(r).toMatchObject({ ok: true });
    expect(posts).toBe(2);
    expect(zwischen.some((t) => /Neustart/.test(t))).toBe(true);
  });

  it("zweimal nicht angekommen: Fehler mit Grund, kein drittes Senden", async () => {
    let posts = 0;
    vi.stubGlobal("fetch", async (_u: string, init?: RequestInit) => {
      if (init?.method === "POST") {
        posts++;
        return new Response("Bad Gateway", { status: 502 });
      }
      return new Response(JSON.stringify({ ok: true, preis: 8.99 }));
    });
    const r = await setzePreisBeiEbay("a", 6.99, undefined, async () => undefined);
    expect(r.ok).toBe(false);
    expect(r.text).toMatch(/auch nicht beim zweiten Senden.*8,99/);
    expect(posts).toBe(2);
  });

  it("Meldung von LEC (z. B. eBay lehnt ab) kommt direkt als Fehler zurück", async () => {
    vi.stubGlobal("fetch", async () => new Response(JSON.stringify({ error: "price_failed", message: "Angebot beendet" }), { status: 422 }));
    expect(await setzePreisBeiEbay("a", 6.99, undefined, async () => undefined)).toEqual({ ok: false, text: "Angebot beendet" });
  });
});
