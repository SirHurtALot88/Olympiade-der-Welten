import { afterEach, describe, expect, it } from "vitest";
import { anfrageGruppe, ladezeiten, ladezeitenLeeren, merkeLadezeit, pfadGruppe } from "./ladezeiten";

describe("Ladezeiten je Seite", () => {
  afterEach(() => ladezeitenLeeren());

  it("fasst Seiten mit Kennungen zusammen, lässt Dateien und Bilder weg", () => {
    expect(pfadGruppe("/api/article-price/cms2tuaf9016y7dqal8vbj7z6")).toBe("/api/article-price/:id");
    expect(pfadGruppe("/sortiment?tab=preisrunde")).toBe("/sortiment");
    expect(pfadGruppe("/api/ebay/angebot/227680998166")).toBe("/api/ebay/angebot/:id");
    expect(pfadGruppe("/")).toBe("/");
    expect(pfadGruppe("/_next/static/chunks/a.js")).toBeNull();
    expect(pfadGruppe("/favicon.ico")).toBeNull();
    expect(pfadGruppe("/api/images/abc")).toBeNull();
    expect(pfadGruppe("/api/health")).toBeNull();
  });

  it("Neuladen einer Seite und POST bekommen einen Zusatz", () => {
    expect(anfrageGruppe({ url: "/heute", method: "GET", headers: { rsc: "1" } })).toBe("/heute (neu laden)");
    expect(anfrageGruppe({ url: "/heute", method: "GET", headers: {} })).toBe("/heute");
    expect(anfrageGruppe({ url: "/api/article-price/cms2tuaf9016y7dqal8vbj7z6", method: "POST", headers: {} })).toBe("POST /api/article-price/:id");
  });

  it("Median, p90, Höchstwert, langsamste zuerst, höchstens 100 Zeiten je Pfad", () => {
    for (let i = 1; i <= 120; i++) merkeLadezeit("/sortiment", i * 10, 1000);
    merkeLadezeit("/heute", 5000, 2000, 502);
    const [erste, zweite] = ladezeiten();
    expect(erste).toMatchObject({ pfad: "/heute", anzahl: 1, medianMs: 5000, maxMs: 5000, fehler: 1 });
    expect(zweite).toMatchObject({ pfad: "/sortiment", anzahl: 120, maxMs: 1200, letzteMs: 1200, fehler: 0 });
    expect(zweite.medianMs).toBe(710);
    expect(zweite.p90Ms).toBe(1110);
  });
});
